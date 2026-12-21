/**
 * Modelo de ruta y helpers puros. Vive aparte de lib/routes.ts (que habla con
 * el backend desde el servidor) para que los componentes de cliente puedan
 * importarlo sin arrastrar código de servidor al bundle.
 */

export type RouteLine = { id: string; name: string; color: string };

export type RoutePlateData = {
  id: string;
  name: string;
  fullName: string;
  line: RouteLine | null;
};

export type LineGroup = {
  line: RouteLine;
  routes: RoutePlateData[];
};

export const UNGROUPED: RouteLine = {
  id: "sin-linea",
  name: "Sin línea asignada",
  color: "#8A8A9E",
};

/** Agrupa por línea conservando el orden en que llegan las rutas. */
export function groupByLine(routes: RoutePlateData[]): LineGroup[] {
  const groups = new Map<string, LineGroup>();

  for (const route of routes) {
    const line = route.line ?? UNGROUPED;
    const group = groups.get(line.id);
    if (group) group.routes.push(route);
    else groups.set(line.id, { line, routes: [route] });
  }

  return [...groups.values()];
}

/** Compara sin tildes ni mayúsculas: "linea" encuentra "Línea". */
function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function matchesQuery(route: RoutePlateData, query: string): boolean {
  const needle = fold(query.trim());
  if (needle === "") return true;
  return fold(`${route.id} ${route.fullName} ${route.line?.name ?? ""}`).includes(
    needle,
  );
}

/**
 * Nombre corto de la línea, para los chips del filtro: "Línea Roja" → "Roja".
 * El grupo ya se llama "Línea", repetirlo en cada chip solo gasta ancho. Si el
 * nombre no lleva el prefijo se devuelve entero.
 */
export function shortLineName(line: RouteLine): string {
  return line.name.replace(/^l[ií]nea\s+/i, "");
}

/**
 * Lo que el nombre dice además del número, que ya se ve grande al lado:
 * "Ruta 3090 - Colegios" → "Colegios", "Ruta 209" → "".
 */
export function routeSubtitle(route: RoutePlateData): string {
  return route.name
    .replace(/^Ruta\s+/i, "")
    .replace(route.id, "")
    .replace(/^[\s-]+|[\s-]+$/g, "");
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
