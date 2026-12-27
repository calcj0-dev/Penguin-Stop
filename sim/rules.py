"""IDEA-064 ぴたっとペンギン ルール・盤づくり・CPU の参照実装（正しさの基準）。sim/core.js と同じ動き。
盤は 7×7。マス番号 = 段×7 + 列（段0＝後手〈青〉の奥の段、段6＝先手〈赤〉の奥の段）。マス：0 氷、1 岩、2 魚。
ペンギン：番号 0〜2 が先手（赤）、3〜5 が後手（青）。手番 0＝先手、1＝後手。
"""
N = 7
NB = [[p - 1 if p % 7 else -1, p + 1 if p % 7 < 6 else -1, p - 7 if p > 6 else -1, p + 7 if p < 42 else -1] for p in range(49)]   # 左・右・上・下
START = [43, 45, 47, 1, 3, 5]   # 先手（赤）は段6の2・4・6列目、後手（青）は段0の2・4・6列目（どちらも自分の側の奥の段）
MAX_PLY = 200   # 安全のための上限（仮 K）
W = 1000

def mulberry32(a):
    a &= 0xffffffff
    def rnd():
        nonlocal a
        a = (a + 0x6D2B79F5) & 0xffffffff
        t = a
        t = ((t ^ (t >> 15)) * (1 | t)) & 0xffffffff
        t = (t + (((t ^ (t >> 7)) * (61 | t)) & 0xffffffff) ^ t) & 0xffffffff
        return ((t ^ (t >> 14)) & 0xffffffff) / 4294967296
    return rnd

def shuffled(rnd, xs):
    xs = list(xs)
    for i in range(len(xs) - 1, 0, -1):
        j = int(rnd() * (i + 1)); xs[i], xs[j] = xs[j], xs[i]
    return xs

# ---------- ルール ----------
def slide(B, P, i, d):
    p = P[i]
    while True:
        q = NB[p][d]
        if q < 0 or B[q] == 1 or q in P: return p
        p = q

def moves(B, P, s, L):
    """動かせる手 (ペンギン番号, 行き先)。休みのペンギン（L[s]）は動かせない。順番はペンギン番号・左右上下"""
    out = []
    for i in range(s * 3, s * 3 + 3):
        if i == L[s]: continue
        for d in range(4):
            t = slide(B, P, i, d)
            if t != P[i]: out.append((i, t))
    return out

def key(st):
    P, L = st['P'], st['L']
    return (st['turn'], tuple(sorted(P[:3])), tuple(sorted(P[3:])), P[L[0]] if L[0] >= 0 else -1, P[L[1]] if L[1] >= 0 else -1)

def finish(st, w, r): st['over'] = True; st['winner'] = w; st['reason'] = r

def start_turn(st):
    if not moves(st['B'], st['P'], st['turn'], st['L']): finish(st, 1 - st['turn'], 'nomove')

def legal(st): return [] if st['over'] else moves(st['B'], st['P'], st['turn'], st['L'])

def move(st, m):
    assert not st['over'] and tuple(m) in legal(st), m
    i, t = m; s = st['turn']
    st['P'][i] = t; st['L'][s] = i; st['log'].append((i, t)); st['ply'] += 1; st['turn'] = 1 - s
    if st['B'][t] == 2: return finish(st, s, 'fish')
    k = key(st); st['hist'][k] = st['hist'].get(k, 0) + 1
    if st['hist'][k] >= 3: return finish(st, None, 'repeat')
    if st['ply'] >= MAX_PLY: return finish(st, None, 'maxply')
    start_turn(st)

# ---------- 読み（CPU と盤の検査で使う） ----------
def ab(B, P, s, L, d, a, b, k, ctr):
    ctr[0] += 1
    ms = moves(B, P, s, L)
    if not ms: return k - W
    for i, t in ms:
        if B[t] == 2: return W - 1 - k
    if d < 1: return 0
    best = -9999
    for i, t in ms:
        q = P[i]; P[i] = t
        L2 = [L[0], i] if s else [i, L[1]]
        v = -ab(B, P, 1 - s, L2, d - 1, -b, -a, k + 1, ctr)
        P[i] = q
        if v > best: best = v
        if v > a: a = v
        if a >= b: break
    return best

def forced(B, depth=9):
    """最初の形から depth 手以内にどちらかが必ず勝てるか（P6）"""
    for d in range(1, depth + 1):
        v = ab(B, list(START), 0, [-1, -1], d, -9999, 9999, 0, [0])
        if abs(v) > 800: return True
    return False

def make_board(rnd, depth=9):
    """岩8個・魚3匹（真ん中＋点対称の2匹）。中心で180度回すと同じ。必勝の盤は作り直す（P6）。作り直した回数も返す"""
    tries = 0
    while True:
        tries += 1
        c = shuffled(rnd, range(7, 24))
        h = [0] * 24
        for p in c[:4]: h[p] = 1
        h[c[4]] = 2
        B = h + [2] + h[::-1]
        if not forced(B, depth): return B, tries

def valid_board(B):
    """盤のきまり：49マス、中心で180度回すと同じ、岩8個・魚3匹、真ん中は魚、両方の奥の段に岩も魚もない"""
    return (len(B) == 49 and all(B[i] == B[48 - i] for i in range(49)) and B.count(1) == 8 and B.count(2) == 3 and B[24] == 2
            and all(B[i] == 0 for i in list(range(7)) + list(range(42, 49))))

def new_game(seed, seat_side=None, board=None):
    """seat_side：人（席0）が先手なら 0。指定がなければ乱数（D5）。board を渡せばその盤（テスト用）"""
    rnd = mulberry32(seed)
    if seat_side is None: seat_side = 0 if rnd() < 0.5 else 1
    B, tries = (list(board), 0) if board is not None else make_board(rnd)
    st = {'B': B, 'P': list(START), 'L': [-1, -1], 'turn': 0, 'ply': 0, 'over': False, 'winner': None, 'reason': None,
          'seat_side': seat_side, 'hist': {}, 'log': [], '_rnd': rnd, 'tries': tries}
    st['hist'][key(st)] = 1; start_turn(st)
    return st

# ---------- CPU（D4） ----------
def pick(st, depth, ms):
    B, P, s, L = st['B'], list(st['P']), st['turn'], st['L']
    ms = shuffled(st['_rnd'], ms)
    best, bm = -9999, ms[0]
    for i, t in ms:
        q = P[i]; P[i] = t
        L2 = [L[0], i] if s else [i, L[1]]
        v = -ab(st['B'], P, 1 - s, L2, depth - 1, -9999, -best, 1, [0])
        P[i] = q
        if v > best: best, bm = v, (i, t)
    return bm

def cpu_move(st, level):
    ms = legal(st); rnd = st['_rnd']
    wins = [m for m in ms if st['B'][m[1]] == 2]
    if wins: return wins[0]
    if level == 'easy':
        if rnd() < 1 / 3: return ms[int(rnd() * len(ms))]
        return pick(st, 1, ms)
    if level == 'normal': return pick(st, 3, ms)
    return pick(st, 7, ms)   # つよい（時間の区切りなし。本番は 1.5 秒で区切る）

def play_cpu_game(levels, seed, seat_side=None, board=None):
    st = new_game(seed, seat_side, board)
    while not st['over']:
        seat = 0 if st['turn'] == st['seat_side'] else 1
        move(st, cpu_move(st, levels[seat]))
    return st
