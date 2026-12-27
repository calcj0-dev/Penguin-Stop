// タイトル画面の下の「どんなゲーム？」「遊び方」「よくある質問」と、勝利条件の枠（D7・D10）。
// ビルドで最初の HTML に入れ（tools/seo-plugin.ts）、画面でも同じものを出す。文を直すのは seo.json だけ

export type AboutPage = { intro: { h: string; p: string[] }; rulesH: string; winH: string; win: string[]; rules: string[]; faqH: string; faq: { q: string; a: string }[] };

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 文の切れ目（「！」と「）」のあと）。画面でもシェア画像でも、ここでだけ改行する */
export const phrases = (s: string): string[] => s.split(/(?<=[！）])/);
export const phrasesHtml = (s: string): string => phrases(s).map((x) => `<span>${esc(x)}</span>`).join('');

/** 遊び方：先頭に金色の枠の勝利条件、続いてルール（D7） */
export const rulesHtml = (pg: AboutPage): string =>
  `<div class="win"><b>${esc(pg.winH)}</b><ol>${pg.win.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div><ol class="rules">${pg.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>`;

export const aboutHtml = (pg: AboutPage): string =>
  `<section class="about">` +
  `<h2>${esc(pg.intro.h)}</h2>${pg.intro.p.map((p) => `<p>${esc(p)}</p>`).join('')}` +
  `<h2>${esc(pg.rulesH)}</h2>${rulesHtml(pg)}` +
  `<h2>${esc(pg.faqH)}</h2><dl>${pg.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join('')}</dl>` +
  `</section>`;
