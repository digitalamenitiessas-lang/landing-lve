"use client";

import clsx from "clsx";
import { Check, CircleAlert, Link2, Minus, Package, Plus } from "lucide-react";
import { useState } from "react";

import { copiarTexto } from "@/components/ticket/copiar";

import { formatPesos } from "@/lib/formato";
import type { Opcion, Producto, PromoPublica } from "@/lib/tienda/contrato";

import { cantidadMaxima, etiquetaPromo, precioConTransferencia, promosDe, valoresVisibles, type CampoForm, type ErroresCampo } from "./pedido";

/** Campo de error de una opción de un producto que no es el café. */
export const campoOpcionExtra = (productoId: string, opcionId: string): CampoForm =>
  `opcion:x-${productoId}-${opcionId}`;

const BOTON_CANTIDAD =
  "grid size-11 place-items-center rounded-full border-2 border-tinta bg-white text-tinta transition-colors hover:bg-tinta hover:text-papel-claro aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-white aria-disabled:hover:text-tinta";

type Props = {
  productos: readonly Producto[];
  cantidades: Record<string, number>;
  opciones: Record<string, Record<string, string>>;
  errores: ErroresCampo;
  promos: readonly PromoPublica[];
  /** Arma ids únicos del formulario. */
  f: (nombre: string) => string;
  onCantidad: (producto: Producto, cantidad: number) => void;
  onOpcion: (producto: Producto, opcion: Opcion, valorId: string) => void;
  /** Sucursal elegida, para el link directo al producto. */
  sucursal: string | null;
  /** % de descuento pagando por transferencia (0 = sin descuento). */
  descuentoTransferencia?: number;
};

