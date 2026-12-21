import "server-only";

import type { RouteGeometry } from "@/lib/route-geometry-model";
import { callUpstream } from "@/lib/telemetry";
import type { Direction } from "@/lib/telemetry-model";

/**
 * Trazados y paraderos desde llego-telemetry-sync (/v1/geometria). El backend
 * ya los guarda en [lon, lat]; el navegador vuelve a validarlos con
 * parseRouteGeometry. Una ruta sin trazado simplemente no aparece.
 */
export async function fetchRouteGeometry(
  routeIds: string[],
  direction: Direction,
): Promise<RouteGeometry[]> {
  if (routeIds.length === 0) return [];

  const response = await callUpstream(
    "/v1/geometria",
    new URLSearchParams({ rutas: routeIds.join(","), sentido: String(direction) }),
  );
  if (!response.ok) {
    throw new Error(`No se pudieron leer los trazados: HTTP ${response.status}`);
  }
  return ((await response.json()) as { shapes: RouteGeometry[] }).shapes;
}
