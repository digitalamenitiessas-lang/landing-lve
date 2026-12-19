"use client";

/**
 * /club — Club LVE: los tres planes y el alta gratis en un paso.
 * Alta: nombre, email, celular y aceptar términos → le llega un código →
 * /libreta?codigo=1 (entra, queda con sesión para siempre y ve su café de bienvenida).
 */
import { useEffect, useRef, useState } from "react";
import { BellRing, Coffee, CreditCard, Gift, QrCode, Sparkles } from "lucide-react";
import { Planes } from "./Club";
import { Escuela } from "./Escuela";
import { CLAVE_PLAN, llamar, pesos, type PlanClub } from "./tipos";

const CLAVE_EMAIL = "lve_libreta_email";

const PASOS = [
  { icono: Gift, titulo: "Te sumás gratis", texto: "Con tu email y tu celular. En un minuto tenés tu libreta digital." },
  { icono: QrCode, titulo: "Mostrás tu QR", texto: "En la caja de Santa Fe o de 24 de Septiembre. El primer café lo invita la casa." },
  { icono: BellRing, titulo: "Te avisamos", texto: "Eventos, catas y productos nuevos te llegan al celular antes que a nadie." },
];

const PREGUNTAS = [
  { p: "¿Cómo se cobra?", r: "Con débito automático en tu tarjeta a través de Mercado Pago, una vez por mes. No guardamos los datos de tu tarjeta." },
  { p: "¿Puedo darme de baja?", r: "Sí, cuando quieras y desde tu libreta. No se te cobra más y seguís con los beneficios hasta el fin del mes pago." },
  { p: "¿Cuándo se renuevan los cafés?", r: "El café diario de los planes pagos, cada mañana. Lo mensual (el café del plan gratis y el 1/4 de café) se renueva cada mes el mismo día en que te sumaste al Club: si entraste un 15, se renueva todos los 15. Lo que no usaste no se acumula, así que ¡vení a buscarlo!" },
  { p: "¿Vale en las dos sucursales?", r: "Sí: Santa Fe 746 y 24 de Septiembre y Chacabuco." },
  { p: "¿Necesito contraseña?", r: "No. Entrás con un código que te llega al email, una sola vez. Después la libreta queda abierta en tu celular." },
];

