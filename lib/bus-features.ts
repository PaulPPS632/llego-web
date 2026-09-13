/**
 * Conversión de capturas a GeoJSON. Puro y sin React: el bucle de animación lo
 * llama en cada frame y no puede pasar por el estado del componente.
 */
import type { Direction, RouteSnapshot } from "@/lib/telemetry-model";

export type BusFrame = {
  key: string;
  routeId: string;
  direction: Direction;
  lat: number;
  lon: number;
  bearing: number | null;
  color: string;
  plate: string;
};

export type BusFeatureCollection = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    id?: string | number;
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: Record<string, string | number | boolean>;
  }[];
};

/** Deslizamiento entre capturas. Las posiciones llegan cada 20 s y un salto seco
 *  parece un fallo; 2,5 s bastan para leerlo como movimiento. */
export const TWEEN_MS = 2500;

/** Por encima de esto no se interpola: deslizar 800 m en 2,5 s parece un cohete.
 *  Pasa cuando un bus reaparece tras un hueco de datos. */
const MAX_TWEEN_METERS = 800;

export function busFrames(
  snapshots: RouteSnapshot[],
  colors: Record<string, string>,
  fallbackColor: string,
): Map<string, BusFrame> {
  const frames = new Map<string, BusFrame>();
  for (const snapshot of snapshots) {
    if (snapshot.status !== "ok") continue;
    const color = colors[snapshot.routeId] ?? fallbackColor;
    for (const bus of snapshot.buses) {
      const key = `${snapshot.routeId}-${snapshot.direction}-${bus.id}`;
      frames.set(key, {
        key,
        routeId: snapshot.routeId,
        direction: snapshot.direction,
        lat: bus.lat,
        lon: bus.lon,
        bearing: bus.bearing,
        color,
        plate: bus.plate,
      });
    }
  }
  return frames;
}

export function toFeatureCollection(frames: Iterable<BusFrame>): BusFeatureCollection {
  return {
    type: "FeatureCollection",
    features: [...frames].map((frame) => ({
      type: "Feature",
      id: frame.key,
      geometry: { type: "Point", coordinates: [frame.lon, frame.lat] },
      properties: {
        routeId: frame.routeId,
        color: frame.color,
        plate: frame.plate,
        bearing: frame.bearing ?? 0,
        hasBearing: frame.bearing !== null,
      },
    })),
  };
}

/** Distancia aproximada en metros. Basta para decidir si interpolar. */
function roughMeters(a: BusFrame, b: BusFrame): number {
  const dLat = (b.lat - a.lat) * 111_320;
  const dLon = (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/**
 * Rumbo por el arco más corto: sin esto, un bus que pasa de 350° a 10° gira
 * 340° hacia atrás.
 */
function lerpBearing(from: number, to: number, t: number): number {
  return (from + (((to - from + 540) % 360) - 180) * t + 360) % 360;
}

/**
 * Interpolación lineal entre dos capturas. Lineal a propósito: el GPS ya es
 * ruidoso y una curva de easing inventaría aceleraciones que no ocurrieron.
 *
 * Tampoco extrapola. Sería tentador seguir moviendo el bus con su `velocidad`
 * durante los 20 s, pero eso pinta posiciones que nadie reportó: un bus parado
 * en un semáforo aparecería tres cuadras más allá.
 */
export function interpolateFrames(
  previous: Map<string, BusFrame>,
  target: Map<string, BusFrame>,
  t: number,
): BusFrame[] {
  if (t >= 1) return [...target.values()];

  return [...target.values()].map((to) => {
    const from = previous.get(to.key);
    if (!from || roughMeters(from, to) > MAX_TWEEN_METERS) return to;
    return {
      ...to,
      lat: from.lat + (to.lat - from.lat) * t,
      lon: from.lon + (to.lon - from.lon) * t,
      bearing:
        from.bearing !== null && to.bearing !== null
          ? lerpBearing(from.bearing, to.bearing, t)
          : to.bearing,
    };
  });
}
