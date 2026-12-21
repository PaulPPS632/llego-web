/**
 * Cuánto ha avanzado un bus por su recorrido: los metros desde el inicio del
 * trazado hasta el punto del trazado más cercano al bus. Con eso se pega el bus
 * a la calle, se orienta con la ruta y se calcula cuánto le falta para llegar
 * a un paradero. Puro y sin React, igual que lib/bus-features.ts.
 *
 * Solo importa tipos, a propósito: así se puede probar con `node` a secas.
 */
import type { LonLat, RouteGeometry, RouteStop } from "@/lib/route-geometry-model";

export type Track = {
  routeId: string;
  path: LonLat[];
  /** Vértices en metros sobre un plano local: a escala de Lima, el error de
   *  aplanar la Tierra queda muy por debajo del ruido del GPS. */
  xy: [number, number][];
  /** Metros recorridos al llegar a cada vértice. */
  cumulative: number[];
  stops: RouteStop[];
  /** Metros desde el inicio hasta cada paradero, en el orden de `stops`. */
  stopAlong: number[];
};

type Hit = { along: number; offset: number; segment: number };

const METERS_PER_DEGREE = 111_320;

/** Más lejos de esto, el bus no está en su recorrido: se dibuja donde dice el
 *  GPS y no se le calcula llegada. Cubre una avenida ancha más el error del GPS. */
const BUS_SNAP_METERS = 75;

/** Un paradero del AVL cae a pocos metros de su trazado. */
const STOP_SNAP_METERS = 60;

/** Velocidad comercial supuesta: lo que tarda de verdad un bus en Lima contando
 *  semáforos y paradas, no lo que marca su velocímetro.
 *  ponytail: fija; aprenderla por tramo y hora en el backend si falla en hora punta. */
export const AVERAGE_SPEED_KMH = 15;

/** Un bus parado en el paradero puede proyectarse unos metros más allá. Hasta
 *  aquí se considera que todavía no pasó. */
const PASSED_TOLERANCE_METERS = 30;

function toXY([lon, lat]: LonLat, cosLat: number): [number, number] {
  return [lon * METERS_PER_DEGREE * cosLat, lat * METERS_PER_DEGREE];
}

/** Proyección del punto sobre cada tramo del trazado. */
function hits(track: Track, point: LonLat): Hit[] {
  const cosLat = Math.cos((track.path[0][1] * Math.PI) / 180);
  const [px, py] = toXY(point, cosLat);
  const result: Hit[] = [];
  for (let i = 0; i < track.xy.length - 1; i++) {
    const [ax, ay] = track.xy[i];
    const dx = track.xy[i + 1][0] - ax;
    const dy = track.xy[i + 1][1] - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length2));
    result.push({
      along: track.cumulative[i] + t * Math.sqrt(length2),
      offset: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)),
      segment: i,
    });
  }
  return result;
}

/** Rumbo del tramo en grados, 0 = norte, como el `angulo` del AVL. */
function segmentBearing(track: Track, segment: number): number {
  const [ax, ay] = track.xy[segment];
  const [bx, by] = track.xy[segment + 1];
  return ((Math.atan2(bx - ax, by - ay) * 180) / Math.PI + 360) % 360;
}

function angleBetween(a: number, b: number): number {
  return Math.abs(((b - a + 540) % 360) - 180);
}

export function buildTrack(shape: RouteGeometry): Track {
  const cosLat = Math.cos((shape.path[0][1] * Math.PI) / 180);
  const xy = shape.path.map((point) => toXY(point, cosLat));
  const cumulative = [0];
  for (let i = 1; i < xy.length; i++) {
    cumulative.push(cumulative[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
  }
  const track: Track = { routeId: shape.routeId, path: shape.path, xy, cumulative, stops: shape.stops, stopAlong: [] };

  // Los paraderos van en orden, así que cada uno se busca después del anterior:
  // si la ruta pasa dos veces por la misma avenida, el nearest a secas podría
  // elegir la pasada equivocada.
  let previous = 0;
  for (const stop of shape.stops) {
    const all = hits(track, [stop.lon, stop.lat]);
    const ahead = all
      .filter((hit) => hit.offset <= STOP_SNAP_METERS && hit.along >= previous - PASSED_TOLERANCE_METERS)
      .sort((a, b) => a.along - b.along)[0];
    const along = (ahead ?? all.reduce((best, hit) => (hit.offset < best.offset ? hit : best))).along;
    track.stopAlong.push(along);
    previous = Math.max(previous, along);
  }
  return track;
}

/**
 * Metros recorridos por un bus, o null si está fuera de su recorrido. Con rumbo
 * se prefiere el tramo que va en su mismo sentido: en una ruta que vuelve por
 * la misma avenida, el tramo más cercano puede ser el de la otra pasada.
 */
export function locate(track: Track, point: LonLat, bearing: number | null): number | null {
  const near = hits(track, point).filter((hit) => hit.offset <= BUS_SNAP_METERS);
  if (near.length === 0) return null;
  const aligned =
    bearing === null
      ? []
      : near.filter((hit) => angleBetween(segmentBearing(track, hit.segment), bearing) < 90);
  const pool = aligned.length > 0 ? aligned : near;
  return pool.reduce((best, hit) => (hit.offset < best.offset ? hit : best)).along;
}

/** Punto y rumbo del trazado a `along` metros del inicio. */
export function pointAt(track: Track, along: number): { lon: number; lat: number; bearing: number } {
  const { cumulative, path } = track;
  let low = 0;
  let high = cumulative.length - 2;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (cumulative[mid] <= along) low = mid;
    else high = mid - 1;
  }
  const length = cumulative[low + 1] - cumulative[low];
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, (along - cumulative[low]) / length));
  return {
    lon: path[low][0] + (path[low + 1][0] - path[low][0]) * t,
    lat: path[low][1] + (path[low + 1][1] - path[low][1]) * t,
    bearing: segmentBearing(track, low),
  };
}

/** Metros que le faltan a un bus para llegar a `stopAlong`, o null si ya pasó. */
export function metersTo(busAlong: number, stopAlong: number): number | null {
  const left = stopAlong - busAlong;
  return left < -PASSED_TOLERANCE_METERS ? null : Math.max(0, left);
}

/** Próximo paradero por delante del bus. */
export function nextStop(track: Track, busAlong: number): { stop: RouteStop; meters: number } | null {
  for (let i = 0; i < track.stops.length; i++) {
    const meters = track.stopAlong[i] - busAlong;
    if (meters > 0) return { stop: track.stops[i], meters };
  }
  return null;
}

/** Minutos estimados para recorrer `meters` a la velocidad media. */
export function minutesFor(meters: number): number {
  return meters / ((AVERAGE_SPEED_KMH * 1000) / 60);
}
