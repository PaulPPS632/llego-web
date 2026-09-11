"use client";

import { useState } from "react";

import { GoogleIcon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { secondaryButton } from "@/lib/ui";

/**
 * Arranca el flujo OAuth desde el navegador: así el verificador PKCE queda
 * guardado en este dispositivo antes de salir hacia Google.
 */
export function GoogleSignIn({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setPending(true);
    setError(null);

    const redirectTo = new URL("/auth/callback", window.location.origin);
    redirectTo.searchParams.set("next", next);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo.toString() },
    });

    if (signInError) {
      setPending(false);
      setError(signInError.message);
    }
    // Sin error, el navegador ya va camino a Google.
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={signIn}
        disabled={pending}
        className={`${secondaryButton} w-full disabled:opacity-70`}
      >
        <GoogleIcon className="size-5" />
        {pending ? "Abriendo Google…" : "Entrar con Google"}
      </button>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
