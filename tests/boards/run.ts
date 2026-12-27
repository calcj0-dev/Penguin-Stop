// 1局目の先手・後手はランダム（D5）。参照実装と同じ数になるか。1000局を4つに分けて同時に走らせる（合計 496）
import { expect, it } from 'vitest';
import { newGame } from '../../src/core/rules';

export const seats = (from: number, to: number, want: number) =>
  it(`種 ${from}〜${to}：人が後手 ${want}回`, { timeout: 60000 }, () => {
    let c = 0;
    for (let s = from; s <= to; s++) c += newGame(s).seatSide;
    expect(c).toBe(want);
  });
