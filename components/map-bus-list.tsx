"use client";

import { lineOf } from "@/lib/map-selection";
import { endpoints, geometryKey, type RouteGeometry } from "@/lib/route-geometry-model";
import type { RoutePlateData } from "@/lib/route-model";
import {
  DIRECTION_LABELS,
  formatAge,
  statusLabel,
  type RouteSnapshot,
} from "@/lib/telemetry-model";

/**
 * Las mismas posiciones que el mapa, en texto.
 *
 * No va en `sr-only` a propósito. Un mapa es hostil para un lector de pantalla,
 * pero una lista de "cuántos buses y hace cuánto" le sirve a todo el mundo, y
 * es lo único que queda si el dispositivo no puede con WebGL. Una alternativa
 * escondida sería una alternativa de segunda.
 */
export function MapBusList({
  snapshots,
  routes,
  geometry,
}: {
  snapshots: RouteSnapshot[];
  routes: RoutePlateData[];
  /** Opcional: sin trazado la lista funciona exactamente igual que antes. */
  geometry?: Map<string, RouteGeometry>;
}) {
  if (snapshots.length === 0) return null;

  const byId = new globalThis.Map(routes.map((route) => [route.id, route]));

  return (
    <ul className="flex flex-col gap-2">
      {snapshots.map((snapshot) => {
        const route = byId.get(snapshot.routeId);
        const color = route ? lineOf(route).color : "#8A8A9E";
        const stale = snapshot.status !== "ok";
        // Origen → destino es la descripción de una ruta que hoy no existe en
        // ninguna otra pantalla: "209 · Ida · 3 buses" no dice a dónde va.
        const shape = geometry?.get(geometryKey(snapshot.routeId, snapshot.direction));
        const ends = shape ? endpoints(shape) : null;

        return (
          <li
            key={`${snapshot.routeId}-${snapshot.direction}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-plate border border-hairline bg-surface px-3 py-2.5"
          >
            <span
              aria-hidden="true"
              className="h-6 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="route-number text-lg">{snapshot.routeId}</span>
            <span className="text-sm text-ink-muted">
              {DIRECTION_LABELS[snapshot.direction]}
            </span>
            <span className={`text-sm ${stale ? "text-ink-faint" : "text-ink"}`}>
              {statusLabel(snapshot)}
            </span>
            {snapshot.status === "ok" ? (
              <span className="text-sm text-ink-faint">
                · actualizado {formatAge(snapshot.ageSeconds)}
              </span>
            ) : null}
            {ends ? (
              <span className="basis-full text-sm text-ink-faint">
                {ends.from} → {ends.to} · {shape!.stops.length} paraderos
              </span>
            ) : null}
            <span className="sr-only">{route?.fullName ?? ""}</span>
          </li>
        );
      })}
    </ul>
  );
}
