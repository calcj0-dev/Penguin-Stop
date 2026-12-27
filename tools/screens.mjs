// 画面のテスト：幅 360・390・1100px で、全部の相手を最後まで遊ぶ。2人対戦では、決まった盤で「動けない」「魚」「引き分け」の終わり方も確かめる。
// 使い方：npm run build のあと node tools/screens.mjs [写真を置くフォルダ] [名前でしぼる（例：390-two）]。6つのブラウザで同時に動かす
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cpuMove } from '../src/core/cpu.ts';
import { legal, move, newGame, stuckPens } from '../src/core/rules.ts';
import { launch, serveDist } from './browser.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));
const outDir = process.argv[2];
if (outDir) mkdirSync(outDir, { recursive: true });

/** 望みの終わり方になる対局を探す（魚に止まれる手を避けて動かす）。画面では、同じ種の盤に同じ手を入れる */
function script(reason, seat) {
  for (let seed = 1; ; seed++) {
    const st = newGame(seed);
    if (st.seatSide !== seat) continue;
    while (!st.over) {
      const ms = legal(st);
      const safe = reason === 'fish' ? [] : ms.filter((m) => st.B[m[1]] !== 2);
      move(st, safe.length ? safe[Math.floor(st.rnd() * safe.length)] : cpuMove(st, 'normal').move);
    }
    if (st.reason === reason) return { seed, log: st.log, winner: st.winner, blocked: stuckPens(st).blocked };
  }
}
let cases = [];
for (const [w, h] of [[390, 844], [1100, 800], [360, 740]])
  for (const mode of ['easy', 'normal', 'strong', 'two']) cases.push({ w, h, mode, path: (w === 390) === (mode === 'easy' || mode === 'strong') ? '/' : '/en/' });
for (const [w, h, path] of [[390, 844, '/'], [1100, 800, '/en/']])
  for (const [reason, seat] of [['nomove', 0], ['nomove', 1], ['fish', 1], ['maxply', 0]]) cases.push({ w, h, mode: 'two', path, reason, seat });
const nameOf = (c) => `${c.w}-${c.mode}${c.reason ? `-${c.reason}${c.seat}` : ''}`;
if (process.argv[3]) cases = cases.filter((c) => nameOf(c).includes(process.argv[3]));

// 待ち時間を 1/6 にして早く遊ぶ（製品のコードには手を入れない）
const FAST = `{ const o = window.setTimeout; window.setTimeout = (f, ms, ...a) => o(f, (ms || 0) / 6, ...a); window.__sleep = (ms) => new Promise((r) => o(r, ms)); }`;
// でたらめに動かす。stopAt 手で止まる
const PLAY = (stopAt) => `(async () => {
  const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)], any = (a) => a[Math.floor(Math.random() * a.length)];
  const r = { overflow: false, moved: [0, 0], ok: true, end: '' };
  for (let i = 0; i < 9000; i++) {
    if (document.documentElement.scrollWidth > innerWidth) r.overflow = true;
    if (q('dialog.result')) { r.end = 'result'; return r; }
    if (q('.p.can')) {
      if (r.moved[0] + r.moved[1] >= ${stopAt}) { r.end = 'stop'; return r; }
      if (qa('.p.rest').length > 2 || q('.p.rest.can')) r.ok = false;
      const all = [];
      for (const p of qa('.p.can')) { if (!p.classList.contains('sel')) p.click(); for (const d of qa('.to')) all.push([p, d.dataset.t]); }
      const [p, to] = any(all);
      if (!p.classList.contains('sel')) p.click();
      r.moved[q('.bar0').classList.contains('on') ? 0 : 1]++;
      q('.to[data-t="' + to + '"]').click();
    }
    await __sleep(8);
  }
  r.end = 'timeout'; return r;
})()`;

