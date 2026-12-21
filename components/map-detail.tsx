"use client";

import { CloseIcon } from "@/components/icons";
import type { BusFrame } from "@/lib/bus-features";
import { formatDistance } from "@/lib/geo";
import { endpoints, type RouteGeometry } from "@/lib/route-geometry-model";
import { sameStop } from "@/lib/route-shape-features";
import {
  AVERAGE_SPEED_KMH,
  metersTo,
  minutesFor,
  nextStop,
  type Track,
} from "@/lib/route-track";
import { DIRECTION_LABELS, snapshotKey, type Direction } from "@/lib/telemetry-model";
import { primaryButton, secondaryButton } from "@/lib/ui";

/** Llegadas que se listan: más allá de la sexta ya no decide nada. */
const MAX_ARRIVALS = 6;

/** A menos de esto, el bus ya está entrando al paradero. */
const ARRIVING_METERS = 100;

function formatEta(meters: number): string {
  if (meters < ARRIVING_METERS) return "Llegando";
  return `${Math.max(1, Math.round(minutesFor(meters)))} min`;
}

function formatSpeed(speed: number | null): string | null {
  if (speed === null) return null;
  return speed < 1 ? "Detenido" : `${Math.round(speed)} km/h`;
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar"
      className="-mr-2 grid size-11 shrink-0 place-items-center rounded-plate text-ink-muted hover:bg-surface-muted"
    >
      <CloseIcon className="size-5" />
    </button>
  );
}

const ESTIMATE_NOTE = `Estimado a ${AVERAGE_SPEED_KMH} km/h de media. Con tráfico puede tardar más.`;

/**
 * Qué buses vienen hacia un paradero. Se mide por la ruta y no en línea recta,
 * y se descartan los que ya pasaron: un bus a 200 m que se aleja no sirve.
 */
