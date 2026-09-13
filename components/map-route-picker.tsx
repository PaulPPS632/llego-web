"use client";

import { useMemo, useState } from "react";

import { SearchIcon } from "@/components/icons";
import { lineOf } from "@/lib/map-selection";
import { groupByLine, matchesQuery, type RoutePlateData } from "@/lib/route-model";
import { DIRECTION_LABELS, DIRECTIONS, MAX_ROUTES, type Direction } from "@/lib/telemetry-model";

export function MapRoutePicker({
  routes,
  favoriteRouteIds,
  selected,
  direction,
  onToggleRoute,
  onDirectionChange,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  selected: string[];
  direction: Direction;
  onToggleRoute: (routeId: string) => void;
  onDirectionChange: (direction: Direction) => void;
}) {
  const [query, setQuery] = useState("");
  const favorites = useMemo(() => new Set(favoriteRouteIds), [favoriteRouteIds]);

  // Las favoritas primero: son las que alguien abre el mapa para mirar.
  const visible = useMemo(() => {
    const matching = routes.filter((route) => matchesQuery(route, query));
    return [...matching].sort(
      (a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)),
    );
  }, [routes, query, favorites]);

  const full = selected.length >= MAX_ROUTES;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex h-11 min-w-0 flex-1 basis-[12rem] items-center gap-2.5 rounded-plate border border-hairline-strong bg-surface px-3 focus-within:border-brand">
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

        <div role="group" aria-label="Sentido" className="flex rounded-plate border border-hairline-strong bg-surface p-0.5">
          {DIRECTIONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={direction === value}
              onClick={() => onDirectionChange(value)}
              className={`h-10 rounded-plate px-3 font-medium transition-colors ${
                direction === value
                  ? "bg-brand text-on-brand"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              {DIRECTION_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-ink-muted">
        {selected.length === 0
          ? `Elige hasta ${MAX_ROUTES} rutas para verlas en el mapa.`
          : `${selected.length} de ${MAX_ROUTES} rutas seleccionadas.`}
        {full ? " Quita una para añadir otra." : ""}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-6 text-center text-ink-muted">
          Ninguna ruta coincide con «{query}».
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groupByLine(visible).map(({ line, routes: group }) => (
            <div key={line.id} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full"
                  style={{ backgroundColor: line.color }}
                />
                {line.name}
              </h3>
              <ul className="flex flex-wrap gap-2">
                {group.map((route) => {
                  const active = selected.includes(route.id);
                  return (
                    <li key={route.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        disabled={!active && full}
                        onClick={() => onToggleRoute(route.id)}
                        title={route.fullName}
                        className={`flex h-10 items-center gap-2 rounded-plate border px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          active
                            ? "border-brand bg-brand-soft text-ink"
                            : "border-hairline-strong bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-5 w-1 rounded-full"
                          style={{ backgroundColor: lineOf(route).color }}
                        />
                        <span className="route-number">{route.id}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
