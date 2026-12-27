// 強さと時間の確認：CPU どうしの自動対戦と、盤づくりの時間。使い方：node strength.js [局数]
const R = require('./core.js'); const N = +process.argv[2] || 100;
const J = { easy: 'やさしい', normal: 'ふつう', strong: 'つよい' };
const out = []; let worst = 0, boardWorst = 0, triesMax = 0; const depths = {}, reasons = {};
for (const [a, b] of [['normal', 'easy'], ['strong', 'easy'], ['strong', 'normal']]) {
  let wa = 0, wb = 0, d = 0, plies = 0;
  for (let i = 0; i < N; i++) {
    let t0 = Date.now(); const st = R.newGame(700 + i, i % 2); boardWorst = Math.max(boardWorst, Date.now() - t0); triesMax = Math.max(triesMax, st.tries);
    const lv = [a, b];
    while (!st.over) { const seat = st.turn === st.seatSide ? 0 : 1; const t = Date.now(); const m = R.cpuMove(st, lv[seat]); const ms = Date.now() - t;
      if (lv[seat] === 'strong') { worst = Math.max(worst, ms); const k = st.lastSearch ? st.lastSearch.depth : 'k'; depths[k] = (depths[k] || 0) + 1; st.lastSearch = null; }
      R.move(st, m); }
    reasons[st.reason] = (reasons[st.reason] || 0) + 1; plies += st.ply; if (st.winner === null) d++; else if (st.winner === st.seatSide) wa++; else wb++;
  }
  out.push({ a: J[a], b: J[b], wa, wb, d, avgPly: +(plies / N).toFixed(1) });
}
let s0 = 0, s1 = 0, dr = 0; for (let i = 0; i < N; i++) { const st = R.playCpuGame(['strong', 'strong'], 900 + i, 0); if (st.winner === 0) s0++; else if (st.winner === 1) s1++; else dr++; }
console.log(JSON.stringify({ N, out, strongVsStrong: { senteWins: s0, goteWins: s1, draws: dr }, reasons, worstStrongMoveMs: worst, depthReached: depths, boardMakeWorstMs: boardWorst, boardTriesMax: triesMax }));
