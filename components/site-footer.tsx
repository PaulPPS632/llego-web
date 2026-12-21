export function SiteFooter() {
  return (
    <footer className="hidden border-t border-hairline sm:block">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-ink-muted sm:px-6">
        <p className="max-w-[62ch]">
          Las posiciones vienen del AVL del corredor y se refrescan cada 20
          segundos. La hora que verás es la de recepción del dato, no la que
          marcó el GPS del bus.
        </p>
      </div>
    </footer>
  );
}
