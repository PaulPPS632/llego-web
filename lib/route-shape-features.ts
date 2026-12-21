/**
 * Conversión de trazados y paraderos a GeoJSON. Puro y sin React, igual que
 * lib/bus-features.ts.
 *
 * Las coordenadas ya vienen en [lon, lat] desde lib/route-geometry-model.ts, así
 * que aquí no se voltea nada: si hiciera falta voltear, el error estaría antes.
 */
import { haversineMeters } from "@/lib/geo";
import { geometryKey, type RouteGeometry } from "@/lib/route-geometry-model";

type Feature<G> = {
  type: "Feature";
  id?: string | number;
  geometry: G;
  properties: Record<string, string | number | boolean>;
};

export type ShapeFeatureCollection = {
  type: "FeatureCollection";
  features: Feature<{ type: "LineString"; coordinates: [number, number][] }>[];
};

export type StopFeatureCollection = {
  type: "FeatureCollection";
  features: Feature<{ type: "Point"; coordinates: [number, number] }>[];
};

export const EMPTY_SHAPES: ShapeFeatureCollection = { type: "FeatureCollection", features: [] };
export const EMPTY_STOPS: StopFeatureCollection = { type: "FeatureCollection", features: [] };

export function shapeFeatureCollection(
  shapes: RouteGeometry[],
  colors: Record<string, string>,
  fallbackColor: string,
): ShapeFeatureCollection {
  // Identidad estable con cero trazados: el deepEqual del <Source> corta en
  // `a === b` y no recorre nada.
  if (shapes.length === 0) return EMPTY_SHAPES;

  return {
    type: "FeatureCollection",
    features: shapes.map((shape, index) => {
      const key = geometryKey(shape.routeId, shape.direction);
      return {
        type: "Feature",
        id: key,
        geometry: { type: "LineString", coordinates: shape.path },
        properties: {
          routeId: shape.routeId,
          color: colors[shape.routeId] ?? fallbackColor,
          // Orden de dibujo determinista: sin esto, dos trazados solapados
          // pueden alternarse entre repintados y parpadear.
          order: index,
        },
      };
    }),
  };
}

/** Mismo nombre y a menos de esto es la misma parada física: cada ruta trae
 *  su copia del paradero, a un par de metros de la de las demás. Con el nombre
 *  solo no basta: hay paraderos distintos que se llaman igual a kilómetros. */
const SAME_STOP_METERS = 50;

type MergedStop = { name: string; lat: number; lon: number; routeIds: string[] };

type NamedPoint = { name: string; lat: number; lon: number };

/** La misma parada física vista desde dos rutas. */
export function sameStop(a: NamedPoint, b: NamedPoint): boolean {
  return (
    a.name.trim().toUpperCase() === b.name.trim().toUpperCase() &&
    haversineMeters(a, b) < SAME_STOP_METERS
  );
}

/** Identidad del pin: sobrevive a que cambie la selección de rutas. */
export function stopKey(stop: { lat: number; lon: number }): string {
  return `${stop.lon},${stop.lat}`;
}

/**
 * Un pin por parada física aunque la compartan varias rutas seleccionadas, con
 * la lista de rutas que paran ahí. El color es el de su línea; si la comparten
 * líneas distintas, el neutro.
 */
export function stopFeatureCollection(
  shapes: RouteGeometry[],
  colors: Record<string, string>,
  fallbackColor: string,
): StopFeatureCollection {
  if (shapes.length === 0) return EMPTY_STOPS;

  const byName = new Map<string, MergedStop[]>();
  const stops: MergedStop[] = [];
  for (const shape of shapes) {
    for (const stop of shape.stops) {
      const key = stop.name.trim().toUpperCase();
      const named = byName.get(key) ?? [];
      const same = named.find((other) => sameStop(other, stop));
      if (same) {
        if (!same.routeIds.includes(shape.routeId)) same.routeIds.push(shape.routeId);
        continue;
      }
      const merged = { name: stop.name, lat: stop.lat, lon: stop.lon, routeIds: [shape.routeId] };
      byName.set(key, [...named, merged]);
      stops.push(merged);
    }
  }

  // Con una sola ruta en el mapa, "301" bajo cada paradero no diría nada.
  const severalRoutes = new Set(shapes.map((shape) => shape.routeId)).size > 1;

  return {
    type: "FeatureCollection",
    features: stops.map((stop, index) => {
      const lineColors = new Set(stop.routeIds.map((id) => colors[id] ?? fallbackColor));
      return {
        type: "Feature" as const,
        id: index,
        geometry: { type: "Point" as const, coordinates: [stop.lon, stop.lat] as [number, number] },
        properties: {
          key: stopKey(stop),
          name: stop.name,
          routes: severalRoutes
            ? [...stop.routeIds]
                .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
                .join(" · ")
            : "",
          color: lineColors.size === 1 ? [...lineColors][0] : fallbackColor,
        },
      };
    }),
  };
}
