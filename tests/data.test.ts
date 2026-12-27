import { describe, expect, it } from 'vitest';
import type { Side } from '../src/core/rules';
import { stateFrom } from '../src/core/rules';
import { config, dataErrors, messages, portalUrl, seo, validateData } from '../src/data';
import { initLocale } from '../src/i18n';
import { endText, shareText, type Mode } from '../src/share/share';
import { penguinSvg, type Mood } from '../src/ui/art';

describe('data', () => {
  it('中身に問題がない', () => expect(dataErrors()).toEqual([]));
  it('こわれた data を見つける', () => {
    expect(validateData({ ...config, sides: config.sides.slice(1) }, messages, seo)).toEqual(['config.sides がおかしい']);
    expect(validateData({ ...config, rocks: 7 }, messages, seo)).toEqual(['config の盤のきまりがおかしい']);
    expect(validateData({ ...config, cpu: { ...config.cpu, normal: { depth: 0 } } }, messages, seo)).toEqual(['config.cpu の数字がおかしい']);
    expect(validateData(config, { ja: messages.ja, en: { ...messages.en, start: '' } }, seo)).toContain('i18n.en.start が空');
    const { start: _, ...rest } = messages.en;
    expect(validateData(config, { ja: messages.ja, en: rest }, seo)).toContain('i18n.en に start が無い');
  });
  it('まとめサイトのリンク', () => expect(portalUrl('title')).toBe('https://app-lab-rust.vercel.app/?utm_source=penguin-stop&utm_medium=referral&utm_campaign=title'));
  it('日英で差しこむ印がそろっている', () => {
    const marks = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
    for (const k of Object.keys(messages.ja) as (keyof typeof messages.ja)[]) expect(marks(messages.en[k]), k).toEqual(marks(messages.ja[k]));
  });
});

describe('シェアの文（D9）', () => {
  it.each([
    ['strong', 1, 'ぴたっとペンギン：「つよい」CPU に23手で勝った！ #ぴたっとペンギン'],
    ['easy', 0, 'ぴたっとペンギン：「やさしい」CPU に23手で負けた… #ぴたっとペンギン'],
    ['normal', null, 'ぴたっとペンギン：「ふつう」CPU と23手で引き分け #ぴたっとペンギン'],
    ['two', 1, 'ぴたっとペンギン：2人対戦、23手で青の勝ち！ #ぴたっとペンギン'],
    ['two', null, 'ぴたっとペンギン：2人対戦、23手で引き分け #ぴたっとペンギン'],
  ] as [Mode, Side | null, string][])('%s %s', (mode, winner, want) => expect(shareText({ winner, ply: 23, seatSide: 1 }, mode, 'ja')).toBe(want));
  it('英語はハッシュタグなし', () => expect(shareText({ winner: 1, ply: 23, seatSide: 1 }, 'strong', 'en')).toBe('Penguin Stop!: beat the Strong CPU in 23 moves!'));
  it('動けなくて決着したときの説明（D7）', () => {
    initLocale('ja');
    // 青：a7・g7 はふさがれ、d7 は休み
    const B = Array(49).fill(0);
    for (const p of [1, 7, 5, 13]) B[p] = 1;
    const st = stateFrom({ B, P: [43, 45, 47, 0, 3, 6], L: [-1, 4], turn: 1, rnd: () => 0 });
    expect(endText(st, '青')).toBe('青は動けない！（休み1匹・ふさがれ2匹）');
  });
});

it('絵：赤と青、4つの表情がすべて違う', () => {
  const moods: Mood[] = ['normal', 'sleep', 'happy', 'sad'];
  expect(new Set(([0, 1] as const).flatMap((s) => moods.map((m) => penguinSvg(s, m)))).size).toBe(8);
});
