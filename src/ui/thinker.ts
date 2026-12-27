// CPU の手を求める。「つよい」は別スレッド（使えない環境ではその場で計算）
import { cpuMove, thinkFor, type Level, type WorkerReply, type WorkerRequest } from '../core/cpu';
import type { Move, State } from '../core/rules';

let worker: Worker | null | undefined;
let nextId = 0;
/** 「つよい」が1手に使った時間の最大（ミリ秒）・直前に読めた深さ・盤づくりの時間。スマホで測るため */
export const strongStats = { ms: 0, depth: 0, board: 0 };

export async function think(st: State, level: Level): Promise<Move> {
  if (level !== 'strong') return cpuMove(st, level).move;
  const { B, P, L, turn } = st;
  const req: WorkerRequest = { id: ++nextId, seed: Math.floor(Math.random() * 2 ** 31), B, P, L, turn };
  const note = (r: Omit<WorkerReply, 'id'>): Move => {
    strongStats.ms = Math.max(strongStats.ms, Math.round(r.ms));
    if (r.depth) strongStats.depth = r.depth;
    return r.move;
  };
  const local = (): Move => {
    const t = performance.now();
    return note({ ...thinkFor(req), ms: performance.now() - t });
  };
  try {
    if (worker === undefined) worker = new Worker(new URL('../core/cpu.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    worker = null;
  }
  const w = worker;
  if (!w) return local();
  return new Promise((resolve) => {
    const end = (m: Move) => {
      w.removeEventListener('message', onMsg);
      w.removeEventListener('error', onErr);
      resolve(m);
    };
    const onMsg = (e: MessageEvent<WorkerReply>) => {
      if (e.data.id === req.id) end(note(e.data));
    };
    const onErr = () => {
      worker = null;
      end(local());
    };
    w.addEventListener('message', onMsg);
    w.addEventListener('error', onErr);
    w.postMessage(req);
  });
}
