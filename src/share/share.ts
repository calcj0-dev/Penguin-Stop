// シェアの文（D9）：勝ち負けと手数だけの短い文。最後にハッシュタグ（日本語だけ）
import type { Level } from '../core/cpu';
import { stuckPens, type State } from '../core/rules';
import { config, pageUrl, type Locale } from '../data';
import { getLocale, sideName, t, type MsgKey } from '../i18n';

export type Mode = Level | 'two';

export function shareText(st: Pick<State, 'winner' | 'ply' | 'seatSide'>, mode: Mode, loc: Locale = getLocale()): string {
  const { winner: w } = st;
  const key: MsgKey = mode === 'two' ? (w === null ? 'shareTwoDraw' : 'shareTwo') : w === null ? 'shareDraw' : w === st.seatSide ? 'shareWin' : 'shareLose';
  const text = t(key, { lv: t(mode, {}, loc), n: st.ply, side: w === null ? '' : sideName(w, loc) }, loc);
  return [text, config.share.hashtag[loc]].filter(Boolean).join(' ');
}
/** 終わり方の一言。loser：動けなくなった側の呼び名 */
export function endText(st: State, loser: string): string {
  switch (st.reason) {
    case 'nomove': return t('winNomove', { name: loser, k: stuckPens(st).blocked });
    case 'repeat': return t('drawRepeat');
    case 'maxply': return t('drawMax');
    default: return t('winFish');
  }
}

export const xIntentUrl = (text: string, loc: Locale = getLocale()): string =>
  `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(pageUrl(loc))}`;

const file = (blob: Blob) => new File([blob], 'penguin-stop.png', { type: 'image/png' });
export function canShareImage(blob: Blob): boolean {
  try {
    return navigator.canShare?.({ files: [file(blob)] }) ?? false;
  } catch {
    return false;
  }
}
export async function shareWithImage(text: string, blob: Blob): Promise<void> {
  try {
    await navigator.share({ files: [file(blob)], text: `${text} ${pageUrl(getLocale())}` });
  } catch {
    // 閉じただけのときも来る。何もしない
  }
}
