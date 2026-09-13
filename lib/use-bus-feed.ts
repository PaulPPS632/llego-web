"use client";

import { useCallback, useEffect, useState } from "react";

import type { BusFeed, Direction, RouteSnapshot } from "@/lib/telemetry-model";

/**
 * Sondeo de posiciones. Es el único efecto de datos del proyecto, así que
 * concentra aquí todo lo que un sondeo necesita hacer bien y que es fácil
 * olvidar: no apilar peticiones, no seguir gastando batería con la pestaña
 * oculta, y no reintentar a ciegas cuando no hay red.
 */
const INTERVAL_MS = 20_000;
/** Sin jitter, mil pestañas abiertas piden en el mismo segundo. */
const JITTER_MS = 2_000;
const MAX_BACKOFF_MS = 120_000;

export type FeedStatus = "inicial" | "activo" | "pausado" | "error";

export type BusFeedState = {
  snapshots: RouteSnapshot[];
  status: FeedStatus;
  fetchedAt: number | null;
  /** Mensaje en español cuando algo falla. Nunca se lanza. */
  reason: string | null;
  notice: string | null;
  simulated: boolean;
};

const EMPTY: BusFeedState = {
  snapshots: [],
  status: "inicial",
  fetchedAt: null,
  reason: null,
  notice: null,
  simulated: false,
};

export function useBusFeed(
  routeIds: string[],
  direction: Direction,
  paused: boolean,
): BusFeedState & { refresh: () => void } {
  const [state, setState] = useState<BusFeedState>(EMPTY);
  // La identidad del array cambia en cada render del padre; la clave no.
  const key = [...routeIds].sort().join(",");
  const [manual, setManual] = useState(0);
  const refresh = useCallback(() => setManual((value) => value + 1), []);

  useEffect(() => {
    if (key === "") {
      setState(EMPTY);
      return;
    }
    if (paused) {
      setState((previous) => ({ ...previous, status: "pausado" }));
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let failures = 0;

    const schedule = (delay: number) => {
      if (cancelled) return;
      timer = setTimeout(run, delay);
    };

    const run = async () => {
      if (cancelled) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setState((previous) => ({ ...previous, status: "error", reason: "Sin conexión." }));
        return; // El listener de `online` reanuda; reintentar a ciegas no ayuda.
      }

      controller?.abort();
      controller = new AbortController();
      const params = new URLSearchParams({ rutas: key, sentido: String(direction) });

      try {
        const response = await fetch(`/api/telemetria?${params}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (cancelled) return;

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "No se pudieron leer las posiciones.");
        }

        const feed = (await response.json()) as BusFeed & { notice: string | null };
        if (cancelled) return;

        failures = 0;
        setState({
          snapshots: feed.snapshots,
          status: "activo",
          fetchedAt: Date.now(),
          reason: null,
          notice: feed.notice,
          simulated: feed.simulated,
        });
        schedule(INTERVAL_MS + Math.random() * JITTER_MS);
      } catch (error) {
        if (cancelled || (error instanceof Error && error.name === "AbortError")) return;
        failures += 1;
        setState((previous) => ({
          ...previous,
          status: "error",
          reason: error instanceof Error ? error.message : "Error inesperado.",
        }));
        schedule(Math.min(INTERVAL_MS * 2 ** (failures - 1), MAX_BACKOFF_MS));
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
        return;
      }
      // Las capturas vencen a los 90 s: mostrar un bus congelado cinco minutos
      // sería mentir, así que al volver se refresca de inmediato.
      clearTimeout(timer);
      void run();
    };

    const onOnline = () => {
      failures = 0;
      clearTimeout(timer);
      void run();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onVisibility);
    void run();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onVisibility);
    };
  }, [key, direction, paused, manual]);

  return { ...state, refresh };
}
