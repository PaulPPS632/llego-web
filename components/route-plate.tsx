import Link from "next/link";

import { FavoriteButton } from "@/components/favorite-button";
import { MapIcon } from "@/components/icons";
import { selectionToQuery } from "@/lib/map-selection";
import { routeSubtitle, type RoutePlateData } from "@/lib/route-model";

/**
 * Una fila de ruta: lomo del color de la línea, número grande y, si el nombre
 * dice algo más que el número, ese resto. Toda la fila lleva al mapa con esa
 * ruta, que es lo que se busca al tocarla; la estrella queda aparte, en el
 * borde, porque es otra acción y anidarla la dejaría inalcanzable.
 */
export function RoutePlate({
  route,
  favorite,
}: {
  route: RoutePlateData;
  favorite: boolean;
}) {
  const subtitle = routeSubtitle(route);

  return (
    <li className="flex items-center gap-1 border-b border-hairline last:border-b-0">
      <Link
        href={`/mapa?${selectionToQuery([route.id], 1)}`}
        title={route.fullName}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-plate pr-2 pl-1 transition-colors hover:bg-surface-muted active:bg-surface-muted"
      >
        <span
          aria-hidden
          className="my-2.5 w-1.5 shrink-0 self-stretch rounded-full"
          style={{ backgroundColor: route.line?.color ?? "var(--hairline-strong)" }}
        />
        <span className="route-number w-[4.5ch] shrink-0 text-3xl leading-none text-ink">
          {route.id}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-ink-muted">{subtitle}</span>
        <span className="sr-only">Ver en el mapa</span>
        <MapIcon className="size-5 shrink-0 text-ink-faint" />
      </Link>

      <FavoriteButton routeId={route.id} routeName={route.name} favorite={favorite} />
    </li>
  );
}
