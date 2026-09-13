import Image from "next/image";

/**
 * El logotipo son dos archivos, no uno: el lettering es tinta casi negra y
 * sobre el papel oscuro del tema dark se perdería. Solo cambia el color del
 * texto — el pin es idéntico en ambas versiones.
 *
 * El intercambio se hace en CSS (`.logo-light` / `.logo-dark` en globals.css)
 * porque el tema se resuelve en el servidor con `data-theme` y, si no hay
 * atributo, con la preferencia del sistema: ninguna de las dos se puede leer
 * desde el render sin provocar un salto al hidratar.
 */
const ASPECT = 763 / 264;

export function Logo({
  height = 28,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  const width = Math.round(height * ASPECT);

  const img = {
    width,
    height,
    loading: "eager" as const,
    style: { width, height },
  };

  // Las dos van con `alt=""`, y escrito aquí y no en `img`: quien usa el
  // logotipo como enlace ya pone el nombre accesible, la variante oculta sale
  // del árbol de accesibilidad, y jsx-a11y no ve el atributo si llega esparcido.
  return (
    <span className={`inline-flex ${className}`}>
      <Image {...img} alt="" src="/logo.png" className="logo-light" />
      <Image {...img} alt="" src="/logo-dark.png" className="logo-dark" />
    </span>
  );
}
