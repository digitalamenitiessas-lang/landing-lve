"use client";

/** Sello de "¡Presente!" que aparece en vivo cuando la caja registra el consumo. */
import { useEffect, useRef } from "react";
import { NOMBRE_CANJE, SUCURSAL, vibrar, type Canje } from "./tipos";

export function Festejo({ canje, nombre, horas, onCerrar }: { canje: Canje; nombre: string; horas: number; onCerrar: () => void }) {
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    vibrar([90, 50, 140]);
    // El foco entra al aviso, queda adentro (tiene un solo botón) y vuelve adonde estaba al cerrar.
    const antes = document.activeElement as HTMLElement | null;
    boton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      if (e.key === "Tab") {
        e.preventDefault();
        boton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      antes?.focus?.();
    };
  }, [onCerrar]);

  const pide = canje.tipo === "carta" || canje.tipo === "menu";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="festejo-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/70 p-6 backdrop-blur-sm"
      onClick={onCerrar}
    >
      <div className="lve-aparece w-full max-w-sm rounded-3xl bg-papel-claro p-6 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div
          className="lve-sello mx-auto flex size-36 items-center justify-center rounded-full border-[6px] border-double border-rojo text-rojo"
          aria-hidden="true"
        >
          <span className="titulo-afiche text-3xl leading-none">¡Presente!</span>
        </div>
        <h2 id="festejo-titulo" className="titulo-afiche mt-5 text-2xl text-verde">
          Buen provecho, {nombre.split(" ")[0]}
        </h2>
        <p className="mt-2 text-sm text-tinta">
          Registramos tu <strong>{NOMBRE_CANJE[canje.tipo].toLowerCase()}</strong>
          {canje.detalle ? ` (${canje.detalle})` : ""} en {SUCURSAL[canje.sucursal]}.
        </p>
        {pide && (
          <p className="mt-3 rounded-2xl bg-sol/25 px-3 py-2 text-sm text-tinta">
            Tenés <strong>{horas} horas</strong> para subir tu historia o posteo con <strong>@laviejaescuelatuc</strong> y pegar el link en tu libreta.
          </p>
        )}
        <button type="button" onClick={onCerrar} ref={boton} className="boton boton-verde mt-5 w-full">
          ¡Gracias!
        </button>
      </div>
    </div>
  );
}
