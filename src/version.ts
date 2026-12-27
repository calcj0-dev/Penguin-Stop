// 画面に出す版。値は package.json からビルドで入る（版は package.json だけに書く）
export const APP_VERSION: string = __APP_VERSION__;
export const formatVersion = (v: string): string => `v${v}`;
