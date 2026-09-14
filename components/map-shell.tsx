"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";

import { MapBusList } from "@/components/map-bus-list";
import { MapNearMe } from "@/components/map-near-me";
import { MapRoutePicker } from "@/components/map-route-picker";
import { DEFAULT_RADIUS, type Radius } from "@/lib/geo";
import { geometryKey } from "@/lib/route-geometry-model";
import { routeColors, selectionToQuery, toggleRoute } from "@/lib/map-selection";
import { UNGROUPED, type RoutePlateData } from "@/lib/route-model";
import { countBuses, type Direction } from "@/lib/telemetry-model";
import { quietButton } from "@/lib/ui";
import { useBusFeed } from "@/lib/use-bus-feed";
import { useNearby } from "@/lib/use-nearby";
import { useRouteGeometry } from "@/lib/use-route-geometry";

/**
 * A nivel de módulo, nunca dentro del componente: declararlo dentro crearía un
 * componente distinto en cada render y destruiría y recrearía el mapa entero.
 *
 * `ssr: false` solo se permite desde un componente de cliente, que es lo que
 * este archivo es.
 */
const MapCanvas = dynamic(
  () => import("@/components/map-canvas").then((module) => module.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="size-full animate-pulse rounded-plate bg-surface-sunken"
      />
    ),
  },
);

export function MapShell({
  routes,
  favoriteRouteIds,
  initialRouteIds,
  initialDirection,
}: {
  routes: RoutePlateData[];
  favoriteRouteIds: string[];
  initialRouteIds: string[];
  initialDirection: Direction;
}) {
  const [selected, setSelected] = useState(initialRouteIds);
  const [direction, setDirection] = useState<Direction>(initialDirection);
  const [paused, setPaused] = useState(false);

  const [radius, setRadius] = useState<Radius>(DEFAULT_RADIUS);

  const [fitNonce, setFitNonce] = useState(0);

  const feed = useBusFeed(selected, direction, paused);
  const geometry = useRouteGeometry(selected, direction);
  const nearby = useNearby(direction, radius);
  const colors = useMemo(() => routeColors(routes), [routes]);
  const position = nearby.phase === "listo" ? nearby.position : null;

  // replaceState y no router.replace: cada clic en un chip dispararía un
  // round-trip RSC que volvería a leer el catálogo de Supabase para nada, y el
  // re-render reenviaría las props iniciales contra el estado local.
  useEffect(() => {
    const query = selectionToQuery(selected, direction);
    const timer = setTimeout(
      () => window.history.replaceState(null, "", `/mapa?${query}`),
      300,
    );
    return () => clearTimeout(timer);
  }, [selected, direction]);

  const onToggleRoute = useCallback(
    (routeId: string) => setSelected((current) => toggleRoute(current, routeId)),
    [],
  );

  // Se nombran las rutas sin trazado, y se dice que sus buses sí están: si no,
  // el usuario creería que la ruta está rota.
  const missingNotice =
    geometry.missing.length > 0
      ? `Todavía no hay trazado para ${new Intl.ListFormat("es-PE", {
          style: "long",
          type: "conjunction",
        }).format(geometry.missing)}. Sus buses sí se muestran.`
      : null;

  const byKey = new globalThis.Map(
    geometry.shapes.map((shape) => [geometryKey(shape.routeId, shape.direction), shape]),
  );

  const buses = countBuses(feed.snapshots);
  const summary =
    selected.length === 0
      ? "Ninguna ruta seleccionada."
      : `${selected.length} ${selected.length === 1 ? "ruta" : "rutas"}, ${buses} ${
          buses === 1 ? "bus" : "buses"
        }${feed.fetchedAt ? "." : ", cargando…"}`;

  return (
    <div className="flex flex-col gap-6">
      <MapRoutePicker
        routes={routes}
        favoriteRouteIds={favoriteRouteIds}
        selected={selected}
        direction={direction}
        onToggleRoute={onToggleRoute}
        onDirectionChange={setDirection}
      />

      <MapNearMe
        routes={routes}
        selected={selected}
        nearby={nearby}
        radius={radius}
        onRadiusChange={setRadius}
        onLocate={nearby.locate}
        onClear={nearby.clear}
        onToggleRoute={onToggleRoute}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* Solo la línea de resumen es aria-live: anunciar cada posición cada
            20 s sería una manguera para un lector de pantalla. */}
        <p aria-live="polite" className="flex-1 text-sm text-ink-muted">
          {summary}
        </p>
        {feed.simulated ? (
          <span className="rounded-plate bg-surface-muted px-2 py-1 text-xs font-semibold text-ink-muted">
            datos simulados
          </span>
        ) : null}
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
          className={quietButton}
        >
          {paused ? "Reanudar" : "Pausar"}
        </button>
        <button type="button" onClick={feed.refresh} className={quietButton}>
          Actualizar
        </button>
        <button
          type="button"
          onClick={() => setFitNonce((value) => value + 1)}
          disabled={geometry.shapes.length === 0}
          className={`${quietButton} disabled:cursor-not-allowed disabled:opacity-40`}
        >
          Encuadrar recorrido
        </button>
      </div>

      {feed.reason ? (
        <p role="alert" className="text-sm text-danger">
          {feed.reason}
        </p>
      ) : null}
      {feed.notice ? (
        <p role="status" className="text-sm text-ink-muted">
          {feed.notice}
        </p>
      ) : null}
      {missingNotice ? (
        <p role="status" className="text-sm text-ink-muted">
          {missingNotice}
        </p>
      ) : null}

      <div className="h-[60vh] min-h-80 overflow-hidden rounded-plate border border-hairline-strong">
        {selected.length === 0 ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-ink-muted">
            Elige una ruta arriba para ver sus buses en el mapa.
          </p>
        ) : (
          <div role="application" aria-label="Mapa de buses en vivo" className="size-full">
            <MapCanvas
              snapshots={feed.snapshots}
              colors={colors}
              fallbackColor={UNGROUPED.color}
              position={position}
              shapes={geometry.shapes}
              fitNonce={fitNonce}
            />
          </div>
        )}
      </div>

      <MapBusList snapshots={feed.snapshots} routes={routes} geometry={byKey} />
    </div>
  );
}
