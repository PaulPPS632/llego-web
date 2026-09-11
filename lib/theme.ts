/** Preferencia de tema, compartida entre el servidor y el conmutador. */
export const THEME_COOKIE = "llego-theme";

/** Un año: la preferencia no debería caducar sola. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export function parseTheme(value: string | undefined): ThemePreference {
  return THEME_PREFERENCES.includes(value as ThemePreference)
    ? (value as ThemePreference)
    : "system";
}

/**
 * Valor de `data-theme` para <html>. En "system" no se pone atributo: manda la
 * media query `prefers-color-scheme` de globals.css.
 */
export function themeAttribute(
  preference: ThemePreference,
): "light" | "dark" | undefined {
  return preference === "system" ? undefined : preference;
}
