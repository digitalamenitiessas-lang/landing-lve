"use client";

import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import type { VentaPublica } from "@/lib/tienda/contrato";
import { CLAVE_REPETIR, type PedidoParaRepetir } from "@/components/tienda/pedido";

/**
 * "Pedir lo mismo": deja los productos del pedido en sessionStorage y lleva al
 * formulario, que los carga con los precios y el stock de hoy.
 */
export default function RepetirPedido({ venta }: { venta: VentaPublica }) {
  const router = useRouter();
  const items = venta.items
    .filter((it) => it.producto_id)
    .map((it) => ({ producto_id: it.producto_id!, cantidad: it.cantidad, opciones: it.opciones ?? {} }));

  function repetir() {
    const sucursal = window.location.pathname.split("/")[2] ?? "";
    const pedido: PedidoParaRepetir = { sucursal, items };
    try {
      window.sessionStorage.setItem(CLAVE_REPETIR, JSON.stringify(pedido));
    } catch {
      /* sin almacenamiento: igual lleva al formulario con la sucursal */
    }
    router.push(`/?sucursal=${encodeURIComponent(sucursal)}#cafe`);
  }

  if (items.length === 0) {
    return (
      <button type="button" onClick={() => router.push("/#cafe")} className="boton boton-tinta w-full bg-papel-claro sm:w-auto">
        Hacer otro pedido
      </button>
    );
  }
  return (
    <button type="button" onClick={repetir} className="boton boton-tinta w-full bg-papel-claro sm:w-auto">
      <RotateCcw className="size-5" aria-hidden="true" />
      Pedir lo mismo
    </button>
  );
}
