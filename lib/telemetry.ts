import "server-only";

import {
  DIRECTIONS,
  type BusFeed,
  type BusPosition,
  type Direction,
  type RouteSnapshot,
  type SnapshotStatus,
} from "@/lib/telemetry-model";

/**
 * Consultas a llego-telemetry-sync. Solo servidor: la API key del microservicio
 * nunca puede llegar al navegador, así que estas variables van sin el prefijo
 * NEXT_PUBLIC_ y solo las lee el Route Handler de /api/telemetria.
 *
 * El microservicio nunca consulta el AVL: lee Redis y responde. Por eso no hace
 * falta caché aquí, y por eso un timeout corto es razonable.
 */
const URL_VAR = "TELEMETRY_API_URL";
const KEY_VAR = "TELEMETRY_API_KEY";

const TIMEOUT_MS = 5000;

export type TelemetryEnv = { url: string; key: string };

export function telemetryEnv(): TelemetryEnv {
  const url = process.env.TELEMETRY_API_URL;
  if (!url) {
    throw new Error(
      `Falta ${URL_VAR}. Copia .env.example a .env y apúntalo al microservicio de telemetría.`,
    );
  }
  // La API key es opcional: el microservicio solo la exige si tiene API_KEY.
  return { url: url.replace(/\/+$/, ""), key: process.env[KEY_VAR] ?? "" };
}

/** Sin microservicio configurado, en desarrollo se usan datos sintéticos. */
export function usingSimulator(): boolean {
  return !process.env.TELEMETRY_API_URL && process.env.NODE_ENV !== "production";
}

type RawBus = {
  id: string;
  placa: string;
  latitud: number;
  longitud: number;
  velocidad: number | null;
  angulo: number | null;
  consultado_en: string;
};

type RawSnapshot = {
  ruta_id: string;
  sentido: Direction;
  estado: SnapshotStatus;
  actualizado_en: string | null;
  antiguedad_segundos: number | null;
  registros_omitidos: number | null;
  buses: RawBus[] | null;
};

function toBus(raw: RawBus): BusPosition {
  return {
    id: raw.id,
    plate: raw.placa,
    lat: raw.latitud,
    lon: raw.longitud,
    speed: raw.velocidad,
    // Un bus detenido reporta un ángulo sin sentido. Mejor sin flecha que con
    // una flecha inventada.
    bearing: raw.velocidad === 0 ? null : raw.angulo,
    observedAt: raw.consultado_en,
  };
}

function toSnapshot(raw: RawSnapshot): RouteSnapshot {
  const base = {
    routeId: raw.ruta_id,
    direction: raw.sentido,
    skippedRecords: raw.registros_omitidos,
  };
  if (raw.estado === "ok" && raw.buses && raw.actualizado_en !== null) {
    return {
      ...base,
      status: "ok",
      buses: raw.buses.map(toBus),
      updatedAt: raw.actualizado_en,
      ageSeconds: raw.antiguedad_segundos ?? 0,
    };
  }
  if (raw.estado === "vencida" && raw.actualizado_en !== null) {
    return {
      ...base,
      status: "vencida",
      buses: null,
      updatedAt: raw.actualizado_en,
      ageSeconds: raw.antiguedad_segundos ?? 0,
    };
  }
  return {
    ...base,
    status: raw.estado === "invalida" ? "invalida" : "sin_datos",
    buses: null,
    updatedAt: null,
    ageSeconds: null,
  };
}

export class TelemetryError extends Error {
  constructor(
    readonly kind: "ruta-desconocida" | "credencial" | "sin-datos" | "contacto",
    message: string,
    readonly retryAfter?: string,
  ) {
    super(message);
  }
}

