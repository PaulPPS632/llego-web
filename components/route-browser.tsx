"use client";

import { useMemo, useState } from "react";

import { SearchIcon } from "@/components/icons";
import { RouteList } from "@/components/route-list";
import { matchesQuery, plural, type RoutePlateData } from "@/lib/route-model";

export function RouteBrowser({
  routes,
  favoriteRouteIds,
  signedIn,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  signedIn: boolean;
}) {
  const [query, setQuery] = useState("");
  const favoriteIds = useMemo(
    () => new Set(favoriteRouteIds),
    [favoriteRouteIds],
  );
  const visible = useMemo(
    () => routes.filter((route) => matchesQuery(route, query)),
    [routes, query],
  );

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

      {visible.length === 0 ? (
        <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-8 text-center text-ink-muted">
          Ninguna ruta coincide con «{query}». Prueba con el número, por
          ejemplo 209.
        </p>
      ) : (
        <RouteList
          routes={visible}
          favoriteIds={favoriteIds}
          signedIn={signedIn}
        />
      )}
    </div>
  );
}
