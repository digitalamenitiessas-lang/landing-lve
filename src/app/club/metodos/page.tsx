import { ArrowLeft } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Metodos from "@/components/club/Metodos";

export const metadata: Metadata = { title: "Prepará nuestro café · Club LVE", description: "Recetas y temporizador para V60, Chemex, prensa francesa, Aeropress y moka.", manifest: "/libreta.webmanifest" };
export const viewport: Viewport = { themeColor: "#005938" };

export default function Pagina() {
  return (
    <div className="papel min-h-dvh">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pt-5 pb-3">
        <Link href="/club" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-tinta-suave hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden="true" /> Club LVE
        </Link>
        <Link href="/libreta" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-verde underline decoration-verde/40 underline-offset-4">
          Mi libreta
        </Link>
      </header>
      <main id="contenido" className="px-4 pb-16">
        <Metodos />
      </main>
    </div>
  );
}
