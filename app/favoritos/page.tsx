import type { Metadata } from "next";
import Link from "next/link";

import { MapIcon } from "@/components/icons";
import { RouteList } from "@/components/route-list";
import { selectionToQuery } from "@/lib/map-selection";
import { listFavoriteRoutes } from "@/lib/routes";
import { MAX_ROUTES } from "@/lib/telemetry-model";
import { pageShell, primaryButton } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Favoritos",
  description: "Las rutas que guardaste.",
};

export default async function FavoritesPage() {
  const routes = await listFavoriteRoutes();
  const favoriteIds = new Set(routes.map((route) => route.id));
  const onMap = routes.slice(0, MAX_ROUTES).map((route) => route.id);

  return (
    <div className={`${pageShell} py-5 sm:py-10`}>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Tus rutas
        </h1>
        <p className="mt-1 max-w-[60ch] text-ink-muted">
          Las que marcaste con la estrella en este navegador.
        </p>
        {routes.length > 0 ? (
          <Link
            href={`/mapa?${selectionToQuery(onMap, 1)}`}
            className={`${primaryButton} mt-4 h-12 w-full sm:w-auto`}
          >
            <MapIcon className="size-5" />
            {routes.length > MAX_ROUTES
              ? `Ver las ${MAX_ROUTES} más recientes en el mapa`
              : "Verlas en el mapa"}
          </Link>
        ) : null}
      </header>

      {routes.length === 0 ? (
        <div className="rounded-plate border border-dashed border-hairline-strong px-5 py-10 text-center">
          <p className="mx-auto max-w-[42ch] text-ink-muted">
            Todavía no guardas ninguna ruta. Busca la tuya y márcala con la
            estrella para tenerla aquí a un toque.
          </p>
          <Link href="/rutas" className={`${primaryButton} mt-5`}>
            Buscar mi ruta
          </Link>
        </div>
      ) : (
        <RouteList routes={routes} favoriteIds={favoriteIds} />
      )}
    </div>
  );
}
