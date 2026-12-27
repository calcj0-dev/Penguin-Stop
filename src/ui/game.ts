// 対局。ルールの状態（State）と画面の状態を分ける。
// 手助けの表示（魚に止まれる・相手が次に止まれる）は出さない（D6）。丸は、選んだペンギンの行き先だけ
import { sfx } from '../audio';
import { cloneState, legal, move, newGame, other, sideOfPen, squareName, stuckPens, viewOf, type Move, type Side, type State } from '../core/rules';
import { config } from '../data';
import { getLocale, orderName, sideName, t } from '../i18n';
import { endText, type Mode } from '../share/share';
import { esc } from './about';
import { fishSvg, penguinSvg, rockSvg } from './art';
import { rulesDialog } from './dialogs';
import { moodOf } from './mood';
import { showResult } from './result';
import { strongStats, think } from './thinker';

export type GameHandle = { stop: () => void };
type Seat = 0 | 1; // 0 あなた／1人目（下）、1 CPU／2人目（上）
const INTRO = 900;
const RESULT_DELAY = 1700;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function startGame(root: HTMLElement, mode: Mode, seatSide: Side | null, on: { again: (seatSide: Side) => void; title: () => void }): GameHandle {
  const t0 = performance.now();
  let st: State = newGame(Date.now() % 2147483647 || 7, seatSide);
  strongStats.board = Math.round(performance.now() - t0);
  let alive = true; // この対局が続いているか
  let round = 0; // 1手もどすたびに増える。前の予約（CPU の動き・結果）は、番号が違えば何もしない
  let sel = -1;
  let note = ''; // 休みのペンギンをタップしたときの一言
  let seen = false; // 結果の画面を閉じたか（「もう一度」は、そのあとに出す。決着した瞬間に盤がずれないように）
  const undo: State[] = [];

  const seat = st.seatSide;
  const two = mode === 'two';
  const seatOf = (s: Side): Seat => (s === seat ? 0 : 1);
  const sideAt = (k: Seat): Side => (k === 0 ? seat : other(seat));
  const isCpu = (s: Side) => !two && seatOf(s) === 1;
  const nameOf = (s: Side) => (two ? t(seatOf(s) === 0 ? 'p1' : 'p2') : seatOf(s) === 0 ? t('you') : t('cpu', { lv: t(mode) }));
  const human = () => alive && !st.over && !isCpu(st.turn);
  /** この対局・この番号のままなら動かす予約 */
  const later = (ms: number, f: () => void) => {
    const r = round;
    void wait(ms).then(() => alive && r === round && f());
  };
  const pos = (p: number) => {
    const v = viewOf(p, seat);
    return `left:${((v % 7) * 100) / 7}%;top:${(Math.floor(v / 7) * 100) / 7}%`;
  };

  const bar = (k: Seat) => {
    const s = sideAt(k);
    const tag = getLocale() === 'ja' ? `${sideName(s)}・${orderName(s)}` : `${sideName(s)}, ${orderName(s)}`;
    return `<div class="bar bar${k} side${s}${two && k === 1 ? ' flip' : ''}"><div class="chip">${penguinSvg(s)}</div><div class="msg"><div class="who">${esc(nameOf(s))}<span class="tag">${esc(tag)}</span></div><div class="say"></div></div></div>`;
  };
  const tile = (v: number) => {
    const p = viewOf(v, seat);
    const c = st.B[p]!;
    return c ? `<i class="${c === 1 ? 'rock' : 'fish'}" data-p="${p}" role="img" aria-label="${esc(`${t(c === 1 ? 'rock' : 'fish')} ${squareName(p)}`)}">${c === 1 ? rockSvg : fishSvg}</i>` : `<i data-p="${p}"></i>`;
  };
  root.innerHTML =
    `<main class="screen game${two ? ' two' : ''}">${bar(1)}` +
    `<div class="board" role="group" aria-label="${esc(t('boardLabel'))}"><div class="tiles">${Array.from({ length: 49 }, (_, v) => tile(v)).join('')}</div><div class="fx" aria-hidden="true"></div>` +
    `<div class="pens">${st.P.map((_, i) => `<button class="p" data-i="${i}"><span class="bird-box"></span></button>`).join('')}<span class="dots"></span></div></div>` +
    `<div class="banner" aria-live="polite"></div>${bar(0)}` +
    `<div class="after" hidden><button class="btn" id="again">${esc(t('again'))}</button><button class="btn plain" id="to-title">${esc(t('toTitle'))}</button></div>` +
    `<div class="links">${two ? '' : `<button class="pill" id="undo">${esc(t('undo'))}</button>`}<button class="pill" id="g-rules">${esc(t('rules'))}</button><button class="pill" id="quit">${esc(t('quit'))}</button><span class="think" hidden></span></div></main>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const pens = [...root.querySelectorAll<HTMLButtonElement>('.p')];
  const undoBtn = root.querySelector<HTMLButtonElement>('#undo');
  const showTime = new URLSearchParams(location.search).has('time');
  const say = (text: string) => {
    const el = $('.banner');
    el.innerHTML = text ? `<span>${esc(text)}</span>` : '';
  };

  function render(): void {
    const stuck = new Set(stuckPens(st).pens);
    pens.forEach((el, i) => {
      const s = sideOfPen(i);
      const p = st.P[i]!;
      const rest = !st.over && st.L[s] === i;
      const mood = moodOf(st, i);
      el.style.cssText = `${pos(p)};z-index:${2 + Math.floor(viewOf(p, seat) / 7)}`;
      if (el.dataset.mood !== mood) {
        el.dataset.mood = mood;
        el.firstElementChild!.innerHTML = penguinSvg(s, mood);
      }
      el.dataset.rest = t('restTag');
      el.classList.toggle('sel', i === sel);
      el.classList.toggle('rest', rest);
      el.classList.toggle('stuck', stuck.has(i));
      el.classList.toggle('can', human() && s === st.turn && !rest);
      el.classList.toggle('joy', st.reason === 'fish' && st.log.at(-1)?.[0] === i);
      el.tabIndex = human() && s === st.turn ? 0 : -1;
      el.setAttribute('aria-pressed', String(i === sel));
      el.setAttribute('aria-label', [sideName(s), squareName(p), rest ? t('restTag') : ''].filter(Boolean).join(' '));
    });
    const to = sel < 0 ? [] : [...new Set(legal(st).filter((m) => m[0] === sel).map((m) => m[1]))];
    $('.dots').innerHTML = to.map((p) => `<button class="to" data-t="${p}" style="${pos(p)}" aria-label="→ ${squareName(p)}"></button>`).join('');
    for (const k of [0, 1] as const) {
      const s = sideAt(k);
      const turn = !st.over && st.turn === s;
      const el = $(`.bar${k}`);
      el.classList.toggle('on', turn);
      el.classList.toggle('won', st.winner === s);
      el.classList.toggle('busy', turn && isCpu(s));
      const text = st.over ? (st.winner === null ? t('draw') : st.winner === s && st.reason === 'fish' ? t('winFish') : '') : !turn ? t('waiting') : isCpu(s) ? t('thinking') : note || t(sel >= 0 ? 'pickTarget' : 'pickPenguin');
      $(`.bar${k} .say`).textContent = text;
    }
    if (undoBtn) undoBtn.disabled = !undo.length || (!st.over && isCpu(st.turn));
    $('.after').hidden = !st.over || !seen;
    if (showTime) {
      $('.think').hidden = false;
      $('.think').textContent = t('thinkTime', { ms: strongStats.ms, d: strongStats.depth, b: strongStats.board });
    }
  }

  /** すべった跡と、止まった所の雪しぶき */
  function effects(i: number, from: number, to: number): void {
    const [a, b] = [viewOf(from, seat), viewOf(to, seat)];
    const [dx, dy] = [Math.sign((b % 7) - (a % 7)), Math.sign(Math.floor(b / 7) - Math.floor(a / 7))];
    const cells = Math.max(Math.abs((b % 7) - (a % 7)), Math.abs(Math.floor(b / 7) - Math.floor(a / 7)));
    const deg = dx > 0 ? 0 : dx < 0 ? 180 : dy > 0 ? 90 : -90;
    const flakes = Array.from({ length: 8 }, (_, k) => `<b style="--a:${deg + 180 + (k - 3.5) * 24}deg;--d:${26 + ((k * 7) % 5) * 5}px"></b>`).join('');
    $('.fx').innerHTML = `<div class="trail" style="${pos(from)};--n:${cells};--deg:${deg}deg"></div><div class="puff" style="${pos(to)};--dx:${dx};--dy:${dy}">${flakes}</div>`;
    const box = pens[i]!.firstElementChild as HTMLElement;
    box.style.setProperty('--dx', String(dx));
    box.style.setProperty('--dy', String(dy));
    box.classList.remove('go');
    void box.offsetWidth; // 続けて同じ動きでも、最初から動かす
    box.classList.add('go');
  }

  function doMove(m: Move): void {
    if (!isCpu(st.turn) && !two) undo.push(cloneState(st));
    const from = st.P[m[0]]!;
    move(st, m);
    sel = -1;
    note = '';
    sfx.slide();
    if (st.reason !== 'fish') sfx.bump();
    say('');
    render();
    effects(m[0], from, m[1]);
    if (st.over) finish();
    else cpuTurn();
  }
  function cpuTurn(): void {
    if (st.over || !isCpu(st.turn)) return;
    const r = round;
    void Promise.all([think(st, mode as Exclude<Mode, 'two'>), wait(config.cpuDelayMs)]).then(([m]) => alive && r === round && doMove(m));
  }

  function finish(): void {
    const w = st.winner;
    const lost = !two && w !== null && w !== seat;
    const text = endText(st, two ? sideName(st.turn) : nameOf(st.turn));
    // すべり終わってから知らせる
    later(260, () => {
      say(text);
      if (w === null) sfx.draw();
      else if (lost) sfx.lose();
      else sfx.win();
      if (st.reason === 'fish') $('.fx').insertAdjacentHTML('beforeend', `<div class="burst" style="${pos(st.log.at(-1)![1])}">${Array.from({ length: 14 }, (_, k) => `<b style="--a:${(k * 360) / 14}deg;--c:${['#ffb01f', '#fff', '#ff7f50'][k % 3]};--d:${46 + (k % 3) * 16}px"></b>`).join('')}</div>`);
    });
    later(RESULT_DELAY, async () => {
      const r = round;
      const heading = w === null ? t('draw') : two ? t('sideWins', { side: sideName(w), name: nameOf(w) }) : t(lost ? 'youLose' : 'youWin');
      const act = await showResult(st, mode, heading, text, w === null ? 'normal' : lost ? 'sad' : 'happy');
      seen = true;
      if (!alive || r !== round) return;
      if (act === 'again') again();
      else if (act === 'title') leave();
      else render();
    });
  }
  const again = () => {
    alive = false;
    sfx.tap();
    on.again(other(seat)); // 新しい盤で、先手・後手を交代（D5）
  };
  const leave = () => {
    alive = false;
    sfx.tap();
    on.title();
  };

  $('.pens').addEventListener('click', (e) => {
    if (!human()) return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b?.dataset.t !== undefined) return doMove([sel, Number(b.dataset.t)]);
    const i = b ? Number(b.dataset.i) : -1;
    if (i >= 0 && sideOfPen(i) !== st.turn) return;
    const resting = i >= 0 && st.L[st.turn] === i;
    note = resting ? t('resting') : '';
    const next = i === sel || resting ? -1 : i; // もう一度タップすると選ぶのをやめる
    if (next >= 0) sfx.tap();
    else if (sel >= 0 || resting) sfx.cancel();
    sel = next;
    render();
  });
  undoBtn?.addEventListener('click', () => {
    const back = undo.pop();
    if (!back) return;
    round++;
    st = back;
    sel = -1;
    note = '';
    seen = false;
    sfx.cancel();
    say('');
    $('.fx').innerHTML = '';
    render();
  });
  $('#again').addEventListener('click', again);
  $('#to-title').addEventListener('click', leave);
  $('#quit').addEventListener('click', leave);
  $('#g-rules').addEventListener('click', rulesDialog);

  say(t('firstIs', { name: nameOf(0) }));
  render();
  if (isCpu(st.turn)) later(INTRO, cpuTurn);
  return { stop: () => void (alive = false) };
}
