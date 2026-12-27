// シェアしたときの絵 public/og.png（1200×630）とアイコンを作る。絵は src/ui/art.ts（自作の SVG。AI 画像なし）
// 使い方：node tools/og/build.mjs （画面なしの Edge を使う）
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { newGame, squareOf } from '../../src/core/rules.ts';
import { boardSvg, fishBody, penguinBody } from '../../src/ui/art.ts';
import { launch } from '../browser.mjs';

const root = new URL('../../', import.meta.url);
const pub = new URL('public/', root);
const title = (l) => JSON.parse(readFileSync(new URL(`src/data/i18n/${l}.json`, root), 'utf-8')).title;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><clipPath id="c"><rect width="120" height="120" rx="28"/></clipPath><g clip-path="url(#c)"><rect width="120" height="120" fill="#7cc6ec"/><path d="M-5 92Q60 72 125 92V125H-5Z" fill="#fff"/></g><g transform="translate(12 10) scale(.96)">${penguinBody(0, 'happy')}</g></svg>`;
writeFileSync(new URL('favicon.svg', pub), icon + '\n');

// 盤：対局の途中の形
const st = { ...newGame(20, 0), P: ['b2', 'd3', 'g1', 'a6', 'd7', 'f5'].map(squareOf) };
st.P = st.P.map((p, i) => (st.B[p] ? [43, 45, 47, 1, 3, 5][i] : p));
const big = (body, css) => `<svg viewBox="0 -4 100 104" style="position:absolute;${css}">${body}</svg>`;
const og = `<!doctype html><html lang="ja"><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&display=swap" rel="stylesheet"><style>
body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font-family:'Mochiy Pop One',sans-serif;color:#fff;background:linear-gradient(#a9dcf6,#dff1fb 440px,#2f8fc6 440px)}
h1{position:absolute;left:44px;top:62px;margin:0;font-size:67px;line-height:1.2;letter-spacing:-.03em;white-space:nowrap;-webkit-text-stroke:16px #16324a;paint-order:stroke fill}
p{position:absolute;left:50px;top:160px;margin:0;font-size:38px;color:#16324a}
.floe{position:absolute;left:-40px;top:452px;width:640px;height:240px;border-radius:50%;background:#fff;box-shadow:0 14px 0 #cfe9f8}
.b{position:absolute;right:36px;top:46px;width:538px;filter:drop-shadow(0 14px 18px rgba(5,32,54,.4))}.b svg{display:block;width:100%;height:auto}
</style><div class="floe"></div><h1>${title('ja')}</h1><p>${title('en')}</p>
${big(penguinBody(0, 'happy'), 'left:70px;top:262px;width:270px')}${big(fishBody, 'left:352px;top:400px;width:170px;transform:rotate(-10deg)')}<div class="b">${boardSvg(st)}</div></html>`;
const iconPage = `<!doctype html><style>body{margin:0;background:#7cc6ec}svg{display:block;width:180px;height:180px}</style>${icon}`;
const tmp = mkdtempSync(join(tmpdir(), 'penguin-stop-og-'));
const page = await launch(9353);
try {
  for (const [name, html, w, h] of [['og.png', og, 1200, 630], ['apple-touch-icon.png', iconPage, 180, 180]]) {
    const file = join(tmp, `${name}.html`);
    writeFileSync(file, html);
    await page.size(w, h);
    await page.goto(pathToFileURL(file).href);
    await page.eval('document.fonts.ready.then(() => new Promise((r) => setTimeout(() => r(true), 300)))');
    writeFileSync(new URL(name, pub), await page.shot(false));
    console.log(`書き出し：public/${name}`);
  }
} finally {
  page.close();
}
