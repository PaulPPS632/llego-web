"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { SearchIcon } from "@/components/icons";
import { RouteList } from "@/components/route-list";
import { selectionToQuery, toggleRoute } from "@/lib/map-selection";
import { lineHref, linesOf } from "@/lib/route-filter";
import {
  UNGROUPED,
  matchesQuery,
  plural,
  shortLineName,
  type RoutePlateData,
} from "@/lib/route-model";
import { MAX_ROUTES } from "@/lib/telemetry-model";
import { primaryButton, quietButton } from "@/lib/ui";

/** El mapa pide sentido y aquí no hay dónde elegirlo: se va por la ida. */
const DEFAULT_DIRECTION = 1;

export function RouteBrowser({
  routes,
  favoriteRouteIds,
  signedIn,
  initialLineId,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  signedIn: boolean;
  initialLineId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [lineId, setLineId] = useState(initialLineId);
  const [selected, setSelected] = useState<string[]>([]);

  const lines = useMemo(() => linesOf(routes), [routes]);
  const favoriteIds = useMemo(
    () => new Set(favoriteRouteIds),
    [favoriteRouteIds],
  );
  const selectedIds = useMemo(() => new Set(selected), [selected]);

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
  // chip dispararía un round-trip RSC que releería el catálogo de Supabase para
  // devolver exactamente las mismas rutas que ya están en memoria.
  useEffect(() => {
    window.history.replaceState(null, "", lineHref(lineId));
  }, [lineId]);

  const full = selected.length >= MAX_ROUTES;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex h-11 min-w-0 flex-1 basis-[15rem] items-center gap-2.5 rounded-plate border border-hairline-strong bg-surface px-3 focus-within:border-brand">
          <SearchIcon className="size-5 shrink-0 text-ink-faint" />
          <span className="sr-only">Buscar ruta</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Número o nombre de ruta"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-ink-faint"
          />
        </label>
        <p aria-live="polite" className="basis-full text-sm text-ink-muted sm:basis-auto">
          {plural(visible.length, "ruta", "rutas")}
        </p>
      </div>

      {/* Los chips llevan el color de la línea porque es por el color por lo
          que se busca: en la calle la línea es «la roja», no su nombre. */}
      <div role="group" aria-label="Línea" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={lineId === null}
          onClick={() => setLineId(null)}
          className={`h-9 rounded-plate border px-3 font-medium transition-colors ${
            lineId === null
              ? "border-brand bg-brand-soft text-ink"
              : "border-hairline-strong bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          }`}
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
              className={`flex h-9 items-center gap-2 rounded-plate border px-3 font-medium transition-colors ${
                active
                  ? "border-brand bg-brand-soft text-ink"
                  : "border-hairline-strong bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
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

      <p aria-live="polite" className="text-sm text-ink-muted">
        {selected.length === 0
          ? `Marca hasta ${MAX_ROUTES} rutas para seguirlas juntas en el mapa.`
          : `${selected.length} de ${MAX_ROUTES} rutas marcadas.`}
        {full ? " Quita una para marcar otra." : ""}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-8 text-center text-ink-muted">
          Ninguna ruta coincide con la búsqueda. Prueba con el número, por
          ejemplo 209.
        </p>
      ) : (
        <RouteList
          routes={visible}
          favoriteIds={favoriteIds}
          signedIn={signedIn}
          selectedIds={selectedIds}
          full={full}
          onToggle={(routeId) =>
            setSelected((current) => toggleRoute(current, routeId))
          }
        />
      )}

      {/* Pegada abajo y no al final de la página: con 31 rutas la marca que
          acabas de hacer queda a varias pantallas del sitio donde ibas. */}
      {selected.length > 0 ? (
        <div className="sticky bottom-4 z-10 -mx-1 px-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-plate border border-hairline-strong bg-surface/95 px-4 py-3 backdrop-blur">
            {/* En móvil el recuento se lleva su propia fila: compartiéndola
                con los botones se estrujaba hasta partir cada palabra. */}
            <p className="basis-full font-semibold sm:min-w-0 sm:flex-1 sm:basis-auto">
              {selected.length === 1
                ? "1 ruta marcada"
                : `${selected.length} rutas marcadas`}
            </p>
            <button
              type="button"
              onClick={() => setSelected([])}
              className={quietButton}
            >
              Quitar todas
            </button>
            <Link
              href={`/mapa?${selectionToQuery(selected, DEFAULT_DIRECTION)}`}
              className={`${primaryButton} ml-auto sm:ml-0`}
            >
              Seguirlas en el mapa
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
