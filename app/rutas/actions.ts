"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type FavoriteResult = { ok: boolean; reason?: string };

/** Los IDs de ruta del AVL son cortos y alfanuméricos ('209', '3090'). */
const ROUTE_ID = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * Guarda o quita una ruta de los favoritos de quien hace la llamada.
 *
 * El user_id sale del JWT verificado, nunca del cliente, y las políticas RLS
 * vuelven a comprobarlo en la base.
 */
export async function setFavorite(
  routeId: string,
  favorite: boolean,
): Promise<FavoriteResult> {
  if (typeof routeId !== "string" || !ROUTE_ID.test(routeId)) {
    return { ok: false, reason: "ruta-invalida" };
  }

  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsError ? undefined : data?.claims?.sub;
  if (!userId) return { ok: false, reason: "sin-sesion" };

  const { error } = favorite
    ? await supabase
        .from("favorites")
        .upsert(
          { user_id: userId, route_id: routeId },
          { onConflict: "user_id,route_id" },
        )
    : await supabase
        .from("favorites")
        .delete()
        .eq("user_id", userId)
        .eq("route_id", routeId);

  if (error) return { ok: false, reason: error.message };

  revalidatePath("/rutas");
  revalidatePath("/favoritos");
  return { ok: true };
}
