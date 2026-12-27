// ペンギンの表情：休みは寝顔、決着したら勝った側は笑顔・負けた側は困り顔
import { sideOfPen, type State } from '../core/rules';
import type { Mood } from './art';

export function moodOf(st: State, pen: number): Mood {
  const s = sideOfPen(pen);
  if (st.over) return st.winner === null ? 'normal' : st.winner === s ? 'happy' : 'sad';
  return st.L[s] === pen ? 'sleep' : 'normal';
}
