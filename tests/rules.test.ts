// ルールのテスト：設計の「テストケース.md」1〜9章（sim/tests.py）と同じもの。8章は boards、先手・後手のランダムは seat のテスト（同時に走らせるため分けた）
import { describe, expect, it } from 'vitest';
import { cpuMove, playCpuGame, type Level } from '../src/core/cpu';
import { mulberry32 } from '../src/core/rng';
import { cloneState, legal, move, newGame, positionKey, squareName, squareOf as sq, stateFrom, stuckPens, viewOf, type Cell, type Rest, type Side, type State } from '../src/core/rules';

const board = (rocks = '', fish = ''): Cell[] => {
  const B = Array<Cell>(49).fill(0);
  for (const x of rocks.split(' ').filter(Boolean)) B[sq(x)] = 1;
  for (const x of fish.split(' ').filter(Boolean)) B[sq(x)] = 2;
  return B;
};
/** 赤3匹・青3匹の場所から形を作る（盤のきまりは関係ない） */
const at = (B: Cell[], pens: string, o: { turn?: Side; L?: Rest; ply?: number } = {}): State => stateFrom({ B, P: pens.split(' ').map(sq), rnd: mulberry32(1), ...o });
/** じゃまにならない所に置いた6匹の一部を置きかえる */
const pos = (B: Cell[], put: Record<number, string>, o = {}) => at(B, ['a1', 'a2', 'a3', 'g7', 'g6', 'g5'].map((x, i) => put[i] ?? x).join(' '), o);
const dest = (st: State, i: number) => legal(st).filter((m) => m[0] === i).map((m) => squareName(m[1])).sort();
const go = (st: State, i: number, to: string) => move(st, [i, sq(to)]);
const end = (st: State) => [st.over, st.winner, st.reason];
const movable = (st: State) => [...new Set(legal(st).map((m) => m[0]))];

describe('1 はじめ', () => {
  it('並び：赤は b1・d1・f1、青は b7・d7・f7', () => expect(newGame(1).P.map(squareName)).toEqual(['b1', 'd1', 'f1', 'b7', 'd7', 'f7']));
  it('最初は休みのペンギンがいない', () => expect(movable(newGame(1))).toEqual([0, 1, 2]));
});

describe('2 すべって止まる', () => {
  it('岩の手前で止まる', () => expect(dest(pos(board('d6'), { 0: 'd2' }), 0)).toContain('d5'));
  it('相手のペンギンの手前で止まる', () => expect(dest(pos(board(), { 0: 'd2', 3: 'd6' }), 0)).toContain('d5'));
  it('自分のペンギンの手前でも止まる', () => expect(dest(pos(board(), { 0: 'd2', 1: 'd6' }), 0)).toContain('d5'));
  it('盤の端で止まる・ななめには動かない', () => expect(dest(pos(board(), { 0: 'd4' }), 0)).toEqual(['a4', 'd1', 'd7', 'g4']));
  it('途中では止まれない', () => {
    const st = pos(board('c4 e4 d5'), { 0: 'd4' });
    expect(dest(st, 0)).toEqual(['d1']);
    expect(() => go(st, 0, 'd3')).toThrow();
  });
  it('四方ふさがりなら動けない', () => expect(dest(pos(board('c4 e4 d5 d3'), { 0: 'd4' }), 0)).toEqual([]));
  it('ぶつかられたペンギンは動かない', () => {
    const st = pos(board('d7'), { 0: 'd2', 3: 'd6' });
    go(st, 0, 'd5');
    expect(squareName(st.P[3]!)).toBe('d6');
  });
});

describe('3 魚', () => {
  it('魚のマスで止まったら勝ち。そこで終わり', () => {
    const st = pos(board('d6', 'd5'), { 0: 'd2' });
    go(st, 0, 'd5');
    expect(end(st)).toEqual([true, 0, 'fish']);
    expect(legal(st)).toEqual([]);
  });
  it('魚を通りすぎるだけでは勝ちにならない', () => {
    const st = pos(board('', 'd5'), { 0: 'd2' });
    expect(dest(st, 0)).not.toContain('d5');
    go(st, 0, 'd7');
    expect(st.over).toBe(false);
  });
  it('魚の先にペンギンがいれば、魚で止まれる', () => expect(dest(pos(board('', 'd5'), { 0: 'd2', 3: 'd6' }), 0)).toContain('d5'));
  it('青も魚で止まれば勝ち', () => {
    const st = pos(board('d2', 'd3'), { 3: 'd6' }, { turn: 1 });
    go(st, 3, 'd3');
    expect(end(st)).toEqual([true, 1, 'fish']);
  });
});

describe('4 休み', () => {
  it('次の自分の番は休み、次の次の番からまた動ける。休みは1人1匹', () => {
    const st = pos(board(), { 0: 'd4' });
    go(st, 0, 'd7');
    move(st, legal(st)[0]!);
    expect(st.L[0]).toBe(0);
    expect(movable(st)).not.toContain(0);
    move(st, legal(st)[0]!);
    move(st, legal(st)[0]!);
    expect(movable(st)).toContain(0);
    expect([1, 2]).toContain(st.L[0]);
  });
  it('相手のペンギンの休みは、自分の手に関係ない', () => expect(legal(pos(board(), { 0: 'd4' }, { L: [-1, 3] }))).toEqual(legal(pos(board(), { 0: 'd4' }))));
});

