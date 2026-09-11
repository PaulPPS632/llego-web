/**
 * El logotipo es una placa, igual que el número en el costado de un bus: así la
 * marca y el contenido hablan el mismo idioma.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span
      className={`route-number inline-flex items-center rounded-plate bg-brand px-2 pt-0.5 pb-px text-on-brand ${className}`}
    >
      LLEGO
    </span>
  );
}