/** Comparte (o copia) el link directo: /?sucursal=…&producto=slug#cafe */
function Compartir({ producto, sucursal }: { producto: Producto; sucursal: string | null }) {
  const [copiado, setCopiado] = useState(false);
  async function compartir() {
    const params = new URLSearchParams({ producto: producto.slug, ...(sucursal ? { sucursal } : {}) });
    const url = `${window.location.origin}/?${params.toString()}#cafe`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${producto.nombre} · La Vieja Escuela`, url });
        return;
      } catch {
        /* cancelado: probamos copiar */
      }
    }
    if (await copiarTexto(url)) {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    }
  }
  return (
    <button
      type="button"
      onClick={() => void compartir()}
      className="inline-flex min-h-11 items-center gap-1.5 self-start text-base font-semibold text-verde underline-offset-4 hover:underline"
    >
      <Link2 aria-hidden="true" className="size-4.5" />
      <span aria-live="polite">{copiado ? "Link copiado" : "Compartir"}</span>
      <span className="sr-only"> {producto.nombre}</span>
    </button>
  );
}

/** Box y demás productos de la sucursal, con foto, precio y cantidad (0 = no lo lleva). */
export default function OtrosProductos({
  productos,
  cantidades,
  opciones,
  errores,
  promos,
  f,
  onCantidad,
  onOpcion,
  sucursal,
  descuentoTransferencia = 0,
}: Props) {
  if (productos.length === 0) return null;
  return (
    <section aria-labelledby={f("otros-titulo")} className="space-y-4">
      <h4 id={f("otros-titulo")} className="titulo-afiche text-3xl text-verde">
        Sumale al pedido
      </h4>
      <ul className="grid gap-4 sm:grid-cols-2">
        {productos.map((p) => {
          const cantidad = cantidades[p.id] ?? 0;
          const maximo = cantidadMaxima(p);
          return (
            <li
              key={p.id}
              id={f(`prod-${p.id}`)}
              className={clsx(
                "flex flex-col overflow-hidden rounded-xl border-2 bg-white/85 transition-colors",
                cantidad > 0 ? "border-verde shadow-[0_4px_0_var(--color-verde)]" : "border-tinta/30",
              )}
            >
              {p.imagen_url ? (
                // Fotos del bucket público de la sucursal: sin optimizador para no abrir dominios externos.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.imagen_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div aria-hidden="true" className="grid aspect-[4/3] w-full place-items-center bg-papel-oscuro/60">
                  <Package className="size-12 text-tinta-suave" strokeWidth={1.5} />
                </div>
              )}
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  {promosDe(promos, p.id).map((promo) => (
                    <span
                      key={promo.id}
                      title={promo.nombre}
                      className="mb-1.5 mr-1.5 inline-block -rotate-2 rounded bg-rojo px-2 py-0.5 text-sm font-bold text-white"
                    >
                      {etiquetaPromo(promo, formatPesos)}
                    </span>
                  ))}
                  <p className="text-lg font-bold text-tinta">
                    {p.nombre}
                    {p.presentacion && (
                      <span className="font-semibold text-tinta-suave"> · {p.presentacion}</span>
                    )}
                  </p>
                  {p.descripcion && <p className="mt-1 text-base leading-snug text-tinta-suave">{p.descripcion}</p>}
                  <p className="mt-1 text-xl font-bold text-rojo-oscuro tabular-nums">{formatPesos(p.precio)}</p>
                  {descuentoTransferencia > 0 && (
                    <p className="text-base font-semibold text-verde tabular-nums">
                      {formatPesos(precioConTransferencia(p.precio, descuentoTransferencia))} por transferencia
                    </p>
                  )}
                </div>

                {cantidad > 0 &&
                  p.opciones.map((opcion) => {
                    const campo = campoOpcionExtra(p.id, opcion.id);
                    const valores = valoresVisibles(opcion);
                    const lista = opcion.requerida ? valores : [...valores, { id: "", etiqueta: "Sin preferencia" }];
                    const idErr = f(`err-${campo.replace(":", "-")}`);
                    return (
                      <fieldset key={opcion.id} aria-describedby={errores[campo] ? idErr : undefined}>
                        <legend className="text-base font-bold text-tinta">{opcion.nombre}</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {lista.map((v, i) => (
                            <label
                              key={v.id || "sin-preferencia"}
                              className={clsx(
                                "group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 bg-white px-3 py-1.5 text-base font-semibold text-tinta",
                                "border-tinta/35 hover:border-tinta/70",
                                "has-checked:border-verde has-checked:bg-verde has-checked:text-papel-claro",
                                "has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta",
                                errores[campo] && "border-rojo-oscuro/70",
                              )}
                            >
                              <input
                                id={f(`op-x-${p.id}-${opcion.id}-${i}`)}
                                type="radio"
                                name={`opcion-${p.id}-${opcion.id}`}
                                value={v.id}
                                checked={(opciones[p.id]?.[opcion.id] ?? "") === v.id}
                                onChange={() => onOpcion(p, opcion, v.id)}
                                className="sr-only"
                              />
                              <Check aria-hidden="true" className="hidden size-4 group-has-checked:block" strokeWidth={3} />
                              {v.etiqueta}
                            </label>
                          ))}
                        </div>
                        {errores[campo] && (
                          <p id={idErr} className="mt-2 flex items-start gap-1.5 text-base font-semibold text-rojo-oscuro">
                            <CircleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
                            <span>{errores[campo]}</span>
                          </p>
                        )}
                      </fieldset>
                    );
                  })}

                <Compartir producto={p} sucursal={sucursal} />

                {cantidad === 0 ? (
                  <button
                    type="button"
                    id={f(`agregar-${p.id}`)}
                    onClick={() => {
                      onCantidad(p, 1);
                      // El botón se reemplaza por el selector: el foco pasa al "+".
                      requestAnimationFrame(() => document.getElementById(f(`mas-${p.id}`))?.focus());
                    }}
                    className="boton boton-verde mt-auto w-full"
                  >
                    <Plus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                    Agregar al pedido
                    <span className="sr-only"> {p.nombre}</span>
                  </button>
                ) : (
                  <div className="mt-auto space-y-2">
                    <p className="flex items-center gap-1.5 text-base font-semibold text-verde">
                      <Check aria-hidden="true" className="size-4.5" strokeWidth={3} />
                      En tu pedido
                    </p>
                    <div className="flex items-center gap-3" role="group" aria-label={`Cantidad de ${p.nombre}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onCantidad(p, cantidad - 1);
                          if (cantidad === 1) requestAnimationFrame(() => document.getElementById(f(`agregar-${p.id}`))?.focus());
                        }}
                        aria-label={cantidad === 1 ? `Sacar ${p.nombre} del pedido` : `Uno menos de ${p.nombre}`}
                        className={BOTON_CANTIDAD}
                      >
                        <Minus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                      </button>
                      <output aria-live="polite" className="min-w-10 text-center titulo-afiche text-3xl text-tinta">
                        {cantidad}
                      </output>
                      <button
                        type="button"
                        id={f(`mas-${p.id}`)}
                        onClick={() => cantidad < maximo && onCantidad(p, cantidad + 1)}
                        aria-disabled={cantidad >= maximo || undefined}
                        aria-label={`Uno más de ${p.nombre}`}
                        className={BOTON_CANTIDAD}
                      >
                        <Plus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                      </button>
                      {cantidad >= maximo && <span className="text-sm text-tinta-suave">Máximo {maximo}</span>}
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
