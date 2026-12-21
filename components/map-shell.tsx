"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ChevronIcon, CloseIcon, LocateIcon, PlusIcon } from "@/components/icons";
import { MapBusList } from "@/components/map-bus-list";
import type { MapSelection } from "@/components/map-canvas";
import { MapBusDetail, MapStopDetail } from "@/components/map-detail";
import { MapNearMe } from "@/components/map-near-me";
import { MapRoutePicker } from "@/components/map-route-picker";
import { busFrames } from "@/lib/bus-features";
import { DEFAULT_RADIUS, type Radius } from "@/lib/geo";
import { geometryKey } from "@/lib/route-geometry-model";
import {
  MAP_COOKIE,
  lineOf,
  routeColors,
  selectionToQuery,
  toggleRoute,
} from "@/lib/map-selection";
import { UNGROUPED, type RoutePlateData } from "@/lib/route-model";
import { buildTrack } from "@/lib/route-track";
import {
  DIRECTION_LABELS,
  DIRECTIONS,
  MAX_ROUTES,
  countBuses,
  type Direction,
} from "@/lib/telemetry-model";
import { primaryButton, quietButton } from "@/lib/ui";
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
      <div aria-hidden="true" className="size-full animate-pulse bg-surface-sunken" />
    ),
  },
);

