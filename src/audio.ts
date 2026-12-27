// 効果音。音のファイルは使わず Web Audio で作る（ほかの作品から流用）。
// 最初の操作まで鳴らさない。音のオン・オフは端末に保存する

import { load, save } from './storage';

let ctx: AudioContext | null = null;
let on = load<boolean>('sound', true);

export const isSoundOn = (): boolean => on;

export function setSound(v: boolean): void {
  on = v;
  save('sound', v);
}

/** 最初のタッチ・クリックで呼ぶ（iOS 対策） */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

type Tone = { freq: number; to?: number; type?: OscillatorType; at?: number; dur: number; gain?: number };

function play(tones: Tone[]): void {
  if (!on || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const tone of tones) {
    const t0 = now + (tone.at ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(tone.freq, t0);
    if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, t0 + tone.dur);
    const peak = tone.gain ?? 0.12;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + tone.dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + tone.dur + 0.02);
  }
}

const tri = (freqs: number[], step: number, dur: number, gain: number): Tone[] =>
  freqs.map((freq, i) => ({ freq, type: 'triangle', at: i * step, dur, gain }));

export const sfx = {
  /** ボタン・ペンギンを選ぶ：コッ */
  tap: () => play([{ freq: 660, type: 'triangle', dur: 0.06, gain: 0.07 }]),
  /** 選ぶのをやめる：コトッ（低め） */
  cancel: () => play([{ freq: 440, to: 330, type: 'triangle', dur: 0.08, gain: 0.07 }]),
  /** すべる：シューッ */
  slide: () => play([{ freq: 900, to: 300, dur: 0.24, gain: 0.06 }, { freq: 1800, to: 700, type: 'triangle', dur: 0.2, gain: 0.02 }]),
  /** ぶつかって止まる：コツン */
  bump: () => play([{ freq: 170, to: 90, type: 'square', at: 0.23, dur: 0.09, gain: 0.06 }, { freq: 1500, to: 900, type: 'triangle', at: 0.23, dur: 0.04, gain: 0.05 }]),
  win: () => play(tri([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.1, 0.3, 0.11)),
  lose: () => play(tri([392, 329.63, 261.63], 0.18, 0.32, 0.09)),
  draw: () => play([{ freq: 440, dur: 0.2, gain: 0.08 }, { freq: 440, at: 0.2, dur: 0.2, gain: 0.08 }]),
};
