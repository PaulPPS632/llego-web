import Link from "next/link";

import { Logo } from "@/components/logo";
import { MainNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ThemePreference } from "@/lib/theme";

/** Una sola fila de alto fijo (`--header-h`): el mapa calcula su alto con ella. */
export function SiteHeader({
  themePreference,
}: {
  themePreference: ThemePreference;
}) {
  return (
    <header className="sticky top-0 z-20 h-(--header-h) border-b border-hairline bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-full w-full max-w-5xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="rounded-plate" aria-label="LLEGO, inicio">
          <Logo height={26} />
        </Link>

        <MainNav className="hidden sm:mr-auto sm:ml-4 sm:flex" />

        <div className="ml-auto sm:ml-0">
          <ThemeToggle preference={themePreference} />
        </div>
      </div>
    </header>
  );
}
