"use client";

import { useMemo, useState } from "react";

import { CheckIcon, SearchIcon } from "@/components/icons";
import { lineOf } from "@/lib/map-selection";
import { groupByLine, matchesQuery, type RoutePlateData } from "@/lib/route-model";
import { MAX_ROUTES } from "@/lib/telemetry-model";

/** Contenido de la hoja "Elige tus rutas": buscador y rutas por línea. */
export function MapRoutePicker({
  routes,
  favoriteRouteIds,
  selected,
  onToggleRoute,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  selected: string[];
  onToggleRoute: (routeId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(
    () => routes.filter((route) => matchesQuery(route, query)),
    [routes, query],
  );
  const full = selected.length >= MAX_ROUTES;

  // Las guardadas van primero y aparte: son las que alguien abre el mapa para
  // mirar. Al buscar se esconden para no duplicar resultados.
  const favorites =
    query.trim() === ""
      ? favoriteRouteIds.flatMap((id) => routes.find((route) => route.id === id) ?? [])
      : [];
  const groups = [
    ...(favorites.length > 0 ? [{ id: "guardadas", title: "Tus rutas guardadas", color: null, routes: favorites }] : []),
    ...groupByLine(visible).map(({ line, routes: group }) => ({
      id: line.id,
      title: line.name,
      color: line.color,
      routes: group,
    })),
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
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
        <p aria-live="polite" className="text-sm text-ink-muted">
          {selected.length === 0
            ? `Toca hasta ${MAX_ROUTES} rutas.`
            : `${selected.length} de ${MAX_ROUTES} elegidas.`}
          {full ? " Quita una para añadir otra." : ""}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-6 text-center text-ink-muted">
          Ninguna ruta coincide con «{query}».
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.id} className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
              {group.color ? (
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full"
                  style={{ backgroundColor: group.color }}
                />
              ) : null}
              {group.title}
            </h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {group.routes.map((route) => {
                const active = selected.includes(route.id);
                return (
                  <li key={route.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={!active && full}
                      onClick={() => onToggleRoute(route.id)}
                      title={route.fullName}
                      className={`flex h-12 w-full items-center gap-2 rounded-plate border px-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-brand bg-brand-soft text-ink"
                          : "border-hairline-strong bg-surface text-ink hover:bg-surface-muted"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-6 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: lineOf(route).color }}
                      />
                      <span className="route-number flex-1 text-left text-xl leading-none">
                        {route.id}
                      </span>
                      {active ? <CheckIcon className="size-4 shrink-0 text-brand" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
