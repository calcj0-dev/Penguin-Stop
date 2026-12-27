// シェア画像 1200×630（D9）：左に名前・結果・勝ち方と手数・URL、右に最後の盤面
import type { State } from '../core/rules';
import { pageUrl } from '../data';
import { phrases } from '../ui/about';
import { getLocale, t } from '../i18n';
import { boardSvg } from '../ui/art';
import { moodOf } from '../ui/mood';

const loadSvg = (svg: string): Promise<HTMLImageElement> =>
  new Promise((ok, ng) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = ng;
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number): number {
  // 日本語は切れ目で改行する。それでも長いときは1文字ずつ
  const parts = getLocale() === 'ja' ? phrases(text).flatMap((s) => (g.measureText(s).width > w ? [...s] : [s])) : text.split(/(?<= )/);
  let line = '';
  for (const s of parts) {
    if (line && g.measureText(line + s).width > w) {
      g.fillText(line, x, y);
      y += lh;
      line = '';
    }
    line += line ? s : s.trimStart();
  }
  g.fillText(line, x, y);
  return y;
}

export async function resultImage(st: State, heading: string, sub: string): Promise<Blob> {
  const board = await loadSvg(boardSvg(st, (i) => moodOf(st, i), 558));
  await document.fonts?.ready;
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const g = c.getContext('2d')!;
  const head = (s: number) => `400 ${s}px "Mochiy Pop One","Hiragino Maru Gothic ProN",sans-serif`;
  const body = (s: number) => `700 ${s}px "Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif`;
  // 空と海と、遠くの氷山
  g.fillStyle = '#c9eafa';
  g.fillRect(0, 0, 1200, 630);
  g.fillStyle = '#fff';
  g.fill(new Path2D('M-20 520L120 400L190 448L300 360L520 520Z M640 520L860 380L960 440L1080 350L1260 520Z'));
  g.fillStyle = '#2879ab';
  g.fillRect(0, 512, 1200, 118);
  g.fillStyle = '#16324a';
  g.font = head(44);
  g.fillText(t('title'), 56, 98);
  g.fillStyle = st.winner === null ? '#16324a' : st.winner === 0 ? '#c2342c' : '#1f5c9e';
  g.font = head(58);
  const y = wrap(g, heading, 56, 206, 530, 72);
  g.fillStyle = '#16324a';
  g.font = body(32);
  wrap(g, sub, 56, y + 66, 520, 46);
  g.fillStyle = '#fff';
  g.font = body(27);
  g.fillText(pageUrl(getLocale()).replace(/^https:\/\/|\/$/g, ''), 56, 582);
  g.drawImage(board, 610, 36, 558, 558);
  return new Promise((ok, ng) => c.toBlob((b) => (b ? ok(b) : ng(new Error('画像を作れませんでした'))), 'image/png'));
}
