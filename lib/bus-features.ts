/**
 * Conversión de capturas a GeoJSON. Puro y sin React: el bucle de animación lo
 * llama en cada frame y no puede pasar por el estado del componente.
 */
import { locate, pointAt, type Track } from "@/lib/route-track";
import { snapshotKey, type Direction, type RouteSnapshot } from "@/lib/telemetry-model";

export type BusFrame = {
  key: string;
  routeId: string;
  direction: Direction;
  lat: number;
  lon: number;
  bearing: number | null;
  color: string;
  plate: string;
  speed: number | null;
  /** Metros recorridos sobre su trazado, o null sin trazado o fuera de él. */
  along: number | null;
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

/**
 * Con trazado, el bus se pega a su calle y apunta en el sentido de la ruta: el
 * GPS cae a veces en mitad de una manzana, y un bus detenido llega sin rumbo.
 * Fuera de su recorrido (un desvío) se dibuja donde dice el GPS.
 */
export function busFrames(
  snapshots: RouteSnapshot[],
  colors: Record<string, string>,
  fallbackColor: string,
  tracks: Map<string, Track>,
): Map<string, BusFrame> {
  const frames = new Map<string, BusFrame>();
  for (const snapshot of snapshots) {
    if (snapshot.status !== "ok") continue;
    const color = colors[snapshot.routeId] ?? fallbackColor;
    const track = tracks.get(snapshotKey(snapshot.routeId, snapshot.direction));
    for (const bus of snapshot.buses) {
      const key = `${snapshot.routeId}-${snapshot.direction}-${bus.id}`;
      const along = track ? locate(track, [bus.lon, bus.lat], bus.bearing) : null;
      const onRoute = track && along !== null ? pointAt(track, along) : null;
      frames.set(key, {
        key,
        routeId: snapshot.routeId,
        direction: snapshot.direction,
        lat: onRoute?.lat ?? bus.lat,
        lon: onRoute?.lon ?? bus.lon,
        bearing: onRoute?.bearing ?? bus.bearing,
        color,
        plate: bus.plate,
        speed: bus.speed,
        along,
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
        key: frame.key,
        routeId: frame.routeId,
        color: frame.color,
        plate: frame.plate,
        bearing: frame.bearing ?? 0,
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
 * Con trazado se interpola la distancia recorrida y no la recta entre dos
 * puntos, así el bus dobla las esquinas por la calle en vez de cortarlas.
 *
 * Tampoco extrapola. Sería tentador seguir moviendo el bus con su `velocidad`
 * durante los 20 s, pero eso pinta posiciones que nadie reportó: un bus parado
 * en un semáforo aparecería tres cuadras más allá.
 */
export function interpolateFrames(
  previous: Map<string, BusFrame>,
  target: Map<string, BusFrame>,
  t: number,
  tracks: Map<string, Track>,
): BusFrame[] {
  if (t >= 1) return [...target.values()];

  return [...target.values()].map((to) => {
    const from = previous.get(to.key);
    if (!from) return to;
    const track = tracks.get(snapshotKey(to.routeId, to.direction));
    if (
      track &&
      from.along !== null &&
      to.along !== null &&
      Math.abs(to.along - from.along) <= MAX_TWEEN_METERS
    ) {
      const along = from.along + (to.along - from.along) * t;
      return { ...to, along, ...pointAt(track, along) };
    }
    if (roughMeters(from, to) > MAX_TWEEN_METERS) return to;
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
