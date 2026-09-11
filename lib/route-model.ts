/**
 * Modelo de ruta y helpers puros. Vive aparte de lib/routes.ts (que habla con
 * Supabase desde el servidor) para que los componentes de cliente puedan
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

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