export default function ClubPagina() {
  const [planes, setPlanes] = useState<PlanClub[] | null>(null);
  const [cobro, setCobro] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<PlanClub | null>(null);
  const alta = useRef<HTMLElement>(null);

  useEffect(() => {
    llamar<{ planes: PlanClub[]; cobro: boolean }>({ accion: "planes" })
      .then((r) => {
        setPlanes(r.planes);
        setCobro(r.cobro);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const irAlAlta = () => {
    alta.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("club-nombre")?.focus(), 400);
  };
  const elegir = (p: PlanClub | null) => {
    setElegido(p && p.precio > 0 ? p : null);
    irAlAlta();
  };
  const desde = planes?.filter((p) => p.precio > 0).sort((a, b) => a.precio - b.precio)[0];
  const premium = planes?.find((p) => p.id === "premium");

  return (
    <div className="mx-auto max-w-5xl space-y-12">
      <section className="lve-aparece grid items-center gap-6 pt-4 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="a-mano text-2xl text-rojo">Club LVE</p>
          <h1 className="titulo-afiche mt-1 text-4xl leading-tight text-verde sm:text-5xl">Tu café de todos los días, con beneficios de egresado</h1>
          <p className="mt-3 max-w-prose text-base text-tinta">
            Con un plan pago tenés <strong>un café gratis todos los días</strong>, descuentos especiales, invitación a los eventos y prioridad para probar lo nuevo
            {desde ? <>, desde {pesos(desde.precio)} por mes</> : null}. Se paga solo, con débito automático de Mercado Pago, y lo das de baja cuando quieras.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {cobro && premium ? (
              <button type="button" onClick={() => elegir(premium)} className="boton boton-rojo">
                <Coffee className="size-5" aria-hidden="true" /> Quiero {premium.nombre} · {pesos(premium.precio)}/mes
              </button>
            ) : null}
            <a href="#planes" className="boton boton-tinta">
              Ver los planes
            </a>
            <button type="button" onClick={() => elegir(null)} className="min-h-12 px-2 text-sm font-semibold text-tinta underline">
              <Gift className="mr-1 inline size-4" aria-hidden="true" />
              Empezar gratis
            </button>
          </div>
        </div>
        <ul className="grid gap-3">
          {PASOS.map((s, i) => (
            <li key={s.titulo} className="flex items-start gap-3 rounded-2xl bg-papel-claro p-4 ring-1 ring-tinta/10">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-verde text-tiza">
                <s.icono className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold text-tinta">
                  {i + 1}. {s.titulo}
                </span>
                <span className="block text-sm text-tinta-suave">{s.texto}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section id="planes" aria-labelledby="planes-titulo" className="scroll-mt-6 space-y-4">
        <h2 id="planes-titulo" className="titulo-afiche text-3xl text-verde">
          Elegí tu plan
        </h2>
        {error && (
          <p role="alert" className="rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
            {error}
          </p>
        )}
        {!planes && !error && (
          <p role="status" className="text-sm text-tinta-suave">
            Cargando planes…
          </p>
        )}
        {planes && (
          <Planes
            planes={planes}
            accion={(p) =>
              p.id === "gratis"
                ? { texto: "Empezar gratis", onClick: () => elegir(null) }
                : cobro
                  ? { texto: `Quiero ${p.nombre}`, onClick: () => elegir(p) }
                  : { texto: "Muy pronto", onClick: () => {}, deshabilitado: true }
            }
          />
        )}
        <p className="flex items-center gap-2 text-sm text-tinta-suave">
          <CreditCard className="size-4 shrink-0" aria-hidden="true" />
          Elegís el plan, confirmás tu email con un código y pagás con Mercado Pago. Débito mensual; lo das de baja cuando quieras.
        </p>
      </section>

      <Escuela conSesion={false} titulo="Próximos cursos y eventos" />

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Aprendé con LVE">
        <a href="/club/latte" className="rounded-3xl bg-verde p-5 text-tiza">
          <span className="titulo-afiche block text-2xl text-sol">Jugá al latte art</span>
          <span className="mt-1 block text-sm text-tiza/85">Usá el dedo como jarra de leche y pintá tu corazón, tulipán o roseta.</span>
        </a>
        <a href="/club/metodos" className="rounded-3xl bg-tinta p-5 text-tiza">
          <span className="titulo-afiche block text-2xl text-sol">Prepará nuestro café en casa</span>
          <span className="mt-1 block text-sm text-tiza/85">Recetas para V60, Chemex, prensa francesa, Aeropress y moka.</span>
        </a>
      </section>

      <section ref={alta} id="sumate" aria-labelledby="sumate-titulo" className="scroll-mt-6">
        <Alta plan={elegido} onGratis={() => setElegido(null)} />
      </section>

      <section aria-labelledby="preguntas-titulo" className="space-y-3">
        <h2 id="preguntas-titulo" className="titulo-afiche text-3xl text-verde">
          Preguntas
        </h2>
        {PREGUNTAS.map((q) => (
          <details key={q.p} className="rounded-2xl bg-papel-claro px-4 ring-1 ring-tinta/10">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-tinta">{q.p}</summary>
            <p className="pb-4 text-sm text-tinta-suave">{q.r}</p>
          </details>
        ))}
      </section>

      <details id="terminos" className="scroll-mt-6 rounded-2xl bg-papel-claro px-4 ring-1 ring-tinta/10">
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-tinta">Términos del Club LVE</summary>
        <ol className="list-decimal space-y-1.5 pb-4 pl-5 text-sm text-tinta-suave">
          <li>El Club es un programa de beneficios de La Vieja Escuela. Es personal: la libreta y el QR no se prestan ni se transfieren.</li>
          <li>Los beneficios se usan mostrando el QR en vivo en la caja. El café gratis es uno por persona, para tomar en el salón (no para llevar ni por delivery), y no se acumula de un día para el otro. Vale por los cafés clásicos que indica cada plan, en su tamaño y receta estándar; otras bebidas, los agregados y las leches especiales se pagan aparte.</li>
          <li>Los lugares de socios fundadores son limitados. Cuando se completan, el plan deja de ofrecerse hasta que se abran nuevos lugares.</li>
          <li>El café por día se renueva cada mañana. Los cupos mensuales (café del mes, cuarto de café) se renuevan cada mes el mismo día en que te sumaste al Club y no se acumulan.</li>
          <li>Los planes pagos se cobran por mes adelantado con débito automático de Mercado Pago. Se pueden dar de baja en cualquier momento desde la libreta; no hay reintegro del mes en curso, salvo arrepentimiento dentro de los 10 días de contratar (se devuelve todo).</li>
          <li>La Vieja Escuela puede cambiar los beneficios o precios avisando con 30 días; quien no esté de acuerdo puede darse de baja.</li>
          <li>El uso indebido (capturas, préstamo del QR, cuentas duplicadas) habilita la baja del Club.</li>
          <li>Los datos se tratan según la política de privacidad y la Ley 25.326.</li>
        </ol>
        <p className="pb-4 text-sm">
          <a href="/club/politica" className="font-semibold text-verde underline">
            Política completa de contratación y baja (botón de baja y de arrepentimiento)
          </a>
        </p>
      </details>

      <section className="flex flex-col items-start gap-3 rounded-3xl bg-tinta p-6 text-tiza sm:flex-row sm:items-center">
        <Sparkles className="size-8 shrink-0 text-sol" aria-hidden="true" />
        <div className="flex-1">
          <h2 className="titulo-afiche text-2xl text-sol">¿Creás contenido?</h2>
          <p className="text-sm text-tiza/85">
            Los <strong>Abanderados</strong> comen gratis a cambio de contar su experiencia en Instagram. Escribinos por mensaje directo a @laviejaescuelatuc.
          </p>
        </div>
        <a href="https://www.instagram.com/laviejaescuelatuc/" target="_blank" rel="noopener noreferrer" className="boton boton-rojo shrink-0">
          Postularme
          <span className="sr-only"> (se abre Instagram en otra pestaña)</span>
        </a>
      </section>
    </div>
  );
}

function Alta({ plan, onGratis }: { plan: PlanClub | null; onGratis: () => void }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [dni, setDni] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [cumple, setCumple] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Traé un amigo: /club?amigo=abcd1234 (se guarda por si recarga o vuelve más tarde).
  const [amigo, setAmigo] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("amigo");
    try {
      if (q && /^[0-9a-f]{8}$/i.test(q)) localStorage.setItem("lve_amigo", q.toLowerCase());
      setAmigo(localStorage.getItem("lve_amigo"));
    } catch {
      setAmigo(q);
    }
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const limpio = email.trim().toLowerCase();
    try {
      await llamar({ accion: "alta_club", nombre, email: limpio, telefono, dni, acepta, cumple, amigo });
      try {
        localStorage.removeItem("lve_amigo");
      } catch {}
      try {
        localStorage.setItem(CLAVE_EMAIL, limpio);
        if (plan) localStorage.setItem(CLAVE_PLAN, plan.id);
        else localStorage.removeItem(CLAVE_PLAN);
      } catch {}
      window.location.href = "/libreta?codigo=1";
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  }

  const campo = "h-12 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-base";
  return (
    <form onSubmit={enviar} className="mx-auto max-w-md space-y-3 rounded-3xl bg-papel-claro p-6 shadow-sm ring-1 ring-tinta/10">
      {amigo && (
        <p className="lve-aparece rounded-2xl bg-sol/30 px-4 py-3 text-sm text-tinta ring-1 ring-sol">
          <strong>Te invitó un amigo.</strong> Cuando vengas a LVE por primera vez, los dos ganan estrellitas de regalo.
        </p>
      )}
      {plan ? (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-rojo">
            <CreditCard className="size-4" aria-hidden="true" /> {pesos(plan.precio)} por mes · débito automático
          </p>
          <h2 id="sumate-titulo" className="titulo-afiche text-3xl text-verde">
            Sumate a {plan.nombre}
          </h2>
          <ol className="space-y-1 rounded-2xl bg-sol/25 px-4 py-3 text-sm text-tinta">
            <li>
              <strong>1.</strong> Completás tus datos.
            </li>
            <li>
              <strong>2.</strong> Ponés el código que te llega al email.
            </li>
            <li>
              <strong>3.</strong> Pagás con Mercado Pago y tu plan queda activo.
            </li>
          </ol>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-rojo">
            <Coffee className="size-4" aria-hidden="true" /> El primer café lo invitamos nosotros
          </p>
          <h2 id="sumate-titulo" className="titulo-afiche text-3xl text-verde">
            Sumate al Club
          </h2>
        </>
      )}
      <div>
        <label htmlFor="club-nombre" className="mb-1 block text-sm font-semibold text-tinta">
          Nombre y apellido
        </label>
        <input id="club-nombre" required autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className={campo} />
      </div>
      <div>
        <label htmlFor="club-email" className="mb-1 block text-sm font-semibold text-tinta">
          Email
        </label>
        <input
          id="club-email"
          type="email"
          inputMode="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={campo}
        />
      </div>
      <div>
        <label htmlFor="club-tel" className="mb-1 block text-sm font-semibold text-tinta">
          Celular
        </label>
        <input
          id="club-tel"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="381 555 1234"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          className={campo}
        />
      </div>
      <div>
        <label htmlFor="club-dni" className="mb-1 block text-sm font-semibold text-tinta">
          DNI
        </label>
        <input
          id="club-dni"
          type="text"
          inputMode="numeric"
          required
          pattern="[0-9. ]{7,10}"
          title="Solo números, 7 u 8 dígitos"
          placeholder="30123456"
          aria-describedby="club-dni-ayuda"
          value={dni}
          onChange={(e) => setDni(e.target.value)}
          className={campo}
        />
        <p id="club-dni-ayuda" className="mt-1 text-xs text-tinta-suave">
          Una cuenta por persona. Lo pedimos para identificarte en la caja.
        </p>
      </div>
      <div>
        <label htmlFor="club-cumple-alta" className="mb-1 block text-sm font-semibold text-tinta">
          Tu cumpleaños <span className="font-normal text-tinta-suave">(opcional, hay regalo)</span>
        </label>
        <input id="club-cumple-alta" type="date" autoComplete="bday" value={cumple} onChange={(e) => setCumple(e.target.value)} className={`${campo} block min-w-0 appearance-none`} />
      </div>
      <label className="flex items-start gap-2 text-sm text-tinta">
        <input type="checkbox" required checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-verde" />
        <span>
          Acepto los{" "}
          <a href="#terminos" className="font-semibold underline">
            términos del Club
          </a>{" "}
          y la{" "}
          <a href="/privacidad" target="_blank" className="font-semibold underline">
            política de privacidad
          </a>
          . Una cuenta por persona.
        </span>
      </label>
      <button type="submit" disabled={enviando} aria-busy={enviando || undefined} className="boton boton-verde w-full">
        {enviando ? "Sumándote…" : plan ? "Seguir al pago" : "Sumarme gratis"}
      </button>
      <p className="text-xs text-tinta-suave">
        Te mandamos un código de 6 números al email para abrir tu libreta. Sin contraseñas.
        {plan ? " Al entrar se abre el pago de Mercado Pago." : ""}
      </p>
      {plan && (
        <button type="button" onClick={onGratis} className="min-h-10 w-full text-sm font-semibold text-tinta-suave underline">
          Prefiero empezar gratis
        </button>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}
    </form>
  );
}