/**
 * El mapa ocupa todo el alto libre del teléfono. Encima flota lo que estás
 * mirando (rutas y sentido); debajo, un panel con el resumen que se despliega
 * para ver la lista de buses y "cerca de mí". En escritorio el panel pasa a
 * ser una columna fija a la izquierda.
 */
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
  // Sin rutas el panel arranca abierto: es donde se explica qué hacer.
  const [panelOpen, setPanelOpen] = useState(initialRouteIds.length === 0);
  const pickerRef = useRef<HTMLDialogElement>(null);

  const feed = useBusFeed(selected, direction, paused);
  const geometry = useRouteGeometry(selected, direction);
  const nearby = useNearby(direction, radius);
  const colors = useMemo(() => routeColors(routes), [routes]);
  const byId = useMemo(() => new Map(routes.map((route) => [route.id, route])), [routes]);
  const position = nearby.phase === "listo" ? nearby.position : null;

  // Avance de cada bus sobre su trazado: lo usan el mapa y las tarjetas.
  const tracks = useMemo(
    () =>
      new globalThis.Map(
        geometry.shapes.map((shape) => [geometryKey(shape.routeId, shape.direction), buildTrack(shape)]),
      ),
    [geometry.shapes],
  );
  const frames = useMemo(
    () => busFrames(feed.snapshots, colors, UNGROUPED.color, tracks),
    [feed.snapshots, colors, tracks],
  );

  // Lo tocado en el mapa ocupa el panel. Un bus que deja de llegar (cambió el
  // sentido, se quitó su ruta, salió de servicio) cierra su tarjeta solo.
  const [selection, setSelection] = useState<MapSelection | null>(null);
  const [follow, setFollow] = useState(false);
  const selectedBus = selection?.kind === "bus" ? frames.get(selection.key) : undefined;
  const onSelect = useCallback((next: MapSelection | null) => {
    setSelection(next);
    setFollow(false);
  }, []);
  const onFollowEnd = useCallback(() => setFollow(false), []);

  // replaceState y no router.replace: cada clic en un chip dispararía un
  // round-trip RSC que volvería a leer el catálogo del backend para nada, y el
  // re-render reenviaría las props iniciales contra el estado local.
  useEffect(() => {
    const query = selectionToQuery(selected, direction);
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", `/mapa?${query}`);
      // Sin rutas se borra: al volver mandan otra vez las favoritas.
      document.cookie = `${MAP_COOKIE}=${encodeURIComponent(query)}; path=/; samesite=lax; max-age=${
        selected.length > 0 ? 60 * 60 * 24 * 365 : 0
      }`;
    }, 300);
    return () => clearTimeout(timer);
  }, [selected, direction]);

  const onToggleRoute = useCallback(
    (routeId: string) => setSelected((current) => toggleRoute(current, routeId)),
    [],
  );

  const openPicker = () => pickerRef.current?.showModal();
  const closePicker = () => {
    pickerRef.current?.close();
    // Recién elegidas las rutas, lo que se quiere ver es el mapa, no el panel.
    if (selected.length > 0) setPanelOpen(false);
  };
  const locate = () => {
    setPanelOpen(true);
    nearby.locate();
  };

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
      ? "Elige qué rutas seguir"
      : `${selected.length} ${selected.length === 1 ? "ruta" : "rutas"} · ${buses} ${
          buses === 1 ? "bus" : "buses"
        }`;
  const status =
    selected.length === 0
      ? `Toca «Elegir rutas». Hasta ${MAX_ROUTES} a la vez.`
      : feed.reason
        ? feed.reason
        : paused
          ? "En pausa."
          : feed.fetchedAt
            ? `En vivo, se actualiza cada 20 s${feed.simulated ? " (datos simulados)" : ""}.`
            : "Cargando posiciones…";

  const favorites = favoriteRouteIds.filter((id) => byId.has(id));

  return (
    <div className="flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h))] min-h-[26rem] flex-col lg:flex-row-reverse">
      <div className="relative min-h-0 flex-1">
        <div role="application" aria-label="Mapa de buses en vivo" className="absolute inset-0">
          <MapCanvas
            frames={frames}
            tracks={tracks}
            colors={colors}
            fallbackColor={UNGROUPED.color}
            position={position}
            shapes={geometry.shapes}
            fitNonce={fitNonce}
            selection={selection}
            onSelect={onSelect}
            follow={follow && selectedBus ? selectedBus.key : null}
            onFollowEnd={onFollowEnd}
          />
        </div>

        {/* Lo que estás mirando, siempre a la vista y a un toque de cambiar. */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-start gap-2 p-3">
          <button
            type="button"
            onClick={openPicker}
            aria-label={selected.length === 0 ? undefined : "Elegir rutas"}
            className={`flex h-11 shrink-0 items-center gap-1.5 rounded-plate bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-strong ${
              selected.length === 0 ? "px-3" : "w-11 justify-center"
            }`}
          >
            <PlusIcon className="size-5" />
            {selected.length === 0 ? "Elegir rutas" : null}
          </button>

          <ul className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto">
            {selected.map((id) => {
              const route = byId.get(id);
              return (
                <li key={id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleRoute(id)}
                    aria-label={`Quitar la ruta ${id} del mapa`}
                    className="flex h-11 items-center gap-2 rounded-plate border border-hairline-strong bg-surface pr-2 pl-2.5 text-ink"
                  >
                    <span
                      aria-hidden
                      className="h-6 w-1.5 rounded-full"
                      style={{ backgroundColor: route ? lineOf(route).color : UNGROUPED.color }}
                    />
                    <span className="route-number text-xl leading-none">{id}</span>
                    <CloseIcon className="size-4 text-ink-faint" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div
            role="group"
            aria-label="Sentido"
            className="flex shrink-0 rounded-plate border border-hairline-strong bg-surface p-0.5"
          >
            {DIRECTIONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={direction === value}
                onClick={() => {
                  setDirection(value);
                  // Los paraderos de un sentido están en la otra acera.
                  setSelection(null);
                }}
                className={`h-10 rounded-[0.25rem] px-2.5 font-semibold transition-colors ${
                  direction === value ? "bg-brand text-on-brand" : "text-ink-muted"
                }`}
              >
                {DIRECTION_LABELS[value]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={locate}
          disabled={nearby.phase === "buscando"}
          aria-label="Buses cerca de mí"
          title="Buses cerca de mí"
          className="absolute right-3 bottom-10 z-10 grid size-12 place-items-center rounded-full border border-hairline-strong bg-surface text-ink transition-colors hover:bg-surface-muted disabled:opacity-60"
        >
          <LocateIcon className={`size-6 ${nearby.phase === "buscando" ? "animate-pulse" : ""}`} />
        </button>
      </div>

      <section
        aria-label="Detalle de los buses"
        className="flex max-h-[55%] shrink-0 flex-col border-t border-hairline-strong bg-surface lg:max-h-none lg:w-96 lg:border-t-0 lg:border-r"
      >
        {selection?.kind === "stop" ? (
          <MapStopDetail
            stop={selection}
            direction={direction}
            tracks={tracks}
            frames={frames}
            colors={colors}
            fallbackColor={UNGROUPED.color}
            onSelectBus={(key) => {
              setSelection({ kind: "bus", key });
              setFollow(true);
            }}
            onClose={() => onSelect(null)}
          />
        ) : selectedBus ? (
          <MapBusDetail
            frame={selectedBus}
            track={tracks.get(geometryKey(selectedBus.routeId, selectedBus.direction))}
            shape={byKey.get(geometryKey(selectedBus.routeId, selectedBus.direction))}
            following={follow}
            onToggleFollow={() => setFollow((value) => !value)}
            onClose={() => onSelect(null)}
          />
        ) : (
          <>
            <button
              type="button"
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((open) => !open)}
              className="flex items-center gap-3 px-4 py-3 text-left lg:cursor-default"
            >
              <span className="min-w-0 flex-1">
                {/* Solo esta línea es aria-live: anunciar cada posición cada 20 s
                    sería una manguera para un lector de pantalla. */}
                <span aria-live="polite" className="block text-lg font-semibold">
                  {summary}
                </span>
                <span className={`block text-sm ${feed.reason ? "text-danger" : "text-ink-muted"}`}>
                  {status}
                </span>
              </span>
              <ChevronIcon
                className={`size-5 shrink-0 text-ink-faint transition-transform lg:hidden ${
                  panelOpen ? "rotate-90" : "-rotate-90"
                }`}
              />
            </button>

            <div
              className={`${panelOpen ? "flex" : "hidden"} min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-4 lg:flex`}
            >
              {selected.length === 0 ? (
                favorites.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <h2 className="text-sm font-semibold text-ink-muted">Tus rutas guardadas</h2>
                      <ul className="flex flex-wrap gap-2">
                        {favorites.slice(0, MAX_ROUTES).map((id) => (
                          <li key={id}>
                            <button
                              type="button"
                              onClick={() => {
                                onToggleRoute(id);
                                setPanelOpen(false);
                              }}
                              className="flex h-11 items-center gap-2 rounded-plate border border-hairline-strong px-3"
                            >
                              <span
                                aria-hidden
                                className="h-6 w-1.5 rounded-full"
                                style={{ backgroundColor: lineOf(byId.get(id)!).color }}
                              />
                              <span className="route-number text-xl leading-none">{id}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null
              ) : (
                <>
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
                  <MapBusList snapshots={feed.snapshots} routes={routes} geometry={byKey} />
                  <div className="-mx-3 flex flex-wrap">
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
                </>
              )}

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
            </div>
          </>
        )}
      </section>

      {/* <dialog> nativo: trae el foco atrapado, Esc para cerrar y el fondo
          inerte sin código propio. En el teléfono sube como hoja desde abajo. */}
      <dialog
        ref={pickerRef}
        aria-labelledby="picker-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) closePicker();
        }}
        onCancel={() => {
          if (selected.length > 0) setPanelOpen(false);
        }}
        className="mx-0 mt-auto mb-0 h-[85dvh] max-h-none w-full max-w-none rounded-t-xl border border-hairline-strong bg-paper p-0 text-ink backdrop:bg-black/50 sm:m-auto sm:h-[min(44rem,85dvh)] sm:max-w-lg sm:rounded-plate"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center gap-3 border-b border-hairline px-4 py-3">
            <h2 id="picker-title" className="flex-1 font-display text-2xl font-bold">
              Elige tus rutas
            </h2>
            <button
              type="button"
              onClick={closePicker}
              aria-label="Cerrar"
              className="grid size-11 place-items-center rounded-plate text-ink-muted hover:bg-surface-muted"
            >
              <CloseIcon className="size-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            <MapRoutePicker
              routes={routes}
              favoriteRouteIds={favorites}
              selected={selected}
              onToggleRoute={onToggleRoute}
            />
          </div>
          <footer className="border-t border-hairline px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <button type="button" onClick={closePicker} className={`${primaryButton} w-full`}>
              {selected.length === 0
                ? "Cerrar"
                : `Ver ${selected.length === 1 ? "1 ruta" : `${selected.length} rutas`} en el mapa`}
            </button>
          </footer>
        </div>
      </dialog>
    </div>
  );
}
