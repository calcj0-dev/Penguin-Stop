// 盤のきまり（テストケース.md 8章）
import { describe, expect, it } from 'vitest';
import { forced, newGame, squareOf, validBoard, type Cell } from '../../src/core/rules';

describe('8 盤（300枚）', () => {
  const games = Array.from({ length: 300 }, (_, i) => newGame(i + 1));
  it('180度回すと同じ・岩8・魚3・真ん中は魚・奥の段は空き', () => expect(games.every((g) => validBoard(g.B))).toBe(true));
  it('9手以内に必ず勝てる盤が出ない', { timeout: 60000 }, () => expect(games.some((g) => forced(g.B))).toBe(false));
  it('毎回変わる・作り直しの回数（参照実装と同じ）', () => {
    expect(new Set(games.map((g) => g.B.join(''))).size).toBe(295);
    expect(Math.max(...games.map((g) => g.tries))).toBe(14);
  });
  it('必勝の盤・きまりに合わない盤を見つける', () => {
    const fishAt = (name: string) => Array.from({ length: 49 }, (_, p): Cell => (p === squareOf(name) ? 2 : 0));
    expect(forced(fishAt('d6'))).toBe(true);
    expect(validBoard(fishAt('d4'))).toBe(false);
    expect(validBoard(games[0]!.B.map((x, i) => (i === 24 ? 0 : x)))).toBe(false);
  });
});
