// ルールと盤づくり（要件 2章）。sim/rules.py・sim/core.js と同じ動き。画面のことは知らない。
// マス = 段×7 + 列（段0＝青〈後手〉の奥の段、段6＝赤〈先手〉の奥の段）
import config from '../data/config.json' with { type: 'json' };
import { mulberry32, type Rng } from './rng.ts';

export type Side = 0 | 1; // 0 赤（先手）、1 青（後手）
export type Cell = 0 | 1 | 2; // 0 氷、1 岩、2 魚
export type Move = [pen: number, to: number];
export type Rest = [red: number, blue: number]; // 休みのペンギンの番号（-1 はなし）
export type Reason = 'fish' | 'nomove' | 'repeat' | 'maxply';
export type State = {
  B: readonly Cell[]; // 49マス。対局中は変わらない
  P: number[]; // ペンギン6匹の位置。0〜2 が赤、3〜5 が青
  L: Rest;
  turn: Side;
  ply: number;
  seatSide: Side; // 席0（あなた／1人目）の側
  hist: Map<string, number>; // 同じ形の回数
  over: boolean;
  winner: Side | null;
  reason: Reason | null;
  log: Move[];
  tries: number; // 盤を作るのに何回作り直したか
  rnd: Rng;
};

export const START: readonly number[] = [43, 45, 47, 1, 3, 5];
/** となりのマス：左・右・上・下（-1 は盤の外） */
const NB: readonly (readonly number[])[] = Array.from({ length: 49 }, (_, p) => [p % 7 ? p - 1 : -1, p % 7 < 6 ? p + 1 : -1, p > 6 ? p - 7 : -1, p < 42 ? p + 7 : -1]);
const W = 1000; // 勝ちの点
export const INF = 9999;
/** この値より大きければ勝ち負けが読み切れている */
export const DECIDED = 800;

export const other = (s: Side): Side => (s === 0 ? 1 : 0);
export const sideOfPen = (i: number): Side => (i < 3 ? 0 : 1);
/** マスの名前：列 a〜g、段 1〜7（赤の奥の段が 1） */
export const squareName = (p: number): string => 'abcdefg'[p % 7]! + (7 - Math.floor(p / 7));
export const squareOf = (name: string): number => (7 - Number(name[1])) * 7 + 'abcdefg'.indexOf(name[0]!);
/** 画面の位置（左上から）。席0 の側が下（後手なら盤を180度回す）。逆の変換も同じ式 */
export const viewOf = (p: number, seat: Side): number => (seat === 0 ? p : 48 - p);

/** ペンギン i を向き d（左・右・上・下）にすべらせたときの止まる位置 */
export function slide(B: readonly Cell[], P: readonly number[], i: number, d: number): number {
  let p = P[i]!;
  for (;;) {
    const q = NB[p]![d]!;
    if (q < 0 || B[q] === 1 || P.includes(q)) return p;
    p = q;
  }
}
/** 動かせる手の一覧。休みのペンギンを除く。順番はペンギン番号・左右上下 */
export function moves(B: readonly Cell[], P: readonly number[], s: Side, L: Rest): Move[] {
  const out: Move[] = [];
  for (let i = s * 3; i < s * 3 + 3; i++) {
    if (i === L[s]) continue;
    for (let d = 0; d < 4; d++) {
      const t = slide(B, P, i, d);
      if (t !== P[i]) out.push([i, t]);
    }
  }
  return out;
}
export const legal = (st: State): Move[] => (st.over ? [] : moves(st.B, st.P, st.turn, st.L));

/** 同じ形かどうか：手番・赤と青それぞれの位置の組・休みのペンギンの位置。同じ色のペンギンは区別しない */
export function positionKey({ P, L, turn }: Pick<State, 'P' | 'L' | 'turn'>): string {
  const set = (a: number) => P.slice(a, a + 3).sort((x, y) => x - y).join(',');
  const rest = (i: number) => (i >= 0 ? P[i]! : -1);
  return [turn, set(0), set(3), rest(L[0]), rest(L[1])].join('|');
}
function finish(st: State, winner: Side | null, reason: Reason): void {
  st.over = true;
  st.winner = winner;
  st.reason = reason;
}
/** 番のはじめの判定：動かせる手がなければ、その番の側の負け */
function startTurn(st: State): void {
  if (!moves(st.B, st.P, st.turn, st.L).length) finish(st, other(st.turn), 'nomove');
}
export function move(st: State, [i, t]: Move): void {
  if (!legal(st).some((m) => m[0] === i && m[1] === t)) throw new Error(`動かせない手：${i},${t}`);
  const s = st.turn;
  st.P[i] = t;
  st.L[s] = i;
  st.log.push([i, t]);
  st.ply++;
  st.turn = other(s);
  if (st.B[t] === 2) return finish(st, s, 'fish');
  const k = positionKey(st);
  const times = (st.hist.get(k) ?? 0) + 1;
  st.hist.set(k, times);
  if (times >= 3) return finish(st, null, 'repeat');
  if (st.ply >= config.maxPly) return finish(st, null, 'maxply');
  startTurn(st);
}

