"use client";

import { useEffect, useState } from "react";

import { parseRouteGeometry, type RouteGeometry } from "@/lib/route-geometry-model";
import type { Direction } from "@/lib/telemetry-model";

/**
 * Trazados y paraderos de las rutas seleccionadas, desde /api/geometria.
 *
 * Una sola petición para toda la selección. Antes vivían como archivos
 * estáticos en public/, pero los recorridos cambian con los desvíos y eso
 * obligaba a desplegar para corregir uno; ahora salen del backend y se
 * regeneran sin tocar el despliegue.
 *
 * Por eso tampoco hay caché de módulo: si el dato puede cambiar, memorizarlo
 * para toda la vida de la pestaña volvería a crear el problema que se acaba de
 * quitar. La caché HTTP del Route Handler (5 min) es la que absorbe el tráfico.
 */
export type RouteGeometryState = {
  /** Solo las rutas con trazado, en el orden pedido. Identidad estable. */
  shapes: RouteGeometry[];
  /** IDs seleccionados sin trazado. Alimenta el aviso honesto de la UI. */
  missing: string[];
  loading: boolean;
};

const EMPTY: RouteGeometryState = { shapes: [], missing: [], loading: false };

export function useRouteGeometry(
  routeIds: string[],
  direction: Direction,
): RouteGeometryState {
  // El estado recuerda a qué selección pertenece, así `loading` se deriva de
  // comparar claves en vez de escribirse desde el efecto.
  const [result, setResult] = useState<{
    key: string;
    shapes: RouteGeometry[];
    missing: string[];
  } | null>(null);

  // La identidad del array cambia en cada render del padre; la clave no.
  const key = [...routeIds].sort().join(",");

  useEffect(() => {
    if (key === "") return;

    const controller = new AbortController();
    let cancelled = false;
    const ids = key.split(",");

    const params = new URLSearchParams({ rutas: key, sentido: String(direction) });

    fetch(`/api/geometria?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("sin geometria");
        return response.json();
      })
      .then((body) => {
        if (cancelled) return;
        // Se revalida en el cliente aunque venga de nuestro propio servidor: es
        // la última defensa contra un trazado en [lat, lon], que se dibujaría
        // en mitad del océano en vez de fallar.
        const shapes: RouteGeometry[] = [];
        for (const raw of body.shapes ?? []) {
          const parsed = parseRouteGeometry(raw, raw?.routeId, raw?.direction);
          if (parsed) shapes.push(parsed);
        }
        const found = new Set(shapes.map((shape) => shape.routeId));
        // `shapes` solo cambia de identidad cuando cambia la selección: el
        // <Source> compara `data` con deepEqual en cada styledata, y un array
        // nuevo por render recorrería todos los vértices por evento.
        setResult({ key, shapes, missing: ids.filter((id) => !found.has(id)) });
      })
      .catch((error) => {
        if (cancelled || (error instanceof Error && error.name === "AbortError")) return;
        // Sin geometría el mapa sigue: los buses vienen de otro sitio.
        setResult({ key, shapes: [], missing: ids });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [key, direction]);

  if (key === "") return EMPTY;
  if (!result || result.key !== key) return { shapes: [], missing: [], loading: true };
  return { shapes: result.shapes, missing: result.missing, loading: false };
}
