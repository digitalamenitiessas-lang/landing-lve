"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCircle2, Download, Share, SquarePlus } from "lucide-react";
import { llamar, vibrar } from "./tipos";

/**
 * Libreta como app: instalarla en la pantalla de inicio y activar los avisos push.
 * - Android/compu: botón "Instalar" (beforeinstallprompt) y avisos directo.
 * - iPhone: los avisos solo andan con la libreta instalada (iOS 16.4+): primero se explica cómo.
 */

type EventoInstalar = Event & { prompt: () => Promise<void> };
type Estado = "cargando" | "no_soporta" | "instalar_ios" | "pedir" | "activos" | "bloqueados";

function enModoApp(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function esIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function aUint8(base64: string): Uint8Array<ArrayBuffer> {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function registrarSw(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    await navigator.serviceWorker.register("/sw-libreta.js", { scope: "/libreta" });
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

async function suscribir(reg: ServiceWorkerRegistration): Promise<number> {
  const { clave } = await llamar<{ clave: string }>({ accion: "push_clave" });
  if (!clave) throw new Error("Los avisos no están disponibles todavía.");
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aUint8(clave) }));
  const r = await llamar<{ premio?: number }>({ accion: "push_alta", suscripcion: sub.toJSON() });
  return Number(r.premio ?? 0);
}