// ---------- 読み（盤の検査と CPU で使う） ----------
export type Counter = { n: number; deadline: number };
export class Timeout extends Error {}
/** ペンギン i を動かしたあとの休み */
export const restAfter = (L: Rest, s: Side, i: number): Rest => (s ? [L[0], i] : [i, L[1]]);

/** アルファベータ法。d：あと何手読むか、k：何手目か。勝ち負けが読めなければ 0 */
export function ab(B: readonly Cell[], P: number[], s: Side, L: Rest, d: number, a: number, b: number, k: number, ctr: Counter): number {
  if ((++ctr.n & 1023) === 0 && Date.now() > ctr.deadline) throw new Timeout();
  const ms = moves(B, P, s, L);
  if (!ms.length) return k - W;
  for (const m of ms) if (B[m[1]] === 2) return W - 1 - k;
  if (d < 1) return 0;
  let best = -INF;
  for (const [i, t] of ms) {
    const from = P[i]!;
    P[i] = t;
    const v = -ab(B, P, other(s), restAfter(L, s, i), d - 1, -b, -a, k + 1, ctr);
    P[i] = from;
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= b) break;
  }
  return best;
}

// ---------- 盤づくり（P4・P6） ----------
export function shuffled<T>(rnd: Rng, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
/** 最初の形から depth 手以内にどちらかが必ず勝てるか */
export function forced(B: readonly Cell[], depth: number = config.forcedDepth): boolean {
  for (let d = 1; d <= depth; d++) if (Math.abs(ab(B, [...START], 0, [-1, -1], d, -INF, INF, 0, { n: 0, deadline: Infinity })) > DECIDED) return true;
  return false;
}
/** 岩8個・魚3匹、真ん中は魚、180度回すと同じ。すぐ必ず勝てる盤は作り直す */
export function makeBoard(rnd: Rng): [board: Cell[], tries: number] {
  const free = Array.from({ length: 17 }, (_, i) => i + 7); // 奥の段を除いた上半分
  for (let tries = 1; ; tries++) {
    const c = shuffled(rnd, free);
    const half = Array<Cell>(24).fill(0);
    for (const p of c.slice(0, 4)) half[p] = 1;
    half[c[4]!] = 2;
    const B: Cell[] = [...half, 2, ...half.slice().reverse()];
    if (!forced(B)) return [B, tries];
  }
}
/** 盤のきまりどおりか */
export function validBoard(B: readonly number[]): boolean {
  const count = (x: number) => B.filter((y) => y === x).length;
  return B.length === 49 && B[24] === 2 && B.every((x, i) => x === B[48 - i]) && count(1) === config.rocks && count(2) === config.fish && B.slice(0, 7).every((x) => x === 0);
}

/** seatSide：席0 が先手なら 0。指定がなければ乱数（D5）。乱数を使う順番は sim と同じ */
export function newGame(seed: number, seatSide: Side | null = null): State {
  const rnd = mulberry32(seed);
  const seat = seatSide ?? (rnd() < 0.5 ? 0 : 1);
  const [B, tries] = makeBoard(rnd);
  return stateFrom({ B, P: [...START], seatSide: seat, tries, rnd });
}
/** 途中の形から始める（テストでも使う） */
export function stateFrom(p: Pick<State, 'B' | 'P' | 'rnd'> & Partial<State>): State {
  const st: State = { L: [-1, -1], turn: 0, ply: 0, seatSide: 0, tries: 0, ...p, hist: new Map(), over: false, winner: null, reason: null, log: [] };
  st.hist.set(positionKey(st), 1);
  startTurn(st);
  return st;
}
/** 1手もどすための写し */
export const cloneState = (st: State): State => ({ ...st, P: [...st.P], L: [...st.L], hist: new Map(st.hist), log: [...st.log] });
/** 動けなくて負けた側のペンギン（×を付ける）と、そのうち休みでない（ふさがれた）数 */
export function stuckPens(st: State): { pens: number[]; blocked: number } {
  if (st.reason !== 'nomove') return { pens: [], blocked: 0 };
  const pens = [0, 1, 2].map((k) => st.turn * 3 + k);
  return { pens, blocked: pens.filter((i) => i !== st.L[st.turn]).length };
}
