"use client";

import { RADII, formatDistance, formatRadius, type Radius } from "@/lib/geo";
import { lineOf } from "@/lib/map-selection";
import type { RoutePlateData } from "@/lib/route-model";
import { DIRECTION_LABELS, MAX_ROUTES } from "@/lib/telemetry-model";
import { secondaryButton } from "@/lib/ui";
import type { NearbyState } from "@/lib/use-nearby";

/**
 * Presentacional: el estado vive en MapShell, que también necesita la posición
 * para dibujarla en el mapa. Así nadie avisa al padre durante el render.
 */
export function MapNearMe({
  routes,
  selected,
  nearby,
  radius,
  onRadiusChange,
  onLocate,
  onClear,
  onToggleRoute,
}: {
  routes: RoutePlateData[];
  selected: string[];
  nearby: NearbyState;
  radius: Radius;
  onRadiusChange: (radius: Radius) => void;
  onLocate: () => void;
  onClear: () => void;
  onToggleRoute: (routeId: string) => void;
}) {
  const byId = new globalThis.Map(routes.map((route) => [route.id, route]));

  return (
    <section className="flex flex-col gap-3 rounded-plate border border-hairline-strong bg-surface-muted p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="flex-1 font-display text-xl font-bold">
          Rutas con buses cerca de ti ahora
        </h2>
        <div role="group" aria-label="Radio de búsqueda" className="flex rounded-plate border border-hairline-strong bg-surface p-0.5">
          {RADII.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={radius === value}
              onClick={() => onRadiusChange(value)}
              className={`h-9 rounded-plate px-2.5 text-sm font-medium transition-colors ${
                radius === value
                  ? "bg-brand text-on-brand"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              {formatRadius(value)}
            </button>
          ))}
        </div>
      </div>

      {/* La promesa tiene que ser exacta: sin paraderos cargados no se puede
          afirmar que la ruta pase por aquí, solo que hay un bus cerca. */}
      <p className="text-sm text-ink-muted">
        Esto no dice que la ruta tenga paradero aquí, solo que hay un bus
        circulando cerca. Tu ubicación se usa solo en tu navegador; no se envía
        a ningún servidor.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onLocate}
          disabled={nearby.phase === "buscando"}
          className={`${secondaryButton} disabled:opacity-60`}
        >
          {nearby.phase === "buscando" ? "Buscando…" : "Usar mi ubicación"}
        </button>
        {nearby.phase === "listo" ? (
          <button
            type="button"
            onClick={onClear}
            className="text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Quitar mi ubicación
          </button>
        ) : null}
      </div>

      {nearby.phase === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {nearby.reason}
        </p>
      ) : null}

      {nearby.phase === "listo" ? (
        nearby.results.length === 0 ? (
          <p role="status" className="rounded-plate border border-dashed border-hairline-strong px-4 py-6 text-center text-ink-muted">
            Ningún bus a menos de {formatRadius(radius)} de ti ahora mismo.
            Prueba con un radio mayor o con el otro sentido.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {nearby.results.map((result) => {
              const route = byId.get(result.routeId);
              const active = selected.includes(result.routeId);
              const full = !active && selected.length >= MAX_ROUTES;
              return (
                <li
                  key={`${result.routeId}-${result.direction}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-plate border border-hairline bg-surface px-3 py-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="h-6 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: route ? lineOf(route).color : "#8A8A9E" }}
                  />
                  <span className="route-number text-lg">{result.routeId}</span>
                  <span className="text-sm text-ink-muted">
                    {DIRECTION_LABELS[result.direction]}
                  </span>
                  <span className="flex-1 text-sm">
                    bus a {formatDistance(result.meters)}
                    {result.buses > 1 ? ` · ${result.buses} buses cerca` : ""}
                  </span>
                  <button
                    type="button"
                    aria-pressed={active}
                    disabled={full}
                    onClick={() => onToggleRoute(result.routeId)}
                    className={`h-9 rounded-plate border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      active
                        ? "border-brand bg-brand-soft text-ink"
                        : "border-hairline-strong bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    {active ? "En el mapa" : "Ver en el mapa"}
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </section>
  );
}
