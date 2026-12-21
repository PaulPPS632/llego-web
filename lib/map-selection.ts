/**
 * Selección del mapa en la URL: `/mapa?rutas=209,301&sentido=1`.
 *
 * Isomorfo a propósito. El servidor lo usa en app/mapa/page.tsx para que un
 * enlace compartido llegue con la selección ya pintada en el primer HTML, y el
 * cliente lo usa para mantener la URL al día sin volver a pedir nada.
 */
import type { RoutePlateData, RouteLine } from "@/lib/route-model";
import { UNGROUPED } from "@/lib/route-model";
import { MAX_ROUTES, ROUTE_ID, type Direction } from "@/lib/telemetry-model";

type Param = string | string[] | undefined;

function first(raw: Param): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * IDs válidos, sin duplicados, en el orden del catálogo y hasta el tope.
 *
 * Se valida contra el catálogo, no solo contra el formato: así un enlace viejo
 * con una ruta que ya no existe no provoca un 404 del microservicio en cada
 * sondeo.
 */
export function parseRouteIds(raw: Param, catalog: RoutePlateData[]): string[] {
  const value = first(raw);
  if (!value) return [];
  const asked = new Set(
    value.split(",").filter((id) => id.length > 0 && ROUTE_ID.test(id)),
  );
  return catalog
    .filter((route) => asked.has(route.id))
    .slice(0, MAX_ROUTES)
    .map((route) => route.id);
}

/**
 * Última selección del mapa, con el mismo formato que la URL. Sobrevive a ir
 * a Rutas o Favoritos y volver, y a cerrar el navegador: quien sigue un bus
 * suele mirar las mismas rutas cada día. Va en cookie y no en localStorage
 * para que el servidor pinte el mapa con ellas desde el primer HTML.
 */
export const MAP_COOKIE = "llego-mapa";

export function parseDirection(raw: Param): Direction {
  return first(raw) === "2" ? 2 : 1;
}

export function selectionToQuery(routeIds: string[], direction: Direction): string {
  const params = new URLSearchParams();
  if (routeIds.length > 0) params.set("rutas", routeIds.join(","));
  params.set("sentido", String(direction));
  return params.toString();
}

/** Alterna una ruta respetando el tope. Devuelve la lista igual si no cabe. */
export function toggleRoute(current: string[], routeId: string): string[] {
  if (current.includes(routeId)) return current.filter((id) => id !== routeId);
  if (current.length >= MAX_ROUTES) return current;
  return [...current, routeId];
}

/**
 * Color por ruta. Siempre el de su línea, aunque varias rutas seleccionadas la
 * compartan: ese color significa algo en todo el producto y cambiarlo aquí para
 * desambiguar rompería esa lectura. Lo que distingue dos rutas de la misma
 * línea es el número, que se rotula sobre el bus a partir de cierto zoom.
 */
export function routeColors(routes: RoutePlateData[]): Record<string, string> {
  const colors: Record<string, string> = {};
  for (const route of routes) colors[route.id] = (route.line ?? UNGROUPED).color;
  return colors;
}

export function lineOf(route: RoutePlateData): RouteLine {
  return route.line ?? UNGROUPED;
}
