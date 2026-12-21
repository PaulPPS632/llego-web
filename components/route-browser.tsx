"use client";

import { useEffect, useMemo, useState } from "react";

import { SearchIcon } from "@/components/icons";
import { RouteList } from "@/components/route-list";
import { lineHref, linesOf } from "@/lib/route-filter";
import {
  UNGROUPED,
  matchesQuery,
  plural,
  shortLineName,
  type RoutePlateData,
} from "@/lib/route-model";

export function RouteBrowser({
  routes,
  favoriteRouteIds,
  initialLineId,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  initialLineId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [lineId, setLineId] = useState(initialLineId);

  const lines = useMemo(() => linesOf(routes), [routes]);
  const favoriteIds = useMemo(() => new Set(favoriteRouteIds), [favoriteRouteIds]);

  const visible = useMemo(
    () =>
      routes.filter(
        (route) =>
          matchesQuery(route, query) &&
          (lineId === null || (route.line ?? UNGROUPED).id === lineId),
      ),
    [routes, query, lineId],
  );

  // replaceState y no router.replace, por lo mismo que en el mapa: cambiar de
  // chip dispararía un round-trip RSC que releería el catálogo del backend para
  // devolver exactamente las mismas rutas que ya están en memoria.
  useEffect(() => {
    window.history.replaceState(null, "", lineHref(lineId));
  }, [lineId]);

  const chip = (active: boolean) =>
    `flex h-10 shrink-0 items-center gap-2 rounded-plate border px-3.5 font-semibold transition-colors ${
      active
        ? "border-brand bg-brand-soft text-ink"
        : "border-hairline-strong bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
    }`;

  return (
    <div className="flex flex-col gap-4">
      {/* Fijo bajo la cabecera: con 31 rutas, volver arriba para cambiar de
          filtro es media pantalla de scroll con el pulgar. */}
      <div className="sticky top-(--header-h) z-10 -mx-4 flex flex-col gap-3 border-b border-hairline bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <label className="flex h-12 items-center gap-2.5 rounded-plate border border-hairline-strong bg-surface px-3 focus-within:border-brand">
          <SearchIcon className="size-5 shrink-0 text-ink-faint" />
          <span className="sr-only">Buscar ruta</span>
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca por número, por ejemplo 209"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-ink-faint"
          />
        </label>

        {/* Los chips llevan el color de la línea porque es por el color por lo
            que se busca: en la calle la línea es «la roja», no su nombre. */}
        <div
          role="group"
          aria-label="Línea"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <button
            type="button"
            aria-pressed={lineId === null}
            onClick={() => setLineId(null)}
            className={chip(lineId === null)}
          >
            Todas
          </button>
          {lines.map((line) => {
            const active = lineId === line.id;
            return (
              <button
                key={line.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLineId(active ? null : line.id)}
                className={chip(active)}
              >
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: line.color }}
                />
                {shortLineName(line)}
              </button>
            );
          })}
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-ink-muted">
        {plural(visible.length, "ruta", "rutas")}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-8 text-center text-ink-muted">
          Ninguna ruta coincide con la búsqueda. Prueba con el número, por
          ejemplo 209.
        </p>
      ) : (
        <RouteList routes={visible} favoriteIds={favoriteIds} />
      )}
    </div>
  );
}
