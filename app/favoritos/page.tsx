import type { Metadata } from "next";
import Link from "next/link";

import { RouteList } from "@/components/route-list";
import { listFavoriteRoutes } from "@/lib/routes";
import { pageShell, primaryButton } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Favoritos",
  description: "Las rutas que guardaste.",
};

export default async function FavoritesPage() {
  const routes = await listFavoriteRoutes();
  const favoriteIds = new Set(routes.map((route) => route.id));

  return (
    <div className={`${pageShell} py-8 sm:py-10`}>
      <header className="mb-7">
        <h1 className="font-display text-4xl font-bold tracking-tight">
          Tus rutas
        </h1>
        <p className="mt-1.5 max-w-[60ch] text-ink-muted">
          Aquí quedan las rutas que marcaste con la estrella en este
          navegador.
        </p>
      </header>

      {routes.length === 0 ? (
        <div className="rounded-plate border border-dashed border-hairline-strong px-5 py-10 text-center">
          <p className="mx-auto max-w-[42ch] text-ink-muted">
            Todavía no guardas ninguna ruta. Busca la tuya en el listado y
            márcala con la estrella.
          </p>
          <Link href="/rutas" className={`${primaryButton} mt-5`}>
            Ver todas las rutas
          </Link>
        </div>
      ) : (
        <RouteList routes={routes} favoriteIds={favoriteIds} />
      )}
    </div>
  );
}
