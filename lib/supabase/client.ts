import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

type BrowserClient = ReturnType<typeof createBrowserClient<Database>>;

let browserClient: BrowserClient | undefined;

/**
 * Cliente para componentes con "use client". Una sola instancia por pestaña:
 * varias instancias pelearían por refrescar el mismo token, que es de un solo
 * uso.
 */
export function createClient(): BrowserClient {
  if (!browserClient) {
    const { url, key } = supabaseEnv();
    browserClient = createBrowserClient<Database>(url, key);
  }
  return browserClient;
}
