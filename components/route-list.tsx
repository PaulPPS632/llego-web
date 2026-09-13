import { RoutePlate } from "@/components/route-plate";
import { groupByLine, plural, type RoutePlateData } from "@/lib/route-model";

/**
 * Listado agrupado por línea. La cabecera de cada grupo lleva el color de la
 * línea y cuántas rutas tiene, que es la información que se busca al ojear.
 *
 * Las props de selección son opcionales: sin `onToggle` el listado es el de
 * siempre, que es como lo usa /favoritos.
 */
export function RouteList({
  routes,
  favoriteIds,
  signedIn,
  selectedIds,
  full = false,
  onToggle,
}: {
  routes: RoutePlateData[];
  favoriteIds: Set<string>;
  signedIn: boolean;
  selectedIds?: Set<string>;
  full?: boolean;
  onToggle?: (routeId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-7">
      {groupByLine(routes).map(({ line, routes: lineRoutes }) => (
        <section key={line.id} aria-labelledby={`linea-${line.id}`}>
          <h2
            id={`linea-${line.id}`}
            className="flex items-baseline gap-2.5 border-b-2 pb-1.5 font-display text-lg font-semibold tracking-wide"
            style={{ borderBottomColor: line.color }}
          >
            {line.name}
            <span className="text-sm font-medium tracking-normal text-ink-muted">
              {plural(lineRoutes.length, "ruta", "rutas")}
            </span>
          </h2>
          <ul>
            {lineRoutes.map((route) => (
              <RoutePlate
                key={route.id}
                route={route}
                favorite={favoriteIds.has(route.id)}
                signedIn={signedIn}
                selected={selectedIds?.has(route.id) ?? false}
                full={full}
                onToggle={onToggle}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
