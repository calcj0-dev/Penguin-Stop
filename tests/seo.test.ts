// SEO（D10）：2ページそれぞれで、題名と説明文が seo.json と同じ・lang が正しい・canonical と日英の対・
// 構造化データが JSON として読める・紹介／遊び方／よくある質問が最初の HTML に入っている
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import seo from '../src/data/seo.json';
import en from '../src/data/i18n/en.json';
import ja from '../src/data/i18n/ja.json';
import { headHtml, localeOf, robotsTxt, seoPlugin, sitemapXml, staticBody } from '../tools/seo-plugin';
import { esc } from '../src/ui/about';

const template = readFileSync(new URL('../index.html', import.meta.url), 'utf-8');
const templateEn = readFileSync(new URL('../en/index.html', import.meta.url), 'utf-8');
const plugin = seoPlugin('0.1.0');
const build = (file: string, html: string): string =>
  (plugin.transformIndexHtml as (h: string, c: { filename: string }) => string)(html, { filename: file });
const pages = {
  ja: build('C:/x/index.html', template),
  en: build('C:/x/en/index.html', templateEn),
};
const msgs = { ja, en };

describe.each(['ja', 'en'] as const)('%s のページ', (loc) => {
  const html = pages[loc];
  const pg = seo.pages[loc];
  const url = (l: 'ja' | 'en') => seo.baseUrl + seo.pages[l].path;
  it('lang が正しい', () => expect(html).toContain(`<html lang="${pg.htmlLang}">`));
  it('題名と説明文が seo.json と同じ', () => {
    expect(html).toContain(`<title>${esc(pg.title)}</title>`);
    expect(html).toContain(`<meta name="description" content="${esc(pg.description)}">`);
    expect(pg.description.length).toBeGreaterThanOrEqual(loc === 'ja' ? 80 : 100);
    expect(pg.description.length).toBeLessThanOrEqual(loc === 'ja' ? 160 : 200);
  });
  it('canonical と日英の対', () => {
    expect(html).toContain(`<link rel="canonical" href="${url(loc)}">`);
    expect(html).toContain(`<link rel="alternate" hreflang="ja" href="${url('ja')}">`);
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${url('en')}">`);
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${url('en')}">`);
  });
  it('もう一方の言語へのリンクが最初の HTML にある', () => {
    const [other, label] = loc === 'ja' ? (['en', 'English'] as const) : (['ja', '日本語'] as const);
    expect(html.slice(html.indexOf('<body>'))).toContain(`href="${seo.pages[other].path}" hreflang="${other}" lang="${other}">${label}</a>`);
  });
  it('OGP', () => {
    expect(html).toContain(`<meta property="og:url" content="${url(loc)}">`);
    expect(html).toContain(`<meta property="og:image" content="${seo.baseUrl}/og.png">`);
    expect(html).toContain(`<meta property="og:locale" content="${pg.ogLocale}">`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  });
  it('構造化データが JSON として読める', () => {
    const m = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
    expect(m).not.toBeNull();
    const ld = JSON.parse(m![1]!);
    expect(ld['@type']).toBe('VideoGame');
    expect(ld.name).toBe(msgs[loc].title);
    expect(ld.url).toBe(url(loc));
    expect(ld.numberOfPlayers).toMatchObject({ minValue: 1, maxValue: 2 });
    expect(ld.offers.price).toBe(0);
    expect(ld.author.name).toBe('Ted App Lab');
  });
  it('名前・ひとこと・紹介・遊び方・よくある質問が最初の HTML に文字で入っている', () => {
    const body = html.slice(html.indexOf('<body>'));
    expect(body).toContain(`<h1>${esc(msgs[loc].title)}</h1>`);
    for (const p of pg.intro.p) expect(body).toContain(esc(p));
    expect(body).toContain(`<h2>${esc(pg.rulesH)}</h2>`);
    expect(body).toContain(esc(pg.winH));
    for (const r of [...pg.win, ...pg.rules]) expect(body).toContain(esc(r));
    for (const f of pg.faq) {
      expect(body).toContain(esc(f.q));
      expect(body).toContain(esc(f.a));
    }
  });
});

describe('ページの見分けと sitemap・robots', () => {
  it('en/index.html は英語、それ以外は日本語', () => {
    expect(localeOf('C:\\a\\en\\index.html')).toBe('en');
    expect(localeOf('/a/index.html')).toBe('ja');
  });
  it('sitemap.xml に2ページと日英の対', () => {
    const x = sitemapXml();
    expect(x.match(/<loc>/g)).toHaveLength(2);
    expect(x).toContain(`<loc>${seo.baseUrl}/</loc>`);
    expect(x).toContain(`<loc>${seo.baseUrl}/en/</loc>`);
    expect(x).toContain('hreflang="en"');
  });
  it('robots.txt に sitemap の場所', () => {
    expect(robotsTxt()).toContain(`Sitemap: ${seo.baseUrl}/sitemap.xml`);
  });
  it('head と本文の部品はテンプレートの印を置きかえる', () => {
    expect(template).toContain('<!--seo-head-->');
    expect(template).toContain('<div id="app"></div>');
    expect(headHtml('ja', '0.1.0')).toContain('softwareVersion');
    expect(staticBody('en')).toContain('class="about"');
  });
});
