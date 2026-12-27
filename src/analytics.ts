// 計測は Vercel だけ。公開版でだけ動かす。読み込めなくても遊べる
import { inject } from '@vercel/analytics';

export function initAnalytics(): void {
  if (!import.meta.env.PROD) return;
  try {
    inject({ mode: 'production', framework: 'vanilla' });
  } catch {
    // 計測が動かなくても遊べる
  }
}