/** Única salida hacia el backend: catálogo, favoritos y geometría también pasan por aquí. */
export async function callUpstream(
  path: string,
  search?: URLSearchParams,
  method: "GET" | "PUT" | "DELETE" = "GET",
): Promise<Response> {
  const { url, key } = telemetryEnv();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) headers["X-API-Key"] = key;

  try {
    return await fetch(`${url}${path}${search ? `?${search}` : ""}`, {
      method,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new TelemetryError(
      "contacto",
      error instanceof Error && error.name === "TimeoutError"
        ? "La telemetría tardó demasiado en responder."
        : "No se pudo contactar la telemetría.",
    );
  }
}

/**
 * Un despliegue anterior del microservicio puede no tener /v1/buses todavía.
 * Se recuerda la respuesta un rato para no pagar un 404 en cada sondeo.
 */
let batchAvailable: { value: boolean; until: number } | null = null;
const BATCH_PROBE_TTL_MS = 5 * 60 * 1000;

async function fetchOneByOne(
  routeIds: string[],
  direction: Direction | null,
): Promise<RawSnapshot[]> {
  const directions = direction === null ? DIRECTIONS : [direction];
  const pairs = routeIds.flatMap((routeId) => directions.map((d) => ({ routeId, d })));

  return Promise.all(
    pairs.map(async ({ routeId, d }): Promise<RawSnapshot> => {
      const response = await callUpstream(
        `/v1/rutas/${encodeURIComponent(routeId)}/buses`,
        new URLSearchParams({ sentido: String(d) }),
      );
      const missing: RawSnapshot = {
        ruta_id: routeId,
        sentido: d,
        estado: "sin_datos",
        actualizado_en: null,
        antiguedad_segundos: null,
        registros_omitidos: null,
        buses: null,
      };
      // 503 no es un error del servicio: es "aún no hay captura para esta ruta".
      if (response.status === 503) return missing;
      if (response.status === 404) {
        throw new TelemetryError("ruta-desconocida", `Ruta desconocida: ${routeId}`);
      }
      if (response.status === 401 || response.status === 403) {
        throw new TelemetryError("credencial", "La telemetría rechazó la credencial del servidor.");
      }
      if (!response.ok) return { ...missing, estado: "invalida" };
      const body = await response.json();
      return { ...body, estado: "ok" } as RawSnapshot;
    }),
  );
}

export async function fetchBusFeed(
  routeIds: string[],
  direction: Direction | null,
): Promise<BusFeed> {
  if (usingSimulator()) return simulate(routeIds, direction);

  const search = new URLSearchParams();
  if (routeIds.length > 0) search.set("rutas", routeIds.join(","));
  if (direction !== null) search.set("sentido", String(direction));

  const now = Date.now();
  if (!batchAvailable || batchAvailable.until < now) {
    batchAvailable = { value: true, until: now + BATCH_PROBE_TTL_MS };
  }

  if (batchAvailable.value) {
    const response = await callUpstream("/v1/buses", search);

    // Dos 404 muy distintos: FastAPI responde `Not Found` cuando la ruta HTTP no
    // existe (despliegue sin /v1/buses) y un mensaje propio cuando la ruta de bus
    // no está en el catálogo. Confundirlos deja la web en error en vez de
    // degradar a las llamadas por ruta.
    const missingEndpoint =
      response.status === 404 &&
      (await response
        .clone()
        .json()
        .then((body) => body?.detail === "Not Found")
        .catch(() => false));

    if (missingEndpoint) {
      batchAvailable = { value: false, until: now + BATCH_PROBE_TTL_MS };
    } else {
      if (response.status === 404) {
        throw new TelemetryError("ruta-desconocida", "Alguna de las rutas pedidas no existe.");
      }
      if (response.status === 401 || response.status === 403) {
        throw new TelemetryError("credencial", "La telemetría rechazó la credencial del servidor.");
      }
      if (response.status === 503) {
        throw new TelemetryError(
          "sin-datos",
          "La telemetría no tiene datos recientes.",
          response.headers.get("retry-after") ?? undefined,
        );
      }
      if (!response.ok) {
        throw new TelemetryError("contacto", "La telemetría respondió con un error.");
      }
      const body = await response.json();
      const snapshots = (body.capturas as RawSnapshot[]).map(toSnapshot);
      return {
        fetchedAt: body.consultado_en,
        requested: body.solicitadas,
        available: body.disponibles,
        snapshots,
        simulated: false,
      };
    }
  }

  const raw = await fetchOneByOne(routeIds, direction);
  const snapshots = raw.map(toSnapshot);
  return {
    fetchedAt: new Date().toISOString(),
    requested: snapshots.length,
    available: snapshots.filter((s) => s.status === "ok").length,
    snapshots,
    simulated: false,
  };
}

// ─── Simulador de desarrollo ────────────────────────────────────────────────
// Modela los estados difíciles, no solo el feliz: sin ellos no hay forma de ver
// el deslizamiento entre capturas, ni distinguir "sin buses" de "sin captura".

/** Centro provisional. Confirmar con datos reales antes de fijar maxBounds. */
const SIM_CENTER = { lat: -12.05, lon: -77.04 };

function hash(value: string): number {
  let total = 0;
  for (let i = 0; i < value.length; i += 1) total = (total * 31 + value.charCodeAt(i)) >>> 0;
  return total;
}

function simulateOne(routeId: string, direction: Direction, now: number): RouteSnapshot {
  const seed = hash(`${routeId}-${direction}`);
  const behaviour = seed % 5;
  const base = { routeId, direction, skippedRecords: 0 };

  if (behaviour === 1) {
    return { ...base, status: "sin_datos", buses: null, updatedAt: null, ageSeconds: null };
  }
  if (behaviour === 3 && Math.floor(now / 20000) % 3 === 0) {
    return { ...base, status: "vencida", buses: null, updatedAt: new Date(now - 200000).toISOString(), ageSeconds: 200 };
  }

  const count = behaviour === 2 ? 0 : 3 + (seed % 3);
  const buses: BusPosition[] = Array.from({ length: count }, (_, index) => {
    const angle = ((seed + index * 97) % 360) * (Math.PI / 180) + now / 60000;
    const radius = 0.01 + ((seed + index) % 7) * 0.002;
    return {
      id: `${routeId}-${index}`,
      plate: `SIM-${String(seed % 900 + 100)}${index}`,
      lat: SIM_CENTER.lat + Math.sin(angle) * radius,
      lon: SIM_CENTER.lon + Math.cos(angle) * radius * 1.6,
      speed: behaviour === 4 ? 0 : 5 + (index % 4) * 3,
      bearing: behaviour === 4 ? null : ((angle * 180) / Math.PI + 90) % 360,
      observedAt: new Date(now).toISOString(),
    };
  });

  return {
    ...base,
    status: "ok",
    buses,
    updatedAt: new Date(now).toISOString(),
    ageSeconds: (now % 20000) / 1000,
  };
}

function simulate(routeIds: string[], direction: Direction | null): BusFeed {
  const now = Date.now();
  const directions = direction === null ? DIRECTIONS : [direction];
  // Sin filtro es un barrido completo, que es lo que hace "cerca de mí": con
  // solo tres rutas esa feature no se podría probar en desarrollo.
  const ids =
    routeIds.length > 0
      ? routeIds
      : ["107", "201", "204", "209", "257", "301", "303", "336", "3090", "404", "409", "412"];
  const snapshots = ids.flatMap((routeId) =>
    directions.map((d) => simulateOne(routeId, d, now)),
  );
  return {
    fetchedAt: new Date(now).toISOString(),
    requested: snapshots.length,
    available: snapshots.filter((s) => s.status === "ok").length,
    snapshots,
    simulated: true,
  };
}
