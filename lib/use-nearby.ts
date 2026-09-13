"use client";

import { useCallback, useState } from "react";

import {
  geolocationMessage,
  haversineMeters,
  type Coords,
  type Radius,
} from "@/lib/geo";
import type { BusFeed, Direction, RouteSnapshot } from "@/lib/telemetry-model";

/**
 * "Rutas con buses cerca de ti ahora."
 *
 * Un barrido único de todas las rutas y el filtrado por distancia **en el
 * navegador**: la posición nunca se envía a ningún servidor. Eso no es solo
 * privacidad, también ahorra backend, porque el payload completo es pequeño.
 *
 * Ojo con la promesa: esto no dice que la ruta pare aquí, solo que tiene un bus
 * circulando cerca. Responder "¿qué corredores pasan por mi ubicación?" exige
 * los paraderos, que todavía no están cargados.
 */
export type NearbyRoute = {
  routeId: string;
  direction: Direction;
  meters: number;
  buses: number;
};

export type NearbyState =
  | { phase: "inactivo" }
  | { phase: "buscando" }
  | { phase: "listo"; position: Coords; results: NearbyRoute[] }
  | { phase: "error"; reason: string };

function nearestByRoute(
  snapshots: RouteSnapshot[],
  position: Coords,
  radius: number,
): NearbyRoute[] {
  const nearest = new Map<string, NearbyRoute>();

  for (const snapshot of snapshots) {
    if (snapshot.status !== "ok") continue;
    for (const bus of snapshot.buses) {
      const meters = haversineMeters(position, bus);
      if (meters > radius) continue;
      const key = `${snapshot.routeId}-${snapshot.direction}`;
      const current = nearest.get(key);
      if (current) {
        current.buses += 1;
        current.meters = Math.min(current.meters, meters);
      } else {
        nearest.set(key, {
          routeId: snapshot.routeId,
          direction: snapshot.direction,
          meters,
          buses: 1,
        });
      }
    }
  }

  return [...nearest.values()].sort((a, b) => a.meters - b.meters);
}

export function useNearby(direction: Direction, radius: Radius) {
  const [state, setState] = useState<NearbyState>({ phase: "inactivo" });

  const clear = useCallback(() => setState({ phase: "inactivo" }), []);

  const locate = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setState({
        phase: "error",
        reason: "La ubicación necesita una conexión segura (HTTPS).",
      });
      return;
    }

    setState({ phase: "buscando" });

    navigator.geolocation.getCurrentPosition(
      async (result) => {
        const position: Coords = {
          lat: result.coords.latitude,
          lon: result.coords.longitude,
          accuracy: result.coords.accuracy,
        };
        try {
          // Sin `rutas` el microservicio devuelve todas: un barrido completo es
          // asumible una vez, nunca dentro del ciclo de 20 s.
          const response = await fetch(`/api/telemetria?sentido=${direction}`, {
            cache: "no-store",
          });
          if (!response.ok) throw new Error("No se pudieron leer las posiciones.");
          const feed = (await response.json()) as BusFeed;
          setState({
            phase: "listo",
            position,
            results: nearestByRoute(feed.snapshots, position, radius),
          });
        } catch (error) {
          setState({
            phase: "error",
            reason: error instanceof Error ? error.message : "Error inesperado.",
          });
        }
      },
      (error) => setState({ phase: "error", reason: geolocationMessage(error) }),
      // Precisión baja a propósito: para un radio de cientos de metros sobra, y
      // es mucho más rápida y menos golosa de batería que el GPS fino.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [direction, radius]);

  return { ...state, locate, clear };
}
