import type { Metadata } from "next";
import { cookies } from "next/headers";

import { MapShell } from "@/components/map-shell";
import { MAP_COOKIE, parseDirection, parseRouteIds } from "@/lib/map-selection";
import { listFavoriteRouteIds, listRoutes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Mapa",
  description: "Dónde están ahora los buses de cada ruta del corredor.",
};

/**
 * La selección se lee en el servidor para que un enlace compartido llegue con
 * las rutas ya pintadas en el primer HTML. A partir de ahí la mantiene el
 * cliente con replaceState (y la cookie), sin volver a pedir el catálogo.
 */
export default async function MapPage(props: PageProps<"/mapa">) {
  const [params, cookieStore, routes, favoriteIds] = await Promise.all([
    props.searchParams,
    cookies(),
    listRoutes(),
    listFavoriteRouteIds(),
  ]);

  // Manda la URL (un enlace o una fila de Rutas); sin ella, lo último que se
  // miró, para que ir a otra pestaña y volver no obligue a elegir de nuevo.
  const saved = new URLSearchParams(cookieStore.get(MAP_COOKIE)?.value ?? "");
  const source = params.rutas ? params : Object.fromEntries(saved);
  const selected = parseRouteIds(source.rutas, routes);
  // Sin nada de eso, las favoritas son la mejor apuesta de qué mirar.
  const initialRouteIds =
    selected.length > 0 ? selected : [...favoriteIds].slice(0, 3);

  return (
    <>
      <h1 className="sr-only">Buses en vivo</h1>
      <MapShell
        routes={routes}
        favoriteRouteIds={[...favoriteIds]}
        initialRouteIds={initialRouteIds}
        initialDirection={parseDirection(selected.length > 0 ? source.sentido : params.sentido)}
      />
    </>
  );
}
