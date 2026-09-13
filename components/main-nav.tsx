"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/mapa", label: "Mapa" },
  { href: "/rutas", label: "Rutas" },
  { href: "/favoritos", label: "Favoritos" },
];

export function MainNav({ className = "" }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav className={`flex items-center gap-1 ${className}`}>
      {LINKS.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-plate px-3 py-1.5 font-semibold transition-colors ${
              active
                ? "bg-brand-soft text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
