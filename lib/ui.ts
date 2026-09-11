/**
 * Clases compartidas de los controles. Viven en un solo sitio para que los
 * botones de la portada, del login y de la cuenta no se separen con el tiempo.
 */
export const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-plate bg-brand px-5 font-semibold text-on-brand transition-colors hover:bg-brand-strong";

export const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-plate border border-hairline-strong bg-surface px-5 font-semibold text-ink transition-colors hover:bg-surface-muted";

export const quietButton =
  "inline-flex h-9 items-center justify-center gap-2 rounded-plate px-3 font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink";

export const pageShell = "mx-auto w-full max-w-5xl px-4 sm:px-6";
