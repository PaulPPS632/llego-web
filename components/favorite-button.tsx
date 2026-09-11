"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { StarIcon } from "@/components/icons";
import { setFavorite } from "@/app/rutas/actions";

export function FavoriteButton({
  routeId,
  routeName,
  favorite,
  signedIn,
}: {
  routeId: string;
  routeName: string;
  favorite: boolean;
  signedIn: boolean;
}) {
  const [saved, setSaved] = useState(favorite);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link
        href="/login?next=/rutas"
        title="Inicia sesión para guardar rutas"
        aria-label={`Inicia sesión para guardar ${routeName}`}
        className="grid size-10 shrink-0 place-items-center rounded-plate text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
      >
        <StarIcon className="size-5" />
      </Link>
    );
  }

  function toggle() {
    const next = !saved;
    setSaved(next);
    setFailed(false);

    startTransition(async () => {
      const result = await setFavorite(routeId, next);
      if (!result.ok) {
        setSaved(!next);
        setFailed(true);
      }
    });
  }

  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {failed && (
        <span role="status" className="text-xs font-medium text-danger">
          No se guardó
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        aria-label={
          saved ? `Quitar ${routeName} de favoritos` : `Guardar ${routeName}`
        }
        title={saved ? "Quitar de favoritos" : "Guardar ruta"}
        className={`grid size-10 place-items-center rounded-plate transition-colors ${
          saved
            ? "text-star hover:bg-surface-muted"
            : "text-ink-faint hover:bg-surface-muted hover:text-ink"
        } ${pending ? "opacity-60" : ""}`}
      >
        <StarIcon
          className={`size-5 transition-transform ${saved ? "scale-110" : "scale-100"}`}
          filled={saved}
        />
      </button>
    </span>
  );
}
