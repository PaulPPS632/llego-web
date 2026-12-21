/**
 * Filtro por línea en la URL: `/rutas?linea=roja`.
 *
 * Isomorfo, igual que lib/map-selection.ts y por el mismo motivo: el servidor
 * lo usa en app/rutas/page.tsx para que el enlace de la portada llegue con el
 * filtro ya aplicado en el primer HTML, y el cliente lo usa para mantener la
 * URL al día sin volver a pedir el catálogo.
 */
import { groupByLine, type RouteLine, type RoutePlateData } from "@/lib/route-model";

type Param = string | string[] | undefined;

/** Las líneas que de verdad tienen rutas, en el orden del catálogo. */
export function linesOf(routes: RoutePlateData[]): RouteLine[] {
  return groupByLine(routes).map((group) => group.line);
}

/**
 * ID de línea válido, o null para "todas".
 *
 * Se valida contra el catálogo y no contra una lista fija: las líneas salen
 * del backend, así que un `?linea=` que ya no existe tiene que caer en "todas" y
 * no en un listado vacío sin explicación.
 */
export function parseLineId(raw: Param, routes: RoutePlateData[]): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  return linesOf(routes).some((line) => line.id === value) ? value : null;
}

/** `/rutas` o `/rutas?linea=roja`. Sin parámetro vacío cuando no hay filtro. */
export function lineHref(lineId: string | null): string {
  return lineId ? `/rutas?linea=${encodeURIComponent(lineId)}` : "/rutas";
}
