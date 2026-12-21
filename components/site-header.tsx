import Link from "next/link";

import { Logo } from "@/components/logo";
import { MainNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ThemePreference } from "@/lib/theme";

export function SiteHeader({
  themePreference,
}: {
  themePreference: ThemePreference;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="order-1 rounded-plate"
          aria-label="LLEGO, inicio"
        >
          <Logo height={28} />
        </Link>

        <MainNav className="order-3 basis-full sm:order-2 sm:mr-auto sm:basis-auto" />

        <div className="order-2 ml-auto flex items-center gap-2 sm:order-3 sm:ml-0">
          <ThemeToggle preference={themePreference} />
        </div>
      </div>
    </header>
  );
}
