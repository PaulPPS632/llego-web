import Link from "next/link";

import { MapIcon } from "@/components/icons";
import { RouteList } from "@/components/route-list";
import { lineHref } from "@/lib/route-filter";
import { groupByLine, plural } from "@/lib/route-model";
import { listFavoriteRouteIds, listRoutes } from "@/lib/routes";
import { pageShell, primaryButton, secondaryButton } from "@/lib/ui";

export default async function HomePage() {
  const [routes, favoriteIds] = await Promise.all([listRoutes(), listFavoriteRouteIds()]);
  const groups = groupByLine(routes);
  const byId = new Map(routes.map((route) => [route.id, route]));
  // El Set conserva el orden del backend: la guardada más reciente primero.
  const favorites = [...favoriteIds].flatMap((id) => byId.get(id) ?? []);

  return (
    <div
      className={`${pageShell} grid gap-10 py-7 sm:py-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16`}
    >
      <div className="flex flex-col gap-10">
        <section>
          {/* Quien ya guardó rutas vuelve a mirarlas: el título cede sitio para
              que queden a la vista sin bajar. */}
          <h1
            className={`font-display leading-[0.92] font-bold tracking-tight ${
              favorites.length > 0
                ? "text-[clamp(2.25rem,9vw,4rem)]"
                : "text-[clamp(2.75rem,13vw,5.5rem)]"
            }`}
          >
            ¿Ya viene
            <br />
            tu bus?
          </h1>
          <p className="mt-4 max-w-[46ch] text-lg text-ink-muted">
            Mira en vivo dónde están los buses del corredor, ruta por ruta. Sin
            instalar nada.
          </p>

          {/* En el teléfono los botones ocupan el ancho: son el objetivo más
              grande de la pantalla, justo donde cae el pulgar. */}
          <div className="mt-6 grid gap-3 sm:flex">
            <Link href="/mapa" className={`${primaryButton} h-12`}>
              <MapIcon className="size-5" />
              {favorites.length > 0 ? "Ver mis rutas en vivo" : "Abrir el mapa"}
            </Link>
            <Link href="/rutas" className={`${secondaryButton} h-12`}>
              Buscar una ruta
            </Link>
          </div>
        </section>

        {favorites.length > 0 ? (
          <section aria-labelledby="guardadas">
            <h2 id="guardadas" className="mb-2 font-display text-xl font-semibold tracking-wide">
              Tus rutas guardadas
            </h2>
            <RouteList routes={favorites} favoriteIds={favoriteIds} />
          </section>
        ) : null}
      </div>

      {/* El tablero de líneas: el primer corte que hace cualquiera al buscar
          su bus es la línea, no la ruta suelta. */}
      <aside aria-labelledby="lineas" className="lg:pt-3">
        <h2 id="lineas" className="font-display text-xl font-semibold tracking-wide">
          Empieza por tu línea
        </h2>
        <ul className="mt-2">
          {groups.map(({ line, routes: lineRoutes }) => (
            <li key={line.id}>
              <Link
                href={lineHref(line.id)}
                className="flex items-stretch gap-3 border-b border-hairline py-3.5 transition-colors hover:bg-surface-muted active:bg-surface-muted"
              >
                <span
                  aria-hidden
                  className="w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: line.color }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-semibold">{line.name}</span>
                    <span className="shrink-0 text-sm text-ink-muted">
                      {plural(lineRoutes.length, "ruta", "rutas")}
                    </span>
                  </span>
                  <span className="route-number mt-1 line-clamp-2 block font-semibold text-ink-faint">
                    {lineRoutes.map((route) => route.id).join("  ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
