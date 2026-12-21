import "server-only";

import { cookies } from "next/headers";

import { DEVICE_COOKIE, isDeviceId } from "@/lib/device";
import type { RouteLine, RoutePlateData } from "@/lib/route-model";
import { callUpstream } from "@/lib/telemetry";

/**
 * Catálogo y favoritos desde llego-telemetry-sync. Solo servidor, como
 * lib/telemetry.ts: la API key del backend nunca llega al navegador.
 */

/** El backend solo da "Ruta 201 - Linea Roja": la línea sale de ese sufijo. */
const LINES: Record<string, RouteLine> = {
  amarilla: { id: "amarilla", name: "Línea Amarilla", color: "#E0A800" },
  roja: { id: "roja", name: "Línea Roja", color: "#D92D20" },
  azul: { id: "azul", name: "Línea Azul", color: "#2563EB" },
  morada: { id: "morada", name: "Línea Morada", color: "#7C3AED" },
};

/** " - Linea Roja" o " - Ruta Línea Amarilla" al final del nombre del AVL. */
const LINE_SUFFIX = /\s*-\s*(?:Ruta\s+)?L[ií]nea\s+(\p{L}+)\s*$/iu;

type RawRoute = { id: string; nombre: string };

function toRoute(raw: RawRoute): RoutePlateData {
  const match = LINE_SUFFIX.exec(raw.nombre);
  const lineKey = match?.[1]
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  return {
    id: raw.id,
    name: match ? raw.nombre.slice(0, match.index).trim() : raw.nombre,
    fullName: raw.nombre,
    line: (lineKey && LINES[lineKey]) || null,
  };
}

/** Catálogo de rutas activas, en el orden del corredor. */
export async function listRoutes(): Promise<RoutePlateData[]> {
  const response = await callUpstream("/v1/rutas");
  if (!response.ok) {
    throw new Error(`No se pudo leer el catálogo de rutas: HTTP ${response.status}`);
  }
  return ((await response.json()) as RawRoute[]).map(toRoute);
}

/** IDs guardados por este navegador, el más reciente primero. */
async function fetchFavoriteIds(): Promise<string[]> {
  const device = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!isDeviceId(device)) return [];
  const response = await callUpstream(
    "/v1/favoritos",
    new URLSearchParams({ dispositivo: device }),
  );
  if (!response.ok) {
    throw new Error(`No se pudieron leer tus favoritos: HTTP ${response.status}`);
  }
  return response.json();
}

/** Para marcar estrellas: si los favoritos fallan, el catálogo se ve igual. */
export async function listFavoriteRouteIds(): Promise<Set<string>> {
  return new Set(await fetchFavoriteIds().catch(() => []));
}

/** Rutas guardadas, la más reciente primero. */
export async function listFavoriteRoutes(): Promise<RoutePlateData[]> {
  const [routes, ids] = await Promise.all([listRoutes(), fetchFavoriteIds()]);
  const byId = new Map(routes.map((route) => [route.id, route]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
