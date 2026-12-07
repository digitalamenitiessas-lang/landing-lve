"use client";

import { useState } from "react";
import { CircleAlert, CreditCard, LoaderCircle } from "lucide-react";
import type { SucursalId } from "@/config/sucursales";
import { HEADER_TOKEN_VENTA, type RespuestaLinkPago } from "@/lib/tienda/api-landing";
import type { VentaPublica } from "@/lib/tienda/contrato";
import { formatPesos } from "@/lib/formato";

type Props = {
  venta: VentaPublica;
  sucursalId: SucursalId;
  token: string;
};

function volvioDeMercadoPago(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("mp");
  } catch {
    return false;
  }
}

/** Pago online: pide el link a la sucursal y abre el checkout de Mercado Pago. */
export default function PagarMercadoPago({ venta, sucursalId, token }: Props) {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // El ticket se muestra recién en el navegador (necesita el token): leer la URL acá no rompe la hidratación.
  const [volvio] = useState(volvioDeMercadoPago);

  async function pagar() {
    if (abriendo) return;
    setAbriendo(true);
    setError(null);
    try {
      const res = await fetch(`/api/tienda/${sucursalId}/ventas/${encodeURIComponent(venta.codigo)}/pago`, {
        method: "POST",
        headers: { [HEADER_TOKEN_VENTA]: token, Accept: "application/json" },
      });
      const json = (await res.json().catch(() => null)) as RespuestaLinkPago | null;
      if (json?.ok) {
        window.location.assign(json.url);
        return; // queda en "Abriendo…" hasta que cambia la página
      }
      setError(json?.error || "No pudimos abrir Mercado Pago. Probá de nuevo o pagá por transferencia.");
    } catch {
      setError("No pudimos conectarnos. Revisá tu conexión y volvé a tocar el botón.");
    }
    setAbriendo(false);
  }

  return (
    <div className="rounded-xl border-2 border-[#009ee3]/50 bg-white/90 p-4 shadow-[0_2px_0_rgb(30_26_21/0.06)] sm:p-5">
      <h3 className="titulo-afiche text-2xl text-verde sm:text-[1.7rem]">Pagá online</h3>
      <p className="mt-1 text-base text-tinta-suave">
        Con tarjeta, débito o dinero en cuenta. Se confirma solo: no hace falta mandar comprobante.
      </p>
      {volvio ? (
        <p role="status" className="mt-3 rounded-lg bg-[#009ee3]/10 p-3 text-base font-semibold text-tinta">
          Si ya pagaste con Mercado Pago, en unos segundos aparece el sello de PAGADO. Esta página se actualiza sola.
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void pagar()}
        aria-disabled={abriendo || undefined}
        className="boton mt-4 min-h-14 w-full bg-[#009ee3] text-lg text-white hover:bg-[#0088c4]"
      >
        {abriendo ? (
          <>
            <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
            Abriendo Mercado Pago…
          </>
        ) : (
          <>
            <CreditCard aria-hidden="true" className="size-5" />
            Pagar {formatPesos(venta.total)} con Mercado Pago
          </>
        )}
      </button>
      {error ? (
        <p className="mt-2 flex items-start gap-1.5 text-base font-semibold text-rojo-oscuro">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