const srv = process.env.BASE_URL ? { url: process.env.BASE_URL, close() {} } : await serveDist(fileURLToPath(new URL('../dist/', import.meta.url)), 4795);
let fail = 0;
async function runner(port) {
  const page = await launch(port);
  const errors = [];
  page.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    // 計測のスクリプトは公開版（Vercel）にだけある
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error' && !JSON.stringify(m.params.args).includes('Vercel Web Analytics')) errors.push(JSON.stringify(m.params.args));
  });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: FAST });
  try {
    for (let c; (c = cases.shift()); ) {
      const name = nameOf(c);
      const shot = async (n) => outDir && writeFileSync(`${outDir}/${name}-${n}.png`, await page.shot(n === 'title'));
      const ng = [];
      const check = (ok, what) => ok || ng.push(what);
      const is = async (expr, what) => check(await page.eval(expr), what);
      errors.length = 0;
      try {
        await page.size(c.w, c.h, c.w < 900);
        await page.goto(srv.url + c.path);
        await page.eval(`document.querySelector('[data-set="${c.mode}"]').click(); document.getElementById('snd').click(); true`);
        await page.goto(srv.url + c.path); // 選んだものを覚えているか
        await is(`document.querySelector('[data-set="${c.mode}"]').getAttribute('aria-pressed') === 'true'`, '相手を覚えていない');
        if (c.reason) await scripted(c);
        else await free(c);
      } catch (e) {
        ng.push(String(e));
      }
      ng.push(...errors);
      if (ng.length) fail++;
      console.log(`${ng.length ? 'NG' : 'OK'} ${name} ${ng.join(' / ')}`);

      /** 決まった手を入れて、終わり方と表示を見る */
      async function scripted({ reason, seat }) {
        const s = script(reason, seat);
        await page.eval(`Date.now = () => ${s.seed}; document.getElementById('start').click(); true`);
        const bad = await page.eval(`(async () => { for (const [i, t] of ${JSON.stringify(s.log)}) { const p = document.querySelector('.p[data-i="' + i + '"]'); if (!p.classList.contains('sel')) p.click(); const d = document.querySelector('.to[data-t="' + t + '"]'); if (!d) return i + '→' + t; d.click(); } await __sleep(80); return ''; })()`);
        check(!bad, `決まった手が入らない ${bad}`);
        await is(`document.querySelector('.after').hidden`, '決着した瞬間に「もう一度」が出る');
        const got = await page.eval(`({ text: document.querySelector('.banner').textContent, x: document.querySelectorAll('.p.stuck').length, xs: [...document.querySelectorAll('.p.stuck')].map((p) => +p.dataset.i), won: document.querySelector('.bar.won')?.classList.contains('side${s.winner}') ?? null })`);
        if (reason === 'nomove') {
          const loser = 1 - s.winner;
          const want = c.path === '/' ? `${'赤青'[loser]}は動けない！（休み1匹・ふさがれ${s.blocked}匹）` : `${['Red', 'Blue'][loser]} can't move! (1 resting, ${s.blocked} blocked)`;
          check(got.text === want, `説明が違う：${got.text}`);
          check(got.x === 3 && got.xs.every((i) => (i < 3 ? 0 : 1) === loser), '×が違う');
        } else check(got.x === 0, '×が出ている');
        check(s.winner === null ? got.won === null : got.won === true, '勝った側の帯');
        await result();
      }

      async function free({ mode }) {
        await is('document.documentElement.scrollWidth <= innerWidth', 'タイトルが横にはみ出す');
        check((await page.eval(`document.querySelector('.ver').textContent`)) === `v${version}`, '版');
        if (outDir) await page.eval('__sleep(1900)'); // 場面のペンギンが止まるころ
        await shot('title');
        // 始めてすぐやめて始め直す：前の対局の予約（約150ミリ秒後）が、新しい対局を動かさない
        const [first, stray] = await page.eval(`(async () => {
          document.getElementById('start').click(); await __sleep(110); document.getElementById('quit').click(); document.getElementById('start').click();
          const first = document.querySelector('.banner').textContent; let stray = 0;
          const o = new MutationObserver((ms) => (stray += ms.length)); o.observe(document.getElementById('screen'), { subtree: true, childList: true, attributes: true, characterData: true });
          await __sleep(90); o.disconnect(); return [first, stray]; })()`);
        check(stray === 0, '前の対局の予約が動いた');
        await is(`document.querySelectorAll('.tiles .rock').length === 8 && document.querySelectorAll('.tiles .fish').length === 3`, '岩と魚の数');
        const boardOf = `[...document.querySelectorAll('.tiles i')].map((x) => x.className[0] ?? '.').join('')`;
        const board1 = await page.eval(boardOf);
        const mid = await page.eval(PLAY(2));
        await page.eval('__sleep(900)');
        if (mid.end === 'stop') {
          // 選ぶ → もう一度で取り消し。休みのペンギンは選べず、案内が出る
          await page.eval(`document.querySelector('.p.sel')?.click()`);
          const pick = await page.eval(`(() => { const n = () => document.querySelectorAll('.p.sel').length + document.querySelectorAll('.to').length; const p = [...document.querySelectorAll('.p.can')].find((x) => { x.click(); const ok = document.querySelector('.to'); x.click(); return ok; }); p.click(); const on = n(); p.click(); return [on, n()]; })()`);
          check(pick[0] > 1 && pick[1] === 0, 'もう一度タップしても取り消せない');
          const rest = await page.eval(`(() => { const k = document.querySelector('.bar0').classList.contains('on') ? 0 : 1; const side = document.querySelector('.bar' + k).classList.contains('side0') ? 0 : 1; const p = [...document.querySelectorAll('.p.rest')].find((x) => (+x.dataset.i < 3 ? 0 : 1) === side); if (!p) return null; p.click(); return [document.querySelectorAll('.p.sel').length, document.querySelector('.bar' + k + ' .say').textContent]; })()`);
          check(rest && rest[0] === 0 && /休み|resting/.test(rest[1]), `休みのペンギン ${rest}`);
          await page.eval(`(() => { let best, top = -1; for (const p of document.querySelectorAll('.p.can')) { p.click(); const v = document.querySelectorAll('.to').length; if (v > top) [best, top] = [p, v]; } if (!best.classList.contains('sel')) best.click(); })()`);
          await shot('pick');
          await page.eval(`document.getElementById('lang').click(); __sleep(20)`);
          await is(`!!document.querySelector('dialog .ask')`, '対局中の言語の確認が出ない');
          await page.eval(`document.querySelector('dialog [data-v="no"]').click(); document.getElementById('g-rules').click(); __sleep(300)`);
          await is(`document.querySelectorAll('dialog .rules li').length === 4 && document.querySelectorAll('dialog .win li').length === 2`, '遊び方が出ない');
          await is(`(() => { const d = document.querySelector('dialog'); return d.scrollWidth <= d.clientWidth && d.scrollTop === 0; })()`, '遊び方がはみ出すか、上から開かない');
          await shot('rules');
          await page.eval(`document.querySelector('dialog [data-v="ok"]').click(); __sleep(20)`);
          const where = `[...document.querySelectorAll('.p')].map((p) => p.style.left + p.style.top + p.classList.contains('rest')).join()`;
          if (mode === 'two') await is(`!document.getElementById('undo')`, '2人対戦に1手もどすがある');
          else {
            // 1手動かして CPU が考えているあいだは押せない。返ってきたあとに戻すと、動かす前と同じ
            const u = await page.eval(`(async () => { const w = () => ${where}; const before = w(); const n = () => document.getElementById('undo').disabled;
              if (!document.querySelector('.to')) [...document.querySelectorAll('.p.can')].some((p) => (p.click(), document.querySelector('.to')));
              document.querySelector('.to').click(); const over = !!document.querySelector('.bar.won'), locked = n(); for (let i = 0; i < 400 && !document.querySelector('.p.can') && !document.querySelector('.bar.won'); i++) await __sleep(5);
              document.getElementById('undo').click(); const mid = w(); const mine = !!document.querySelector('.p.can'); await __sleep(400); return { back: before === mid, still: before === w() && !document.querySelector('dialog.result'), mine, locked: over || locked }; })()`);
            check(u.back && u.still && u.mine && u.locked, `1手もどす ${JSON.stringify(u)}`);
          }
        }
        if (mode === 'two') await is(`getComputedStyle(document.querySelector('.bar1')).transform === 'matrix(-1, 0, 0, -1, 0, 0)'`, '2人目の帯が逆さでない');
        const r = await page.eval(PLAY(9999));
        check(r.end === 'result', `最後まで進まない（${r.end}）`);
        check(!r.overflow && !mid.overflow, '対局が横にはみ出す');
        check(r.ok && mid.ok, '休みの印がおかしい');
        if (mode === 'two' && mid.end === 'stop') check(mid.moved[1] > 0, '2人目が動かせない');
        await result();
        await page.eval(`document.querySelector('dialog [data-v="board"]').click(); __sleep(300)`);
        await shot('board');
        await is(`!document.querySelector('.after').hidden`, '盤を見たあとに、もう一度が無い');
        await page.eval(`document.getElementById('again').click(); true`);
        check(first !== (await page.eval(`document.querySelector('.banner').textContent`)), `先手が交代しない（${first}）`);
        check(board1 !== (await page.eval(boardOf)), 'もう一度で盤が変わらない');
        await page.eval(`document.getElementById('quit').click(); true`);
        await is(`!!document.querySelector('.title-screen')`, 'タイトルへ戻れない');
      }

      async function result() {
        await page.eval(`(async () => { for (let i = 0; i < 160 && !document.querySelector('.res-img')?.naturalWidth; i++) await __sleep(50); await __sleep(350); })()`); // 画像ができるまで
        await is(`document.querySelector('.res-img').naturalWidth === 1200 && document.querySelector('.res-img').naturalHeight === 630`, 'シェア画像が無い');
        await shot('result');
        await is(`document.activeElement.tagName === 'H2'`, '結果を開いたとき、見出し以外が選ばれる');
        if (outDir) writeFileSync(`${outDir}/${name}-share.png`, Buffer.from(await page.eval(`fetch(document.querySelector('.res-img').src).then((r) => r.blob()).then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(b); }))`), 'base64'));
        await is(`(() => { const a = document.querySelector('dialog textarea'); a.value = 'TEST'; a.dispatchEvent(new Event('input')); return document.getElementById('r-x').href.includes('text=TEST&url='); })()`, '直した文が X に入らない');
        await is(`document.querySelector('dialog .portal a').href.includes('utm_campaign=result')`, 'まとめサイトのリンク');
        await is(`(() => { const d = document.querySelector('dialog'); return d.scrollWidth <= d.clientWidth; })()`, '結果が横にはみ出す');
      }
    }
  } finally {
    page.close();
  }
}
const n = cases.length;
if (!n) throw new Error('当てはまるものがありません');
await Promise.all(Array.from({ length: Math.min(n, 6) }, (_, i) => runner(9361 + i)));
srv.close();
console.log(fail ? `NG ${fail} / ${n} 件` : `${n} 件すべて OK`);
process.exit(fail ? 1 : 0);
