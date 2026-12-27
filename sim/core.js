// IDEA-064 ぴたっとペンギン ルール・盤づくり・CPU（sim/rules.py と同じ動き。本番は src/core/*.ts）
// 盤 7×7、マス = 段×7+列（段0＝後手〈青〉の奥の段、段6＝先手〈赤〉の奥の段）。マス 0氷 1岩 2魚。ペンギン 0〜2 先手（赤）、3〜5 後手（青）
const Rules = (() => {
  const NB = [...Array(49)].map((_, p) => [p % 7 ? p - 1 : -1, p % 7 < 6 ? p + 1 : -1, p > 6 ? p - 7 : -1, p < 42 ? p + 7 : -1]);   // 左・右・上・下
  const START = [43, 45, 47, 1, 3, 5], MAX_PLY = 200, W = 1000;
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffled(rnd, xs) { xs = Array.from(xs); for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; }
  function slide(B, P, i, d) { let p = P[i]; for (;;) { const q = NB[p][d]; if (q < 0 || B[q] === 1 || P.includes(q)) return p; p = q; } }
  function moves(B, P, s, L) { const o = []; for (let i = s * 3; i < s * 3 + 3; i++) { if (i === L[s]) continue; for (let d = 0; d < 4; d++) { const t = slide(B, P, i, d); if (t !== P[i]) o.push([i, t]); } } return o; }
  const key = st => { const P = st.P, L = st.L; return [st.turn, P.slice(0, 3).sort((a, b) => a - b).join(','), P.slice(3).sort((a, b) => a - b).join(','), L[0] >= 0 ? P[L[0]] : -1, L[1] >= 0 ? P[L[1]] : -1].join('|'); };
  function finish(st, w, r) { st.over = true; st.winner = w; st.reason = r; }
  function startTurn(st) { if (!moves(st.B, st.P, st.turn, st.L).length) finish(st, 1 - st.turn, 'nomove'); }
  const legal = st => st.over ? [] : moves(st.B, st.P, st.turn, st.L);
  function move(st, m) {
    const [i, t] = m; if (st.over || !legal(st).some(x => x[0] === i && x[1] === t)) throw Error('illegal ' + m);
    const s = st.turn; st.P[i] = t; st.L[s] = i; st.log.push([i, t]); st.ply++; st.turn = 1 - s;
    if (st.B[t] === 2) return finish(st, s, 'fish');
    const k = key(st), n = (st.hist.get(k) || 0) + 1; st.hist.set(k, n);
    if (n >= 3) return finish(st, null, 'repeat');
    if (st.ply >= MAX_PLY) return finish(st, null, 'maxply');
    startTurn(st);
  }
  const TIMEOUT = {};
  function ab(B, P, s, L, d, a, b, k, ctr) {
    ctr.n++; if (ctr.deadline && (ctr.n & 1023) === 0 && Date.now() > ctr.deadline) throw TIMEOUT;
    const ms = moves(B, P, s, L); if (!ms.length) return k - W;
    for (const [, t] of ms) if (B[t] === 2) return W - 1 - k;
    if (d < 1) return 0;
    let best = -9999;
    for (const [i, t] of ms) { const q = P[i]; P[i] = t; const L2 = s ? [L[0], i] : [i, L[1]]; const v = -ab(B, P, 1 - s, L2, d - 1, -b, -a, k + 1, ctr); P[i] = q; if (v > best) best = v; if (v > a) a = v; if (a >= b) break; }
    return best;
  }
  function forced(B, depth = 9) { for (let d = 1; d <= depth; d++) { const v = ab(B, START.slice(), 0, [-1, -1], d, -9999, 9999, 0, { n: 0 }); if (Math.abs(v) > 800) return true; } return false; }
  function makeBoard(rnd, depth = 9) {
    let tries = 0;
    for (;;) { tries++; const c = shuffled(rnd, [...Array(17).keys()].map(x => x + 7)); const h = Array(24).fill(0); for (const p of c.slice(0, 4)) h[p] = 1; h[c[4]] = 2;
      const B = [...h, 2, ...h.slice().reverse()]; if (!forced(B, depth)) return [B, tries]; }
  }
  function validBoard(B) {
    if (B.length !== 49 || B[24] !== 2) return false; for (let i = 0; i < 49; i++) if (B[i] !== B[48 - i]) return false;
    if (B.filter(x => x === 1).length !== 8 || B.filter(x => x === 2).length !== 3) return false;
    for (let i = 0; i < 7; i++) if (B[i] || B[42 + i]) return false; return true;
  }
  function newGame(seed, seatSide = null, board = null) {
    const rnd = mulberry32(seed); if (seatSide === null) seatSide = rnd() < 0.5 ? 0 : 1;
    const [B, tries] = board ? [board.slice(), 0] : makeBoard(rnd);
    const st = { B, P: START.slice(), L: [-1, -1], turn: 0, ply: 0, over: false, winner: null, reason: null, seatSide, hist: new Map(), log: [], _rnd: rnd, tries };
    st.hist.set(key(st), 1); startTurn(st); return st;
  }
  function searchRoot(st, ms, depth, ctr) {
    const P = st.P.slice(), s = st.turn, L = st.L; let best = -9999, bm = ms[0];
    for (const [i, t] of ms) { const q = P[i]; P[i] = t; const L2 = s ? [L[0], i] : [i, L[1]]; const v = -ab(st.B, P, 1 - s, L2, depth - 1, -9999, -best, 1, ctr); P[i] = q; if (v > best) { best = v; bm = [i, t]; } }
    return [bm, best];
  }
  const pick = (st, depth, ms) => searchRoot(st, shuffled(st._rnd, ms), depth, { n: 0 })[0];
  function pickTimed(st, maxDepth, ms, limitMs) {   // つよい：1手ずつ深くし、時間が来たら読み終えた深さの手（D4）
    ms = shuffled(st._rnd, ms); const ctr = { n: 0, deadline: Date.now() + limitMs }; let bm = ms[0], depth = 0;
    for (let d = 1; d <= maxDepth; d++) { try { const [m, v] = searchRoot(st, ms, d, ctr); bm = m; depth = d; if (Math.abs(v) > 800) break; } catch (e) { if (e !== TIMEOUT) throw e; break; } }
    st.lastSearch = { depth, nodes: ctr.n }; return bm;
  }
  function cpuMove(st, level, limitMs = 1500) {
    const ms = legal(st), rnd = st._rnd; const wins = ms.filter(m => st.B[m[1]] === 2); if (wins.length) return wins[0];
    if (level === 'easy') { if (rnd() < 1 / 3) return ms[Math.floor(rnd() * ms.length)]; return pick(st, 1, ms); }
    if (level === 'normal') return pick(st, 3, ms);
    if (level === 'strong7') return pick(st, 7, ms);   // テスト用：時間の区切りなし
    return pickTimed(st, 7, ms, limitMs);
  }
  function playCpuGame(levels, seed, seatSide = null, board = null) {
    const st = newGame(seed, seatSide, board);
    while (!st.over) { const seat = st.turn === st.seatSide ? 0 : 1; move(st, cpuMove(st, levels[seat])); }
    return st;
  }
  return { NB, START, MAX_PLY, mulberry32, moves, legal, move, newGame, makeBoard, validBoard, forced, cpuMove, playCpuGame };
})();
if (typeof module !== 'undefined') module.exports = Rules;
