"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/** Cierra la sesión en este navegador y vuelve a la portada. */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
