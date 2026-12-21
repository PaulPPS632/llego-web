import type { Metadata } from "next";

import { MapShell } from "@/components/map-shell";
import { parseDirection, parseRouteIds } from "@/lib/map-selection";
import { listFavoriteRouteIds, listRoutes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Mapa",
  description: "Dónde están ahora los buses de cada ruta del corredor.",
};

/**
 * La selección se lee en el servidor para que un enlace compartido llegue con
 * las rutas ya pintadas en el primer HTML. A partir de ahí la mantiene el
 * cliente con replaceState, sin volver a pedir el catálogo.
 */
export default async function MapPage(props: PageProps<"/mapa">) {
  const [params, routes, favoriteIds] = await Promise.all([
    props.searchParams,
    listRoutes(),
    listFavoriteRouteIds(),
  ]);

  const selected = parseRouteIds(params.rutas, routes);
  // Sin selección explícita, las favoritas son la mejor apuesta de qué mirar.
  const initialRouteIds =
    selected.length > 0 ? selected : [...favoriteIds].slice(0, 3);

  return (
    <>
      <h1 className="sr-only">Buses en vivo</h1>
      <MapShell
        routes={routes}
        favoriteRouteIds={[...favoriteIds]}
        initialRouteIds={initialRouteIds}
        initialDirection={parseDirection(params.sentido)}
      />
    </>
  );
}
