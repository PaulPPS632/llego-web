"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { DEVICE_COOKIE, isDeviceId } from "@/lib/device";
import { callUpstream } from "@/lib/telemetry";

export type FavoriteResult = { ok: boolean; reason?: string };

/** Los IDs de ruta del AVL son cortos y alfanuméricos ('209', '3090'). */
const ROUTE_ID = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * Guarda o quita una ruta de los favoritos de este navegador. El dispositivo
 * sale de la cookie httpOnly, nunca de un argumento del cliente.
 */
export async function setFavorite(
  routeId: string,
  favorite: boolean,
): Promise<FavoriteResult> {
  if (typeof routeId !== "string" || !ROUTE_ID.test(routeId)) {
    return { ok: false, reason: "ruta-invalida" };
  }

  const device = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!isDeviceId(device)) return { ok: false, reason: "sin-dispositivo" };

  try {
    const response = await callUpstream(
      `/v1/favoritos/${encodeURIComponent(routeId)}`,
      new URLSearchParams({ dispositivo: device }),
      favorite ? "PUT" : "DELETE",
    );
    if (!response.ok) return { ok: false, reason: `http-${response.status}` };
  } catch {
    return { ok: false, reason: "sin-contacto" };
  }

  revalidatePath("/rutas");
  revalidatePath("/favoritos");
  return { ok: true };
}
