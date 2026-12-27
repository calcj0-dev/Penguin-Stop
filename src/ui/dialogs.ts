// ダイアログ（遊び方・確認・結果で使う）
import { sfx } from '../audio';
import { seo } from '../data';
import { getLocale, t } from '../i18n';
import { esc, rulesHtml } from './about';

/** ダイアログを開き、押された data-v の値を返す（Esc で閉じたら 'cancel'） */
export function openDialog(html: string, cls = '', onOpen?: (d: HTMLDialogElement) => void): Promise<string> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = `dlg ${cls}`;
    d.innerHTML = html;
    document.body.append(d);
    d.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
      if (b) d.close(b.dataset.v);
    });
    d.addEventListener('close', () => {
      d.remove();
      resolve(d.returnValue || 'cancel');
    });
    d.showModal();
    d.scrollTop = 0; // 開くと下のボタンが選ばれ、そこまで動いてしまうため、上に戻す
    onOpen?.(d);
  });
}
export const button = (value: string, label: string, cls = ''): string => `<button class="btn ${cls}" data-v="${value}">${esc(label)}</button>`;

export async function confirmDialog(text: string): Promise<boolean> {
  sfx.tap();
  return (await openDialog(`<p class="ask">${esc(text)}</p><div class="row">${button('no', t('no'), 'plain')}${button('yes', t('yes'))}</div>`)) === 'yes';
}
export function rulesDialog(): void {
  sfx.tap();
  void openDialog(`<h2>${esc(t('rules'))}</h2>${rulesHtml(seo.pages[getLocale()])}<div class="row">${button('ok', t('ok'))}</div>`, 'howto');
}
