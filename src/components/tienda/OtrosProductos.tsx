"use client";

import clsx from "clsx";
import { Check, CircleAlert, Minus, Package, Plus } from "lucide-react";

import { formatPesos } from "@/lib/formato";
import type { Opcion, Producto, PromoPublica } from "@/lib/tienda/contrato";

import { cantidadMaxima, etiquetaPromo, promosDe, valoresVisibles, type CampoForm, type ErroresCampo } from "./pedido";

/** Campo de error de una opción de un producto que no es el café. */
export const campoOpcionExtra = (productoId: string, opcionId: string): CampoForm =>
  `opcion:x-${productoId}-${opcionId}`;

const BOTON_CANTIDAD =
  "grid size-11 place-items-center rounded-full border-2 border-tinta bg-white text-tinta transition-colors hover:bg-tinta hover:text-papel-claro disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-tinta";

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
};

/** Box y demás productos de la sucursal, con foto, precio y cantidad (0 = no lo lleva). */
export default function OtrosProductos({ productos, cantidades, opciones, errores, promos, f, onCantidad, onOpcion }: Props) {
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

                <div className="mt-auto flex items-center gap-3" role="group" aria-label={`Cantidad de ${p.nombre}`}>
                  <button
                    type="button"
                    onClick={() => onCantidad(p, cantidad - 1)}
                    disabled={cantidad <= 0}
                    aria-label={`Uno menos de ${p.nombre}`}
                    className={BOTON_CANTIDAD}
                  >
                    <Minus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                  </button>
                  <output aria-live="polite" className="min-w-10 text-center titulo-afiche text-3xl text-tinta">
                    {cantidad}
                  </output>
                  <button
                    type="button"
                    onClick={() => onCantidad(p, cantidad + 1)}
                    disabled={cantidad >= maximo}
                    aria-label={`Uno más de ${p.nombre}`}
                    className={BOTON_CANTIDAD}
                  >
                    <Plus aria-hidden="true" className="size-5" strokeWidth={2.6} />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
