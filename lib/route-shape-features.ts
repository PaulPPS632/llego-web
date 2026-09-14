/**
 * Conversión de trazados y paraderos a GeoJSON. Puro y sin React, igual que
 * lib/bus-features.ts.
 *
 * Las coordenadas ya vienen en [lon, lat] desde lib/route-geometry-model.ts, así
 * que aquí no se voltea nada: si hiciera falta voltear, el error estaría antes.
 */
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

/**
 * Desplazamiento lateral para trazados que comparten color.
 *
 * El problema no son seis colores distintos: son dos rutas de la MISMA línea
 * recorriendo la misma avenida, que se dibujarían una encima de otra y se verían
 * como una sola. Cambiar el color para desambiguar está descartado por la razón
 * escrita en lib/map-selection.ts: ese color significa algo en todo el producto.
 *
 * Se reparte 0, +1, -1, +2, -2… dentro de cada grupo de color. Separar colores
 * distintos movería la línea de su calle sin ninguna necesidad.
 */
export function assignOffsets(
  shapes: RouteGeometry[],
  colors: Record<string, string>,
  fallbackColor: string,
): Map<string, number> {
  const byColor = new Map<string, RouteGeometry[]>();
  for (const shape of shapes) {
    const color = colors[shape.routeId] ?? fallbackColor;
    const group = byColor.get(color);
    if (group) group.push(shape);
    else byColor.set(color, [shape]);
  }

  const offsets = new Map<string, number>();
  for (const group of byColor.values()) {
    group.forEach((shape, index) => {
      const step = Math.ceil(index / 2);
      offsets.set(geometryKey(shape.routeId, shape.direction), index % 2 === 0 ? step : -step);
    });
  }
  return offsets;
}

export function shapeFeatureCollection(
  shapes: RouteGeometry[],
  colors: Record<string, string>,
  fallbackColor: string,
): ShapeFeatureCollection {
  // Identidad estable con cero trazados: el deepEqual del <Source> corta en
  // `a === b` y no recorre nada.
  if (shapes.length === 0) return EMPTY_SHAPES;
  const offsets = assignOffsets(shapes, colors, fallbackColor);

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
          offset: offsets.get(key) ?? 0,
          // Orden de dibujo determinista: sin esto, dos trazados solapados
          // pueden alternarse entre repintados y parpadear.
          order: index,
        },
      };
    }),
  };
}

export function stopFeatureCollection(
  shapes: RouteGeometry[],
  colors: Record<string, string>,
  fallbackColor: string,
): StopFeatureCollection {
  if (shapes.length === 0) return EMPTY_STOPS;
  return {
    type: "FeatureCollection",
    features: shapes.flatMap((shape) =>
      shape.stops.map((stop) => ({
        type: "Feature" as const,
        id: `${geometryKey(shape.routeId, shape.direction)}-${stop.sequence}`,
        geometry: { type: "Point" as const, coordinates: [stop.lon, stop.lat] as [number, number] },
        properties: {
          routeId: shape.routeId,
          name: stop.name,
          color: colors[shape.routeId] ?? fallbackColor,
        },
      })),
    ),
  };
}
