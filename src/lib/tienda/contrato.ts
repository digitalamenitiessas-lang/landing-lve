/**
 * Contrato v1 entre la landing y el sistema de cada sucursal (Sala de Profes).
 *
 * La landing NO guarda pedidos: cada venta vive en la base de la sucursal donde
 * se compró. La sucursal expone tres endpoints protegidos con un secreto
 * compartido (ver integracion-sucursales/CONTRATO.md):
 *
 *   GET  {base}/api/tienda/publico/catalogo
 *   POST {base}/api/tienda/publico/ventas
 *   GET  {base}/api/tienda/publico/ventas/{codigo}      (header X-Venta-Token)
 *
 * Headers en todas las llamadas:
 *   Authorization: Bearer <TIENDA_API_SECRET de esa sucursal>
 *   X-Contrato-Version: 1
 *
 * Este archivo es la fuente de verdad de las formas de datos. El kit de
 * integración para las sucursales repite estos tipos; si cambian acá, cambian allá.
 */
import { z } from "zod";

export const CONTRATO_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Estados                                                             */
/* ------------------------------------------------------------------ */

/**
 * "listo" solo en retiro: está armado, esperando que el cliente pase.
 * "en_camino" solo aparece en pedidos con envío (sucursales que hacen envíos).
 * "retirado" significa entregado: lo retiró en el local o le llegó el envío.
 */
export const EstadoVentaSchema = z.enum([
  "pendiente_pago",
  "pagado",
  "listo",
  "en_camino",
  "retirado",
  "cancelado",
]);
export type EstadoVenta = z.infer<typeof EstadoVentaSchema>;

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */

export const OpcionValorSchema = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
});

export const OpcionSchema = z.object({
  /** p. ej. "molienda" */
  id: z.string().min(1),
  /** p. ej. "Molienda" */
  nombre: z.string().min(1),
  requerida: z.boolean(),
  valores: z.array(OpcionValorSchema).min(1),
});

export const ProductoSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  nombre: z.string().min(1),
  descripcion: z.string().nullable(),
  /** p. ej. "250 g" */
  presentacion: z.string().nullable(),
  /** Pesos argentinos, IVA incluido. */
  precio: z.number().nonnegative(),
  disponible: z.boolean(),
  opciones: z.array(OpcionSchema),
  max_por_pedido: z.number().int().positive(),
  /** Foto del producto (URL pública https). Opcional: el café usa su bolsa dibujada. */
  imagen_url: z.string().nullable().optional(),
});

export const DatosPagoSchema = z.object({
  alias: z.string().nullable(),
  cbu: z.string().nullable(),
  titular: z.string().nullable(),
  banco: z.string().nullable(),
  cuit: z.string().nullable(),
});

export const DatosRetiroSchema = z.object({
  direccion: z.string().nullable(),
  horario: z.string().nullable(),
  indicaciones: z.string().nullable(),
  /** Franjas para elegir cuándo retira ("Tarde (16 a 20)"). Vacío = no se pregunta. */
  franjas: z.array(z.string()).optional().default([]),
  dias_franja: z.number().int().nonnegative().optional(),
});

/** Envío a domicilio. Opcional: una sucursal que no lo manda solo ofrece retiro. */
export const DatosEnvioSchema = z.object({
  habilitado: z.boolean(),
  /** Pesos que se suman al total. 0 = sin cargo. */
  costo: z.number().nonnegative(),
  /** Hasta dónde llegan, en palabras. */
  zona: z.string().nullable(),
  indicaciones: z.string().nullable(),
  /** "distancia": el costo se cotiza con la dirección (base + $ por km, hasta radio_km). */
  modo: z.enum(["fijo", "distancia"]).optional().default("fijo"),
  costo_km: z.number().nonnegative().optional(),
  radio_km: z.number().nonnegative().optional(),
});

