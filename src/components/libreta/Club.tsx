"use client";

/**
 * Club LVE — planes de los egresados (Gratis, Premium, Gold).
 * - <Planes>: las tres tarjetas para comparar (página /club y libreta).
 * - <TuPlan>: en la libreta del egresado, lo que le queda este mes, su
 *   suscripción y el botón para mejorar el plan (Mercado Pago, débito mensual).
 */
import { useEffect, useRef, useState } from "react";
import { Cake, Check, Coffee, Crown, CreditCard, Gift, Medal, Sparkles } from "lucide-react";
import clsx from "clsx";
import { beneficiosDePlan, CLAVE_PLAN, fecha, llamar, pesos, type BeneficiosClub, type Cupo, type PlanClub, type PlanId } from "./tipos";

const ICONO: Record<PlanId, typeof Coffee> = { gratis: Coffee, premium: Medal, gold: Crown };

/* ------------------------------------------------------------------ */
/* Tarjetas de planes                                                  */
/* ------------------------------------------------------------------ */

export function Planes({
  planes,
  actual,
  accion,
}: {
  planes: PlanClub[];
  actual?: PlanId;
  /** Qué hace el botón de cada plan (si falta, no hay botón). */
  accion?: (p: PlanClub) => { texto: string; onClick: () => void; deshabilitado?: boolean } | null;
}) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {planes.map((p) => {
        const Icono = ICONO[p.id];
        const destacado = p.id === "premium";
        const oro = p.id === "gold";
        const lleno = p.quedan === 0 && actual !== p.id;
        const b0 = accion?.(p) ?? null;
        const b = b0 && lleno ? { texto: "Lugares completos", onClick: () => {}, deshabilitado: true } : b0;
        return (
          <li
            key={p.id}
            className={clsx(
              "relative flex flex-col rounded-3xl p-5 ring-1",
              oro ? "bg-tinta text-tiza ring-sol/60" : destacado ? "bg-verde text-tiza ring-verde" : "bg-papel-claro text-tinta ring-tinta/10",
            )}
          >
            {destacado && (
              <span className="absolute -top-3 left-5 rounded-full bg-sol px-3 py-0.5 text-xs font-bold tracking-wide text-tinta uppercase">El más elegido</span>
            )}
            {actual === p.id && (
              <span className="absolute -top-3 right-5 rounded-full bg-rojo px-3 py-0.5 text-xs font-bold tracking-wide text-white uppercase">Tu plan</span>
            )}
            <p className="flex items-center gap-2 font-display text-xs tracking-[0.2em] uppercase opacity-80">
              <Icono className={clsx("size-4", oro && "text-sol")} aria-hidden="true" /> {p.id === "gratis" ? "Gratis" : p.id === "premium" ? "Premium" : "Gold"}
            </p>
            <h3 className={clsx("titulo-afiche mt-1 text-2xl", oro ? "text-sol" : destacado ? "text-tiza" : "text-verde")}>{p.nombre}</h3>
            <p className="mt-1 text-sm opacity-85">{p.lema}</p>
            {typeof p.quedan === "number" && (
              <p className={clsx("mt-3 inline-flex self-start rounded-full px-3 py-1 text-xs font-bold", oro ? "bg-sol text-tinta" : "bg-tiza text-verde")}>
                {p.quedan === 0 ? "Socios fundadores: lugares completos" : `Socios fundadores · ${p.quedan === 1 ? "queda 1 lugar" : `quedan ${p.quedan} lugares`}`}
              </p>
            )}
            <p className="mt-4">
              <span className="titulo-afiche text-4xl">{p.precio ? pesos(p.precio) : "$0"}</span>
              <span className="text-sm opacity-80">{p.precio ? " / mes" : " para siempre"}</span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {beneficiosDePlan(p).map((x) => (
                <li key={x} className="flex items-start gap-2">
                  <Check className={clsx("mt-0.5 size-4 shrink-0", oro ? "text-sol" : destacado ? "text-sol" : "text-verde")} aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
            {b && (
              <button
                type="button"
                onClick={b.onClick}
                disabled={b.deshabilitado}
                className={clsx("boton mt-5 w-full", oro ? "boton-rojo" : destacado ? "bg-sol text-tinta" : "boton-verde")}
              >
                {b.texto}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Mi plan (libreta del egresado)                                      */
/* ------------------------------------------------------------------ */

function Contador({ titulo, c, icono: Icono, renueva }: { titulo: string; c: Cupo; icono: typeof Coffee; renueva?: string }) {
  if (!c.incluidos) return null;
  return (
    <div className={clsx("rounded-2xl p-3", c.quedan ? "bg-verde/10 ring-1 ring-verde/30" : "bg-tinta/5")}>
      <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
        <Icono className="size-4 text-verde" aria-hidden="true" /> {titulo}
      </p>
      <div className="mt-2 flex flex-wrap gap-1" aria-hidden="true">
        {Array.from({ length: c.incluidos }, (_, i) => (
          <span key={i} className={clsx("size-3.5 rounded-full", i < c.quedan ? "bg-verde" : "bg-tinta/15")} />
        ))}
      </div>
      <p className="mt-1 text-xs text-tinta-suave">{c.quedan ? `Te ${c.quedan === 1 ? "queda" : "quedan"} ${c.quedan} de ${c.incluidos}` : "Ya lo usaste este mes"}
        {renueva ? ` · se renueva el ${renueva}` : ""}</p>
    </div>
  );
}

export function TuPlan({ club, onCambio }: { club: BeneficiosClub; onCambio: () => void }) {
  const [planes, setPlanes] = useState<PlanClub[] | null>(null);
  const [eligiendo, setEligiendo] = useState<PlanClub | null>(null);
  const p = club.plan;
  const sus = club.suscripcion;
  const Icono = ICONO[p.id];
  const puedeMejorar = p.id !== "gold" && club.cobro_disponible;
  const [verPlanes, setVerPlanes] = useState(p.id === "gratis" && club.cobro_disponible);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [pedido, setPedido] = useState<string | null>(null);

  // Si eligió un plan pago en /club, al entrar se abre directo el pago.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = localStorage.getItem(CLAVE_PLAN);
      localStorage.removeItem(CLAVE_PLAN);
    } catch {}
    if (!id || id === p.id || !club.cobro_disponible || sus?.estado === "activa") return;
    setPedido(id);
    setVerPlanes(true);
  }, [p.id, club.cobro_disponible, sus?.estado]);

  useEffect(() => {
    if (!pedido || !planes) return;
    const x = planes.find((q) => q.id === pedido && q.precio > 0);
    if (x) setEligiendo(x);
    setPedido(null);
  }, [pedido, planes]);

  // Vuelta de Mercado Pago (?club=listo): se pone al día la suscripción.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("club") !== "listo") return;
    window.history.replaceState({}, "", window.location.pathname);
    void llamar({ accion: "club_sincronizar" })
      .then(() => {
        setAviso("¡Listo! Si Mercado Pago aprobó la tarjeta, tu plan se activa en unos segundos.");
        onCambio();
      })
      .catch(() => setAviso("Volviste de Mercado Pago. En cuanto confirme el pago, tu plan se activa solo."));
  }, [onCambio]);

  useEffect(() => {
    if (!verPlanes || planes) return;
    llamar<{ planes: PlanClub[] }>({ accion: "planes" })
      .then((r) => setPlanes(r.planes))
      .catch((e: Error) => setError(e.message));
  }, [verPlanes, planes]);

  async function cancelar() {
    if (!window.confirm(`¿Dar de baja tu plan ${p.nombre}? No se te cobra más y seguís con los beneficios hasta ${club.plan_hasta ? fecha(club.plan_hasta) : "fin del período pago"}. Si contrataste hace menos de 10 días, te devolvemos todo lo cobrado.`)) return;
    const motivo = window.prompt("¿Nos contás por qué? (opcional, nos ayuda a mejorar)") ?? "";
    setOcupado(true);
    setError(null);
    try {
      const r = await llamar<{ numero: string; arrepentimiento: boolean }>({ accion: "club_cancelar", motivo });
      setAviso(
        r.arrepentimiento
          ? `Listo. Como fue dentro de los 10 días, te devolvemos todo lo cobrado. Gestión ${r.numero} (te llegó por mail).`
          : `Listo, no se te va a cobrar más. Gestión ${r.numero} (te llegó por mail).`,
      );
      onCambio();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const disponibleHoy: string[] = [];
  if (club.bienvenida) disponibleHoy.push("tu café de bienvenida");
  const cafeDiario = club.cafes_por === "dia";
  if (club.cafes.quedan) disponibleHoy.push(cafeDiario ? "tu café de hoy" : club.cafes.quedan === 1 ? "tu café del mes" : `${club.cafes.quedan} cafés`);
  if (club.cuarto.quedan) disponibleHoy.push("tu 1/4 de café");
  if (club.box.quedan) disponibleHoy.push("tu box dulce");

  const mejora = puedeMejorar ? (
    <div className="space-y-3">
      {p.id === "gratis" ? (
        <div className="rounded-2xl bg-verde px-4 py-3 text-tiza">
          <p className="flex items-center gap-2 font-bold">
            <Crown className="size-4 text-sol" aria-hidden="true" /> Un café gratis todos los días
          </p>
          <p className="mt-0.5 text-sm text-tiza/85">Elegí tu plan y pagás con Mercado Pago. Lo das de baja cuando quieras desde acá.</p>
        </div>
      ) : (
        <button type="button" onClick={() => setVerPlanes((v) => !v)} aria-expanded={verPlanes} className="boton boton-rojo w-full">
          <Crown className="size-4" aria-hidden="true" /> Pasate a Gold
        </button>
      )}
      {verPlanes &&
        (!planes ? (
          <p role="status" className="text-sm text-tinta-suave">
            Cargando planes…
          </p>
        ) : (
          <Planes
            planes={p.id === "gratis" ? planes.filter((x) => x.id !== "gratis") : planes}
            actual={p.id}
            accion={(x) =>
              x.id === "gratis" || x.id === p.id || (p.id === "gold" && x.id === "premium")
                ? null
                : { texto: `Quiero ${x.nombre} · ${pesos(x.precio)}/mes`, onClick: () => setEligiendo(x) }
            }
          />
        ))}
      {eligiendo && <Suscribir plan={eligiendo} pideDni={!club.dni_cargado} onCerrar={() => setEligiendo(null)} />}
    </div>
  ) : null;

  return (
    <section className="space-y-4 rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10" aria-labelledby="tu-plan">
      <div className="flex items-start gap-3">
        <span className={clsx("flex size-12 shrink-0 items-center justify-center rounded-2xl", p.id === "gold" ? "bg-tinta text-sol" : p.id === "premium" ? "bg-verde text-tiza" : "bg-sol/40 text-tinta")}>
          <Icono className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-tinta-suave uppercase">Tu plan</p>
          <h2 id="tu-plan" className="titulo-afiche text-2xl text-verde">
            {p.nombre}
          </h2>
          <p className="text-sm text-tinta-suave">{p.lema}</p>
        </div>
      </div>

      {aviso && (
        <p role="status" className="rounded-xl bg-verde/10 px-3 py-2 text-sm font-semibold text-verde">
          {aviso}
        </p>
      )}

      {p.id === "gratis" && mejora}

      <p className="rounded-2xl bg-sol/25 px-4 py-3 text-sm text-tinta">
        {disponibleHoy.length ? (
          <>
            Para usar hoy: <strong>{disponibleHoy.join(", ")}</strong>. Mostrá tu QR en la caja.
          </>
        ) : (
          <>{cafeDiario ? "Ya tomaste tu café de hoy. Mañana tenés otro esperándote." : `Este mes ya usaste todo lo incluido. Se renueva el ${club.ciclo?.renueva_texto ?? "mismo día del mes en que entraste"}.`}</>
        )}
      </p>

      <div className="grid grid-cols-2 gap-2">
        {club.bienvenida && (
          <div className="rounded-2xl bg-rojo/10 p-3 ring-1 ring-rojo/30">
            <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
              <Gift className="size-4 text-rojo" aria-hidden="true" /> Café de bienvenida
            </p>
            <p className="mt-1 text-xs text-tinta-suave">Invitación de la casa, una sola vez.</p>
          </div>
        )}
        {cafeDiario ? (
          <div className={clsx("rounded-2xl p-3", club.cafes.quedan ? "bg-verde/10 ring-1 ring-verde/30" : "bg-tinta/5")}>
            <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
              <Coffee className="size-4 text-verde" aria-hidden="true" /> Café de hoy
            </p>
            <p className="mt-1 text-sm font-semibold text-tinta">{club.cafes.quedan ? "Te está esperando" : "Ya lo tomaste"}</p>
            <p className="text-xs text-tinta-suave">
              {club.cafes_del_mes ? `Llevás ${club.cafes_del_mes} ${club.cafes_del_mes === 1 ? "café" : "cafés"} en este mes de socio.` : "Uno por día, todos los días."}
            </p>
            {p.cafe_detalle && <p className="mt-1 text-xs text-tinta-suave">Vale por: {p.cafe_detalle.toLowerCase()}. En el salón.</p>}
          </div>
        ) : (
          <Contador titulo={club.cafes.incluidos === 1 ? "Café del mes" : "Cafés del mes"} c={club.cafes} icono={Coffee} renueva={club.ciclo?.renueva_texto} />
        )}
        <Contador titulo="1/4 de café" c={club.cuarto} icono={Coffee} renueva={club.ciclo?.renueva_texto} />
        <Contador titulo="Box dulce" c={club.box} icono={Gift} renueva={club.ciclo?.renueva_texto} />
        {club.regalo && !club.regalo.entregado && (
          <div className={clsx("rounded-2xl p-3", club.regalo.disponible ? "bg-sol/40 ring-2 ring-sol" : "bg-tinta/5")}>
            <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
              <Gift className="size-4 text-rojo" aria-hidden="true" /> {club.regalo.texto}
            </p>
            <p className="mt-1 text-xs text-tinta-suave">
              {club.regalo.disponible
                ? "¡Ya es tuya! Retirala mostrando tu QR."
                : club.regalo.desde_cobro <= 1
                  ? "De regalo con tu primer mes. Se habilita cuando entra el primer cobro."
                  : `De regalo desde tu ${club.regalo.desde_cobro}° mes. Vas ${club.regalo.cobros} de ${club.regalo.desde_cobro}.`}
            </p>
          </div>
        )}
      </div>

      {club.cumple && <Cumple c={club.cumple} onCambio={onCambio} />}

      {(club.descuentos.length > 0 || club.extras.length > 0) && (
        <ul className="space-y-1.5 text-sm text-tinta">
          {club.descuentos.map((d) => (
            <li key={d} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-verde" aria-hidden="true" /> {d}
            </li>
          ))}
          {club.extras.map((d) => (
            <li key={d} className="flex items-center gap-2">
              <Sparkles className="size-4 shrink-0 text-verde" aria-hidden="true" /> {d}
            </li>
          ))}
        </ul>
      )}

      {sus && sus.estado !== "cancelada" && (
        <div className="rounded-2xl bg-white/70 px-4 py-3 text-sm ring-1 ring-tinta/10">
          <p className="flex items-center gap-2 font-semibold text-tinta">
            <CreditCard className="size-4 text-verde" aria-hidden="true" />
            {sus.estado === "activa"
              ? `Débito automático de ${pesos(sus.monto)} por mes`
              : sus.estado === "pendiente"
                ? "Esperando la confirmación de Mercado Pago"
                : "Tu suscripción está pausada en Mercado Pago"}
          </p>
          {sus.estado === "activa" && sus.proximo_cobro && <p className="mt-0.5 text-xs text-tinta-suave">Próximo cobro: {fecha(sus.proximo_cobro)}</p>}
          {sus.cobro_fallido && (
            <div role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-800 ring-1 ring-red-200">
              <p className="font-semibold">No pudimos cobrar tu última cuota.</p>
              <p>
                Entrá a la app de Mercado Pago, abrí <strong>Suscripciones</strong>, elegí <strong>Club LVE</strong> y cambiá la tarjeta. Mercado Pago vuelve a
                intentar solo.{club.plan_hasta ? ` Tus beneficios siguen hasta el ${fecha(club.plan_hasta)}.` : ""}
              </p>
            </div>
          )}
          {sus.estado !== "pendiente" && (
            <button type="button" onClick={() => void cancelar()} disabled={ocupado} className="mt-2 min-h-10 text-xs font-semibold text-tinta-suave underline">
              Dar de baja el plan
            </button>
          )}
        </div>
      )}
      {!sus && p.id !== "gratis" && club.plan_hasta && <p className="text-xs text-tinta-suave">Tu plan está activo hasta el {fecha(club.plan_hasta)}.</p>}

      {p.id !== "gratis" && mejora}
      {error && (
        <p role="alert" className="text-sm font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </section>
  );
}

/** Pide el email de Mercado Pago y manda a autorizar el débito mensual. */
function Suscribir({ plan, pideDni, onCerrar }: { plan: PlanClub; pideDni: boolean; onCerrar: () => void }) {
  const [dni, setDni] = useState("");
  const [dniListo, setDniListo] = useState(!pideDni);
  const [email, setEmail] = useState(() => (typeof window === "undefined" ? "" : localStorage.getItem("lve_libreta_email") ?? ""));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [plan.id]);

  async function ir(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      if (!dniListo) {
        await llamar({ accion: "club_dni", dni });
        setDniListo(true);
      }
      const r = await llamar<{ url: string }>({ accion: "club_suscribir", plan: plan.id, email_mp: email.trim().toLowerCase() });
      window.location.href = r.url;
    } catch (err) {
      setError((err as Error).message);
      setOcupado(false);
    }
  }

  return (
    <form ref={ref} onSubmit={ir} className="lve-aparece space-y-3 rounded-2xl bg-white p-4 ring-2 ring-verde">
      <p className="text-sm text-tinta">
        Plan <strong>{plan.nombre}</strong>: <strong>{pesos(plan.precio)} por mes</strong> con débito automático en tu tarjeta. Lo das de baja cuando quieras desde acá.
      </p>
      {!dniListo && (
        <div className="space-y-1">
          <label htmlFor="club-dni-pago" className="block text-sm font-semibold text-tinta">
            Tu DNI
          </label>
          <input
            id="club-dni-pago"
            type="text"
            inputMode="numeric"
            required
            pattern="[0-9. ]{7,10}"
            title="Solo números, 7 u 8 dígitos"
            placeholder="30123456"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            className="h-12 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-base"
          />
          <p className="text-xs text-tinta-suave">Tu plan queda a tu nombre. Se carga una sola vez.</p>
        </div>
      )}
      <label htmlFor="club-email-mp" className="block text-sm font-semibold text-tinta">
        Email de tu cuenta de Mercado Pago
      </label>
      <input
        id="club-email-mp"
        type="email"
        required
        autoComplete="email"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="h-12 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-base"
      />
      <button type="submit" disabled={ocupado} aria-busy={ocupado || undefined} className="boton boton-verde w-full">
        <CreditCard className="size-4" aria-hidden="true" /> {ocupado ? "Abriendo Mercado Pago…" : "Pagar con Mercado Pago"}
      </button>
      <button type="button" onClick={onCerrar} className="min-h-10 w-full text-sm font-semibold text-tinta-suave underline">
        Ahora no
      </button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </form>
  );
}

/** Cumpleaños: cargar la fecha (una vez) y ver el regalo. */
function Cumple({ c, onCambio }: { c: NonNullable<BeneficiosClub["cumple"]>; onCambio: () => void }) {
  const [valor, setValor] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (c.disponible) {
    return (
      <p className="flex items-center gap-2 rounded-2xl bg-rojo px-4 py-3 text-sm font-semibold text-white">
        <Cake className="size-5 shrink-0" aria-hidden="true" /> ¡Feliz cumple! Te espera tu {c.regalo.toLowerCase()}. Mostrá tu QR en la caja.
      </p>
    );
  }
  if (c.fecha) {
    return (
      <p className="flex items-center gap-2 text-sm text-tinta-suave">
        <Cake className="size-4 shrink-0 text-rojo" aria-hidden="true" /> Tu cumple: {c.fecha}. {c.regalo ? `Te regalamos: ${c.regalo.toLowerCase()}.` : ""}
      </p>
    );
  }
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      await llamar({ accion: "club_cumple", cumple: valor });
      onCambio();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <form onSubmit={guardar} className="space-y-2 rounded-2xl bg-white/70 p-3 ring-1 ring-tinta/10">
      <label htmlFor="club-cumple" className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
        <Cake className="size-4 text-rojo" aria-hidden="true" /> ¿Cuándo es tu cumple? {c.regalo ? `Te regalamos: ${c.regalo.toLowerCase()}.` : ""}
      </label>
      <div className="flex gap-2">
        <input id="club-cumple" type="date" required value={valor} onChange={(e) => setValor(e.target.value)} className="h-11 min-w-0 flex-1 appearance-none rounded-xl border-2 border-tinta/40 bg-white px-3" />
        <button type="submit" disabled={ocupado} className="boton boton-verde px-4">
          Guardar
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </form>
  );
}
