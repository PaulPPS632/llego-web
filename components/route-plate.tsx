import { FavoriteButton } from "@/components/favorite-button";
import { CheckIcon } from "@/components/icons";
import type { RoutePlateData } from "@/lib/route-model";

/**
 * Una fila de ruta: lomo del color de la línea, número en cifras de ancho fijo
 * y el nombre al lado. El lomo no es adorno: es el único sitio donde aparece el
 * color de la línea a la altura de cada ruta. El nombre de la línea no se
 * repite aquí porque la cabecera del grupo ya lo dice.
 *
 * Con `onToggle` la fila se vuelve seleccionable para llevarla al mapa. La
 * estrella queda fuera del botón, no dentro: son dos acciones distintas sobre
 * la misma ruta y anidarlas dejaría la de dentro inalcanzable.
 */
export function RoutePlate({
  route,
  favorite,
  signedIn,
  selected = false,
  full = false,
  onToggle,
}: {
  route: RoutePlateData;
  favorite: boolean;
  signedIn: boolean;
  selected?: boolean;
  /** Tope de selección alcanzado: las filas sin marcar dejan de admitir clic. */
  full?: boolean;
  onToggle?: (routeId: string) => void;
}) {
  const spine = (
    <span
      aria-hidden
      className="my-1.5 w-1 shrink-0 self-stretch rounded-full"
      style={{
        backgroundColor: route.line?.color ?? "var(--hairline-strong)",
      }}
    />
  );
  const number = (
    <span className="route-number w-[4.5ch] shrink-0 text-2xl leading-none text-ink">
      {route.id}
    </span>
  );
  const name = (
    <span className="min-w-0 flex-1 truncate py-3 text-left font-semibold">
      {route.name}
    </span>
  );

  return (
    <li className="flex items-center gap-3 border-b border-hairline last:border-b-0">
      {onToggle ? (
        <button
          type="button"
          aria-pressed={selected}
          disabled={!selected && full}
          onClick={() => onToggle(route.id)}
          title={route.fullName}
          className={`flex min-w-0 flex-1 items-center gap-3 rounded-plate pr-2 pl-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            selected ? "bg-brand-soft" : "hover:bg-surface-muted"
          }`}
        >
          <span
            aria-hidden
            className={`grid size-5 shrink-0 place-items-center rounded-[0.25rem] border transition-colors ${
              selected
                ? "border-brand bg-brand text-on-brand"
                : "border-hairline-strong"
            }`}
          >
            {selected ? <CheckIcon className="size-3.5" /> : null}
          </span>
          {spine}
          {number}
          {name}
        </button>
      ) : (
        <>
          {spine}
          {number}
          {name}
        </>
      )}

      <FavoriteButton
        routeId={route.id}
        routeName={route.name}
        favorite={favorite}
        signedIn={signedIn}
      />
    </li>
  );
}
