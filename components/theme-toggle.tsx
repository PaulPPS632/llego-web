"use client";

import { useState } from "react";

import { MoonIcon, SunIcon, SystemIcon } from "@/components/icons";
import { applyThemePreference } from "@/lib/theme-client";
import type { ThemePreference } from "@/lib/theme";

const OPTIONS: {
  value: ThemePreference;
  label: string;
  Icon: typeof SunIcon;
}[] = [
  { value: "system", label: "Seguir al sistema", Icon: SystemIcon },
  { value: "light", label: "Tema claro", Icon: SunIcon },
  { value: "dark", label: "Tema oscuro", Icon: MoonIcon },
];

/**
 * Conmutador de tres estados. La preferencia se guarda en una cookie que el
 * layout lee en el servidor, así que la página llega ya pintada con el tema
 * correcto y no hay parpadeo al hidratar.
 */
export function ThemeToggle({ preference }: { preference: ThemePreference }) {
  const [current, setCurrent] = useState(preference);

  function choose(next: ThemePreference) {
    setCurrent(next);
    applyThemePreference(next);
  }

  return (
    <div
      role="group"
      aria-label="Tema"
      className="flex items-center gap-0.5 rounded-plate border border-hairline bg-surface p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = current === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={`grid size-7 place-items-center rounded-[0.25rem] transition-colors ${
              active
                ? "bg-brand text-on-brand"
                : "text-ink-faint hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
