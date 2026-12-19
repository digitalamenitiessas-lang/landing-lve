"use client";

/**
 * "Mi libreta" — credencial digital de los Abanderados (Egresados LVE).
 * Ingreso con código por email, aceptación del reglamento (contrato
 * electrónico), carnet con QR que cambia cada 30 s, sello en vivo cuando la
 * caja registra el consumo, boletín con medallas, publicaciones e historial.
 * Todo pasa por /api/libreta (el servidor de la landing habla con Santa Fe).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, BadgeCheck, CheckCircle2, Clock, Copy, FileSignature, LogOut, Mail, Share2, UserPlus, XCircle } from "lucide-react";
import clsx from "clsx";
import { Boletin } from "./Boletin";
import { Carnet } from "./Carnet";
import { Festejo } from "./Festejo";
import { PublicacionDelMes, Redes } from "./Redes";
import { AppYAvisos } from "./Avisos";
import { CampanaMensajes, Constancia, Mensajes, TraeUnAmigo } from "./Comunidad";
import { TuPlan } from "./Club";
import { Estrellitas } from "./Estrellitas";
import { KitCreador, TuTrato } from "./Creador";
import { Escuela } from "./Escuela";
import {
  faltan,
  fechaHora,
  llamar,
  NOMBRE_CANJE,
  SUCURSAL,
  vibrar,
  type Canje,
  type Contenido,
  type DatosLibreta,
  type Disp,
} from "./tipos";

/** Cada cuánto se refresca la libreta mientras está a la vista (para el sello en vivo). */
const REFRESCO_MS = 8000;

