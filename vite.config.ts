import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { seoPlugin } from './tools/seo-plugin.ts';

// 版は package.json の1か所だけに書き、ビルドで画面に出す
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

export default defineConfig({
  base: '/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [seoPlugin(pkg.version)],
  build: {
    rollupOptions: {
      // 日本語 / と英語 /en/ の2ページ（D10）
      input: { ja: 'index.html', en: 'en/index.html' },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
