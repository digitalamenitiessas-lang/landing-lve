"use client";

/**
 * Carnet de Abanderado: libreta escolar digital con
 * - QR que cambia cada 30 s y anillo con los segundos que le quedan,
 * - reloj en vivo y franja holográfica que se mueve al inclinar el teléfono
 *   (así la caja sabe que no es una captura ni un video),
 * - pantalla siempre encendida mientras se muestra el QR (Wake Lock).
 */
import { useEffect, useRef, useState } from "react";
import { ShieldAlert, Sun } from "lucide-react";
import { fecha, llamar, TZ, type DatosLibreta } from "./tipos";

type Qr = { svg: string; codigo: string; vence_en: number };
type WakeLock = { release: () => Promise<void> };

function useReloj() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

/** Inclinación del teléfono (o del mouse en la compu), de -1 a 1. */
function sinMovimiento() {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.movimiento === "pausado"
  );
}

function useInclinacion(ref: React.RefObject<HTMLDivElement | null>) {
  const [t, setT] = useState({ x: 0, y: 0 });
  // iPhone pide permiso con un toque; en Android funciona directo.
  const [pedirPermiso, setPedirPermiso] = useState(
    () => !!(globalThis as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent?.requestPermission,
  );

  useEffect(() => {
    // Respeta "reducir movimiento" del teléfono y el botón de pausar animaciones del sitio.
    if (sinMovimiento()) return;
    const limitar = (v: number) => Math.max(-1, Math.min(1, v));
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      setT({ x: limitar(e.gamma / 25), y: limitar((e.beta - 45) / 25) });
    };
    const el = ref.current;
    const onMove = (e: PointerEvent) => {
      if (!el || e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      setT({ x: limitar(((e.clientX - r.left) / r.width) * 2 - 1), y: limitar(((e.clientY - r.top) / r.height) * 2 - 1) });
    };
    const onLeave = () => setT({ x: 0, y: 0 });
    const DOE = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (!DOE?.requestPermission) window.addEventListener("deviceorientation", onOrient);
    el?.addEventListener("pointermove", onMove);
    el?.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      el?.removeEventListener("pointermove", onMove);
      el?.removeEventListener("pointerleave", onLeave);
    };
  }, [ref]);

  async function activar() {
    const DOE = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    try {
      if ((await DOE?.requestPermission?.()) === "granted") {
        window.addEventListener("deviceorientation", (e) => {
          if (e.gamma == null || e.beta == null) return;
          setT({ x: Math.max(-1, Math.min(1, e.gamma / 25)), y: Math.max(-1, Math.min(1, (e.beta - 45) / 25)) });
        });
      }
    } catch {
      /* sin sensor */
    }
    setPedirPermiso(false);
  }

  return { t, pedirPermiso, activar };
}

function useQr(activo: boolean) {
  const [qr, setQr] = useState<Qr | null>(null);
  const [restante, setRestante] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function traer() {
      if (document.visibilityState === "hidden") {
        timer = setTimeout(traer, 2000);
        return;
      }
      try {
        const r = await llamar<Qr>({ accion: "qr" });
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
  }, [activo]);

  return { qr, restante, error };
}

/** Mantiene la pantalla encendida mientras se muestra el QR. */
function usePantallaEncendida(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    let lock: WakeLock | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLock> } };
    const pedir = async () => {
      try {
        if (document.visibilityState === "visible") lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* el navegador no lo permite */
      }
    };
    void pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      void lock?.release().catch(() => null);
    };
  }, [activo]);
}

function Anillo({ restante }: { restante: number }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, restante / 30));
  return (
    <svg viewBox="0 0 40 40" className="size-10 -rotate-90" aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="4" />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - p)}
        className="transition-[stroke-dashoffset] duration-1000 ease-linear"
      />
    </svg>
  );
}