describe('5 動けない', () => {
  it('1匹も動かせない側は負け', () => expect(end(at(board('b1 a2 f1 g2 e1 d2 c1'), 'a1 g1 d1 b7 d7 f7'))).toEqual([true, 1, 'nomove']));
  it('休みの1匹しか動けないときも負け（休み1匹・ふさがれ2匹）', () => {
    const st = at(board('b1 a2 f1 g2'), 'a1 g1 d4 b7 d7 f7', { L: [2, -1] });
    expect(end(st)).toEqual([true, 1, 'nomove']);
    expect(stuckPens(st)).toEqual({ pens: [0, 1, 2], blocked: 2 });
  });
  it('休みでない1匹が動ければ続く', () => {
    const st = at(board('b1 a2 f1 g2'), 'a1 g1 d4 b7 d7 f7');
    expect([st.over, movable(st)]).toEqual([false, [2]]);
    expect(stuckPens(st).pens).toEqual([]);
  });
  it('相手の手でふさがれたら、番のはじめに負けが決まる', () => {
    const st = at(board('a6 b7 g6 f7 c7 e7'), 'd1 a1 g1 a7 g7 d7');
    expect(st.over).toBe(false);
    go(st, 0, 'd6');
    expect(end(st)).toEqual([true, 0, 'nomove']);
    expect(stuckPens(st).pens).toEqual([3, 4, 5]);
  });
});

describe('6 同じ形・7 手数の上限', () => {
  it('3回で引き分け、2回目では続く', () => {
    const st = pos(board(), { 0: 'd1', 1: 'b1', 3: 'f7', 4: 'e7' });
    const seq = [[0, 'd7'], [3, 'f1'], [1, 'b7'], [4, 'e1'], [0, 'd1'], [3, 'f7'], [1, 'b1'], [4, 'e7']] as const;
    for (let n = 0; !st.over && n < 30; n++) {
      const [i, to] = seq[n % 8]!;
      go(st, i, to);
    }
    expect([st.ply, ...end(st)]).toEqual([18, true, null, 'repeat']); // 参照実装も18手
  });
  it('休みのペンギンが違えば別の形', () => expect(positionKey(pos(board(), { 0: 'd4' }))).not.toBe(positionKey(pos(board(), { 0: 'd4' }, { L: [1, -1] }))));
  it('同じ色どうしが入れかわっただけなら同じ形', () => expect(positionKey(pos(board(), { 1: 'd4', 2: 'b2' }))).toBe(positionKey(pos(board(), { 1: 'b2', 2: 'd4' }))));
  it('200手で引き分け', () => {
    const st = pos(board(), { 0: 'd4', 1: 'b2', 3: 'f6', 4: 'e5' }, { ply: 199 });
    go(st, 0, 'd7');
    expect(end(st)).toEqual([true, null, 'maxply']);
  });
});

describe('9 CPU', () => {
  it('魚に止まれる手があれば、どの強さでも必ず止まる', () => {
    for (const lv of ['easy', 'normal', 'strong'] as const) for (let k = 1; k < 6; k++) expect(cpuMove({ ...pos(board('d6', 'd5'), { 0: 'd2' }), rnd: mulberry32(k) }, lv).move).toEqual([0, sq('d5')]);
  });
  it('必ず動かせる手を選ぶ（最後まで進む）', () => {
    for (const lv of [['easy', 'normal'], ['normal', 'strong']] as Level[][]) for (let s = 1; s < 4; s++) expect(playCpuGame(lv, s).over).toBe(true);
  });
  it('ふつう・つよいは、相手が次に魚に止まれるようになる手を選ばない', () => {
    const st = at(board('d7 g3', 'd4 b4 f4'), 'a1 c1 e1 a7 c7 g7');
    for (const lv of ['normal', 'strong'] as const)
      for (let k = 1; k < 6; k++) {
        const s = { ...cloneState(st), rnd: mulberry32(k) };
        move(s, cpuMove(s, lv).move);
        expect(legal(s).some((m) => s.B[m[1]] === 2)).toBe(false);
      }
  });
});

describe('画面で使うもの', () => {
  it('自分の側が下（後手なら180度回る）', () => expect([viewOf(sq('b1'), 0), viewOf(sq('b7'), 1)]).toEqual([43, 47]));
  it('写しを動かしても、もとの形は変わらない（1手もどす）', () => {
    const st = newGame(5, 0);
    const before = JSON.stringify([st, [...st.hist]]);
    const c = cloneState(st);
    for (let i = 0; i < 4; i++) move(c, legal(c)[0]!);
    expect(JSON.stringify([st, [...st.hist]])).toBe(before);
  });
});