export default function Libreta() {
  const [estado, setEstado] = useState<"cargando" | "fuera" | "dentro">("cargando");
  const [datos, setDatos] = useState<DatosLibreta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [festejo, setFestejo] = useState<Canje | null>(null);
  const ultimo = useRef<string | null | undefined>(undefined);

  const aplicar = useCallback((p: Promise<{ libreta: DatosLibreta }>) => {
    p.then(
      (r) => {
        const nuevo = r.libreta.historial[0]?.id ?? null;
        // Si apareció un consumo nuevo mientras la libreta estaba abierta: sello en vivo.
        if (ultimo.current !== undefined && nuevo && nuevo !== ultimo.current) setFestejo(r.libreta.historial[0]);
        ultimo.current = nuevo;
        setDatos(r.libreta);
        setEstado("dentro");
        setError(null);
      },
      (e: Error & { codigo?: string }) => {
        if (e.codigo === "sin_sesion") {
          ultimo.current = undefined;
          setEstado("fuera");
        } else {
          setError(e.message);
          setEstado((s) => (s === "cargando" ? "fuera" : s));
        }
      },
    );
  }, []);
  const cargar = useCallback(() => aplicar(llamar<{ libreta: DatosLibreta }>({ accion: "libreta" })), [aplicar]);

  useEffect(() => {
    aplicar(llamar<{ libreta: DatosLibreta }>({ accion: "libreta" }));
  }, [aplicar]);

  // Conexión en vivo con la caja: mientras está abierta y a la vista, se refresca sola.
  useEffect(() => {
    if (estado !== "dentro") return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") cargar();
    }, REFRESCO_MS);
    const alVolver = () => document.visibilityState === "visible" && cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [estado, cargar]);

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      {estado === "cargando" && <p role="status" className="py-16 text-center text-tinta-suave">Abriendo tu libreta…</p>}
      {estado === "fuera" && <Ingreso onListo={cargar} aviso={error} />}
      {estado === "dentro" && datos && (
        <Dentro
          datos={datos}
          onRecargar={cargar}
          onSalir={async () => {
            await llamar({ accion: "salir" }).catch(() => null);
            ultimo.current = undefined;
            setDatos(null);
            setEstado("fuera");
          }}
        />
      )}
      {festejo && datos && <Festejo canje={festejo} nombre={datos.perfil.nombre} horas={datos.horas_contenido} onCerrar={() => setFestejo(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ingreso                                                             */
/* ------------------------------------------------------------------ */

const CLAVE_EMAIL = "lve_libreta_email";

function Ingreso({ onListo, aviso }: { onListo: () => void; aviso: string | null }) {
  // Desde /club (alta nueva) se llega con ?codigo=1: el código ya está en camino.
  const [paso, setPaso] = useState<"email" | "codigo">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("codigo") === "1" && localStorage.getItem(CLAVE_EMAIL) ? "codigo" : "email",
  );
  // El email no es secreto: se recuerda en este teléfono para no escribirlo cada vez.
  const [email, setEmail] = useState(() => (typeof window === "undefined" ? "" : localStorage.getItem(CLAVE_EMAIL) ?? ""));
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reenviado, setReenviado] = useState(false);
  const campoCodigo = useRef<HTMLInputElement>(null);

  async function mandar() {
    setEnviando(true);
    setError(null);
    try {
      const limpio = email.trim().toLowerCase();
      await llamar({ accion: "pedir_codigo", email: limpio });
      setEmail(limpio);
      try {
        localStorage.setItem(CLAVE_EMAIL, limpio);
      } catch {}
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    if (await mandar()) setPaso("codigo");
  }

  async function reenviar() {
    setCodigo("");
    if (await mandar()) {
      setReenviado(true);
      campoCodigo.current?.focus();
    }
  }

  async function entrar(c: string) {
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "entrar", email, codigo: c });
      vibrar(40);
      onListo();
    } catch (err) {
      setError((err as Error).message);
      vibrar([30, 40, 30]);
      // Se limpia para que el próximo código (o el pegado) vuelva a entrar solo.
      setCodigo("");
      requestAnimationFrame(() => campoCodigo.current?.focus());
    } finally {
      setEnviando(false);
    }
  }

  const mensaje = error ?? aviso;
  return (
    <section className="lve-aparece rounded-3xl bg-papel-claro p-6 shadow-sm ring-1 ring-tinta/10">
      <p className="a-mano text-2xl text-rojo">Egresados LVE</p>
      <h1 className="titulo-afiche mt-1 text-3xl text-verde">Mi libreta</h1>
      <p className="mt-2 text-sm text-tinta-suave">
        Tu credencial de Abanderado o del Club LVE, con tu QR y tus beneficios. Vale en Santa Fe y en 24 de Septiembre.
      </p>

      {paso === "email" ? (
        <form onSubmit={pedir} className="mt-5 space-y-3">
          <label htmlFor="libreta-email" className="mb-1 block text-sm font-semibold text-tinta">
            Tu email
          </label>
          <input
            id="libreta-email"
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!mensaje || undefined}
            aria-describedby={mensaje ? "libreta-error" : "libreta-email-ayuda"}
            className="h-12 w-full rounded-xl border-2 border-tinta/60 bg-white px-3 text-base"
            placeholder="el mismo con el que te sumaste"
          />
          <button type="submit" disabled={enviando} aria-busy={enviando || undefined} className="boton boton-verde w-full">
            <Mail className="size-4" aria-hidden="true" /> {enviando ? "Mandando…" : "Mandame el código"}
          </button>
          <p id="libreta-email-ayuda" className="text-xs text-tinta-suave">
            Te llega un código de 6 números. No hace falta contraseña, y después no tenés que volver a entrar.
          </p>
          <a href="/club" className="mt-2 flex min-h-12 items-center justify-center rounded-xl bg-sol/30 px-3 text-center text-sm font-semibold text-tinta ring-1 ring-sol">
            ¿Todavía no tenés libreta? Sumate gratis al Club y te invitamos un café
          </a>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void entrar(codigo);
          }}
          className="mt-5 space-y-3"
        >
          <p className="text-sm text-tinta" aria-live="polite">
            {reenviado ? "Te mandamos un código nuevo a " : "Si "}
            <strong>{email}</strong>
            {reenviado ? "." : " está registrado, te llegó un código."} Revisá también correo no deseado.
          </p>
          <label htmlFor="libreta-codigo" className="sr-only">
            Código de 6 números
          </label>
          <input
            ref={campoCodigo}
            id="libreta-codigo"
            name="one-time-code"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            required
            autoFocus
            value={codigo}
            onChange={(e) => {
              // Sin maxLength: así se puede pegar "123 456" o "123-456" del mail sin que se corte.
              const c = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCodigo(c);
              // Al completar los 6 números entra solo (también con el autocompletado del teléfono).
              if (c.length === 6 && !enviando) void entrar(c);
            }}
            aria-invalid={!!mensaje || undefined}
            aria-describedby={mensaje ? "libreta-error" : undefined}
            className="h-14 w-full rounded-xl border-2 border-tinta/60 bg-white text-center text-2xl tracking-[0.5em]"
            placeholder="000000"
          />
          <button type="submit" disabled={enviando || codigo.length !== 6} aria-busy={enviando || undefined} className="boton boton-verde w-full">
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void reenviar()} disabled={enviando} className="min-h-11 text-sm font-semibold text-verde underline">
              Mandame otro código
            </button>
            <button
              type="button"
              onClick={() => {
                setPaso("email");
                setCodigo("");
                setError(null);
                setReenviado(false);
              }}
              className="min-h-11 text-sm font-semibold text-tinta-suave underline"
            >
              Cambiar email
            </button>
          </div>
        </form>
      )}
      {mensaje && (
        <p id="libreta-error" role="alert" className="mt-3 rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
          {mensaje}
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Con sesión                                                          */
/* ------------------------------------------------------------------ */

function Dentro({ datos, onRecargar, onSalir }: { datos: DatosLibreta; onRecargar: () => void; onSalir: () => void }) {
  const { perfil } = datos;
  const salir = (
    <button
      type="button"
      onClick={() => {
        // Salir es raro (la sesión queda abierta para siempre): se confirma para que no pase por error.
        if (window.confirm("¿Salir de tu libreta? Para volver a entrar vas a necesitar un código por email.")) onSalir();
      }}
      className="no-imprimir mx-auto flex min-h-11 items-center gap-1.5 text-sm font-semibold text-tinta-suave"
    >
      <LogOut className="size-4" aria-hidden="true" /> Salir de la libreta
    </button>
  );

  if (datos.sin_reglamento) {
    return (
      <>
        <Aviso titulo="Tu libreta está casi lista" texto="Todavía estamos terminando el reglamento. Te avisamos por mail cuando puedas activarla." />
        {salir}
      </>
    );
  }
  if (datos.reglamento_pendiente) {
    return (
      <>
        <Contrato reglamento={datos.reglamento_pendiente} nombre={perfil.nombre} nueva={!!datos.aceptacion} onAceptado={onRecargar} />
        {salir}
      </>
    );
  }

  const bloqueada = perfil.estado === "suspendido" || perfil.estado === "baja";
  const vencida = !!perfil.vence_el && perfil.vence_el < new Date().toISOString().slice(0, 10);
  const pendientes = datos.contenidos.filter((c) => ["pendiente", "rechazado", "vencido"].includes(c.estado));
  const bloqueo = bloqueada ? perfil.motivo_estado || "Tu libreta está suspendida." : vencida ? "Tu libreta venció. Escribinos para renovarla." : null;

  const historial = (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <h2 className="titulo-afiche text-xl text-verde">Tu historial</h2>
      {datos.historial.length === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Todavía no usaste tu libreta. ¡Te esperamos!</p>
      ) : (
        <ol className="mt-3 space-y-0 border-l-2 border-dashed border-verde/30 pl-4">
          {datos.historial.map((c) => (
            <li key={c.id} className="relative pb-3 text-sm">
              <span className="absolute top-1.5 -left-[1.4rem] size-3 rounded-full bg-verde ring-4 ring-papel-claro" aria-hidden="true" />
              <p className="font-semibold text-tinta">
                {NOMBRE_CANJE[c.tipo]}
                {c.detalle ? <span className="font-normal text-tinta-suave"> · {c.detalle}</span> : null}
                {c.acompanante ? <span className="font-normal text-tinta-suave"> · con acompañante</span> : null}
              </p>
              <p className="text-xs text-tinta-suave">
                {SUCURSAL[c.sucursal]} · {fechaHora(c.created_at)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  // Egresado del Club: su plan y lo que le queda este mes. Nada de publicaciones.
  const com = datos.comunidad;
  const fid = com?.fidelidad ?? null;
  if (perfil.tipo === "egresado") {
    return (
      <>
        {com?.bandeja && <CampanaMensajes sinLeer={com.bandeja.sin_leer} />}
        <Carnet datos={datos} bloqueo={bloqueo} />
        {datos.estrellitas && !bloqueo && <Estrellitas est={datos.estrellitas} onCambio={onRecargar} />}
        {fid?.racha && !bloqueo && <Constancia r={fid.racha} />}
        <AppYAvisos club premio={fid && !fid.avisos_premiados ? fid.premio_avisos : 0} onPremio={onRecargar} />
        {com && <Mensajes c={com} onCambio={onRecargar} />}
        {datos.club && !bloqueo && <TuPlan club={datos.club} onCambio={onRecargar} />}
        {fid?.amigos && !bloqueo && <TraeUnAmigo a={fid.amigos} nombre={perfil.nombre.split(" ")[0] ?? perfil.nombre} />}
        <Escuela conSesion />
        <Aprender />
        {historial}
        {salir}
      </>
    );
  }

  return (
    <>
      {com?.bandeja && <CampanaMensajes sinLeer={com.bandeja.sin_leer} />}
      <Carnet datos={datos} bloqueo={bloqueo} />
      <AppYAvisos />
      {com && <Mensajes c={com} onCambio={onRecargar} />}

      {pendientes.some((c) => c.estado === "pendiente") && (
        <a href="#publicaciones" className="no-imprimir flex items-center gap-2 rounded-2xl bg-sol/30 px-4 py-3 text-sm font-semibold text-tinta ring-1 ring-sol">
          <Clock className="size-4 shrink-0" aria-hidden="true" />
          Tenés {pendientes.filter((c) => c.estado === "pendiente").length === 1 ? "una publicación" : `${pendientes.filter((c) => c.estado === "pendiente").length} publicaciones`} por subir.
        </a>
      )}

      {!bloqueo && datos.perfil.tipo === "abanderado" && (
        <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
          <h2 className="titulo-afiche text-xl text-verde">Esta semana te toca</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Beneficio titulo="Plato a la carta" sub="1 por semana" d={datos.hoy.carta} />
            <Beneficio titulo="Menú del día" sub="lunes a viernes" d={datos.hoy.menu} />
          </div>
          {datos.permiso_hoy && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-celeste-claro px-3 py-2 text-sm text-tinta">
              <UserPlus className="size-4 shrink-0" aria-hidden="true" />
              Hoy tenés permiso del Director para venir con {datos.permiso_hoy.acompanante || "un acompañante"}.
            </p>
          )}
        </section>
      )}

      <TuTrato datos={datos} />

      <Publicaciones datos={datos} items={pendientes} todas={datos.contenidos} horas={datos.horas_contenido} limite={datos.vencidas_para_suspender} onCambio={onRecargar} />

      <KitCreador />
      <Escuela conSesion />
      <Aprender />

      {datos.redes && <Redes datos={datos} onCambio={onRecargar} />}

      <Boletin datos={datos} />

      {historial}

      {datos.aceptacion && (
        <details className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-tinta">
            <FileSignature className="size-5 text-verde" aria-hidden="true" /> Reglamento aceptado (versión {datos.aceptacion.version})
          </summary>
          <p className="mt-2 text-xs text-tinta-suave">
            Lo aceptaste como <strong>{datos.aceptacion.nombre_firmado}</strong> el {fechaHora(datos.aceptacion.aceptado_at)}. Huella del texto (SHA-256):{" "}
            <span className="font-mono break-all">{datos.aceptacion.hash}</span>
          </p>
          <TextoReglamento titulo={datos.aceptacion.titulo} texto={datos.aceptacion.texto} />
          <button type="button" onClick={() => window.print()} className="boton boton-tinta no-imprimir mt-3 w-full">
            Imprimir o guardar en PDF
          </button>
        </details>
      )}

      {salir}
    </>
  );
}

/** Accesos al juego de latte art y a los tutoriales de métodos. */
function Aprender() {
  return (
    <section className="no-imprimir grid grid-cols-2 gap-3" aria-label="Aprendé con LVE">
      <a href="/club/latte" className="rounded-3xl bg-verde p-4 text-tiza ring-1 ring-verde">
        <span className="titulo-afiche block text-lg text-sol">Jugá al latte art</span>
        <span className="mt-1 block text-xs text-tiza/85">Dibujá con el dedo sobre la taza y sumá puntos.</span>
      </a>
      <a href="/club/metodos" className="rounded-3xl bg-tinta p-4 text-tiza">
        <span className="titulo-afiche block text-lg text-sol">Prepará nuestro café</span>
        <span className="mt-1 block text-xs text-tiza/85">V60, Chemex, prensa francesa y más, con temporizador.</span>
      </a>
    </section>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <section className="rounded-3xl bg-papel-claro p-6 text-center ring-1 ring-tinta/10">
      <Clock className="mx-auto size-8 text-verde" aria-hidden="true" />
      <h1 className="titulo-afiche mt-2 text-2xl text-verde">{titulo}</h1>
      <p className="mt-2 text-sm text-tinta-suave">{texto}</p>
    </section>
  );
}

function Beneficio({ titulo, sub, d }: { titulo: string; sub: string; d: Disp }) {
  return (
    <div className={clsx("rounded-2xl p-3", d.disponible ? "bg-verde/10 ring-1 ring-verde/30" : "bg-tinta/5")}>
      <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
        {d.disponible ? <CheckCircle2 className="size-4 text-verde" aria-hidden="true" /> : <XCircle className="size-4 text-tinta-suave" aria-hidden="true" />}
        {titulo}
      </p>
      <p className="mt-0.5 text-xs text-tinta-suave">{d.disponible ? `Disponible · ${sub}` : d.motivo}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Publicaciones                                                       */
/* ------------------------------------------------------------------ */

function Publicaciones({
  datos, items, todas, horas, limite, onCambio,
}: { datos: DatosLibreta; items: Contenido[]; todas: Contenido[]; horas: number; limite: number; onCambio: () => void }) {
  const verif = datos.verificaciones ?? {};
  const enviadas = todas.filter((c) => c.estado === "enviado" || c.estado === "aprobado").slice(0, 5);
  return (
    <section id="publicaciones" className="scroll-mt-6 rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <h2 className="titulo-afiche text-xl text-verde">Tus publicaciones</h2>
      <p className="mt-1 text-xs text-tinta-suave">
        Después de cada plato o menú tenés {horas} horas para subir una historia mencionando a @laviejaescuelatuc. Si tu Instagram está cargado abajo, la mención en
        historia se registra sola; si no, pegá el link acá. Además, una vez por mes, un posteo o reel en tu feed.
        {limite > 0 ? ` Con ${limite} sin subir, la libreta se suspende sola.` : ""}
      </p>
      <PublicacionDelMes datos={datos} />
      {items.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-verde">
          <CheckCircle2 className="size-4" aria-hidden="true" /> Estás al día.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((c) => (
            <li key={c.id}>
              <Tarea c={c} horas={horas} onCambio={onCambio} />
            </li>
          ))}
        </ul>
      )}
      {enviadas.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-tinta/10 pt-3 text-xs text-tinta-suave">
          {enviadas.map((c) => (
            <li key={c.id}>
              {c.canje ? `${NOMBRE_CANJE[c.canje.tipo]} del ${fechaHora(c.canje.fecha)}` : "Publicación"} ·{" "}
              {c.estado === "aprobado" ? (
                <span className="font-semibold text-verde">Aprobada</span>
              ) : verif[c.id]?.estado === "ok" ? (
                <span className="inline-flex items-center gap-1 font-semibold text-verde">
                  <BadgeCheck className="size-3.5" aria-hidden="true" /> Verificada, falta el OK del equipo
                </span>
              ) : verif[c.id]?.estado === "revisar" ? (
                <span className="inline-flex items-center gap-1 font-semibold text-rojo-oscuro">
                  <AlertTriangle className="size-3.5" aria-hidden="true" /> {verif[c.id].motivo}
                </span>
              ) : (
                "Enviada, en revisión"
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function textoSugerido(c: Contenido): string {
  const donde = c.canje ? ` en ${SUCURSAL[c.canje.sucursal]}` : "";
  const que = c.canje?.tipo === "menu" ? "el menú del día" : "un plato de la carta";
  return `Hoy probé ${que} de @laviejaescuelatuc${donde}. Neobodegón norteño en San Miguel de Tucumán. #EgresadosLVE #LaViejaEscuela`;
}

function Tarea({ c, horas, onCambio }: { c: Contenido; horas: number; onCambio: () => void }) {
  const [link, setLink] = useState(c.link ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const cerrada = c.estado === "vencido";
  const total = horas * 3_600_000;
  const [ahora] = useState(() => Date.now());
  const resta = Math.max(0, new Date(c.vence_at).getTime() - ahora);
  const progreso = c.estado === "pendiente" && total > 0 ? Math.min(1, resta / total) : 0;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await llamar<{ verificacion?: { estado: string; motivo: string } | null }>({ accion: "contenido", id: c.id, link });
      if (r.verificacion?.estado === "revisar") setError(`Lo recibimos, pero ojo: ${r.verificacion.motivo}`);
      vibrar(40);
      onCambio();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function compartir() {
    const texto = textoSugerido(c);
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.share) {
        await nav.share({ text: texto });
        return;
      }
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* canceló */
    }
  }

  async function pegar() {
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (/^https?:\/\//i.test(t)) setLink(t);
    } catch {
      /* sin permiso de portapapeles */
    }
  }

  return (
    <form onSubmit={enviar} className={clsx("rounded-2xl p-3 ring-1", c.estado === "pendiente" ? "bg-white ring-tinta/10" : "bg-rojo/5 ring-rojo/20")}>
      <p className="text-sm font-bold text-tinta">{c.canje ? `${NOMBRE_CANJE[c.canje.tipo]} en ${SUCURSAL[c.canje.sucursal]}` : "Publicación"}</p>
      <p className={clsx("text-xs", c.estado === "pendiente" ? "text-tinta-suave" : "font-semibold text-rojo-oscuro")}>
        {c.estado === "pendiente"
          ? `Te quedan ${faltan(c.vence_at)}`
          : c.estado === "rechazado"
            ? `La revisamos y hay que corregirla${c.nota ? `: ${c.nota}` : ""}. Podés mandar otro link.`
            : "Venció el plazo sin publicación."}
      </p>
      {c.estado === "pendiente" && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tinta/10" aria-hidden="true">
          <div className={clsx("h-full rounded-full", progreso < 0.25 ? "bg-rojo" : "bg-verde")} style={{ width: `${progreso * 100}%` }} />
        </div>
      )}
      {!cerrada && (
        <>
          <button type="button" onClick={() => void compartir()} className="mt-2 flex min-h-10 items-center gap-1.5 text-xs font-semibold text-verde">
            {copiado ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
            {copiado ? "Texto copiado: pegalo en tu posteo" : "Usar un texto sugerido para el posteo"}
          </button>
          <div className="mt-1 flex gap-2">
            <input
              type="url"
              required
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Link de Instagram o TikTok"
              aria-label="Link de la publicación"
              className="h-11 min-w-0 flex-1 rounded-xl border-2 border-tinta/60 bg-white px-3 text-sm"
            />
            <button type="button" onClick={() => void pegar()} aria-label="Pegar el link copiado" className="flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-tinta/20">
              <Copy className="size-4" aria-hidden="true" />
            </button>
            <button type="submit" disabled={enviando} aria-busy={enviando || undefined} className="boton boton-verde shrink-0 px-4">
              {enviando ? "Enviando…" : "Enviar"}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-1 text-xs font-semibold text-rojo-oscuro">{error}</p>}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Contrato electrónico                                                */
/* ------------------------------------------------------------------ */

function TextoReglamento({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="mt-3 space-y-2 text-sm leading-relaxed text-tinta">
      <h3 className="font-bold">{titulo}</h3>
      {texto.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

function Contrato({
  reglamento, nombre, nueva, onAceptado,
}: { reglamento: NonNullable<DatosLibreta["reglamento_pendiente"]>; nombre: string; nueva: boolean; onAceptado: () => void }) {
  const [leyo, setLeyo] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [firma, setFirma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firmado, setFirmado] = useState(false);

  async function aceptar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "aceptar", version: reglamento.version, nombre_firmado: firma });
      setFirmado(true);
      vibrar([60, 40, 120]);
      setTimeout(onAceptado, 1600);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (firmado) {
    return (
      <section className="lve-aparece rounded-3xl bg-papel-claro p-6 text-center ring-1 ring-tinta/10">
        <div className="lve-sello mx-auto flex size-32 items-center justify-center rounded-full border-[6px] border-double border-verde text-verde" aria-hidden="true">
          <span className="titulo-afiche text-2xl leading-none">Firmado</span>
        </div>
        <h1 className="titulo-afiche mt-4 text-2xl text-verde">¡Bienvenido, {nombre.split(" ")[0]}!</h1>
        <p className="mt-1 text-sm text-tinta-suave">Te mandamos la copia por mail. Ya armamos tu carnet…</p>
      </section>
    );
  }

  return (
    <section className="lve-aparece rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <p className="a-mano text-2xl text-rojo">Hola, {nombre.split(" ")[0]}</p>
      <h1 className="titulo-afiche text-2xl text-verde">{nueva ? "Cambió el reglamento" : "Activá tu libreta"}</h1>
      <p className="mt-1 text-sm text-tinta-suave">
        {nueva
          ? "Actualizamos el reglamento. Para seguir usando tu libreta, leelo y aceptalo."
          : "Para empezar, leé el reglamento hasta el final y aceptalo. Te mandamos una copia por mail."}
      </p>
      <div
        className="mt-3 max-h-[55vh] overflow-y-auto rounded-2xl bg-white p-4 ring-1 ring-tinta/10"
        tabIndex={0}
        role="region"
        aria-label="Texto del reglamento"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setLeyo(true);
        }}
        ref={(el) => {
          // Si el texto entra entero sin scroll, ya está leído.
          if (el && el.scrollHeight <= el.clientHeight + 24 && !leyo) setTimeout(() => setLeyo(true), 0);
        }}
      >
        <TextoReglamento titulo={reglamento.titulo} texto={reglamento.texto} />
      </div>
      {!leyo && <p className="mt-2 text-center text-xs font-semibold text-tinta-suave">Bajá hasta el final para poder firmar.</p>}
      <form onSubmit={aceptar} className={clsx("mt-4 space-y-3 transition-opacity", !leyo && "pointer-events-none opacity-40")}>
        <label className="flex min-h-11 items-start gap-3 text-sm text-tinta">
          <input type="checkbox" disabled={!leyo} checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-verde" />
          Leí el reglamento (versión {reglamento.version}) y lo acepto.
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-tinta">Firmá con tu nombre y apellido</span>
          <input
            required
            disabled={!leyo}
            autoComplete="name"
            value={firma}
            onChange={(e) => setFirma(e.target.value)}
            className="a-mano h-14 w-full rounded-xl border-b-2 border-tinta/60 bg-white px-3 text-2xl"
            placeholder={nombre}
            aria-describedby="firma-ayuda"
          />
        </label>
        {leyo && (!acepto || firma.trim().length < 5) && (
          <p id="firma-ayuda" className="text-xs font-semibold text-tinta-suave">
            {!acepto ? "Marcá la casilla de arriba para aceptar." : "Escribí tu nombre y apellido completos para firmar."}
          </p>
        )}
        <button type="submit" disabled={!leyo || !acepto || firma.trim().length < 5 || enviando} aria-busy={enviando || undefined} className="boton boton-verde w-full">
          <FileSignature className="size-4" aria-hidden="true" /> {enviando ? "Guardando…" : "Firmar y activar"}
        </button>
        <p className="text-xs text-tinta-suave">
          Guardamos la fecha, la hora, tu IP, tu dispositivo y una huella digital del texto, como constancia de tu aceptación.
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
