import {
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  themeAttribute,
  type ThemePreference,
} from "@/lib/theme";

/**
 * Aplica la preferencia en el documento y la persiste en la cookie que lee el
 * layout en el servidor. Solo se llama desde el navegador.
 */
export function applyThemePreference(preference: ThemePreference): void {
  document.cookie = `${THEME_COOKIE}=${preference}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;

  const attribute = themeAttribute(preference);
  const root = document.documentElement;
  if (attribute) root.setAttribute("data-theme", attribute);
  else root.removeAttribute("data-theme");
}
