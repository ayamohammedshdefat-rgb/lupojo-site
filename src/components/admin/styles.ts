/** Shared dashboard class names (dark LUPO theme, logical properties only). */

export const inputCls =
  'w-full min-h-12 rounded-2xl border border-line-strong bg-surface-2 px-4 py-3 text-[15px] leading-ui text-fg ' +
  'placeholder:text-muted/70 outline-none transition-colors duration-180 hover:border-white/25 focus:border-accent ' +
  'aria-[invalid=true]:border-danger disabled:opacity-60';

export const textareaCls = `${inputCls} min-h-28 resize-y leading-ar`;

export const labelCls = 'text-sm leading-ui font-semibold text-fg';
export const hintCls = 'text-xs leading-ui text-muted';
export const errorCls = 'text-xs leading-ui font-semibold text-danger';

const btn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm leading-ui font-bold ' +
  'transition-colors duration-180 disabled:cursor-not-allowed disabled:opacity-60';

export const primaryBtn = `${btn} bg-accent text-black hover:bg-accent-hi`;
export const secondaryBtn = `${btn} glass text-fg hover:bg-white/10`;
export const dangerBtn = `${btn} bg-danger/15 text-danger hover:bg-danger/25`;
export const ghostBtn = `${btn} px-3 text-muted hover:bg-white/5 hover:text-fg`;
export const iconBtn =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-180 hover:bg-white/10 hover:text-fg';

export const cardCls = 'rounded-[24px] border border-line bg-surface-1';
