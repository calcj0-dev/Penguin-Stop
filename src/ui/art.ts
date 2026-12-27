// 絵（すべて自作の SVG のコード。AI 画像なし。P7②）：ペンギン・魚・岩・盤・タイトルの場面。どれも 100×100 の中に描く
import config from '../data/config.json' with { type: 'json' };
import { sideOfPen, viewOf, type Side, type State } from '../core/rules.ts';

const INK = '#16324a';
/** normal：ふつう、sleep：休み、happy：勝ち、sad：動けない・負け */
export type Mood = 'normal' | 'sleep' | 'happy' | 'sad';

const line = (d: string, w = 3.6, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const EYES: Record<Mood, string> = {
  normal: `<circle cx="38" cy="43" r="5.4" fill="${INK}"/><circle cx="62" cy="43" r="5.4" fill="${INK}"/><circle cx="40" cy="41" r="1.9" fill="#fff"/><circle cx="64" cy="41" r="1.9" fill="#fff"/>`,
  sleep: line('M32 43Q38 48 44 43 M56 43Q62 48 68 43'),
  happy: line('M32 45Q38 37 44 45 M56 45Q62 37 68 45', 4),
  sad: `<circle cx="39" cy="45" r="4.4" fill="${INK}"/><circle cx="61" cy="45" r="4.4" fill="${INK}"/>${line('M31 38L42 34 M69 38L58 34', 3)}`,
};
/** ペンギン。体の色のほか、青は毛糸の帽子、赤は頭の羽で見分けられる */
export function penguinBody(side: Side, mood: Mood = 'normal'): string {
  const c = config.sides[side]!.color;
  const up = mood === 'happy'; // 勝つと羽を上げる
  const wing = up ? 'M20 52C8 44 3 32 6 25C15 27 24 36 27 46Z' : 'M19 45C8 53 4 68 9 77C18 74 24 65 25 54Z';
  const wings = `<path d="${wing}"/><path d="${wing}" transform="matrix(-1 0 0 1 100 0)"/>`;
  return (
    `<ellipse cx="37" cy="92" rx="12" ry="5.5" fill="#f29a1f"/><ellipse cx="63" cy="92" rx="12" ry="5.5" fill="#f29a1f"/>` +
    `<g fill="${c}">${wings}</g><g fill="#0b2036" opacity=".24">${wings}</g>` +
    (side === 0 ? `<path d="M46 12C40 7 39 3 41 0C46 1 49 5 50 9C51 4 55 1 60 2C61 6 58 10 54 12Z" fill="${c}"/>` : '') +
    `<path d="M50 8C73 8 85 31 85 57C85 81 70 93 50 93C30 93 15 81 15 57C15 31 27 8 50 8Z" fill="${c}"/>` +
    `<path d="M62 10.500C77 17 85 36 85 57C85 81 70 93 50 93C45 93 40 92 36 91C62 88 76 72 76 48C76 32 70 18 62 10.500Z" fill="#0b2036" opacity=".18"/>` +
    `<path d="M50 34C44 22 25 24 25 42C25 50 28 54 28 62C28 78 37 88 50 88C63 88 72 78 72 62C72 54 75 50 75 42C75 24 56 22 50 34Z" fill="#fff"/>` +
    `<path d="M72 62C72 78 63 88 50 88C41 88 34 83 31 75C45 82 62 78 72 62Z" fill="#b9d6ea" opacity=".6"/>` +
    `<ellipse cx="31" cy="53" rx="4.8" ry="3.2" fill="#ff8f8f" opacity=".65"/><ellipse cx="69" cy="53" rx="4.8" ry="3.2" fill="#ff8f8f" opacity=".65"/>` +
    EYES[mood] +
    (up ? `<path d="M42 49Q50 45 58 49Q56 61 50 62Q44 61 42 49Z" fill="#f29a1f"/><path d="M45.5 52.500Q50 50.5 54.5 52.500Q53 58 50 58.500Q47 58 45.5 52.500Z" fill="#a8401c"/>` : `<path d="M42 50Q50 45 58 50Q55 58 50 59Q45 58 42 50Z" fill="#f29a1f"/><path d="M43 51Q50 54 57 51" fill="none" stroke="#b5620a" stroke-width="1.8"/>`) +
    (side === 1
      ? `<path d="M23 27C27 11 38 4 50 4C62 4 73 11 77 27C60 20 40 20 23 27Z" fill="#8fc9ee"/><path d="M36 8L33 23 M50 5V21 M64 8L67 23" stroke="#4b93c6" stroke-width="3" fill="none"/><path d="M21 30Q50 16 79 30L77 22Q50 9 23 22Z" fill="#fff" stroke="#4b93c6" stroke-width="2"/><circle cx="50" cy="4" r="6.5" fill="#fff" stroke="#4b93c6" stroke-width="2"/>`
      : `<ellipse cx="34" cy="20" rx="8" ry="4" transform="rotate(-38 34 20)" fill="#fff" opacity=".38"/>`)
  );
}
const SHADOW = '<ellipse cx="50" cy="93" rx="36" ry="7" fill="#1d5c88" opacity=".28"/>';
export const penguinSvg = (side: Side, mood?: Mood): string => `<svg viewBox="-2 -4 104 104" aria-hidden="true">${SHADOW}<g class="bird">${penguinBody(side, mood)}</g></svg>`;

export const fishBody =
  '<ellipse cx="50" cy="84" rx="34" ry="5" fill="#1d5c88" opacity=".18"/>' +
  '<path d="M66 50C76 44 84 32 93 28C91 40 90 46 90 51C90 57 92 64 94 73C84 69 76 58 66 52Z" fill="#e4690c"/>' +
  '<path d="M38 33C44 20 56 17 64 21C60 26 60 31 60 36Z" fill="#e4690c"/>' +
  '<path d="M6 52C16 30 38 24 54 31C66 36 73 45 78 51C72 60 64 69 52 73C35 78 15 72 6 52Z" fill="#ff9a2e"/>' +
  '<path d="M9 57C18 66 36 68 52 64C63 61 72 56 78 51C72 60 64 69 52 73C35 78 17 73 9 57Z" fill="#ffd28a"/>' +
  '<path d="M46 30C52 42 52 60 46 74 M58 33.500C63 43 63 59 58 70" fill="none" stroke="#fff" stroke-width="5" opacity=".85"/>' +
  '<path d="M34 51C42 48 45 55 41 62C36 62 32 58 34 51Z" fill="#e4690c"/>' +
  `<circle cx="23" cy="46" r="6.5" fill="#fff"/><circle cx="22" cy="46" r="3.8" fill="${INK}"/><circle cx="23.5" cy="44.5" r="1.3" fill="#fff"/>` +
  '<path d="M20 36C29 30 38 29 44 31" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>';
export const fishSvg = `<svg viewBox="0 0 100 100" aria-hidden="true">${fishBody}</svg>`;

/** 岩：面ごとに明るさを変え、上に雪 */
export const rockBody =
  '<ellipse cx="51" cy="88" rx="45" ry="8" fill="#1d5c88" opacity=".28"/>' +
  '<path d="M6 80L14 44L36 14L64 10L86 36L95 78L74 91L24 90Z" fill="#6b7785"/>' +
  '<path d="M36 14L64 10L58 42L30 46L14 44Z" fill="#a5b1bd"/><path d="M14 44L30 46L36 90L24 90L6 80Z" fill="#8996a3"/><path d="M58 42L86 36L95 78L74 91L66 66Z" fill="#4f5b68"/><path d="M30 46L58 42L66 66L74 91L36 90Z" fill="#74818e"/>' +
  '<path d="M12 48C13 40 24 22 36 13C46 7 58 6 65 9C75 17 83 28 87 38C82 45 76 40 73 34C69 43 60 44 56 35C50 48 39 45 38 36C32 49 18 53 12 48Z" fill="#fff"/>' +
  '<path d="M12 48C18 53 32 49 38 36C39 45 50 48 56 35C60 44 69 43 73 34C76 40 82 45 87 38C84 35 80 34 77 28C72 36 63 36 58 27C52 38 43 37 38 28C31 41 20 44 12 48Z" fill="#cfe4f3"/>';
export const rockSvg = `<svg viewBox="0 0 100 100" aria-hidden="true">${rockBody}</svg>`;

const place = (x: number, y: number, size: number, body: string) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${body}</g>`;

/** 盤の絵 520×520（シェア画像・og.png）。席0 の側が下 */
export function boardSvg(st: Pick<State, 'B' | 'P' | 'seatSide'>, moodOf: (pen: number) => Mood = () => 'normal', px = 520): string {
  const at = (p: number): [number, number] => {
    const v = viewOf(p, st.seatSide);
    return [18 + (v % 7) * 69.2, 14 + Math.floor(v / 7) * 69.2];
  };
  const tiles = st.B.map((c, p) => {
    const [x, y] = at(p);
    const v = viewOf(p, st.seatSide);
    return (
      `<rect x="${x + 1.5}" y="${y + 1.5}" width="66" height="66" rx="11" fill="${v % 2 ? '#e6f1fb' : '#f2f9ff'}"/><path d="M${x + 12} ${y + 24}L${x + 24} ${y + 12}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` +
      (c === 1 ? place(x + 5, y + 3, 60, rockBody) : c === 2 ? place(x + 7, y + 7, 55, fishBody) : '')
    );
  });
  const pens = st.P.map((p, i) => [i, ...at(p)] as const).sort((a, b) => a[2] - b[2]).map(([i, x, y]) => place(x + 4, y + 1, 62, SHADOW + penguinBody(sideOfPen(i), moodOf(i))));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 520 520"><rect y="14" width="520" height="506" rx="34" fill="#3f8fc4"/><rect width="520" height="508" rx="34" fill="#9fd2ef"/>` +
    `<rect x="4" y="3" width="512" height="500" rx="31" fill="#cfe4f6"/>${tiles.join('')}${pens.join('')}</svg>`
  );
}

