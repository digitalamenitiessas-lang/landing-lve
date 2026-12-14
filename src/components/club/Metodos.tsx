"use client";

/**
 * Cómo preparar nuestro café en casa: recetas por método, cantidades según las
 * tazas y un temporizador que guía paso a paso (vibra al cambiar de paso).
 */
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, ShoppingBag, Timer } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";

type Paso = { texto: string; seg: number };
type Metodo = {
  id: string;
  nombre: string;
  resumen: string;
  /** gramos de café y ml de agua para 1 taza */
  cafe: number;
  agua: number;
  molienda: string;
  temp: string;
  pasos: Paso[];
};

const METODOS: Metodo[] = [
  {
    id: "v60",
    nombre: "V60",
    resumen: "Taza limpia y brillante: resalta las notas frutales.",
    cafe: 15,
    agua: 250,
    molienda: "Media-fina (como sal fina)",
    temp: "92-94 °C",
    pasos: [
      { texto: "Mojá el filtro con agua caliente y tirá esa agua.", seg: 0 },
      { texto: "Bloom: verté el doble de agua que de café y esperá. El café se infla y suelta gases.", seg: 40 },
      { texto: "Verté en espiral lenta desde el centro hasta la mitad del agua.", seg: 30 },
      { texto: "Completá el resto del agua en espiral, sin tocar el papel.", seg: 30 },
      { texto: "Dejá que termine de filtrar. Debería tardar entre 2:30 y 3:00 en total.", seg: 60 },
    ],
  },
  {
    id: "chemex",
    nombre: "Chemex",
    resumen: "Más cuerpo que la V60 y muy limpia. Ideal para compartir.",
    cafe: 15,
    agua: 250,
    molienda: "Media (como arena gruesa)",
    temp: "93-95 °C",
    pasos: [
      { texto: "Enjuagá el filtro (la parte triple hacia el pico) y tirá el agua.", seg: 0 },
      { texto: "Bloom: el doble de agua que de café. Esperá.", seg: 45 },
      { texto: "Verté en espiral hasta llenar 3/4 del cono.", seg: 45 },
      { texto: "Completá el agua y dejá filtrar. Total: 4 a 4:30 minutos.", seg: 120 },
    ],
  },
  {
    id: "prensa",
    nombre: "Prensa francesa",
    resumen: "Cuerpo intenso y textura sedosa. La más fácil de todas.",
    cafe: 16,
    agua: 250,
    molienda: "Gruesa (como pan rallado)",
    temp: "94-96 °C",
    pasos: [
      { texto: "Poné el café y verté toda el agua de una.", seg: 0 },
      { texto: "Esperá sin tocar. Se forma una costra arriba.", seg: 240 },
      { texto: "Rompé la costra con una cuchara y sacá la espuma de arriba.", seg: 15 },
      { texto: "Bajá el émbolo despacio, solo hasta la superficie, y serví enseguida.", seg: 20 },
    ],
  },
  {
    id: "aeropress",
    nombre: "Aeropress",
    resumen: "Rápida y versátil. Café concentrado y dulce.",
    cafe: 15,
    agua: 220,
    molienda: "Media-fina",
    temp: "85-90 °C",
    pasos: [
      { texto: "Poné el filtro, mojalo y armá la Aeropress sobre la taza.", seg: 0 },
      { texto: "Agregá el café y toda el agua. Revolvé 10 veces.", seg: 20 },
      { texto: "Poné el émbolo para hacer vacío y esperá.", seg: 70 },
      { texto: "Presioná parejo y lento hasta escuchar el siseo.", seg: 30 },
    ],
  },
  {
    id: "moka",
    nombre: "Cafetera italiana (moka)",
    resumen: "Café intenso, casi como un espresso. Clásico de casa.",
    cafe: 15,
    agua: 120,
    molienda: "Fina (más gruesa que espresso)",
    temp: "Agua ya caliente en la base",
    pasos: [
      { texto: "Llená la base con agua caliente hasta la válvula.", seg: 0 },
      { texto: "Llená el filtro con café sin apretar y cerrá bien (con un repasador, ¡quema!).", seg: 0 },
      { texto: "Fuego medio-bajo con la tapa abierta. Esperá a que empiece a salir.", seg: 120 },
      { texto: "Cuando sale clarito y burbujea, sacala del fuego y pasá la base por agua fría.", seg: 20 },
    ],
  },
];

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function Metodos() {
  const [id, setId] = useState(METODOS[0].id);
  const [tazas, setTazas] = useState(1);
  const m = METODOS.find((x) => x.id === id)!;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <p className="a-mano text-2xl text-rojo">Escuela de Baristas</p>
        <h1 className="titulo-afiche text-4xl text-verde">Prepará nuestro café en casa</h1>
        <p className="mt-1 text-sm text-tinta-suave">Elegí tu método, cuántas tazas, y seguí el temporizador. Vale para cualquiera de nuestros cafés de especialidad.</p>
      </div>

      <div role="tablist" aria-label="Método" className="flex flex-wrap gap-2">
        {METODOS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={x.id === id}
            onClick={() => setId(x.id)}
            className={clsx("min-h-11 rounded-full px-4 text-sm font-semibold ring-1", x.id === id ? "bg-verde text-tiza ring-verde" : "bg-papel-claro text-tinta ring-tinta/15")}
          >
            {x.nombre}
          </button>
        ))}
      </div>

      <section role="tabpanel" aria-label={m.nombre} className="space-y-4 rounded-3xl bg-papel-claro p-5 ring-1 ring-tinta/10">
        <p className="text-base text-tinta">{m.resumen}</p>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-tinta">Tazas</span>
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={tazas === n}
              onClick={() => setTazas(n)}
              className={clsx("size-11 rounded-full text-base font-bold ring-1", tazas === n ? "bg-rojo text-white ring-rojo" : "bg-white text-tinta ring-tinta/15")}
            >
              {n}
            </button>
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {[
            ["Café", `${m.cafe * tazas} g`],
            ["Agua", `${m.agua * tazas} ml`],
            ["Molienda", m.molienda],
            ["Temperatura", m.temp],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-3 ring-1 ring-tinta/10">
              <dt className="text-xs font-semibold tracking-wide text-tinta-suave uppercase">{k}</dt>
              <dd className="font-bold text-tinta">{v}</dd>
            </div>
          ))}
        </dl>
        <Temporizador key={m.id} pasos={m.pasos} />
      </section>

      <Link href="/#cafe" className="flex items-center justify-center gap-2 rounded-2xl bg-tinta px-4 py-4 text-sm font-semibold text-tiza">
        <ShoppingBag className="size-4 text-sol" aria-hidden="true" /> Comprá nuestro café en grano o molido para tu método
      </Link>
    </div>
  );
}

