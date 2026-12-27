// data（config・i18n・seo）。ビルドに組み込み、起動のときに中身を確かめる。
// おかしければ main.ts が「データの読み込みに失敗しました」と出して止める
import configJson from './data/config.json';
import enJson from './data/i18n/en.json';
import jaJson from './data/i18n/ja.json';
import seoJson from './data/seo.json';

export type Config = typeof configJson;
export type Messages = typeof jaJson;
export type Seo = typeof seoJson;
export type Locale = 'ja' | 'en';
export const LOCALES: readonly Locale[] = ['ja', 'en'];

export const config: Config = configJson;
export const messages: Record<Locale, Messages> = { ja: jaJson, en: enJson };
export const seo: Seo = seoJson;

const isNum = (x: unknown, lo: number, hi: number) => typeof x === 'number' && x >= lo && x <= hi;
const isStr = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
const isColor = (x: unknown) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);

/** 中身を確かめ、問題の一覧を返す（空なら OK） */
export function validateData(c: Config, msgs: Record<Locale, Record<string, unknown>>, s: Seo): string[] {
  const e: string[] = [];
  if (c.board !== 7 || c.rocks !== 8 || c.fish !== 3 || c.forcedDepth !== 9) e.push('config の盤のきまりがおかしい');
  if (!isNum(c.maxPly, 1, 1000)) e.push('config.maxPly がおかしい');
  if (c.sides?.length !== 2 || c.sides.some((x) => !isColor(x.color) || !LOCALES.every((l) => isStr(x.name?.[l]) && isStr(x.order?.[l])))) e.push('config.sides がおかしい');
  const { easy, normal, strong } = c.cpu ?? {};
  if (!isNum(easy?.depth, 1, 6) || !isNum(easy?.randomRate, 0, 1) || !isNum(normal?.depth, 1, 6) || !isNum(strong?.maxDepth, 1, 12) || !isNum(strong?.timeLimitMs, 100, 10000)) e.push('config.cpu の数字がおかしい');
  if (!isNum(c.cpuDelayMs, 0, 5000)) e.push('config.cpuDelayMs がおかしい');
  if (!isStr(c.portal) || !c.portal.includes('{title|result}')) e.push('config.portal がおかしい');
  for (const [a, b] of [['ja', 'en'], ['en', 'ja']] as const)
    for (const [k, v] of Object.entries(msgs[a])) {
      if (!isStr(v)) e.push(`i18n.${a}.${k} が空`);
      if (!(k in msgs[b])) e.push(`i18n.${b} に ${k} が無い`);
    }
  if (!/^https:\/\/[^/]+$/.test(s.baseUrl)) e.push('seo.baseUrl がおかしい（最後の / は付けない）');
  for (const l of LOCALES) {
    const pg = s.pages?.[l];
    if (!pg || ![pg.title, pg.description, pg.path, pg.winH].every(isStr) || !pg.intro?.p?.length || pg.win?.length !== 2 || pg.rules?.length !== 4 || !pg.faq?.length) e.push(`seo.pages.${l} がおかしい`);
  }
  return e;
}
export const dataErrors = (): string[] => validateData(config, messages, seo);

/** ページの URL（最後の / つき） */
export const pageUrl = (loc: Locale): string => seo.baseUrl + seo.pages[loc].path;
export const portalUrl = (where: 'title' | 'result'): string => config.portal.replace('{title|result}', where);