/** club: socio del Club (textos de estrellitas). premio: estrellitas por activarlos (0 si ya las ganó). */
export function AppYAvisos({ club = false, premio = 0, onPremio }: { club?: boolean; premio?: number; onPremio?: () => void } = {}) {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);
  const [app, setApp] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [probado, setProbado] = useState(false);
  const [ganadas, setGanadas] = useState(0);

  useEffect(() => {
    let vivo = true;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstalar(e as EventoInstalar);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    (async () => {
      const modoApp = enModoApp();
      const ios = esIos();
      const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      let e: Estado;
      if (!soporta) e = ios && !modoApp ? "instalar_ios" : "no_soporta";
      else if (Notification.permission === "denied") e = "bloqueados";
      else if (Notification.permission === "granted") {
        // Ya aceptó: se renueva la suscripción en silencio (por si cambió de celular o venció).
        const reg = await registrarSw();
        if (reg) {
          const g = await suscribir(reg).catch(() => 0);
          if (g > 0) onPremio?.();
        }
        e = "activos";
      } else e = "pedir";
      if (vivo) {
        setApp(modoApp);
        setEstado(e);
      }
    })();
    return () => {
      vivo = false;
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  async function activar() {
    setOcupado(true);
    setError(null);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setEstado(permiso === "denied" ? "bloqueados" : "pedir");
        return;
      }
      const reg = await registrarSw();
      if (!reg) throw new Error("Este navegador no permite avisos.");
      const g = await suscribir(reg);
      await llamar({ accion: "push_prueba" }).catch(() => null);
      vibrar([30, 60, 30]);
      setEstado("activos");
      setProbado(true);
      if (g > 0) {
        setGanadas(g);
        onPremio?.();
      }
    } catch (err) {
      setError((err as Error).message || "No pudimos activar los avisos.");
    } finally {
      setOcupado(false);
    }
  }

  async function probar() {
    setOcupado(true);
    try {
      await llamar({ accion: "push_prueba" });
      setProbado(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  // Llegó desde el mail ("Activar los avisos en mi libreta"): se lleva la tarjeta a la vista.
  useEffect(() => {
    if (estado === "cargando" || window.location.hash !== "#avisos") return;
    const t = window.setTimeout(() => document.getElementById("avisos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    return () => window.clearTimeout(t);
  }, [estado]);

  if (estado === "cargando") return null;
  // Socio con la libreta instalada y los avisos andando: no hay nada que hacer acá.
  if (club && app && estado === "activos" && !probado && !error) return null;

  return (
    <section id="avisos" className="no-imprimir scroll-mt-4 space-y-3 rounded-3xl bg-tinta p-5 text-tiza" aria-labelledby="app-avisos">
      <h2 id="app-avisos" className="titulo-afiche text-xl text-sol">
        {app ? "Tu libreta, como app" : "Llevá tu libreta como app"}
      </h2>

      {!app && (
        <div className="space-y-2 text-sm">
          <p>Queda en tu pantalla de inicio, se abre al toque y no tenés que volver a entrar.</p>
          {instalar ? (
            <button
              type="button"
              onClick={async () => {
                await instalar.prompt();
                setInstalar(null);
              }}
              className="boton boton-rojo w-full"
            >
              <Download className="size-4" aria-hidden="true" /> Instalar la libreta
            </button>
          ) : esIos() ? (
            <ol className="space-y-2 rounded-2xl bg-white/10 p-3">
              <li className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sol text-xs font-bold text-tinta">1</span>
                Tocá <Share className="inline size-4" aria-label="Compartir" /> <strong>Compartir</strong> (abajo en Safari).
              </li>
              <li className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sol text-xs font-bold text-tinta">2</span>
                Elegí <SquarePlus className="inline size-4" aria-hidden="true" /> <strong>Agregar a inicio</strong>.
              </li>
              <li className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sol text-xs font-bold text-tinta">3</span>
                Abrí <strong>Mi libreta</strong> desde el ícono y activá los avisos.
              </li>
            </ol>
          ) : (
            <p className="text-xs text-tiza/80">En el menú del navegador elegí &quot;Instalar app&quot; o &quot;Agregar a la pantalla de inicio&quot;.</p>
          )}
        </div>
      )}

      {estado === "pedir" && (
        <div className="space-y-2">
          {club && premio > 0 && (
            <p className="flex items-center gap-2 rounded-2xl bg-sol px-3 py-2 text-sm font-bold text-tinta">
              <span aria-hidden="true">⭐</span> Activalos y te regalamos {premio} estrellitas
            </p>
          )}
          <p className="text-sm">
            {club
              ? "Te avisamos cuando sumás estrellitas, cuando te alcanza para un premio, antes de que se te venzan y cuando hay algo nuevo en LVE."
              : "Te avisamos cuando se registra tu consumo, cuando se te vence una historia, cuando tenés un permiso del Director y cuando se renueva tu plato."}
          </p>
          <button type="button" onClick={() => void activar()} disabled={ocupado} aria-busy={ocupado || undefined} className="boton boton-rojo w-full">
            <Bell className="size-4" aria-hidden="true" /> {ocupado ? "Activando…" : "Activar avisos"}
          </button>
        </div>
      )}
      {estado === "instalar_ios" && <p className="text-sm text-tiza/90">En iPhone, los avisos se activan desde la libreta instalada (pasos de arriba).</p>}
      {estado === "activos" && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <CheckCircle2 className="size-4 text-sol" aria-hidden="true" />
          {ganadas > 0 ? `¡Listo! Ganaste ${ganadas} estrellitas.` : probado ? "¡Listo! Te mandamos un aviso de prueba." : "Avisos activados."}
          {!probado && (
            <button type="button" onClick={() => void probar()} disabled={ocupado} className="min-h-10 font-semibold text-sol underline">
              Probar
            </button>
          )}
        </p>
      )}
      {estado === "bloqueados" && (
        <p className="flex items-start gap-2 text-sm">
          <BellOff className="mt-0.5 size-4 shrink-0 text-sol" aria-hidden="true" />
          Los avisos están bloqueados. Activalos en la configuración del celular (Notificaciones → Mi libreta o el navegador) y volvé a abrir la libreta.
        </p>
      )}
      {estado === "no_soporta" && <p className="text-sm text-tiza/80">Este navegador no permite avisos. Probá con Chrome o con la libreta instalada.</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-sol">
          {error}
        </p>
      )}
    </section>
  );
}
