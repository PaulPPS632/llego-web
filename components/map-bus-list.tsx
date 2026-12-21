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
    <ul className="flex flex-col">
      {snapshots.map((snapshot) => {
        const route = byId.get(snapshot.routeId);
        const color = route ? lineOf(route).color : "#8A8A9E";
        const stale = snapshot.status !== "ok";
        // Origen → destino es lo que dice a dónde va: "209 · Ida" no lo dice.
        const shape = geometry?.get(geometryKey(snapshot.routeId, snapshot.direction));
        const ends = shape ? endpoints(shape) : null;

        return (
          <li
            key={`${snapshot.routeId}-${snapshot.direction}`}
            className="flex gap-3 border-b border-hairline py-3 last:border-b-0"
          >
            <span
              aria-hidden="true"
              className="w-1.5 shrink-0 self-stretch rounded-full"
              style={{ backgroundColor: color }}
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2">
                <span className="route-number text-2xl leading-none">{snapshot.routeId}</span>
                <span className="text-sm text-ink-muted">
                  {DIRECTION_LABELS[snapshot.direction]}
                </span>
                <span className={`font-semibold ${stale ? "text-ink-faint" : "text-ink"}`}>
                  {statusLabel(snapshot)}
                </span>
                {snapshot.status === "ok" ? (
                  <span className="ml-auto shrink-0 text-sm text-ink-faint">
                    {formatAge(snapshot.ageSeconds)}
                  </span>
                ) : null}
              </p>
              {ends ? (
                <p className="mt-1 truncate text-sm text-ink-muted">
                  {ends.from} → {ends.to}
                </p>
              ) : null}
              <span className="sr-only">{route?.fullName ?? ""}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