/** Cotización del envío por distancia (POST {base}/api/tienda/publico/envio { direccion }). */
export const CotizacionEnvioSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), costo: z.number().nonnegative(), distancia_km: z.number().nonnegative() }),
  z.object({
    ok: z.literal(false),
    motivo: z.enum(["no_encontrada", "fuera_de_zona", "sin_origen"]),
    error: z.string(),
  }),
]);
export type CotizacionEnvio = z.infer<typeof CotizacionEnvioSchema>;

export const TIPOS_PROMO = ["porcentaje", "monto", "envio_gratis", "lleva_paga"] as const;

/** Promo automática vigente (las que van con código no se listan). */
export const PromoPublicaSchema = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  descripcion: z.string().nullable(),
  tipo: z.enum(TIPOS_PROMO),
  /** % (porcentaje) o pesos (monto). */
  valor: z.number().nonnegative(),
  lleva: z.number().int().nullable(),
  paga: z.number().int().nullable(),
  /** null = vale para todo el pedido. */
  producto_id: z.string().nullable(),
  min_unidades: z.number().int().nonnegative(),
  hasta: z.string().nullable(),
});
export type PromoPublica = z.infer<typeof PromoPublicaSchema>;

export const CatalogoSchema = z.object({
  version: z.literal(CONTRATO_VERSION),
  /** Interruptor general de la sucursal: si es false no se aceptan ventas. */
  venta_habilitada: z.boolean(),
  /** Aviso opcional para mostrar arriba del formulario ("Sin stock hasta el lunes"). */
  mensaje: z.string().nullable(),
  /** Venta activa pero fuera del horario de la web: `mensaje` dice cuándo se toman pedidos. */
  fuera_de_horario: z.boolean().optional().default(false),
  productos: z.array(ProductoSchema),
  pago: DatosPagoSchema,
  /** Número de WhatsApp en formato internacional, solo dígitos: 549381XXXXXXX */
  whatsapp: z.string().regex(/^\d{10,15}$/).nullable(),
  retiro: DatosRetiroSchema,
  envio: DatosEnvioSchema.optional(),
  /** Promos automáticas vigentes. El descuento lo calcula la sucursal al crear la venta. */
  promos: z.array(PromoPublicaSchema).optional(),
  /** Hay códigos de descuento vigentes: se muestra el campo para escribirlo. */
  acepta_codigos: z.boolean().optional(),
  /** Medios de pago online de la sucursal (además de la transferencia). */
  pago_online: z.object({ mercadopago: z.boolean() }).optional(),
  /** Porcentaje de descuento por pagar con transferencia, sobre los productos (0 = sin descuento). */
  descuento_transferencia: z.number().int().min(0).max(50).optional().default(0),
  /** Horas que se reserva un pedido sin pagar antes de cancelarse. */
  vencimiento_horas: z.number().int().positive(),
  /** Días que se pueden elegir para retirar (si hay franjas). */
  dias_retiro: z.array(z.object({ dia: z.string(), etiqueta: z.string() })).optional().default([]),
});

export type OpcionValor = z.infer<typeof OpcionValorSchema>;
export type Opcion = z.infer<typeof OpcionSchema>;
export type Producto = z.infer<typeof ProductoSchema>;
export type DatosPago = z.infer<typeof DatosPagoSchema>;
export type DatosRetiro = z.infer<typeof DatosRetiroSchema>;
export type DatosEnvio = z.infer<typeof DatosEnvioSchema>;
export type Catalogo = z.infer<typeof CatalogoSchema>;

/* ------------------------------------------------------------------ */
/* Ventas                                                              */
/* ------------------------------------------------------------------ */

export const ItemVentaSchema = z.object({
  /** Para "Repetir pedido". */
  producto_id: z.string().nullable().optional(),
  opciones: z.record(z.string(), z.string()).optional(),
  nombre: z.string(),
  /** Opciones elegidas en texto: "Molido para espresso" */
  detalle: z.string().nullable(),
  cantidad: z.number().int().positive(),
  precio_unitario: z.number().nonnegative(),
  subtotal: z.number().nonnegative(),
});