export function Carnet({ datos, bloqueo }: { datos: DatosLibreta; bloqueo: string | null }) {
  const { perfil } = datos;
  const caja = useRef<HTMLDivElement>(null);
  const ahora = useReloj();
  const { t, pedirPermiso, activar } = useInclinacion(caja);
  const { qr, restante, error } = useQr(!bloqueo);
  usePantallaEncendida(!bloqueo);

  const hora = ahora.toLocaleTimeString("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dia = ahora.toLocaleDateString("es-AR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const promocion = perfil.desde ? new Date(perfil.desde).getFullYear() : new Date().getFullYear();
  const numero = String(perfil.numero ?? 1).padStart(4, "0");

  return (
    <div style={{ perspective: "900px" }}>
      <section
        ref={caja}
        className="relative overflow-hidden rounded-[1.75rem] bg-verde text-tiza shadow-[0_18px_40px_-12px_rgb(0_89_56/0.55)] transition-transform duration-200 ease-out will-change-transform"
        style={
          {
            transform: `rotateY(${t.x * 7}deg) rotateX(${-t.y * 7}deg)`,
            "--holo-x": t.x * 10,
            "--holo-y": t.y * 10,
          } as React.CSSProperties
        }
      >
        {/* Encabezado tipo libreta escolar */}
        <div className="relative px-5 pt-4 pb-3">
          <div className="lve-holo pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-2">
            <p className="relative font-display text-xs tracking-[0.22em] uppercase text-tiza/80">{perfil.tipo === "abanderado" ? "Libreta de Abanderado" : datos.club ? `Club LVE · ${datos.club.plan.nombre}` : "Libreta de Egresado"}</p>
            <p className="font-mono text-xs text-sol">N° {numero}</p>
          </div>
          <div className="relative mt-3 flex items-center gap-4">
            {perfil.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={perfil.foto_url} alt="" className="size-20 shrink-0 rounded-2xl object-cover ring-2 ring-sol/70" />
            ) : (
              <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-pizarra text-2xl font-bold ring-2 ring-sol/70" aria-hidden="true">
                {perfil.nombre
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="titulo-afiche text-2xl leading-tight">{perfil.nombre}</h1>
              {perfil.instagram && <p className="text-sm text-tiza/85">@{perfil.instagram.replace(/^@+/, "")}</p>}
              <p className="a-mano text-lg text-sol">Promoción {promocion}</p>
            </div>
          </div>
        </div>

        <div className="relative bg-papel-claro px-5 pt-4 pb-5 text-tinta">
          {/* Reloj en vivo: prueba de que no es una captura */}
          <div className="mb-3 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold tracking-wider text-rojo-oscuro uppercase">
              <span className="lve-pulso size-2 rounded-full bg-rojo" aria-hidden="true" /> En vivo
            </span>
            <span className="font-mono text-sm font-bold tabular-nums">
              <span className="sr-only">Hora actual </span>
              {hora}
            </span>
            <span className="truncate text-tinta-suave first-letter:uppercase">{dia}</span>
          </div>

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
              <div className="relative mx-auto aspect-square w-full max-w-[17rem] rounded-2xl bg-white p-3 ring-1 ring-tinta/10">
                {qr ? (
                  <div className="size-full [&_svg]:size-full" role="img" aria-label="Tu código QR" dangerouslySetInnerHTML={{ __html: qr.svg }} />
                ) : (
                  <div className="flex size-full items-center justify-center text-center text-sm text-tinta-suave">{error ?? "Generando tu QR…"}</div>
                )}
              </div>
              {qr && (
                <div className="mt-3 flex items-center justify-center gap-3 text-verde">
                  <Anillo restante={restante} />
                  <p className="font-mono text-3xl font-bold tracking-[0.25em] text-tinta tabular-nums">
                    <span aria-hidden="true">{qr.codigo}</span>
                    <span className="sr-only">Código {qr.codigo.split("").join(" ")}</span>
                  </p>
                </div>
              )}
              <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-tinta-suave">
                <Sun className="size-3.5" aria-hidden="true" /> Mostralo en la caja con el brillo alto. Cambia cada 30 s.
              </p>
            </>
          )}
          {perfil.vence_el && <p className="mt-2 text-center text-xs text-tinta-suave">Válida hasta el {fecha(perfil.vence_el)} · Personal e intransferible</p>}
          {pedirPermiso && (
            <button type="button" onClick={() => void activar()} className="mx-auto mt-1 flex min-h-11 items-center text-xs font-semibold text-tinta-suave underline">
              Activar el holograma
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
