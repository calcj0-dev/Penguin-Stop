# ぴたっとペンギン（Penguin Stop!）

止まれないペンギンを交互にすべらせて、先に魚の上でぴたっと止めたほうが勝ちの、2人用ボードゲーム。盤は対局のたびに変わる。CPU 対戦（3段階）と、1台で向かい合う2人対戦ができるブラウザゲーム。

- 日本語：https://penguin-stop.vercel.app/　英語：https://penguin-stop.vercel.app/en/
- まとめサイト：https://app-lab-rust.vercel.app

## 開発

```sh
npm install
npm run dev        # 手元で動かす
npm test           # ルール・照合・盤・自動対戦・data・SEO・使ってはいけない言葉
npm run build      # dist/ に日英2ページを作る
node tools/screens.mjs [写真のフォルダ] [名前でしぼる]   # 画面のテスト（ビルドのあと。最後まで遊ぶ）
BASE_URL=https://penguin-stop.vercel.app node tools/screens.mjs   # 公開した URL で同じテスト（Git Bash）
node tools/og/build.mjs                  # og.png とアイコンを作り直す
python sim/make_fixtures.py              # 照合の答えを作り直す（sim/rules.py を直したとき）
python sim/crosscheck.py                 # sim の Python 版と JS 版の照合
node sim/strength.js 100                 # CPU の強さの自動対戦
```

- ルールの正しさの基準は `sim/rules.py`。ルール・盤の作り方・CPU を直すときは、先にこれとテストを直し、照合が 0 件になってから `src/core/` に移す。釣り合いが変わりそうなら自動対戦で確かめ直す
- 版は `package.json` だけに書く
- 画面の言葉は `src/data/i18n/`、題名・説明文・遊び方は `src/data/seo.json`、色・手数の上限・CPU の数字は `src/data/config.json`
- 絵はすべて SVG のコードで描いている（`src/ui/art.ts`）。AI で作った画像は使っていない
- URL に `?time` を付けると、対局画面に「つよい」が考えた時間・読んだ深さ・盤づくりの時間が出る（スマホで測る用）
- 進み具合は [docs/ロードマップ.md](docs/ロードマップ.md)
