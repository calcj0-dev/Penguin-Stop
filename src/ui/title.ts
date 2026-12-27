// タイトル画面：動く場面と名前・相手・はじめる。下に説明（D7・D10）
import { sfx } from '../audio';
import { LEVELS } from '../core/cpu';
import { portalUrl, seo } from '../data';
import { getLocale, t } from '../i18n';
import type { Mode } from '../share/share';
import { load, save } from '../storage';
import { aboutHtml, esc } from './about';
import { fishSvg, penguinSvg, sceneSvg } from './art';
import { rulesDialog } from './dialogs';

const MODES: readonly Mode[] = [...LEVELS, 'two'];
/** 強さは魚の数（1〜3匹）、2人は赤と青のペンギン */
const icon = (m: Mode): string => (m === 'two' ? penguinSvg(0) + penguinSvg(1) : fishSvg.repeat(LEVELS.indexOf(m) + 1));

export function renderTitle(root: HTMLElement, onStart: (mode: Mode) => void): void {
  const saved = load<Mode>('opp', 'normal');
  let mode: Mode = MODES.includes(saved) ? saved : 'normal';
  root.innerHTML =
    `<main class="screen title-screen"><div class="hero">${sceneSvg()}<h1>${esc(t('title'))}</h1></div>` +
    `<div class="side"><p class="lead">${esc(t('lead'))}</p>` +
    `<section class="panel"><h2 class="label">${esc(t('opponent'))}</h2><div class="seg">${MODES.map((m) => `<button data-set="${m}" class="opp-${m}"><span class="ic" aria-hidden="true">${icon(m)}</span><span>${esc(t(m))}</span></button>`).join('')}</div>` +
    `<button class="btn start" id="start">${esc(t('start'))}</button></section>` +
    `<div class="links"><button class="pill" id="rules">${esc(t('rules'))}</button><a href="${esc(portalUrl('title'))}">${esc(t('portal'))}</a></div></div>` +
    `${aboutHtml(seo.pages[getLocale()])}</main>`;
  const mark = () => root.querySelectorAll<HTMLElement>('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === mode)));
  mark();
  root.querySelector('.seg')!.addEventListener('click', (e) => {
    const v = (e.target as HTMLElement).closest<HTMLElement>('[data-set]')?.dataset.set;
    if (!v) return;
    save('opp', (mode = v as Mode));
    sfx.tap();
    mark();
  });
  root.querySelector('#start')!.addEventListener('click', () => {
    sfx.tap();
    onStart(mode);
  });
  root.querySelector('#rules')!.addEventListener('click', rulesDialog);
}