/** Lo que la sucursal devuelve de una venta. Nunca incluye el teléfono ni el email. */
export const VentaPublicaSchema = z.object({
  /** Código humano, p. ej. "WEB-SF-0042" */
  codigo: z.string().min(3),
  estado: EstadoVentaSchema,
  total: z.number().nonnegative(),
  items: z.array(ItemVentaSchema).min(1),
  /** Solo el nombre de pila, para personalizar el ticket. */
  cliente_nombre: z.string(),
  creado_at: z.string(),
  pagado_at: z.string().nullable(),
  retirado_at: z.string().nullable(),
  cancelado_at: z.string().nullable(),
  vence_at: z.string(),
  pago: DatosPagoSchema,
  whatsapp: z.string().nullable(),
  retiro: DatosRetiroSchema,
  /** Cómo se entrega (sin la dirección: el ticket no lleva datos personales). */
  entrega: z
    .object({
      tipo: z.enum(["retiro", "envio"]),
      costo_envio: z.number().nonnegative(),
      seguimiento_url: z.string().nullable(),
      enviado_at: z.string().nullable(),
    })
    .optional(),
  /** Descuento aplicado (promo o código); el total ya lo tiene restado. */
  descuento: z
    .object({ monto: z.number().nonnegative(), promo: z.string().nullable() })
    .nullable()
    .optional(),
  /** Medios de pago online de la sucursal: con mercadopago el ticket ofrece "Pagar con Mercado Pago". */
  pago_online: z.object({ mercadopago: z.boolean() }).optional(),
  /** Descuento por pagar con transferencia (ya restado del total). Con Mercado Pago no se aplica. */
  descuento_transferencia: z
    .object({ porcentaje: z.number().nonnegative(), monto: z.number().nonnegative() })
    .nullable()
    .optional(),
  /** Lo que cobra Mercado Pago: el total sin el descuento por transferencia. */
  total_mercadopago: z.number().nonnegative().optional(),
  /** Cómo se pagó (null mientras está pendiente). */
  pago_metodo: z.enum(["transferencia", "mercadopago"]).nullable().optional(),
  /** Cuándo dijo que pasa a retirar ("Mañana (Jue 11/12) · Tarde (16 a 20)"). */
  retiro_franja: z.string().nullable().optional(),
  /** Cuándo quedó listo para retirar. */
  listo_at: z.string().nullable().optional(),
});
export type ItemVenta = z.infer<typeof ItemVentaSchema>;
export type VentaPublica = z.infer<typeof VentaPublicaSchema>;

/** Teléfono argentino tal como lo escribe la gente: "381 555-1234", "+54 9 381 5551234". */
export const TELEFONO_REGEX = /^[+]?[\d\s()-]{8,20}$/;

export const ItemPedidoSchema = z.object({
  producto_id: z.string().min(1),
  cantidad: z.number().int().min(1).max(20),
  /** { [opcion.id]: valor.id }, p. ej. { molienda: "espresso" } */
  opciones: z.record(z.string(), z.string()),
});

export const ClienteSchema = z.object({
  nombre: z.string().trim().min(2, "Escribí tu nombre").max(80),
  telefono: z
    .string()
    .trim()
    .regex(TELEFONO_REGEX, "Revisá el teléfono: solo números, con característica"),
  email: z.email("Revisá el email").nullable(),
});

/** Retiro en el local o envío a domicilio (con dirección). */
export const EntregaSchema = z
  .object({
    tipo: z.enum(["retiro", "envio"]),
    direccion: z.string().trim().max(200).nullable(),
    referencias: z.string().trim().max(200).nullable(),
  })
  .superRefine((e, ctx) => {
    if (e.tipo === "envio" && (e.direccion ?? "").length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["direccion"],
        message: "Escribí la dirección de entrega: calle, número y barrio.",
      });
    }
  });