/** タイトルの場面：赤いペンギンがすべってきて、岩の手前の魚の上でぴたっと止まる（動きは style.css） */
export const sceneSvg = (): string =>
  `<svg class="scene" viewBox="0 0 600 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">` +
  `<circle cx="492" cy="150" r="34" fill="#fff6d2"/>` +
  `<path d="M-10 250L60 168L96 196L142 142L214 250Z" fill="#fff"/><path d="M142 142L214 250H150L128 205Z M60 168L96 196L84 250H52Z" fill="#b5daee"/>` +
  `<path d="M352 250L412 186L446 206L500 158L612 250Z" fill="#fff"/><path d="M500 158L612 250H520L488 208Z M412 186L446 206L430 250H404Z" fill="#b5daee"/>` +
  `<rect y="246" width="600" height="154" fill="#2f8fc6"/><g class="waves" fill="none" stroke="#7cc3e8" stroke-width="4" stroke-linecap="round"><path d="M30 266h46 M120 276h28 M520 264h50 M430 272h24"/></g>` +
  `<path d="M26 316L70 280H536L578 316L560 372H44Z" fill="#6db9e2"/><path d="M26 316L70 280H536L578 316L566 342Q520 352 470 344T360 348T240 343T120 348T36 340Z" fill="#cfe9f8"/><path d="M26 314L70 278H536L578 314L570 328Q500 338 420 330T250 332T34 328Z" fill="#fff"/>` +
  `<path d="M150 312H330" stroke="#cfe4f6" stroke-width="7" stroke-linecap="round" stroke-dasharray="46 18 90 14"/>` +
  place(66, 208, 82, SHADOW + penguinBody(1)) +
  place(462, 220, 104, rockBody) +
  `<g class="s-fish">${place(376, 262, 66, fishBody)}</g>` +
  `<g class="s-slide"><g class="s-lean">${place(350, 206, 118, SHADOW + `<g class="s-a">${penguinBody(0)}</g><g class="s-b">${penguinBody(0, 'happy')}</g>`)}</g></g>` +
  `</svg>`;
