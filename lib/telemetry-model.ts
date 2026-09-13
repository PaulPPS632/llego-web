/**
 * Modelo de telemetría y helpers puros. Vive aparte de lib/telemetry.ts (que
 * habla con el microservicio desde el servidor) para que los componentes de
 * cliente puedan importarlo sin arrastrar código de servidor al bundle.
 *
 * Los campos llegan del microservicio en español; se renombran aquí, en la
 * frontera, igual que `full_name` pasa a `fullName` en lib/routes.ts.
 */

export type Direction = 1 | 2;

export const DIRECTIONS: readonly Direction[] = [1, 2];

/** Etiquetas del catálogo (`route_directions.label` en Supabase). */
export const DIRECTION_LABELS: Record<Direction, string> = {
  1: "Ida",
  2: "Vuelta",
};

/**
 * Tope de rutas simultáneas en el mapa. Por encima deja de responder "¿dónde
 * está mi bus?" y pasa a ser una nube; además la leyenda tiene que caber en un
 * teléfono de 360 px.
 */
export const MAX_ROUTES = 6;

/** Los IDs de ruta del AVL son cortos y alfanuméricos ('209', '3090'). */
export const ROUTE_ID = /^[A-Za-z0-9_-]{1,32}$/;

export type BusPosition = {
  id: string;
  plate: string;
  lat: number;
  lon: number;
  /** El origen no declara unidades. Null cuando no viene o no es numérico. */
  speed: number | null;
  /** Grados. Null cuando falta o el bus está detenido: no se apunta una flecha sin saber. */
  bearing: number | null;
  observedAt: string;
};

/**
 * Estado por ruta, tal como lo emite `GET /v1/buses`. El lote no puede usar el
 * código HTTP —son 62 combinaciones— así que cada captura trae el suyo.
 *
 * La unión es discriminada a propósito: `buses` solo es una lista cuando el
 * estado es "ok", así que leer `.buses.length` sin estrechar por `status` no
 * compila. La regla "una falta de datos no es una ruta sin buses" deja de ser
 * una convención y pasa a ser un invariante del compilador.
 */
export type SnapshotStatus = "ok" | "sin_datos" | "vencida" | "invalida";

type SnapshotBase = {
  routeId: string;
  direction: Direction;
  skippedRecords: number | null;
};

export type RouteSnapshot =
  | (SnapshotBase & {
      status: "ok";
      buses: BusPosition[];
      updatedAt: string;
      ageSeconds: number;
    })
  | (SnapshotBase & {
      status: "vencida";
      buses: null;
      updatedAt: string;
      ageSeconds: number;
    })
  | (SnapshotBase & {
      status: "sin_datos" | "invalida";
      buses: null;
      updatedAt: null;
      ageSeconds: null;
    });

export type BusFeed = {
  fetchedAt: string;
  requested: number;
  available: number;
  snapshots: RouteSnapshot[];
  /** true solo con el simulador de desarrollo. La UI lo muestra como insignia. */
  simulated: boolean;
};

export function snapshotKey(routeId: string, direction: Direction): string {
  return `${routeId}-${direction}`;
}

/** Cuántos buses hay en total, ignorando las capturas sin datos. */
export function countBuses(snapshots: RouteSnapshot[]): number {
  return snapshots.reduce(
    (total, snapshot) => total + (snapshot.status === "ok" ? snapshot.buses.length : 0),
    0,
  );
}

/**
 * Antigüedad en palabras. El movimiento del mapa no comunica frescura —los
 * buses se deslizan siempre igual— así que lo dice el texto.
 */
export function formatAge(seconds: number | null): string {
  if (seconds === null) return "sin datos";
  if (seconds < 10) return "hace un momento";
  if (seconds < 60) return `hace ${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? "hace 1 min" : `hace ${minutes} min`;
}

/** Mensaje por estado, para la leyenda y la lista textual. */
export function statusLabel(snapshot: RouteSnapshot): string {
  switch (snapshot.status) {
    case "ok":
      return snapshot.buses.length === 0
        ? "Sin buses en servicio"
        : `${snapshot.buses.length} ${snapshot.buses.length === 1 ? "bus" : "buses"}`;
    case "vencida":
      return `Última posición ${formatAge(snapshot.ageSeconds)}`;
    case "invalida":
      return "Datos ilegibles";
    case "sin_datos":
      return "Aún sin datos";
  }
}