export type Entrega = z.infer<typeof EntregaSchema>;

/** Body de POST /api/tienda/publico/ventas */
export const CrearVentaBodySchema = z.object({
  /** UUID v4 generado por la landing; repetir la llamada con la misma clave no duplica la venta. */
  idempotency_key: z.uuid(),
  items: z.array(ItemPedidoSchema).min(1).max(10),
  cliente: ClienteSchema,
  nota: z.string().trim().max(300).nullable(),
  origen: z.literal("landing"),
  /** Sin entrega: retiro en el local. Solo se manda si la sucursal hace envíos. */
  entrega: EntregaSchema.optional(),
  /** Código de descuento que escribió el cliente. */
  codigo_promo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,30}$/, "Revisá el código: letras, números o guiones")
    .optional(),
  /** Cuándo pasa a retirar (si la sucursal ofrece franjas). */
  retiro_franja: z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), franja: z.string().min(1).max(60) }).optional(),
});
export type ItemPedido = z.infer<typeof ItemPedidoSchema>;
export type Cliente = z.infer<typeof ClienteSchema>;
export type CrearVentaBody = z.infer<typeof CrearVentaBodySchema>;

/** Respuesta 201 (o 200 si es una repetición idempotente) */
export const CrearVentaRespuestaSchema = z.object({
  venta: VentaPublicaSchema,
  /** Secreto para consultar el estado. La sucursal guarda solo su hash. */
  token: z.string().min(32),
});
export type CrearVentaRespuesta = z.infer<typeof CrearVentaRespuestaSchema>;

/**
 * POST {base}/api/tienda/publico/ventas/{codigo}/pago  (header X-Venta-Token)
 * Body { volver_url } → link al checkout de Mercado Pago de esa venta.
 */
export const LinkPagoBodySchema = z.object({ volver_url: z.url() });
export const LinkPagoRespuestaSchema = z.object({ url: z.url() });
export type LinkPagoRespuesta = z.infer<typeof LinkPagoRespuestaSchema>;

/** Respuesta 200 de GET /api/tienda/publico/ventas/{codigo} */
export const ConsultarVentaRespuestaSchema = z.object({
  venta: VentaPublicaSchema,
});

/* ------------------------------------------------------------------ */
/* Errores                                                             */
/* ------------------------------------------------------------------ */

export const CODIGOS_ERROR = [
  "no_autorizado", // 401: falta o no coincide el secreto
  "datos_invalidos", // 400: body mal formado; `campo` indica cuál
  "opcion_invalida", // 400: una opción requerida falta o no existe
  "venta_deshabilitada", // 409: la sucursal apagó la venta web
  "producto_no_disponible", // 409: producto inexistente, sin stock o sin precio
  "demasiados_pedidos", // 429: límite de pedidos pendientes por teléfono
  "no_encontrada", // 404: código inexistente o token incorrecto (misma respuesta a propósito)
  "pago_no_disponible", // 409: la sucursal no cobra online o la venta ya no se puede pagar
  "error_interno", // 500
] as const;
export const CodigoErrorSchema = z.enum(CODIGOS_ERROR);
export type CodigoError = z.infer<typeof CodigoErrorSchema>;

export const ErrorRespuestaSchema = z.object({
  error: z.string(),
  codigo: CodigoErrorSchema,
  campo: z.string().optional(),
});
export type ErrorRespuesta = z.infer<typeof ErrorRespuestaSchema>;

/** Status HTTP que corresponde a cada código de error. */
export const STATUS_POR_ERROR: Record<CodigoError, number> = {
  no_autorizado: 401,
  datos_invalidos: 400,
  opcion_invalida: 400,
  venta_deshabilitada: 409,
  producto_no_disponible: 409,
  demasiados_pedidos: 429,
  no_encontrada: 404,
  pago_no_disponible: 409,
  error_interno: 500,
};
