// ボタンの共通スタイル（Tailwind のクラス）

const base =
  'inline-flex items-center justify-center gap-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

export const primaryButton = `${base} bg-teal-700 text-white hover:bg-teal-800 focus-visible:outline-teal-700`;
export const secondaryButton = `${base} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus-visible:outline-teal-700`;
export const dangerButton = `${base} border border-red-300 bg-white text-red-700 hover:bg-red-50 focus-visible:outline-red-700`;
