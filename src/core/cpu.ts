// CPU（D4）。sim/core.js と同じ手を選ぶ。乱数を使う順番を変えると照合が合わなくなる
import config from '../data/config.json' with { type: 'json' };
import { ab, DECIDED, INF, move, moves, newGame, other, restAfter, shuffled, Timeout, type Counter, type Move, type Side, type State } from './rules.ts';
import { mulberry32 } from './rng.ts';

export type Level = 'easy' | 'normal' | 'strong';
export const LEVELS: readonly Level[] = ['easy', 'normal', 'strong'];
export type View = Pick<State, 'B' | 'P' | 'L' | 'turn' | 'rnd'>;
/** depth：何手先まで読んだか（読まずに決めた手は 0） */
export type Thought = { move: Move; depth: number };
export type WorkerRequest = Omit<View, 'rnd'> & { id: number; seed: number };
export type WorkerReply = Thought & { id: number; ms: number };

const EASY_RANDOM = config.cpu.easy.randomRate === 0.3333 ? 1 / 3 : config.cpu.easy.randomRate; // 0.3333 は「3分の1」
const { maxDepth, timeLimitMs } = config.cpu.strong;

function searchRoot({ B, P: pens, L, turn }: View, ms: Move[], depth: number, ctr: Counter): [Move, number] {
  const P = [...pens];
  let best = -INF;
  let bm = ms[0]!;
  for (const m of ms) {
    const [i, t] = m;
    const from = P[i]!;
    P[i] = t;
    const v = -ab(B, P, other(turn), restAfter(L, turn, i), depth - 1, -INF, -best, 1, ctr);
    P[i] = from;
    if (v > best) [best, bm] = [v, m];
  }
  return [bm, best];
}
/** 決まった深さまで読む（時間の区切りなし） */
const pickDepth = (view: View, ms: Move[], depth: number): Thought => ({ move: searchRoot(view, shuffled(view.rnd, ms), depth, { n: 0, deadline: Infinity })[0], depth });

/** つよい：1手ずつ深くし、時間が来たら読み終えた深さの手 */
function pickTimed(view: View, legal: Move[], limitMs: number): Thought {
  const ms = shuffled(view.rnd, legal);
  const ctr: Counter = { n: 0, deadline: Date.now() + limitMs };
  let out: Thought = { move: ms[0]!, depth: 0 };
  for (let d = 1; d <= maxDepth; d++) {
    try {
      const [m, v] = searchRoot(view, ms, d, ctr);
      out = { move: m, depth: d };
      if (Math.abs(v) > DECIDED) break; // 勝ち負けが読めた
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;
    }
  }
  return out;
}

/** strong7 は照合用（時間の区切りなしの7手読み） */
export function cpuMove(view: View, level: Level | 'strong7', limitMs: number = timeLimitMs): Thought {
  const ms = moves(view.B, view.P, view.turn, view.L);
  const win = ms.find((m) => view.B[m[1]] === 2);
  if (win) return { move: win, depth: 0 };
  if (level === 'easy') {
    if (view.rnd() < EASY_RANDOM) return { move: ms[Math.floor(view.rnd() * ms.length)]!, depth: 0 };
    return pickDepth(view, ms, config.cpu.easy.depth);
  }
  if (level === 'normal') return pickDepth(view, ms, config.cpu.normal.depth);
  if (level === 'strong7') return pickDepth(view, ms, 7);
  return pickTimed(view, ms, limitMs);
}
export const thinkFor = ({ id, seed, ...view }: WorkerRequest): Thought & { id: number } => ({ id, ...cpuMove({ ...view, rnd: mulberry32(seed) }, 'strong') });

/** CPU どうしの対局（levels[0] が席0） */
export function playCpuGame(levels: readonly (Level | 'strong7')[], seed: number, seatSide: Side | null = null, limitMs?: number): State {
  const st = newGame(seed, seatSide);
  while (!st.over) move(st, cpuMove(st, levels[st.turn === st.seatSide ? 0 : 1]!, limitMs).move);
  return st;
}
