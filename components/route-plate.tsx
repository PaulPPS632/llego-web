import { FavoriteButton } from "@/components/favorite-button";
import type { RoutePlateData } from "@/lib/route-model";

/**
 * Una fila de ruta: lomo del color de la línea, número en cifras de ancho fijo
 * y el nombre al lado. El lomo no es adorno: es el único sitio donde aparece el
 * color de la línea a la altura de cada ruta. El nombre de la línea no se
 * repite aquí porque la cabecera del grupo ya lo dice.
 */
export function RoutePlate({
  route,
  favorite,
  signedIn,
}: {
  route: RoutePlateData;
  favorite: boolean;
  signedIn: boolean;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-hairline last:border-b-0">
      <span
        aria-hidden
        className="my-1.5 w-1 shrink-0 self-stretch rounded-full"
        style={{
          backgroundColor: route.line?.color ?? "var(--hairline-strong)",
        }}
      />
      <span className="route-number w-[4.5ch] shrink-0 text-2xl leading-none text-ink">
        {route.id}
      </span>
      <span className="min-w-0 flex-1 truncate py-3 font-semibold">
        {route.name}
      </span>
      <FavoriteButton
        routeId={route.id}
        routeName={route.name}
        favorite={favorite}
        signedIn={signedIn}
      />
    </li>
  );
}
