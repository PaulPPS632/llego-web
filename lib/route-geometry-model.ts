/**
 * Modelo del trazado y los paraderos de una ruta. Puro e isomorfo, igual que
 * lib/route-model.ts frente a lib/routes.ts.
 *
 * ── Orden de coordenadas ────────────────────────────────────────────────────
 * Todo lo que llega a este módulo usa **[longitud, latitud]**, el orden
 * normativo de GeoJSON (RFC 7946) y el que consume MapLibre sin transformar.
 *
 * Cuidado: la tabla `route_shapes` de Supabase documenta el orden CONTRARIO
 * (`path` es un arreglo de pares [latitud, longitud]). El volteo se hace una
 * sola vez, en el generador o en el cargador — nunca aquí, y nunca en el
 * navegador. El propio AVL tampoco ayuda: llama `POS_BUS_X` a la latitud.
 * Por eso `parseRouteGeometry` decide por la caja geográfica y no por el nombre
 * del campo.
 *
 * ── Naturaleza del dato ─────────────────────────────────────────────────────
 * Vive en las tablas `route_shapes` y `stops` de Supabase, con RLS de lectura
 * pública. Se lee por /api/geometria, que hace el volteo en el servidor. Está
 * ahí y no en archivos del repo porque los recorridos cambian con los desvíos y
 * no debería hacer falta desplegar para corregir uno.
 */
import { snapshotKey, type Direction } from "@/lib/telemetry-model";

/** Par en orden GeoJSON: [longitud, latitud]. El nombre del tipo es la defensa. */
export type LonLat = [number, number];

export type RouteStop = {
  sequence: number;
  name: string;
  lon: number;
  lat: number;
};

export type RouteGeometry = {
  routeId: string;
  direction: Direction;
  /** Vértices en orden de recorrido, ya simplificados por el generador. */
  path: LonLat[];
  stops: RouteStop[];
};

/**
 * Caja del corredor, con holgura. Es discriminante a propósito: los rangos de
 * latitud y longitud **no se solapan**, así que un par invertido siempre cae
 * fuera. Eso convierte la detección de coordenadas volteadas en una
 * comprobación exacta y no en una heurística.
 */
export const CORRIDOR_BOUNDS = {
  west: -77.4,
  south: -12.6,
  east: -76.5,
  north: -11.4,
};

function insideCorridor([lon, lat]: LonLat): boolean {
  return (
    Number.isFinite(lon) &&
    Number.isFinite(lat) &&
    lon >= CORRIDOR_BOUNDS.west &&
    lon <= CORRIDOR_BOUNDS.east &&
    lat >= CORRIDOR_BOUNDS.south &&
    lat <= CORRIDOR_BOUNDS.north
  );
}

export function geometryKey(routeId: string, direction: Direction): string {
  return snapshotKey(routeId, direction);
}

/**
 * Frontera de confianza. **Nunca lanza**: un trazado malo devuelve null y el
 * mapa sigue funcionando sin él, igual que si no existiera.
 */
export function parseRouteGeometry(
  raw: unknown,
  routeId: string,
  direction: Direction,
): RouteGeometry | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Record<string, unknown>;

  const path: LonLat[] = Array.isArray(data.path)
    ? data.path.filter(
        (point): point is LonLat =>
          Array.isArray(point) &&
          point.length === 2 &&
          typeof point[0] === "number" &&
          typeof point[1] === "number",
      )
    : [];

  // Una LineString necesita dos puntos; uno solo haría que MapLibre lanzara.
  if (path.length < 2) return null;

  // Si el primer vértice cae fuera del corredor, lo más probable es que venga
  // en [lat, lon]. Mejor no dibujar nada que pintar una línea en mitad del
  // océano y que alguien la tome por buena.
  if (!insideCorridor(path[0])) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[geometria] ${routeId}-${direction}: el primer vértice cae fuera del corredor. ` +
          `¿Viene en [lat, lon] en vez de [lon, lat]?`,
      );
    }
    return null;
  }

  const stops: RouteStop[] = Array.isArray(data.stops)
    ? data.stops
        .filter((stop): stop is Record<string, unknown> => typeof stop === "object" && stop !== null)
        .map((stop) => ({
          sequence: Number(stop.sequence),
          name: String(stop.name ?? ""),
          lon: Number(stop.lon),
          lat: Number(stop.lat),
        }))
        .filter((stop) => insideCorridor([stop.lon, stop.lat]) && Number.isFinite(stop.sequence))
        .sort((a, b) => a.sequence - b.sequence)
    : [];

  return { routeId, direction, path, stops };
}

/** `[[oeste, sur], [este, norte]]`, o null si no hay nada que encuadrar. */
export function boundsOf(
  shapes: RouteGeometry[],
): [[number, number], [number, number]] | null {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const shape of shapes) {
    for (const [lon, lat] of shape.path) {
      if (lon < west) west = lon;
      if (lon > east) east = lon;
      if (lat < south) south = lat;
      if (lat > north) north = lat;
    }
  }

  if (west === Infinity) return null;
  return [
    [west, south],
    [east, north],
  ];
}

/** Primer y último paradero: la descripción textual de una ruta que hoy no
 *  existe en ninguna otra pantalla del producto. */
export function endpoints(shape: RouteGeometry): { from: string; to: string } | null {
  if (shape.stops.length < 2) return null;
  return {
    from: shape.stops[0].name,
    to: shape.stops[shape.stops.length - 1].name,
  };
}
