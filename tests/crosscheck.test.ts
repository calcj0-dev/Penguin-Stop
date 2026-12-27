// 照合：sim/make_fixtures.py と同じ 200局を回し、sim/rules.py の答えと比べる
import { expect, it } from 'vitest';
import { playCpuGame, type Level } from '../src/core/cpu';
import cases from './fixtures/crosscheck-200.json';

it('照合 200局：盤・作り直しの回数・指した手・勝った側・終わり方・先手後手の食い違いが 0 件', { timeout: 60000 }, () => {
  expect(cases).toHaveLength(200);
  const bad = cases.filter((c) => {
    const st = playCpuGame(c.lv as (Level | 'strong7')[], c.seed);
    return JSON.stringify([st.B.join(''), st.tries, st.log, st.winner, st.reason, st.seatSide]) !== JSON.stringify([c.B, c.tries, c.log, c.winner, c.reason, c.seat]);
  });
  expect(bad.map((c) => c.seed)).toEqual([]);
});
