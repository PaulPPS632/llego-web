"use client";

import { useSyncExternalStore } from "react";

import { MoonIcon, SunIcon } from "@/components/icons";
import { applyThemePreference, resolvedTheme, subscribeResolvedTheme } from "@/lib/theme-client";
import type { ThemePreference } from "@/lib/theme";

/**
 * Interruptor claro/oscuro. Sin cookie manda el sistema; el primer toque fija
 * lo contrario de lo que se ve, y desde ahí manda la elección del usuario.
 *
 * La posición de la perilla la pinta CSS (variante `dark:`), no React: con el
 * tema del sistema el servidor no sabe cuál toca, y así no salta al hidratar.
 */
export function ThemeToggle({ preference }: { preference: ThemePreference }) {
  const theme = useSyncExternalStore(subscribeResolvedTheme, resolvedTheme, () =>
    preference === "dark" ? "dark" : "light",
  );
  const dark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Tema oscuro"
      title={dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      onClick={() => applyThemePreference(dark ? "light" : "dark")}
      className="group grid h-11 place-items-center rounded-full px-0.5"
    >
      <span className="relative flex h-8 w-15 items-center justify-between rounded-full border border-hairline-strong bg-surface-muted px-2 text-ink-faint transition-colors group-hover:text-ink">
        <SunIcon className="size-4" />
        <MoonIcon className="size-4" />
        <span
          aria-hidden="true"
          className="absolute top-0.5 left-0.5 grid size-6.5 place-items-center rounded-full bg-brand text-on-brand transition-transform duration-200 ease-out dark:translate-x-7"
        >
          <SunIcon className="size-4 dark:hidden" />
          <MoonIcon className="hidden size-4 dark:block" />
        </span>
      </span>
    </button>
  );
}
