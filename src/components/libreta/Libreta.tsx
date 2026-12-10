"use client";

/**
 * "Mi libreta" — credencial digital de los Abanderados (Egresados LVE).
 * Ingreso con código por email, aceptación del reglamento (contrato
 * electrónico), QR que cambia cada 30 s, lo que le corresponde esta semana,
 * publicaciones a subir e historial. Todo pasa por /api/libreta.
 */
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, FileSignature, LogOut, Mail, ShieldAlert, UserPlus, XCircle } from "lucide-react";
import clsx from "clsx";

type TipoCanje = "carta" | "menu" | "cafe" | "producto" | "otro";
type Sucursal = "santa-fe" | "24-de-septiembre";
type Disp = { disponible: boolean; motivo: string | null };
type Canje = { id: string; tipo: TipoCanje; detalle: string | null; sucursal: Sucursal; acompanante: boolean; created_at: string };
type Contenido = {
  id: string;
  estado: "pendiente" | "enviado" | "aprobado" | "rechazado" | "vencido" | "perdonado";
  vence_at: string;
  link: string | null;
  nota: string | null;
  canje: { tipo: TipoCanje; sucursal: Sucursal; fecha: string } | null;
};
type DatosLibreta = {
  perfil: {
    nombre: string;
    tipo: "abanderado" | "egresado";
    estado: "invitado" | "activo" | "suspendido" | "baja";
    motivo_estado: string | null;
    instagram: string | null;
    foto_url: string | null;
    vence_el: string | null;
  };
  reglamento_pendiente: { version: number; titulo: string; texto: string; hash: string } | null;
  sin_reglamento: boolean;
  aceptacion: { version: number; titulo: string; texto: string; hash: string; aceptado_at: string; nombre_firmado: string } | null;
  hoy: { carta: Disp; menu: Disp };
  permiso_hoy: { acompanante: string | null } | null;
  contenidos: Contenido[];
  historial: Canje[];
  horas_contenido: number;
  vencidas_para_suspender: number;
};

const NOMBRE_CANJE: Record<TipoCanje, string> = {
  carta: "Plato a la carta",
  menu: "Menú del día",
  cafe: "Café",
  producto: "Producto",
  otro: "Otro",
};
const SUCURSAL: Record<Sucursal, string> = { "santa-fe": "Santa Fe", "24-de-septiembre": "24 de Septiembre" };
const TZ = "America/Argentina/Buenos_Aires";

function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function fecha(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
function faltan(iso: string) {
  const h = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000));
  return h < 1 ? "menos de 1 hora" : h === 1 ? "1 hora" : `${h} horas`;
}

async function llamar<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/libreta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; codigo?: string };
  if (!res.ok) {
    const e = new Error(json.error ?? "Tuvimos un problema. Probá de nuevo.") as Error & { codigo?: string };
    e.codigo = json.codigo;
    throw e;
  }
  return json;
}

