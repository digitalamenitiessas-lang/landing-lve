"use client";

/**
 * Juego "Latte art": el dedo es la jarra de leche.
 * - Mantener apretado en un lugar = verter: crece una mancha de espuma.
 * - Arrastrar rápido = cortar: una línea fina (así se cierra el corazón).
 * Se compara el dibujo con el molde elegido y se da un puntaje de 0 a 100.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Share2, Sparkles, Trophy } from "lucide-react";
import clsx from "clsx";

const TAM = 360; // px internos del lienzo
const C = TAM / 2;
const R = TAM * 0.43; // radio del café dentro de la taza

type Molde = "corazon" | "tulipan" | "roseta";
const MOLDES: { id: Molde; nombre: string; ayuda: string }[] = [
  { id: "corazon", nombre: "Corazón", ayuda: "Verté en el centro hasta hacer un círculo grande y cortá rápido hacia abajo." },
  { id: "tulipan", nombre: "Tulipán", ayuda: "Tres manchas, de abajo hacia arriba, cada una más chica. Cortá todo hacia arriba." },
  { id: "roseta", nombre: "Roseta", ayuda: "Zigzag lento de arriba hacia abajo y un corte rápido de vuelta hacia arriba." },
];

/** Dibuja (relleno) la forma del molde: sirve de guía y de máscara para el puntaje. */
function forma(ctx: CanvasRenderingContext2D, m: Molde) {
  ctx.beginPath();
  if (m === "corazon") {
    const t = C - R * 0.35;
    ctx.moveTo(C, C + R * 0.55);
    ctx.bezierCurveTo(C - R * 0.95, C + R * 0.05, C - R * 0.6, t - R * 0.35, C, t);
    ctx.bezierCurveTo(C + R * 0.6, t - R * 0.35, C + R * 0.95, C + R * 0.05, C, C + R * 0.55);
  } else if (m === "tulipan") {
    [
      [C + R * 0.3, 0.42],
      [C - R * 0.05, 0.32],
      [C - R * 0.36, 0.22],
    ].forEach(([y, r]) => {
      ctx.moveTo(C + R * r, y);
      ctx.ellipse(C, y, R * r, R * r * 0.7, 0, 0, Math.PI * 2);
    });
    ctx.rect(C - 4, C - R * 0.55, 8, R * 1.1);
  } else {
    for (let i = 0; i < 8; i++) {
      const y = C - R * 0.55 + i * R * 0.15;
      const ancho = R * (0.18 + i * 0.065);
      ctx.moveTo(C + ancho, y);
      ctx.ellipse(C, y, ancho, R * 0.07, 0, 0, Math.PI * 2);
    }
    ctx.rect(C - 3, C - R * 0.7, 6, R * 1.35);
  }
  ctx.fill();
}

function pintarCafe(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, TAM, TAM);
  // taza
  ctx.fillStyle = "#f7f3ec";
  ctx.beginPath();
  ctx.arc(C, C, R + 16, 0, Math.PI * 2);
  ctx.fill();
  // crema
  const g = ctx.createRadialGradient(C - 20, C - 25, 10, C, C, R);
  g.addColorStop(0, "#b77a43");
  g.addColorStop(0.6, "#8a5226");
  g.addColorStop(1, "#5b3216");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(C, C, R, 0, Math.PI * 2);
  ctx.fill();
}

function puntaje(dibujo: HTMLCanvasElement, m: Molde): number {
  const mascara = document.createElement("canvas");
  mascara.width = mascara.height = TAM;
  const mc = mascara.getContext("2d")!;
  mc.fillStyle = "#000";
  forma(mc, m);
  const md = mc.getImageData(0, 0, TAM, TAM).data;
  const dd = dibujo.getContext("2d")!.getImageData(0, 0, TAM, TAM).data;
  let dentro = 0, cubierto = 0, fuera = 0, area = 0;
  for (let y = 0; y < TAM; y += 2) {
    for (let x = 0; x < TAM; x += 2) {
      const i = (y * TAM + x) * 4;
      const dx = x - C, dy = y - C;
      if (dx * dx + dy * dy > R * R) continue;
      area++;
      const espuma = dd[i] > 200 && dd[i + 1] > 185; // casi blanco
      if (md[i + 3] > 0) {
        dentro++;
        if (espuma) cubierto++;
      } else if (espuma) fuera++;
    }
  }
  if (!dentro) return 0;
  const cobertura = cubierto / dentro; // cuánto del molde se pintó
  const prolijo = 1 - Math.min(1, fuera / Math.max(1, area - dentro) * 3); // cuánto se ensució afuera
  // lo prolijo solo suma si además se cubrió el molde (una taza vacía no puntúa)
  return Math.round(Math.max(0, Math.min(100, cobertura * (0.65 + 0.35 * prolijo) * 100 * 1.15)));
}

