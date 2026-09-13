import type { Metadata } from "next";

import { RouteBrowser } from "@/components/route-browser";
import { getSessionUser } from "@/lib/auth";
import { parseLineId } from "@/lib/route-filter";
import { listFavoriteRouteIds, listRoutes } from "@/lib/routes";
import { pageShell } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Rutas",
  description: "Todas las rutas del corredor, agrupadas por línea.",
};

/**
 * El filtro por línea se lee en el servidor para que `/rutas?linea=roja` —el
 * enlace del tablero de la portada— llegue ya filtrado en el primer HTML. A
 * partir de ahí lo mantiene el cliente con replaceState.
 */
export default async function RoutesPage(props: PageProps<"/rutas">) {
  const [params, user] = await Promise.all([props.searchParams, getSessionUser()]);
  const [routes, favoriteIds] = await Promise.all([
    listRoutes(),
    user ? listFavoriteRouteIds() : Promise.resolve(new Set<string>()),
  ]);

  return (
    <div className={`${pageShell} py-8 sm:py-10`}>
      <header className="mb-7">
        <h1 className="font-display text-4xl font-bold tracking-tight">
          Rutas del corredor
        </h1>
        <p className="mt-1.5 max-w-[60ch] text-ink-muted">
          {user
            ? "Marca con la estrella las que usas a diario y las tendrás en Favoritos."
            : "Entra con Google para guardar las rutas que usas a diario."}
        </p>
      </header>

      <RouteBrowser
        routes={routes}
        favoriteRouteIds={[...favoriteIds]}
        signedIn={Boolean(user)}
        initialLineId={parseLineId(params.linea, routes)}
      />
    </div>
  );
}