export default function Libreta() {
  const [estado, setEstado] = useState<"cargando" | "fuera" | "dentro">("cargando");
  const [datos, setDatos] = useState<DatosLibreta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const aplicar = useCallback((p: Promise<{ libreta: DatosLibreta }>) => {
    p.then(
      (r) => {
        setDatos(r.libreta);
        setEstado("dentro");
        setError(null);
      },
      (e: Error & { codigo?: string }) => {
        if (e.codigo === "sin_sesion") setEstado("fuera");
        else {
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

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      {estado === "cargando" && <p className="py-16 text-center text-tinta-suave">Abriendo tu libreta…</p>}
      {estado === "fuera" && <Ingreso onListo={cargar} aviso={error} />}
      {estado === "dentro" && datos && (
        <Dentro
          datos={datos}
          onRecargar={cargar}
          onSalir={async () => {
            await llamar({ accion: "salir" }).catch(() => null);
            setDatos(null);
            setEstado("fuera");
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ingreso                                                             */
/* ------------------------------------------------------------------ */

function Ingreso({ onListo, aviso }: { onListo: () => void; aviso: string | null }) {
  const [paso, setPaso] = useState<"email" | "codigo">("email");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "pedir_codigo", email });
      setPaso("codigo");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "entrar", email, codigo });
      onListo();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="rounded-3xl bg-papel-claro p-6 shadow-sm ring-1 ring-tinta/10">
      <p className="a-mano text-2xl text-rojo">Egresados LVE</p>
      <h1 className="titulo-afiche mt-1 text-3xl text-verde">Mi libreta</h1>
      <p className="mt-2 text-sm text-tinta-suave">
        Tu credencial de Abanderado de La Vieja Escuela. Vale en Santa Fe y en 24 de Septiembre.
      </p>

      {paso === "email" ? (
        <form onSubmit={pedir} className="mt-5 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-tinta">Tu email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 w-full rounded-xl border border-tinta/20 bg-white px-3 text-base"
              placeholder="el mismo con el que te invitamos"
            />
          </label>
          <button type="submit" disabled={enviando} aria-busy={enviando || undefined} className="boton boton-verde w-full">
            <Mail className="size-4" aria-hidden="true" /> {enviando ? "Mandando…" : "Mandame el código"}
          </button>
          <p className="text-xs text-tinta-suave">Te llega un código de 6 números. No hace falta contraseña.</p>
        </form>
      ) : (
        <form onSubmit={entrar} className="mt-5 space-y-3">
          <p className="text-sm text-tinta">
            Si <strong>{email}</strong> está en el padrón, te llegó un código. Revisá también correo no deseado.
          </p>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
            aria-label="Código de 6 números"
            className="h-14 w-full rounded-xl border border-tinta/20 bg-white text-center text-2xl tracking-[0.5em]"
            placeholder="000000"
          />
          <button type="submit" disabled={enviando || codigo.length !== 6} aria-busy={enviando || undefined} className="boton boton-verde w-full">
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <button type="button" onClick={() => setPaso("email")} className="min-h-11 w-full text-sm font-semibold text-tinta-suave underline">
            Usar otro email o pedir otro código
          </button>
        </form>
      )}
      {(error || aviso) && (
        <p role="alert" className="mt-3 rounded-xl bg-rojo/10 px-3 py-2 text-sm font-semibold text-rojo-oscuro">
          {error ?? aviso}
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
    <button type="button" onClick={onSalir} className="mx-auto flex min-h-11 items-center gap-1.5 text-sm font-semibold text-tinta-suave">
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

  return (
    <>
      <Credencial datos={datos} bloqueo={bloqueada ? perfil.motivo_estado || "Tu libreta está suspendida." : vencida ? "Tu libreta venció. Escribinos para renovarla." : null} />

      {!bloqueada && !vencida && datos.perfil.tipo === "abanderado" && (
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

      <Publicaciones items={pendientes} todas={datos.contenidos} horas={datos.horas_contenido} limite={datos.vencidas_para_suspender} onCambio={onRecargar} />

      <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
        <h2 className="titulo-afiche text-xl text-verde">Tu historial</h2>
        {datos.historial.length === 0 ? (
          <p className="mt-2 text-sm text-tinta-suave">Todavía no usaste tu libreta. ¡Te esperamos!</p>
        ) : (
          <ul className="mt-2 divide-y divide-tinta/10">
            {datos.historial.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="text-tinta">
                  {NOMBRE_CANJE[c.tipo]}
                  {c.detalle ? <span className="text-tinta-suave"> · {c.detalle}</span> : null}
                  {c.acompanante ? <span className="text-tinta-suave"> · con acompañante</span> : null}
                </span>
                <span className="shrink-0 text-right text-xs text-tinta-suave">
                  {SUCURSAL[c.sucursal]}
                  <br />
                  {fechaHora(c.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {datos.aceptacion && (
        <details className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-tinta">
            <FileSignature className="size-5 text-verde" aria-hidden="true" /> Reglamento aceptado (versión {datos.aceptacion.version})
          </summary>
          <p className="mt-2 text-xs text-tinta-suave">
            Lo aceptaste como <strong>{datos.aceptacion.nombre_firmado}</strong> el {fechaHora(datos.aceptacion.aceptado_at)}. Huella del texto (SHA-256):{" "}
            <span className="break-all font-mono">{datos.aceptacion.hash}</span>
          </p>
          <TextoReglamento titulo={datos.aceptacion.titulo} texto={datos.aceptacion.texto} />
          <button type="button" onClick={() => window.print()} className="boton mt-3 w-full">
            Imprimir o guardar en PDF
          </button>
        </details>
      )}

      {salir}
    </>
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
    <div className={clsx("rounded-2xl p-3", d.disponible ? "bg-verde/10" : "bg-tinta/5")}>
      <p className="flex items-center gap-1.5 text-sm font-bold text-tinta">
        {d.disponible ? <CheckCircle2 className="size-4 text-verde" aria-hidden="true" /> : <XCircle className="size-4 text-tinta-suave" aria-hidden="true" />}
        {titulo}
      </p>
      <p className="mt-0.5 text-xs text-tinta-suave">{d.disponible ? `Disponible · ${sub}` : d.motivo}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Credencial con QR dinámico                                          */
/* ------------------------------------------------------------------ */

function Credencial({ datos, bloqueo }: { datos: DatosLibreta; bloqueo: string | null }) {
  const { perfil } = datos;
  const [qr, setQr] = useState<{ svg: string; codigo: string; vence_en: number } | null>(null);
  const [restante, setRestante] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (bloqueo) return;
    let vivo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function traer() {
      if (document.visibilityState === "hidden") {
        timer = setTimeout(traer, 2000);
        return;
      }
      try {
        const r = await llamar<{ svg: string; codigo: string; vence_en: number }>({ accion: "qr" });
        if (!vivo) return;
        setQr(r);
        setRestante(r.vence_en);
        setError(null);
        timer = setTimeout(traer, Math.max(1, r.vence_en) * 1000 + 300);
      } catch (e) {
        if (!vivo) return;
        setError((e as Error).message);
        timer = setTimeout(traer, 5000);
      }
    }
    void traer();
    const tic = setInterval(() => setRestante((s) => Math.max(0, s - 1)), 1000);
    const alVolver = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void traer();
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      clearTimeout(timer);
      clearInterval(tic);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [bloqueo]);

  return (
    <section className="overflow-hidden rounded-3xl bg-verde text-tiza shadow-lg">
      <div className="flex items-center gap-4 p-5">
        {perfil.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={perfil.foto_url} alt="" className="size-20 shrink-0 rounded-2xl object-cover ring-2 ring-tiza/40" />
        ) : (
          <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-pizarra text-2xl font-bold" aria-hidden="true">
            {perfil.nombre
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0])
              .join("")}
          </div>
        )}
        <div className="min-w-0">
          <p className="a-mano text-xl text-sol">{perfil.tipo === "abanderado" ? "Abanderado" : "Egresado"}</p>
          <h1 className="titulo-afiche text-2xl leading-tight">{perfil.nombre}</h1>
          {perfil.instagram && <p className="text-sm text-tiza/80">@{perfil.instagram}</p>}
          {perfil.vence_el && <p className="text-xs text-tiza/70">Válida hasta el {fecha(perfil.vence_el)}</p>}
        </div>
      </div>

      <div className="bg-papel-claro p-5 text-tinta">
        {bloqueo ? (
          <div className="flex gap-3 rounded-2xl bg-rojo/10 p-4">
            <ShieldAlert className="size-6 shrink-0 text-rojo" aria-hidden="true" />
            <div>
              <p className="font-bold text-rojo-oscuro">Tu libreta no está activa</p>
              <p className="text-sm text-tinta-suave">{bloqueo}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="mx-auto aspect-square w-full max-w-[17rem] rounded-2xl bg-white p-3 ring-1 ring-tinta/10">
              {qr ? (
                <div className="size-full [&_svg]:size-full" role="img" aria-label="Tu código QR" dangerouslySetInnerHTML={{ __html: qr.svg }} />
              ) : (
                <div className="flex size-full items-center justify-center text-sm text-tinta-suave">{error ?? "Generando tu QR…"}</div>
              )}
            </div>
            {qr && (
              <>
                <p className="mt-3 text-center font-mono text-3xl font-bold tracking-[0.3em] text-tinta" aria-label={`Código ${qr.codigo.split("").join(" ")}`}>
                  {qr.codigo}
                </p>
                <div className="mx-auto mt-2 h-1.5 w-full max-w-[17rem] overflow-hidden rounded-full bg-tinta/10" aria-hidden="true">
                  <div className="h-full bg-verde transition-[width] duration-1000 ease-linear" style={{ width: `${(restante / 30) * 100}%` }} />
                </div>
                <p className="mt-2 text-center text-xs text-tinta-suave">
                  Mostrale esto a la caja. Cambia cada 30 segundos: una captura no sirve. Es personal e intransferible.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Publicaciones                                                       */
/* ------------------------------------------------------------------ */

function Publicaciones({
  items, todas, horas, limite, onCambio,
}: { items: Contenido[]; todas: Contenido[]; horas: number; limite: number; onCambio: () => void }) {
  const enviadas = todas.filter((c) => c.estado === "enviado" || c.estado === "aprobado").slice(0, 5);
  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <h2 className="titulo-afiche text-xl text-verde">Tus publicaciones</h2>
      <p className="mt-1 text-xs text-tinta-suave">
        Después de cada plato o menú tenés {horas} horas para publicar una historia o un posteo mencionando a @laviejaescuelatuc y pegar el link acá.
        {limite > 0 ? ` Con ${limite} sin subir, la libreta se suspende sola.` : ""}
      </p>
      {items.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-verde">
          <CheckCircle2 className="size-4" aria-hidden="true" /> Estás al día.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((c) => (
            <li key={c.id}>
              <Tarea c={c} onCambio={onCambio} />
            </li>
          ))}
        </ul>
      )}
      {enviadas.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-tinta/10 pt-3 text-xs text-tinta-suave">
          {enviadas.map((c) => (
            <li key={c.id}>
              {c.canje ? `${NOMBRE_CANJE[c.canje.tipo]} del ${fechaHora(c.canje.fecha)}` : "Publicación"} ·{" "}
              {c.estado === "aprobado" ? <span className="font-semibold text-verde">Aprobada</span> : "Enviada, en revisión"}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Tarea({ c, onCambio }: { c: Contenido; onCambio: () => void }) {
  const [link, setLink] = useState(c.link ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cerrada = c.estado === "vencido";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "contenido", id: c.id, link });
      onCambio();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className={clsx("rounded-2xl p-3 ring-1", c.estado === "pendiente" ? "bg-white ring-tinta/10" : "bg-rojo/5 ring-rojo/20")}>
      <p className="text-sm font-bold text-tinta">
        {c.canje ? `${NOMBRE_CANJE[c.canje.tipo]} en ${SUCURSAL[c.canje.sucursal]}` : "Publicación"}
      </p>
      <p className={clsx("text-xs", c.estado === "pendiente" ? "text-tinta-suave" : "font-semibold text-rojo-oscuro")}>
        {c.estado === "pendiente"
          ? `Te quedan ${faltan(c.vence_at)}`
          : c.estado === "rechazado"
            ? `La revisamos y hay que corregirla${c.nota ? `: ${c.nota}` : ""}. Podés mandar otro link.`
            : "Venció el plazo sin publicación."}
      </p>
      {!cerrada && (
        <div className="mt-2 flex gap-2">
          <input
            type="url"
            required
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://www.instagram.com/…"
            aria-label="Link de la publicación"
            className="h-11 min-w-0 flex-1 rounded-xl border border-tinta/20 bg-white px-3 text-sm"
          />
          <button type="submit" disabled={enviando} aria-busy={enviando || undefined} className="boton boton-verde shrink-0 px-4">
            {enviando ? "…" : "Enviar"}
          </button>
        </div>
      )}
      {error && <p className="mt-1 text-xs font-semibold text-rojo-oscuro">{error}</p>}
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
  const [leido, setLeido] = useState(false);
  const [firma, setFirma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function aceptar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await llamar({ accion: "aceptar", version: reglamento.version, nombre_firmado: firma });
      onAceptado();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
      <p className="a-mano text-2xl text-rojo">Hola, {nombre.split(" ")[0]}</p>
      <h1 className="titulo-afiche text-2xl text-verde">{nueva ? "Cambió el reglamento" : "Activá tu libreta"}</h1>
      <p className="mt-1 text-sm text-tinta-suave">
        {nueva
          ? "Actualizamos el reglamento. Para seguir usando tu libreta, leelo y aceptalo."
          : "Para empezar, leé el reglamento y aceptalo. Te mandamos una copia por mail."}
      </p>
      <div className="mt-3 max-h-[55vh] overflow-y-auto rounded-2xl bg-white p-4 ring-1 ring-tinta/10" tabIndex={0} aria-label="Texto del reglamento">
        <TextoReglamento titulo={reglamento.titulo} texto={reglamento.texto} />
      </div>
      <form onSubmit={aceptar} className="mt-4 space-y-3">
        <label className="flex min-h-11 items-start gap-3 text-sm text-tinta">
          <input type="checkbox" checked={leido} onChange={(e) => setLeido(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-verde" />
          Leí el reglamento (versión {reglamento.version}) y lo acepto.
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-tinta">Firmá con tu nombre y apellido</span>
          <input
            required
            autoComplete="name"
            value={firma}
            onChange={(e) => setFirma(e.target.value)}
            className="h-12 w-full rounded-xl border border-tinta/20 bg-white px-3 text-base"
            placeholder={nombre}
          />
        </label>
        <button type="submit" disabled={!leido || firma.trim().length < 5 || enviando} aria-busy={enviando || undefined} className="boton boton-verde w-full">
          <FileSignature className="size-4" aria-hidden="true" /> {enviando ? "Guardando…" : "Acepto el reglamento"}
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