function mensaje(p: number) {
  if (p >= 85) return "¡Nivel barista! Vení a mostrarlo en la barra.";
  if (p >= 65) return "¡Muy bien! Un poco más de pulso y sale perfecto.";
  if (p >= 40) return "Vas bien. Probá verter más lento en el centro.";
  return "La leche se escapó. Intentá de nuevo: verter lento y cortar rápido.";
}

export default function LatteArt() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [molde, setMolde] = useState<Molde>("corazon");
  const [guia, setGuia] = useState(true);
  const [resultado, setResultado] = useState<number | null>(null);
  const [mejor, setMejor] = useState<number>(0);
  const estado = useRef<{ abajo: boolean; x: number; y: number; t: number; r: number; quieto: number | null }>({ abajo: false, x: 0, y: 0, t: 0, r: 0, quieto: null });

  useEffect(() => {
    const t = setTimeout(() => setMejor(Number(localStorage.getItem("lve_latte_mejor") ?? 0)), 0);
    return () => clearTimeout(t);
  }, []);

  const reiniciar = useCallback(() => {
    const ctx = lienzo.current?.getContext("2d");
    if (!ctx) return;
    pintarCafe(ctx);
    setResultado(null);
  }, []);
  useEffect(() => reiniciar(), [reiniciar, molde]);

  function punto(e: React.PointerEvent) {
    const r = lienzo.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * TAM, y: ((e.clientY - r.top) / r.height) * TAM };
  }

  function espuma(ctx: CanvasRenderingContext2D, x: number, y: number, radio: number) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createRadialGradient(x, y, radio * 0.2, x, y, radio);
    g.addColorStop(0, "rgba(255,251,244,0.95)");
    g.addColorStop(0.8, "rgba(250,240,225,0.9)");
    g.addColorStop(1, "rgba(240,222,198,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radio, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function verter() {
    const s = estado.current;
    if (!s.abajo) return;
    const ctx = lienzo.current?.getContext("2d");
    if (ctx) {
      s.r = Math.min(R * 0.75, s.r + 1.1);
      espuma(ctx, s.x, s.y, s.r);
    }
    s.quieto = requestAnimationFrame(verter);
  }

  function abajo(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (resultado !== null) return;
    const p = punto(e);
    Object.assign(estado.current, { abajo: true, x: p.x, y: p.y, t: performance.now(), r: 8 });
    estado.current.quieto = requestAnimationFrame(verter);
  }

  function mover(e: React.PointerEvent) {
    const s = estado.current;
    if (!s.abajo) return;
    const ctx = lienzo.current!.getContext("2d")!;
    const p = punto(e);
    const ahora = performance.now();
    const v = Math.hypot(p.x - s.x, p.y - s.y) / Math.max(1, ahora - s.t); // px por ms
    ctx.save();
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.clip();
    if (v > 0.6) {
      // corte rápido: arrastra espuma, línea fina
      ctx.strokeStyle = "rgba(255,250,242,0.9)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      s.r = Math.max(6, s.r * 0.85);
    } else {
      // movimiento lento: sigue vertiendo
      ctx.restore();
      espuma(ctx, p.x, p.y, Math.max(10, s.r * 0.6));
      ctx.save();
    }
    ctx.restore();
    Object.assign(s, { x: p.x, y: p.y, t: ahora });
  }

  function arriba() {
    const s = estado.current;
    s.abajo = false;
    if (s.quieto) cancelAnimationFrame(s.quieto);
  }

  function terminar() {
    if (!lienzo.current) return;
    const p = puntaje(lienzo.current, molde);
    setResultado(p);
    try {
      navigator.vibrate?.(p >= 65 ? [40, 60, 40] : 30);
    } catch {}
    if (p > mejor) {
      setMejor(p);
      try {
        localStorage.setItem("lve_latte_mejor", String(p));
      } catch {}
    }
  }

  async function compartir() {
    const c = lienzo.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
    if (!blob) return;
    const archivo = new File([blob], "mi-latte-lve.png", { type: "image/png" });
    const texto = `Hice un ${MOLDES.find((m) => m.id === molde)?.nombre.toLowerCase()} con ${resultado} puntos en el latte art de @laviejaescuelatuc ☕`;
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      if (nav.canShare?.({ files: [archivo] })) await navigator.share({ files: [archivo], text: texto });
      else await navigator.clipboard.writeText(texto);
    } catch {
      /* canceló */
    }
  }

  const m = MOLDES.find((x) => x.id === molde)!;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div>
        <p className="a-mano text-2xl text-rojo">Escuela de Baristas</p>
        <h1 className="titulo-afiche text-4xl text-verde">Latte art con el dedo</h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Mantené apretado para <strong>verter</strong> la leche. Arrastrá rápido para <strong>cortar</strong>.
        </p>
      </div>

      <div role="radiogroup" aria-label="Elegí el dibujo" className="grid grid-cols-3 gap-2">
        {MOLDES.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={molde === x.id}
            onClick={() => setMolde(x.id)}
            className={clsx("min-h-11 rounded-xl text-sm font-semibold ring-1", molde === x.id ? "bg-verde text-tiza ring-verde" : "bg-papel-claro text-tinta ring-tinta/15")}
          >
            {x.nombre}
          </button>
        ))}
      </div>
      <p className="text-xs text-tinta-suave">{m.ayuda}</p>

      <div className="relative mx-auto aspect-square w-full max-w-[22rem] touch-none select-none">
        <canvas
          ref={lienzo}
          width={TAM}
          height={TAM}
          onPointerDown={abajo}
          onPointerMove={mover}
          onPointerUp={arriba}
          onPointerCancel={arriba}
          role="img"
          aria-label={`Taza de café para dibujar un ${m.nombre.toLowerCase()}`}
          className="size-full rounded-full shadow-xl"
        />
        {guia && resultado === null && <Guia molde={molde} />}
        {resultado !== null && (
          <div role="status" className="lve-aparece absolute inset-x-6 bottom-6 rounded-2xl bg-tinta/90 p-4 text-center text-tiza">
            <p className="titulo-afiche text-4xl text-sol">{resultado} pts</p>
            <p className="text-sm">{mensaje(resultado)}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={reiniciar} className="boton boton-tinta">
          <RotateCcw className="size-4" aria-hidden="true" /> Otra taza
        </button>
        {resultado === null ? (
          <button type="button" onClick={terminar} className="boton boton-rojo">
            <Sparkles className="size-4" aria-hidden="true" /> ¡Listo!
          </button>
        ) : (
          <button type="button" onClick={() => void compartir()} className="boton boton-verde">
            <Share2 className="size-4" aria-hidden="true" /> Compartir
          </button>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-tinta">
        <input type="checkbox" checked={guia} onChange={(e) => setGuia(e.target.checked)} className="size-5 accent-verde" /> Mostrar el molde de guía
      </label>
      {mejor > 0 && (
        <p className="flex items-center gap-2 text-sm font-semibold text-verde">
          <Trophy className="size-4" aria-hidden="true" /> Tu mejor puntaje: {mejor}
        </p>
      )}
      <a href="/club" className="block rounded-2xl bg-sol/30 px-4 py-3 text-sm font-semibold text-tinta ring-1 ring-sol">
        ¿Querés hacerlo de verdad? Anotate en un curso de la Escuela de Baristas →
      </a>
    </div>
  );
}

/** Molde de guía: la forma en línea punteada, encima del lienzo (no se pinta). */
function Guia({ molde }: { molde: Molde }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, TAM, TAM);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    forma(ctx, molde);
  }, [molde]);
  return <canvas ref={ref} width={TAM} height={TAM} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full rounded-full" />;
}