export function MapStopDetail({
  stop,
  direction,
  tracks,
  frames,
  colors,
  fallbackColor,
  onSelectBus,
  onClose,
}: {
  stop: { name: string; lat: number; lon: number };
  direction: Direction;
  tracks: Map<string, Track>;
  frames: Map<string, BusFrame>;
  colors: Record<string, string>;
  fallbackColor: string;
  onSelectBus: (key: string) => void;
  onClose: () => void;
}) {
  // Dónde cae el paradero en cada ruta que para aquí. Puede ser más de una vez
  // si la ruta pasa dos veces por él.
  const stopAlong = new globalThis.Map<string, number[]>();
  for (const [key, track] of tracks) {
    const along = track.stops.flatMap((other, index) =>
      sameStop(stop, other) ? [track.stopAlong[index]] : [],
    );
    if (along.length > 0) stopAlong.set(key, along);
  }

  const arrivals: { frame: BusFrame; meters: number }[] = [];
  for (const frame of frames.values()) {
    const along = stopAlong.get(snapshotKey(frame.routeId, frame.direction));
    if (!along || frame.along === null) continue;
    const left = along
      .map((stopAt) => metersTo(frame.along!, stopAt))
      .filter((meters): meters is number => meters !== null);
    if (left.length > 0) arrivals.push({ frame, meters: Math.min(...left) });
  }
  arrivals.sort((a, b) => a.meters - b.meters);

  const routeIds = [...new Set([...stopAlong.keys()].map((key) => tracks.get(key)!.routeId))];
  const idle = routeIds.filter((id) => !arrivals.some(({ frame }) => frame.routeId === id));
  const list = (ids: string[]) =>
    new Intl.ListFormat("es-PE", { style: "long", type: "conjunction" }).format(ids);

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex items-start gap-3 px-4 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2 aria-live="polite" className="text-lg leading-tight font-semibold">
            {stop.name}
          </h2>
          <p className="text-sm text-ink-muted">
            Paradero · {DIRECTION_LABELS[direction]}
          </p>
        </div>
        <CloseButton onClose={onClose} />
      </header>

      <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
        {arrivals.length > 0 ? (
          <ul className="flex flex-col">
            {arrivals.slice(0, MAX_ARRIVALS).map(({ frame, meters }) => (
              <li key={frame.key} className="border-b border-hairline last:border-b-0">
                <button
                  type="button"
                  onClick={() => onSelectBus(frame.key)}
                  className="flex w-full items-center gap-3 py-2.5 text-left"
                >
                  <span
                    aria-hidden
                    className="h-7 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: frame.color }}
                  />
                  <span className="route-number text-2xl leading-none">{frame.routeId}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-ink-muted">
                    a {formatDistance(meters)}
                    {/* Varios detenidos en el mismo punto suelen ser una cola de
                        despacho: el tiempo solo vale para el que salga primero. */}
                    {frame.speed !== null && frame.speed < 1 ? " · detenido" : ""}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{formatEta(meters)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-plate border border-dashed border-hairline-strong px-4 py-4 text-center text-sm text-ink-muted">
            Ahora no viene ningún bus de {list(routeIds.length > 0 ? routeIds : ["estas rutas"])}{" "}
            hacia este paradero.
          </p>
        )}
        {arrivals.length > 0 && idle.length > 0 ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
            Sin buses en camino:
            {idle.map((id) => (
              <span key={id} className="flex items-center gap-1">
                <span
                  aria-hidden
                  className="h-3.5 w-1 rounded-full"
                  style={{ backgroundColor: colors[id] ?? fallbackColor }}
                />
                {id}
              </span>
            ))}
          </p>
        ) : null}
        <p className="mt-3 text-xs text-ink-faint">{ESTIMATE_NOTE}</p>
      </div>
    </div>
  );
}

/** Un bus: a dónde va, cuál es su próximo paradero y la opción de seguirlo. */
export function MapBusDetail({
  frame,
  track,
  shape,
  following,
  onToggleFollow,
  onClose,
}: {
  frame: BusFrame;
  track: Track | undefined;
  shape: RouteGeometry | undefined;
  following: boolean;
  onToggleFollow: () => void;
  onClose: () => void;
}) {
  const ends = shape ? endpoints(shape) : null;
  const next = track && frame.along !== null ? nextStop(track, frame.along) : null;
  const speed = formatSpeed(frame.speed);

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex items-start gap-3 px-4 pt-3 pb-2">
        <span
          aria-hidden
          className="mt-0.5 h-8 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: frame.color }}
        />
        <div className="min-w-0 flex-1">
          <h2 aria-live="polite" className="flex items-baseline gap-2">
            <span className="route-number text-3xl leading-none">{frame.routeId}</span>
            <span className="text-sm text-ink-muted">{DIRECTION_LABELS[frame.direction]}</span>
          </h2>
          {ends ? (
            <p className="mt-1 truncate text-sm text-ink-muted">
              {ends.from} → {ends.to}
            </p>
          ) : null}
        </div>
        <CloseButton onClose={onClose} />
      </header>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {track && frame.along === null ? (
            <>
              <dt className="text-ink-muted">Recorrido</dt>
              <dd>Fuera de su recorrido: puede ir desviado.</dd>
            </>
          ) : null}
          {next ? (
            <>
              <dt className="text-ink-muted">Próximo paradero</dt>
              <dd>
                <span className="font-semibold">{next.stop.name}</span>
                <span className="text-ink-muted">
                  {" "}
                  · a {formatDistance(next.meters)}, {formatEta(next.meters).toLowerCase()}
                </span>
              </dd>
            </>
          ) : null}
          {speed ? (
            <>
              <dt className="text-ink-muted">Velocidad</dt>
              <dd>{speed}</dd>
            </>
          ) : null}
          <dt className="text-ink-muted">Placa</dt>
          <dd>{frame.plate}</dd>
        </dl>
        <button
          type="button"
          onClick={onToggleFollow}
          className={following ? secondaryButton : primaryButton}
        >
          {following ? "Dejar de seguir" : "Seguir este bus"}
        </button>
      </div>
    </div>
  );
}
