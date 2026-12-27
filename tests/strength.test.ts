// 自動対戦：sim/strength.js（参照実装の JS 版）と同じ種・順番で、同じ数字になるか（テストケース.md 10章）
import { describe, expect, it } from 'vitest';
import { cpuMove, playCpuGame, type Level } from '../src/core/cpu';
import { move, newGame, type Side } from '../src/core/rules';

const LONG = 60000; // 考える時間は 1分にのばす（時間で区切られると、毎回同じ数字にならないため）
describe('強さ（100局ずつ）', () => {
  it.each([['normal', 'easy', [79, 14, 7]], ['strong', 'easy', [95, 2, 3]], ['strong', 'normal', [92, 4, 4]]] as [Level, Level, number[]][])('%s 対 %s', { timeout: 60000 }, (a, b, want) => {
    const got = [0, 0, 0];
    for (let i = 0; i < 100; i++) {
      const st = playCpuGame([a, b], 700 + i, (i % 2) as Side, LONG);
      got[st.winner === null ? 2 : st.winner === st.seatSide ? 0 : 1]!++;
    }
    expect(got).toEqual(want);
  });
  it('つよい同士で先手・後手が大きく偏らない', { timeout: 60000 }, () => {
    const got = [0, 0, 0];
    for (let i = 0; i < 100; i++) got[playCpuGame(['strong', 'strong'], 900 + i, 0, LONG).winner ?? 2]!++;
    expect(got).toEqual([53, 41, 6]);
  });
});
describe('時間', () => {
  it('つよいの1手が 1.5 秒以内', () => {
    const st = newGame(3, 0);
    while (!st.over) {
      const t = Date.now();
      const { move: m } = cpuMove(st, 'strong');
      expect(Date.now() - t).toBeLessThan(1500);
      move(st, m);
    }
  });
  it('時間が来たら、読み終えた深さの手を返す', () => {
    const r = cpuMove(newGame(3, 0), 'strong', -1);
    expect(r.depth).toBeLessThan(7);
    expect(r.move).toHaveLength(2);
  });
});
