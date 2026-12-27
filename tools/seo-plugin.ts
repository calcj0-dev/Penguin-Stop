// SEO（D10）。ビルドのときに seo.json から2ページを作る：
// ・index.html（日本語 /）と en/index.html（英語 /en/）。ゲームの JS と CSS は共通
// ・head：題名・説明文・canonical・日英の対（hreflang）・OGP・構造化データ
// ・本文：名前・ひとこと・「どんなゲーム？」「遊び方」「よくある質問」を最初の HTML に文字で入れる（JS で後から作らない）
// ・robots.txt と sitemap.xml
// 題名や説明文を直すのは seo.json だけ
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { aboutHtml, esc } from '../src/ui/about.ts';

type Seo = typeof import('../src/data/seo.json');
type Messages = typeof import('../src/data/i18n/ja.json');
type Locale = 'ja' | 'en';
const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf-8')) as T;

export function loadSeoData() {
  return {
    seo: readJson<Seo>('../src/data/seo.json'),
    msgs: { ja: readJson<Messages>('../src/data/i18n/ja.json'), en: readJson<Messages>('../src/data/i18n/en.json') } as Record<Locale, Messages>,
  };
}

export const localeOf = (filename: string): Locale => (filename.replace(/\\/g, '/').endsWith('/en/index.html') ? 'en' : 'ja');

/** head に入れるもの */
export function headHtml(loc: Locale, version: string, d = loadSeoData()): string {
  const { seo, msgs } = d;
  const pg = seo.pages[loc];
  const other: Locale = loc === 'ja' ? 'en' : 'ja';
  const url = (l: Locale) => seo.baseUrl + seo.pages[l].path;
  const img = seo.baseUrl + seo.ogImage;
  const sd = seo.structuredData;
  const ld = {
    '@context': 'https://schema.org',
    '@type': sd['@type'],
    name: msgs[loc].title,
    alternateName: msgs[other].title,
    url: url(loc),
    description: pg.description,
    inLanguage: pg.htmlLang,
    genre: sd.genre,
    gamePlatform: sd.gamePlatform,
    playMode: sd.playMode,
    numberOfPlayers: { '@type': 'QuantitativeValue', ...sd.numberOfPlayers },
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    softwareVersion: version,
    offers: { '@type': 'Offer', ...sd.offers },
    author: { '@type': 'Organization', ...sd.author },
    image: img,
  };
  const m = (attr: 'name' | 'property', k: string, v: string) => `<meta ${attr}="${k}" content="${esc(v)}">`;
  return [
    `<title>${esc(pg.title)}</title>`,
    m('name', 'description', pg.description),
    `<link rel="canonical" href="${esc(url(loc))}">`,
    `<link rel="alternate" hreflang="ja" href="${esc(url('ja'))}">`,
    `<link rel="alternate" hreflang="en" href="${esc(url('en'))}">`,
    `<link rel="alternate" hreflang="x-default" href="${esc(url('en'))}">`,
    m('property', 'og:type', 'website'),
    m('property', 'og:site_name', 'Ted App Lab'),
    m('property', 'og:title', pg.title),
    m('property', 'og:description', pg.description),
    m('property', 'og:url', url(loc)),
    m('property', 'og:image', img),
    m('property', 'og:image:width', '1200'),
    m('property', 'og:image:height', '630'),
    m('property', 'og:locale', pg.ogLocale),
    m('property', 'og:locale:alternate', seo.pages[other].ogLocale),
    m('name', 'twitter:card', 'summary_large_image'),
    m('name', 'theme-color', '#a9dcf6'),
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ]
    .map((s) => `    ${s}`)
    .join('\n');
}

/** 最初の HTML に入れる本文（画面が動き出したら、同じ文のタイトル画面に置き換わる） */
export function staticBody(loc: Locale, d = loadSeoData()): string {
  const { seo, msgs } = d;
  const m = msgs[loc];
  const other: Locale = loc === 'ja' ? 'en' : 'ja';
  return (
    // もう一方の言語へのリンク（画面が動き出したら、main.ts の同じボタンに置き換わる）
    `<div id="app"><header class="top"><span></span><span class="top-r"><a class="pill" href="${esc(seo.pages[other].path)}" hreflang="${other}" lang="${other}">${esc(m.langLink)}</a></span></header>` +
    `<main class="screen title-screen"><h1>${esc(m.title)}</h1><p class="lead">${esc(m.lead)}</p>` +
    aboutHtml(seo.pages[loc]) +
    `</main></div>`
  );
}

export function sitemapXml(d = loadSeoData()): string {
  const { seo } = d;
  const url = (l: Locale) => seo.baseUrl + seo.pages[l].path;
  const alt = `<xhtml:link rel="alternate" hreflang="ja" href="${esc(url('ja'))}"/><xhtml:link rel="alternate" hreflang="en" href="${esc(url('en'))}"/><xhtml:link rel="alternate" hreflang="x-default" href="${esc(url('en'))}"/>`;
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    (['ja', 'en'] as Locale[]).map((l) => `  <url><loc>${esc(url(l))}</loc>${alt}</url>\n`).join('') +
    `</urlset>\n`
  );
}

export const robotsTxt = (d = loadSeoData()): string => `User-agent: *\nAllow: /\nSitemap: ${d.seo.baseUrl}/sitemap.xml\n`;

export function seoPlugin(version: string): Plugin {
  return {
    name: 'penguin-stop-seo',
    transformIndexHtml(html, ctx) {
      const loc = localeOf(ctx.filename);
      const d = loadSeoData();
      return html
        .replace(/<html lang="[^"]*">/, `<html lang="${d.seo.pages[loc].htmlLang}">`)
        .replace('<!--seo-head-->', headHtml(loc, version, d).trimStart())
        .replace('<div id="app"></div>', staticBody(loc, d));
    },
    generateBundle() {
      const d = loadSeoData();
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(d) });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(d) });
    },
  };
}
