import type { Metadata } from "next";

import { MapShell } from "@/components/map-shell";
import { getSessionUser } from "@/lib/auth";
import { parseDirection, parseRouteIds } from "@/lib/map-selection";
import { listFavoriteRouteIds, listRoutes } from "@/lib/routes";
import { pageShell } from "@/lib/ui";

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
  const [params, user] = await Promise.all([props.searchParams, getSessionUser()]);
  const [routes, favoriteIds] = await Promise.all([
    listRoutes(),
    user ? listFavoriteRouteIds() : Promise.resolve(new Set<string>()),
  ]);

  const selected = parseRouteIds(params.rutas, routes);
  // Sin selección explícita, las favoritas son la mejor apuesta de qué mirar.
  const initialRouteIds =
    selected.length > 0 ? selected : [...favoriteIds].slice(0, 3);

  return (
    <div className={`${pageShell} py-8 sm:py-10`}>
      <header className="mb-7">
        <h1 className="font-display text-4xl font-bold tracking-tight">
          Buses en vivo
        </h1>
        <p className="mt-1.5 max-w-[60ch] text-ink-muted">
          Las posiciones se refrescan cada 20 segundos. Si una ruta aún no tiene
          captura, se dice: no se muestra como una ruta sin buses.
        </p>
      </header>

      <MapShell
        routes={routes}
        favoriteRouteIds={[...favoriteIds]}
        initialRouteIds={initialRouteIds}
        initialDirection={parseDirection(params.sentido)}
      />
    </div>
  );
}
