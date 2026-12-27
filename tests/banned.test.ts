// 使ってはいけない言葉（P7①・D1・D2、D11③）が、公開するもの・README・ソース・docs のどこにも無いこと（大文字小文字は区別しない）。
// 一覧そのものは公開しないよう tests/ に置く
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { headHtml, sitemapXml, staticBody } from '../tools/seo-plugin';
import banned from './banned_words.json';

const root = fileURLToPath(new URL('..', import.meta.url));
// 検索エンジン向けの決まったファイル名 robots.txt（と、それを作る関数）だけは別もの
const hits = (text: string) => banned.words.filter((w) => text.replace(/robots(\.txt|Txt)/g, '').toLowerCase().includes(w.toLowerCase()));
const files = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => (n === '__pycache__' ? [] : files(join(p, n)))) : /\.(png|pyc)$/.test(p) ? [] : [p]);

describe('使ってはいけない言葉', () => {
  it('一覧と、見つける仕組み', () => {
    expect(banned.words).toHaveLength(10);
    for (const w of banned.words) expect(hits(`x${w.toUpperCase()}x`)).toContain(w);
  });
  const paths = ['src', 'public', 'tools', 'sim', 'docs', 'en', 'index.html', 'README.md', 'package.json'].flatMap((p) => files(join(root, p)));
  it.each(paths.map((p) => p.slice(root.length)))('%s', (p) => {
    expect(hits(p)).toEqual([]);
    expect(hits(readFileSync(join(root, p), 'utf-8'))).toEqual([]);
  });
  it('組み立てたページと sitemap', () => {
    for (const l of ['ja', 'en'] as const) expect(hits(headHtml(l, '0.1.0') + staticBody(l))).toEqual([]);
    expect(hits(sitemapXml())).toEqual([]);
  });
});
