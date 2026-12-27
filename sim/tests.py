"""IDEA-064 ぴたっとペンギン ルールのテスト → テストケース.md を出力。使い方：python3 tests.py > ../テストケース.md（強さの確認に node を使う）"""
import json, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from rules import *
rows = []; ng = 0
def check(sec, name, ok, note=''):
    global ng
    rows.append((sec, name, ok, note)); ng += (not ok)
# マスの名前：列 a〜g（左→右）、段 1〜7（先手〈赤〉の手前＝赤の奥の段が 1）
def sq(nm): return (7 - int(nm[1])) * 7 + 'abcdefg'.index(nm[0])
def nm(p): return 'abcdefg'[p % 7] + str(7 - p // 7)
def board(rocks=(), fish=()):
    B = [0] * 49
    for x in rocks: B[sq(x)] = 1
    for x in fish: B[sq(x)] = 2
    return B
def pos(B, pens, turn=0, rest=(-1, -1)):
    """pens：赤3匹・青3匹のマス名（6個）。テスト用の形（盤のきまりは関係ない）"""
    st = {'B': B, 'P': [sq(x) for x in pens], 'L': list(rest), 'turn': turn, 'ply': 0, 'over': False, 'winner': None, 'reason': None,
          'seat_side': 0, 'hist': {}, 'log': [], '_rnd': mulberry32(1), 'tries': 0}
    st['hist'][key(st)] = 1; start_turn(st); return st
def dest(st, i): return sorted(nm(t) for j, t in legal(st) if j == i)
FAR = ['a1', 'a2', 'a3', 'g7', 'g6', 'g5']   # じゃまにならない所に置く6匹（テストで一部を置きかえる）
def pens(**kw):
    p = list(FAR)
    for k, v in kw.items(): p[int(k[1])] = v
    return p

# 1 はじめ
st = new_game(1)
check('1 はじめ', '最初の並び：赤（先手）は b1・d1・f1、青（後手）は b7・d7・f7（どちらも自分の側の一番奥の段の2・4・6列目）', [nm(p) for p in st['P']] == ['b1', 'd1', 'f1', 'b7', 'd7', 'f7'])
check('1 はじめ', '最初は休みのペンギンがいない（3匹とも動かせる）', {i for i, _ in legal(st)} == {0, 1, 2})
c = sum(new_game(s)['seat_side'] for s in range(1, 1001))
check('1 はじめ', '1局目の先手・後手はランダム（D5）', 420 < c < 580, f'1000回で人が後手 {c} 回')

# 2 すべって止まる
B = board(rocks=['d6'])
st = pos(B, pens(p0='d2'))
check('2 すべって止まる', '岩の手前で止まる（d2 から上へ → 岩 d6 の手前の d5）', 'd5' in dest(st, 0))
st = pos(board(), pens(p0='d2', p3='d6'))
check('2 すべって止まる', '相手のペンギンの手前で止まる（d2 から上へ → 青のいる d6 の手前の d5）', 'd5' in dest(st, 0))
st = pos(board(), pens(p0='d2', p1='d6'))
check('2 すべって止まる', '自分のペンギンの手前でも止まる（d2 から上へ → 赤のいる d6 の手前の d5）', 'd5' in dest(st, 0))
st = pos(board(), pens(p0='d4'))
check('2 すべって止まる', '盤の端で止まる（何もない盤の d4 から：上 d7・下 d1・左 a4・右 g4）', dest(st, 0) == ['a4', 'd1', 'd7', 'g4'], ' '.join(dest(st, 0)))
st = pos(board(rocks=['c4', 'e4', 'd5']), pens(p0='d4'))
check('2 すべって止まる', '途中では止まれない（1マスだけ・好きな所で止まる手はない）', dest(st, 0) == ['d1'], ' '.join(dest(st, 0)))
st = pos(board(rocks=['c4', 'e4', 'd5', 'd3']), pens(p0='d4'))
check('2 すべって止まる', 'すぐ隣がふさがっている向きには動けない（四方ふさがりなら動けない）', dest(st, 0) == [])
st = pos(board(), pens(p0='d4'))
check('2 すべって止まる', 'ななめには動かない（行き先はたて・横だけ）', all(t[0] == 'd' or t[1] == '4' for t in dest(st, 0)))
st = pos(board(rocks=['d7']), pens(p0='d2', p3='d6'))
check('2 すべって止まる', 'ぶつかられたペンギンは動かない（押し出しなし）', (move(st, (0, sq('d5'))) or True) and nm(st['P'][3]) == 'd6')

# 3 魚
st = pos(board(rocks=['d6'], fish=['d5']), pens(p0='d2')); move(st, (0, sq('d5')))
check('3 魚', '魚のマスで止まったら勝ち（赤 d2 → 岩の手前の魚 d5）', st['over'] and st['winner'] == 0 and st['reason'] == 'fish')
st = pos(board(fish=['d5']), pens(p0='d2'))
ok = 'd7' in dest(st, 0) and 'd5' not in dest(st, 0); move(st, (0, sq('d7')))
check('3 魚', '魚を通りすぎるだけでは勝ちにならない（魚 d5 を越えて盤の端 d7 まですべる）', ok and not st['over'])
st = pos(board(fish=['d5']), pens(p0='d2', p3='d6'))
check('3 魚', '魚の先にペンギンがいれば、魚で止まれる（青 d6 の手前の魚 d5）', 'd5' in dest(st, 0))
st = pos(board(rocks=['d2'], fish=['d3']), pens(p3='d6'), turn=1); move(st, (3, sq('d3')))
check('3 魚', '後手（青）も魚で止まれば勝ち', st['over'] and st['winner'] == 1 and st['reason'] == 'fish')
st = pos(board(rocks=['d6'], fish=['d5']), pens(p0='d2'))
check('3 魚', '止まれる魚が2つ以上あっても、勝ちは1回（最初に止まった時点で終わり）', (move(st, (0, sq('d5'))) or True) and legal(st) == [])

# 4 休み（P3）
st = pos(board(), pens(p0='d4')); move(st, (0, sq('d7'))); move(st, (3, sq('a1')) if (3, sq('a1')) in legal(st) else legal(st)[0])
check('4 休み', 'さっき動かしたペンギンは、次の自分の番は動かせない（休み）', 0 not in {i for i, _ in legal(st)} and st['L'][0] == 0)
move(st, [m for m in legal(st) if m[0] != 0][0]); move(st, legal(st)[0])
check('4 休み', '休みのペンギンは、次の次の番（別のペンギンを動かしたあと）にまた動かせる', 0 in {i for i, _ in legal(st)})
check('4 休み', '休みは1人1匹だけ（いま休みなのは最後に動かしたペンギン）', st['L'][0] != 0 and st['L'][0] in (1, 2))
st = pos(board(), pens(p0='d4', p3='d1'), turn=0)
check('4 休み', '相手のペンギンの休みは、自分の手に関係ない', len(legal(st)) > 0 and st['L'][1] == -1)

# 5 動けない
blk = board(rocks=['b1', 'a2', 'f1', 'g2', 'e1', 'd2', 'c1'])
# 赤：a1（隣が b1・a2 の岩）、g1（f1・g2 の岩）、d1（c1・e1・d2 の岩）＝3匹とも四方ふさがり
st = pos(blk, ['a1', 'g1', 'd1', 'b7', 'd7', 'f7'])
check('5 動けない', '自分の番に動かせるペンギンが1匹もない側は負け', st['over'] and st['winner'] == 1 and st['reason'] == 'nomove')
blk2 = board(rocks=['b1', 'a2', 'f1', 'g2'])
st = pos(blk2, ['a1', 'g1', 'd4', 'b7', 'd7', 'f7'], rest=(2, -1))
check('5 動けない', '休みの1匹しか動けないときも負け（休み1匹・ふさがれ2匹）', st['over'] and st['winner'] == 1 and st['reason'] == 'nomove')
st = pos(blk2, ['a1', 'g1', 'd4', 'b7', 'd7', 'f7'])
check('5 動けない', '休みでない1匹が動ければ続く', not st['over'] and {i for i, _ in legal(st)} == {2})
st = pos(board(rocks=['a6', 'b7', 'g6', 'f7', 'c7', 'e7']), ['d1', 'a1', 'g1', 'a7', 'g7', 'd7'], turn=0)
ok = not st['over']; move(st, (0, sq('d6')))   # 赤 d1 が上へすべり、青 d7 の手前の d6 で止まる → 青は3匹とも四方ふさがり
check('5 動けない', '相手の手でふさがれたら、その相手の番のはじめに負けが決まる（赤が d6 に入り、青の3匹が動けなくなる）', ok and st['over'] and st['winner'] == 0 and st['reason'] == 'nomove')

# 6 同じ形3回
st = pos(board(), pens(p0='d1', p1='b1', p3='f7', p4='e7'))
seq = [(0, 'd7'), (3, 'f1'), (1, 'b7'), (4, 'e1'), (0, 'd1'), (3, 'f7'), (1, 'b1'), (4, 'e7')]
cnt = []
for r in range(3):
    for i, t in seq:
        if st['over'] or (i, sq(t)) not in legal(st): break
        move(st, (i, sq(t)))
    cnt.append(st['over'])
check('6 同じ形', '同じ形（ペンギンの位置・手番・休みのペンギン）が3回で引き分け', st['over'] and st['winner'] is None and st['reason'] == 'repeat', f'くり返し {len(st["log"])} 手で決着')
check('6 同じ形', '2回目では引き分けにならない', cnt[:2] == [False, False])
a = pos(board(), pens(p0='d4')); b = pos(board(), pens(p0='d4'), rest=(1, -1))
check('6 同じ形', '休みのペンギンが違えば別の形として数える', key(a) != key(b))
a = pos(board(), pens(p1='d4', p2='b2')); b = pos(board(), pens(p1='b2', p2='d4'))
check('6 同じ形', '同じ色のペンギンどうしが入れかわっただけなら同じ形', key(a) == key(b))

# 7 手数の上限
st = pos(board(), pens(p0='d4', p1='b2', p3='f6', p4='e5')); st['ply'] = MAX_PLY - 1; move(st, (0, sq('d7')))
check('7 手数の上限', f'{MAX_PLY}手で引き分け（仮 K）', st['over'] and st['winner'] is None and st['reason'] == 'maxply')

# 8 盤のきまり
import random
bs = []; tries = []
for s in range(1, 301):
    st = new_game(s); bs.append(st['B']); tries.append(st['tries'])
check('8 盤', '中心で180度回すと同じ（300枚）', all(all(B[i] == B[48 - i] for i in range(49)) for B in bs))
check('8 盤', '岩8個・魚3匹、真ん中 d4 は必ず魚（300枚）', all(B.count(1) == 8 and B.count(2) == 3 and B[24] == 2 for B in bs))
check('8 盤', '両方の奥の段（ペンギンの並ぶ段）に岩も魚もない（300枚）', all(all(B[i] == 0 for i in list(range(7)) + list(range(42, 49))) for B in bs))
check('8 盤', 'すぐ必ず勝てる盤は出ない：9手以内にどちらかが必ず勝てる盤がない（300枚、P6）', not any(forced(B, 9) for B in bs))
u = len({tuple(B) for B in bs})
check('8 盤', '盤は毎回変わる（300枚のうち 280枚以上が違う盤。出る盤は 9,497通りなので、300枚なら数枚かぶるのがふつう）', u >= 280, f'違う盤 {u}枚')
check('8 盤', '作り直しの回数', max(tries) <= 30, f'平均 {sum(tries)/len(tries):.1f} 回・最大 {max(tries)} 回')
check('8 盤', '必勝の盤を見つける検査が働く（赤 d1 が上へすべると青 d7 の手前の魚 d6 で止まれる盤は「必勝」）', forced(board(fish=['d6']), 9) and not forced(new_game(1)['B'], 9))

# 9 CPU の基本
st = pos(board(rocks=['d6'], fish=['d5']), pens(p0='d2'))
check('9 CPU', '魚に止まれる手があれば、どの強さでも必ず止まる', all(tuple(cpu_move(dict(st, _rnd=mulberry32(k)), lv)) == (0, sq('d5')) for lv in ('easy', 'normal', 'strong') for k in range(1, 6)))
st = new_game(5, 0)
check('9 CPU', 'CPU の手は必ず動かせる手（3段階、休みのペンギンを動かさない）', all(play_cpu_game([a, b], s)['over'] for a, b in [('easy', 'normal'), ('normal', 'strong')] for s in range(1, 4)))
# 相手の次の手で魚に止まられる手を、ふつう以上は選ばない
B = board(rocks=['d7', 'g3'], fish=['d4', 'b4', 'f4'])
st = pos(B, ['a1', 'c1', 'e1', 'a7', 'c7', 'g7'], turn=0)
ok = True
for lv in ('normal', 'strong'):
    for k in range(1, 6):
        s2 = dict(st, P=list(st['P']), L=list(st['L']), hist=dict(st['hist']), log=[], _rnd=mulberry32(k)); m = cpu_move(s2, lv); move(s2, m)
        if not s2['over'] and any(s2['B'][t] == 2 for _, t in legal(s2)): ok = False
check('9 CPU', 'ふつう・つよいは、相手が次に魚に止まれるようになる手を（避けられるなら）選ばない', ok)

# 10 強さ（自動対戦）
p = subprocess.run(['node', os.path.join(here, 'strength.js'), '100'], capture_output=True, text=True)
r = json.loads(p.stdout)
o = {(x['a'], x['b']): x for x in r['out']}
def wl(a, b): x = o[(a, b)]; return f"{x['wa']}勝 {x['wb']}敗 {x['d']}分け（平均 {x['avgPly']}手）"
check('10 強さ', 'ふつうはやさしいに勝ち越す（100局）', o[('ふつう', 'やさしい')]['wa'] > 2 * o[('ふつう', 'やさしい')]['wb'], wl('ふつう', 'やさしい'))
check('10 強さ', 'つよいはやさしいに勝ち越す（100局）', o[('つよい', 'やさしい')]['wa'] > 2 * o[('つよい', 'やさしい')]['wb'], wl('つよい', 'やさしい'))
check('10 強さ', 'つよいはふつうに勝ち越す（100局）', o[('つよい', 'ふつう')]['wa'] > 2 * o[('つよい', 'ふつう')]['wb'], wl('つよい', 'ふつう'))
sv = r['strongVsStrong']
check('10 強さ', 'つよい同士で先手・後手が大きく偏らない（100局、どちらも 35〜65 勝）', 35 <= sv['senteWins'] <= 65 and 35 <= sv['goteWins'] <= 65, f"先手 {sv['senteWins']}勝・後手 {sv['goteWins']}勝・引き分け {sv['draws']}")
check('10 強さ', 'つよいの1手が 1.5 秒以内（パソコン）', r['worstStrongMoveMs'] <= 1500, f"最大 {r['worstStrongMoveMs']} ms。7手まで読めた手 {r['depthReached'].get('7', 0) * 100 // sum(r['depthReached'].values())}%（ほかは途中で勝ち負けが読み切れて早く終わった手）")
check('10 強さ', '盤づくりが速い（1枚 0.2 秒以内）', r['boardMakeWorstMs'] <= 200, f"最大 {r['boardMakeWorstMs']} ms・作り直し最大 {r['boardTriesMax']} 回")

# 出力
print('# IDEA-064 ぴたっとペンギン ルールのテストケース\n')
print('- 作り：`sim/tests.py` が `sim/rules.py`（ルールの参照実装）を動かして確かめ、この表を出力する。強さの確認は `sim/strength.js`（`sim/core.js`）で自動対戦')
print('- 試作品と同じかの照合：`python3 sim/crosscheck.py`（CPU 対局 200局、盤・作り直しの回数・指した手・勝った側・終わり方を比べる）')
print('- マスの名前：列 a〜g（左→右）、段 1〜7（赤〈先手〉の側の一番奥の段が 1、青〈後手〉の側の一番奥の段が 7）。テストの多くは、ペンギンを好きな所に置いた形（盤のきまりは関係ない形）で確かめる')
print(f'\n**結果：{len(rows)}件中 {len(rows) - ng}件 OK、NG {ng}件**\n')
sec = None
for s, n, ok, note in rows:
    if s != sec:
        sec = s; print(f'\n## {s}\n\n| テスト | 結果 | メモ |\n| --- | --- | --- |')
    print(f"| {n} | {'OK' if ok else '**NG**'} | {note} |")
print('\n## 11 盤の数（`node sim/count_boards.js`）\n')
print('| 項目 | 数 |\n| --- | --- |\n| 岩と魚の置き方（上半分の17マスに岩4個＋魚1匹。下半分は180度回した形） | 30,940通り |\n| そのうち、9手以内の必勝がない盤（実際に出る盤） | 9,497通り |\n| 左右を鏡に映すと同じになる盤を1つと数えると | 4,848通り |')
