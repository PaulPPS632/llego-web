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

/**
 * Tema ya resuelto, con "system" incluido. Se lee de `color-scheme`, que
 * globals.css calcula para los tres estados, en lugar de repetir aquí la
 * lógica: así el mapa no puede discrepar del resto de la página.
 */
export function resolvedTheme(): "light" | "dark" {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  return scheme.includes("dark") ? "dark" : "light";
}

/**
 * Avisa cuando el tema resuelto cambia. Son dos fuentes: el conmutador, que
 * escribe `data-theme` en <html>, y el sistema operativo cuando la preferencia
 * es "system".
 */
export function subscribeResolvedTheme(
  onChange: (theme: "light" | "dark") => void,
): () => void {
  let current = resolvedTheme();
  const notify = () => {
    const next = resolvedTheme();
    if (next !== current) {
      current = next;
      onChange(next);
    }
  };

  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", notify);

  return () => {
    observer.disconnect();
    media.removeEventListener("change", notify);
  };
}