function Temporizador({ pasos }: { pasos: Paso[] }) {
  const [paso, setPaso] = useState(0);
  const [resta, setResta] = useState(pasos[0].seg);
  const [andando, setAndando] = useState(false);
  const total = pasos.reduce((a, p) => a + p.seg, 0);
  const ref = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (!andando) return;
    const t = setInterval(() => {
      setResta((r) => {
        if (r > 1) return r - 1;
        setPaso((p) => {
          if (p + 1 >= pasos.length) {
            setAndando(false);
            try {
              navigator.vibrate?.([80, 60, 80, 60, 200]);
            } catch {}
            return p;
          }
          try {
            navigator.vibrate?.(60);
          } catch {}
          setResta(pasos[p + 1].seg || 1);
          return p + 1;
        });
        return 0;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [andando, pasos]);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [paso]);

  const reset = () => {
    setAndando(false);
    setPaso(0);
    setResta(pasos[0].seg);
  };
  const terminado = paso === pasos.length - 1 && resta === 0 && !andando;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-tinta p-4 text-tiza">
        <Timer className="size-6 text-sol" aria-hidden="true" />
        <p className="flex-1">
          <span className="titulo-afiche block text-4xl tabular-nums" aria-live="off">
            {mmss(resta)}
          </span>
          <span className="text-xs text-tiza/80">
            Paso {paso + 1} de {pasos.length} · total aprox. {mmss(total)}
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            if (terminado) reset();
            else {
              if (resta === 0 && pasos[paso].seg === 0) {
                setPaso((p) => Math.min(pasos.length - 1, p + 1));
                setResta(pasos[Math.min(pasos.length - 1, paso + 1)].seg || 1);
              }
              setAndando((a) => !a);
            }
          }}
          className="boton boton-rojo px-4"
          aria-label={andando ? "Pausar" : "Empezar"}
        >
          {andando ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
        </button>
        <button type="button" onClick={reset} className="boton bg-white/10 px-3 text-tiza" aria-label="Reiniciar">
          <RotateCcw className="size-5" aria-hidden="true" />
        </button>
      </div>
      <ol className="space-y-2">
        {pasos.map((p, i) => (
          <li
            key={i}
            ref={i === paso ? ref : undefined}
            aria-current={i === paso ? "step" : undefined}
            className={clsx("flex gap-3 rounded-2xl p-3 text-sm", i === paso ? "bg-sol/40 ring-2 ring-sol" : i < paso ? "bg-verde/10 text-tinta-suave" : "bg-white ring-1 ring-tinta/10")}
          >
            <span className={clsx("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", i < paso ? "bg-verde text-tiza" : "bg-tinta text-tiza")}>{i + 1}</span>
            <span className="flex-1 text-tinta">
              {p.texto}
              {p.seg > 0 && <span className="ml-1 font-semibold text-tinta-suave">({mmss(p.seg)})</span>}
            </span>
          </li>
        ))}
      </ol>
      {terminado && (
        <p role="status" className="rounded-2xl bg-verde px-4 py-3 text-center text-sm font-semibold text-tiza">
          ¡Listo! Servilo y contanos cómo salió etiquetando a @laviejaescuelatuc.
        </p>
      )}
    </div>
  );
}
