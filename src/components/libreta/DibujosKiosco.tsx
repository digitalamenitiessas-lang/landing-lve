/**
 * Dibujos de tiza para los premios de El Kiosco (la carta no tiene fotos).
 * Se elige por el nombre del premio; si no coincide ninguno, una estrella.
 */
type Dibujo = "cafe" | "medialuna" | "latte" | "desayuno" | "tostado" | "estrella";

export function dibujoDe(nombre: string): Dibujo {
  const n = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/desayuno|merienda/.test(n)) return "desayuno";
  if (/latte|flat|capuch|capuccino/.test(n)) return "latte";
  if (/tostad|sandwich|tostado/.test(n)) return "tostado";
  if (/medialuna|empanada|croissant/.test(n)) return "medialuna";
  if (/cafe|espresso|cortado|americano/.test(n)) return "cafe";
  return "estrella";
}

const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Taza({ x = 0, chico = false }: { x?: number; chico?: boolean }) {
  const s = chico ? 0.8 : 1;
  return (
    <g transform={`translate(${x} ${chico ? 10 : 0}) scale(${s})`}>
      <path {...trazo} d="M14 30h34v10a15 15 0 0 1-15 15h-4a15 15 0 0 1-15-15z" />
      <path {...trazo} d="M48 34h4a6 6 0 0 1 0 12h-5" />
      <path {...trazo} d="M10 60h44" />
      <path {...trazo} className="lve-humo" d="M24 24c-3-4 3-6 0-11M33 24c-3-4 3-6 0-11" />
    </g>
  );
}

export function DibujoKiosco({ nombre, className }: { nombre: string; className?: string }) {
  const d = dibujoDe(nombre);
  return (
    <svg viewBox="0 0 80 70" className={className} aria-hidden="true">
      {d === "cafe" && <Taza x={8} />}
      {d === "latte" && (
        <>
          <path {...trazo} d="M20 22h38l-4 36a6 6 0 0 1-6 5H30a6 6 0 0 1-6-5z" />
          <path {...trazo} d="M22 34h34" />
          <path {...trazo} strokeWidth={2.5} d="M39 50c-6-4-7-8-4-10s5 1 4 3c-1-2 1-5 4-3s2 6-4 10z" />
        </>
      )}
      {d === "medialuna" && (
        <>
          <path {...trazo} d="M8 46c6-20 22-30 32-30s26 10 32 30c-6 2-10-2-12-6-6 6-14 8-20 8s-14-2-20-8c-2 4-6 8-12 6z" />
          <path {...trazo} d="M28 24l4 20M40 18v26M52 24l-4 20" />
        </>
      )}
      {d === "tostado" && (
        <>
          <path {...trazo} d="M10 24l30-12 30 12v8L40 44 10 32z" />
          <path {...trazo} d="M10 36l30 12 30-12" />
          <path {...trazo} d="M10 40l30 12 30-12v6L40 58 10 46z" />
          <path {...trazo} strokeWidth={2} d="M22 37l4 2M36 42l4 2M50 37l4 2" />
        </>
      )}
      {d === "desayuno" && (
        <>
          <Taza x={-4} chico />
          <path {...trazo} d="M44 56c3-12 10-18 15-18s12 6 15 18c-3 1-5-1-6-3-3 3-6 4-9 4s-6-1-9-4c-1 2-3 4-6 3z" />
          <path {...trazo} d="M54 42l2 10M64 42l-2 10" />
        </>
      )}
      {d === "estrella" && <path {...trazo} d="M40 10l8 18 20 2-15 13 5 19-18-10-18 10 5-19-15-13 20-2z" />}
    </svg>
  );
}
