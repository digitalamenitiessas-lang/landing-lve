/**
 * Utilidades del formulario de pedido (sin React): mensajes de error,
 * mapeo de campos del servidor, opciones y "recordar mis datos".
 */
import type { CodigoErrorLanding } from "@/lib/tienda/api-landing";
import type { Opcion, OpcionValor, Producto, PromoPublica } from "@/lib/tienda/contrato";

/* ------------------------------------------------------------------ */
/* Campos del formulario                                               */
/* ------------------------------------------------------------------ */

export type CampoDato = "nombre" | "telefono" | "email" | "nota" | "direccion" | "referencias";
/**
 * Campos con error propio: datos, cantidad, sucursal, código de descuento u
 * `opcion:{id}` (café) / `opcion:x-{producto}-{id}` (otros productos).
 */
export type CampoForm = CampoDato | "sucursal" | "cantidad" | "codigo" | "franja" | `opcion:${string}`;

/** "Pedir lo mismo" desde el ticket: lo deja acá y el formulario lo carga al montar. */
export const CLAVE_REPETIR = "lve:repetir";
export type PedidoParaRepetir = {
  sucursal: string;
  items: Array<{ producto_id: string; cantidad: number; opciones: Record<string, string> }>;
};
export type ErroresCampo = Partial<Record<CampoForm, string>>;

/**
 * Traduce el `campo` que devuelve el servidor al campo del formulario.
 * `productos[i]` es el producto del ítem i del pedido; `principal`, el id del café.
 */
