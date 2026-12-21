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
    <section aria-labelledby="cerca" className="flex flex-col gap-3 border-t border-hairline pt-4">
      <div className="flex items-center gap-3">
        <h2 id="cerca" className="flex-1 font-semibold">
          Buses cerca de ti
        </h2>
        <div
          role="group"
          aria-label="Radio de búsqueda"
          className="flex rounded-plate border border-hairline-strong p-0.5"
        >
          {RADII.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={radius === value}
              onClick={() => onRadiusChange(value)}
              className={`h-9 rounded-[0.25rem] px-2.5 text-sm font-medium transition-colors ${
                radius === value ? "bg-brand text-on-brand" : "text-ink-muted hover:text-ink"
              }`}
            >
              {formatRadius(value)}
            </button>
          ))}
        </div>
      </div>

      {/* La promesa tiene que ser exacta: un bus cerca no significa que la ruta
          tenga paradero aquí. */}
      {nearby.phase !== "listo" ? (
        <>
          <p className="text-sm text-ink-muted">
            Rutas con algún bus circulando a menos de {formatRadius(radius)} de
            ti. Tu ubicación no sale de tu navegador.
          </p>
          <button
            type="button"
            onClick={onLocate}
            disabled={nearby.phase === "buscando"}
            className={`${secondaryButton} disabled:opacity-60`}
          >
            {nearby.phase === "buscando" ? "Buscando…" : "Usar mi ubicación"}
          </button>
        </>
      ) : null}

      {nearby.phase === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {nearby.reason}
        </p>
      ) : null}

      {nearby.phase === "listo" ? (
        <>
          {nearby.results.length === 0 ? (
            <p role="status" className="rounded-plate border border-dashed border-hairline-strong px-4 py-5 text-center text-sm text-ink-muted">
              Ningún bus a menos de {formatRadius(radius)} de ti ahora mismo.
              Prueba con un radio mayor o con el otro sentido.
            </p>
          ) : (
            <ul className="flex flex-col">
              {nearby.results.map((result) => {
                const route = byId.get(result.routeId);
                const active = selected.includes(result.routeId);
                const full = !active && selected.length >= MAX_ROUTES;
                return (
                  <li
                    key={`${result.routeId}-${result.direction}`}
                    className="flex items-center gap-3 border-b border-hairline py-2 last:border-b-0"
                  >
                    <span
                      aria-hidden="true"
                      className="h-7 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: route ? lineOf(route).color : "#8A8A9E" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="route-number text-xl leading-none">{result.routeId}</span>
                        <span className="text-sm text-ink-muted">
                          {DIRECTION_LABELS[result.direction]}
                        </span>
                      </span>
                      <span className="block text-sm">
                        a {formatDistance(result.meters)}
                        {result.buses > 1 ? ` · ${result.buses} buses cerca` : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={full}
                      onClick={() => onToggleRoute(result.routeId)}
                      className={`h-10 shrink-0 rounded-plate border px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-brand bg-brand-soft text-ink"
                          : "border-hairline-strong text-ink hover:bg-surface-muted"
                      }`}
                    >
                      {active ? "En el mapa" : "Ver"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex gap-4 text-sm">
            <button
              type="button"
              onClick={onLocate}
              className="text-ink-muted underline underline-offset-4 hover:text-ink"
            >
              Buscar de nuevo
            </button>
            <button
              type="button"
              onClick={onClear}
              className="text-ink-muted underline underline-offset-4 hover:text-ink"
            >
              Quitar mi ubicación
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
