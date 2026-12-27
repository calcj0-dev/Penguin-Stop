// 「つよい」の計算を別スレッドで動かす（考え中も画面を止めない）
import { thinkFor, type WorkerReply, type WorkerRequest } from './cpu.ts';

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const t = performance.now();
  const r = thinkFor(e.data);
  (self as unknown as { postMessage(m: WorkerReply): void }).postMessage({ ...r, ms: performance.now() - t });
};