export function campoDelServidor(
  campo: string | undefined,
  productos: readonly string[] = [],
  principal: string | null = null,
): CampoForm | null {
  if (!campo) return null;
  if (campo === "codigo_promo") return "codigo";
  if (campo === "retiro_franja") return "franja";
  const item = /^items\.(\d+)\.(cantidad|opciones\.(.+))$/.exec(campo);
  if (item) {
    const productoId = productos[Number(item[1])];
    if (!productoId) return null;
    const esPrincipal = productoId === principal;
    if (item[2] === "cantidad") return esPrincipal ? "cantidad" : null;
    return esPrincipal ? `opcion:${item[3]}` : `opcion:x-${productoId}-${item[3]}`;
  }
  switch (campo) {
    case "cliente.nombre":
      return "nombre";
    case "cliente.telefono":
      return "telefono";
    case "cliente.email":
      return "email";
    case "nota":
      return "nota";
    case "entrega.direccion":
    case "entrega.tipo":
      return "direccion";
    case "entrega.referencias":
      return "referencias";
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Mensajes de error                                                   */
/* ------------------------------------------------------------------ */

export const MENSAJE_SIN_CONEXION =
  "No pudimos conectarnos. Revisá tu conexión a internet y volvé a tocar el botón.";

const MENSAJES: Partial<Record<CodigoErrorLanding, string>> = {
  sucursal_no_disponible:
    "No pudimos conectar con la sucursal. Probá de nuevo en un rato o elegí la otra.",
  no_autorizado: "No pudimos conectar con la sucursal. Probá de nuevo en un rato o elegí la otra.",
  error_interno: "Algo falló del lado de la sucursal. Probá de nuevo en un rato o elegí la otra.",
  venta_deshabilitada:
    "Esta sucursal pausó la venta de café por ahora. Probá en la otra o volvé más tarde.",
  producto_no_disponible:
    "Algo del pedido se agotó o cambió de precio en esta sucursal. Revisá el pedido y probá de nuevo.",
  demasiados_pedidos:
    "Ya tenés pedidos pendientes con este número. Pagá o esperá a que venzan antes de hacer uno nuevo.",
  // El límite por IP es una ventana de 10 minutos (ventas/route.ts): "un minuto" no alcanza.
  demasiados_intentos:
    "Hiciste muchos intentos seguidos. Esperá unos minutos (hasta 10) y probá de nuevo.",
  solicitud_rechazada:
    "No pudimos tomar el pedido. Esperá unos segundos y probá de nuevo; si sigue pasando, recargá la página.",
  sucursal_desconocida: "Esa sucursal no existe. Elegí una de las dos de la lista.",
  datos_invalidos: "Revisá los datos del pedido.",
  pago_no_disponible: "Este pedido no se puede pagar online. Pagá por transferencia.",
  opcion_invalida: "Revisá las opciones del pedido.",
};

export function mensajeDeError(codigo: CodigoErrorLanding | undefined, error?: string): string {
  if (codigo && MENSAJES[codigo]) {
    // Para errores de validación el texto del servidor es más preciso.
    if ((codigo === "datos_invalidos" || codigo === "opcion_invalida") && error) return error;
    return MENSAJES[codigo]!;
  }
  return error || "Algo salió mal. Probá de nuevo en un rato.";
}

/* ------------------------------------------------------------------ */
/* Red                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Señal que aborta el fetch a los `ms` milisegundos (con mala señal el pedido no
 * queda colgado). `AbortSignal.timeout` no existe en iOS < 16: ahí se arma con
 * AbortController + setTimeout. Llamá a `limpiar()` cuando termine el fetch.
 */
export function senalConTimeout(ms: number): { signal: AbortSignal; limpiar: () => void } {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(ms), limpiar: () => {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, limpiar: () => clearTimeout(timer) };
}

/* ------------------------------------------------------------------ */
/* Producto y opciones                                                 */
/* ------------------------------------------------------------------ */

export const SLUG_CAFE = "cafe-1-4";

export function elegirProducto(productos: readonly Producto[]): Producto | null {
  return productos.find((p) => p.slug === SLUG_CAFE) ?? productos[0] ?? null;
}

/** Tope de cantidad: lo que diga la sucursal, sin pasar el máximo del contrato (20). */
export function cantidadMaxima(producto: Producto | null): number {
  if (!producto) return 1;
  return Math.max(1, Math.min(producto.max_por_pedido, 20));
}

function esMolienda(opcion: Opcion): boolean {
  return /moli/i.test(opcion.id) || /moli/i.test(opcion.nombre);
}

function esEnGrano(valor: OpcionValor): boolean {
  return /grano/i.test(valor.id) || /grano/i.test(valor.nombre);
}

/** "Espresso" → "espresso"; "V60" queda igual. */
function minusculaInicial(texto: string): string {
  if (/^\p{Lu}\p{Ll}/u.test(texto)) {
    return texto[0]!.toLowerCase() + texto.slice(1);
  }
  return texto;
}

export type ValorVisible = { id: string; etiqueta: string };

/** Valores de una opción listos para mostrar. En la molienda, "En grano" va primero y el resto como "Molido para…". */
export function valoresVisibles(opcion: Opcion): ValorVisible[] {
  if (!esMolienda(opcion)) {
    return opcion.valores.map((v) => ({ id: v.id, etiqueta: v.nombre }));
  }
  const grano = opcion.valores.filter(esEnGrano);
  const resto = opcion.valores.filter((v) => !esEnGrano(v));
  return [
    ...grano.map((v) => ({ id: v.id, etiqueta: "En grano" })),
    ...resto.map((v) => ({
      id: v.id,
      etiqueta: /^molid/i.test(v.nombre) ? v.nombre : `Molido para ${minusculaInicial(v.nombre)}`,
    })),
  ];
}

export function etiquetaValor(opcion: Opcion, valorId: string): string | null {
  return valoresVisibles(opcion).find((v) => v.id === valorId)?.etiqueta ?? null;
}

/** Deja solo las elecciones que existen en el producto; si una opción requerida tiene un único valor, lo elige. */
export function normalizarOpciones(
  producto: Producto | null,
  elegidas: Record<string, string>,
): Record<string, string> {
  if (!producto) return elegidas;
  const salida: Record<string, string> = {};
  for (const opcion of producto.opciones) {
    const actual = elegidas[opcion.id];
    if (actual && opcion.valores.some((v) => v.id === actual)) salida[opcion.id] = actual;
    else if (opcion.requerida && opcion.valores.length === 1) salida[opcion.id] = opcion.valores[0]!.id;
  }
  return salida;
}

/* ------------------------------------------------------------------ */
/* Idempotencia                                                        */
/* ------------------------------------------------------------------ */

/** UUID v4. `crypto.randomUUID` solo existe en contextos seguros: si falta, lo armamos a mano. */
export function nuevaClave(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ------------------------------------------------------------------ */
/* Recordar mis datos                                                  */
/* ------------------------------------------------------------------ */

const CLAVE_DATOS = "lve:datos-cliente";

/** Datos del cliente que se recuerdan en el teléfono; la dirección, solo si alguna vez pidió envío. */
export type DatosRecordados = { nombre: string; telefono: string; email: string; direccion?: string; referencias?: string };

export function leerDatosRecordados(): DatosRecordados | null {
  try {
    const crudo = window.localStorage.getItem(CLAVE_DATOS);
    if (!crudo) return null;
    const d = JSON.parse(crudo) as Partial<Record<keyof DatosRecordados, unknown>>;
    const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
    const salida: DatosRecordados = { nombre: texto(d.nombre), telefono: texto(d.telefono), email: texto(d.email) };
    if (texto(d.direccion)) salida.direccion = texto(d.direccion);
    if (texto(d.referencias)) salida.referencias = texto(d.referencias);
    return salida;
  } catch {
    return null;
  }
}

export function guardarDatosRecordados(datos: DatosRecordados): void {
  try {
    window.localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
  } catch {
    /* modo privado o almacenamiento bloqueado: no pasa nada */
  }
}

export function borrarDatosRecordados(): void {
  try {
    window.localStorage.removeItem(CLAVE_DATOS);
  } catch {
    /* idem */
  }
}

/* ------------------------------------------------------------------ */
/* Promos (estimación: el descuento real lo calcula la sucursal)       */
/* ------------------------------------------------------------------ */

export type LineaEstimada = { producto_id: string; cantidad: number; precio_unitario: number };

/** Misma cuenta que tienda_descuento_promo en la base de la sucursal. */
export function descuentoPromo(promo: PromoPublica, lineas: readonly LineaEstimada[], costoEnvio: number): number {
  let unidades = 0;
  let subtotal = 0;
  let minimo: number | null = null;
  for (const l of lineas) {
    if (promo.producto_id && l.producto_id !== promo.producto_id) continue;
    unidades += l.cantidad;
    subtotal += l.cantidad * l.precio_unitario;
    minimo = minimo === null ? l.precio_unitario : Math.min(minimo, l.precio_unitario);
  }
  if (unidades === 0 || unidades < promo.min_unidades) return 0;
  switch (promo.tipo) {
    case "porcentaje":
      return Math.round(((subtotal * promo.valor) / 100) * 100) / 100;
    case "monto":
      return Math.min(promo.valor, subtotal);
    case "envio_gratis":
      return costoEnvio;
    case "lleva_paga": {
      const lleva = promo.lleva ?? 0;
      const paga = promo.paga ?? 0;
      if (lleva <= 0 || paga >= lleva) return 0;
      return Math.floor(unidades / lleva) * (lleva - paga) * (minimo ?? 0);
    }
  }
}

/** La promo automática que más descuenta (no se acumulan). */
export function mejorPromo(
  promos: readonly PromoPublica[],
  lineas: readonly LineaEstimada[],
  costoEnvio: number,
): { promo: PromoPublica; monto: number } | null {
  let mejor: { promo: PromoPublica; monto: number } | null = null;
  for (const promo of promos) {
    const monto = descuentoPromo(promo, lineas, costoEnvio);
    if (monto > 0 && (!mejor || monto > mejor.monto)) mejor = { promo, monto };
  }
  return mejor;
}

/** Etiqueta corta para la tarjeta del producto: "−20%", "3x2", "Envío gratis". */
export function etiquetaPromo(promo: PromoPublica, formatear: (n: number) => string): string {
  switch (promo.tipo) {
    case "porcentaje":
      return `−${promo.valor}%`;
    case "monto":
      return `−${formatear(promo.valor)}`;
    case "envio_gratis":
      return "Envío gratis";
    case "lleva_paga":
      return `${promo.lleva}x${promo.paga}`;
  }
}

/** Promos que nombran a un producto (las de todo el pedido van en el cuadro de promos). */
export function promosDe(promos: readonly PromoPublica[], productoId: string): PromoPublica[] {
  return promos.filter((p) => p.producto_id === productoId);
}

/** "20% off", "2x1", "Envío gratis", "$ 1.000 menos". */
export function resumenPromo(promo: PromoPublica, formatear: (n: number) => string): string {
  const desde = promo.min_unidades > 1 ? ` llevando ${promo.min_unidades} o más` : "";
  switch (promo.tipo) {
    case "porcentaje":
      return `${promo.valor}% de descuento${desde}`;
    case "monto":
      return `${formatear(promo.valor)} de descuento${desde}`;
    case "envio_gratis":
      return `Envío sin cargo${desde}`;
    case "lleva_paga":
      return `Llevás ${promo.lleva}, pagás ${promo.paga}`;
  }
}

/* ------------------------------------------------------------------ */
/* Descuento por transferencia (estimación: lo confirma la sucursal)    */
/* ------------------------------------------------------------------ */

/**
 * Pesos que se descuentan por pagar con transferencia: el porcentaje sobre los
 * productos (con la promo ya restada; el envío no se descuenta), en pesos
 * enteros. Igual que calcularDescuentoTransferencia() de la sucursal.
 */
export function descuentoTransferencia(subtotal: number, descuentoPromo: number, porcentaje: number): number {
  const base = Math.max(0, subtotal - Math.max(0, descuentoPromo));
  if (porcentaje <= 0 || base <= 0) return 0;
  return Math.min(base, Math.round((base * porcentaje) / 100));
}

/** Precio unitario pagando por transferencia (para mostrar al lado del de lista). */
export function precioConTransferencia(precio: number, porcentaje: number): number {
  return porcentaje > 0 ? precio - Math.round((precio * porcentaje) / 100) : precio;
}
