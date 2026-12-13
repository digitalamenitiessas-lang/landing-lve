import { ArrowLeft } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import ClubPagina from "@/components/libreta/ClubPagina";

export const metadata: Metadata = {
  title: "Club LVE · Un café gratis todos los días",
  description: "Sumate gratis al Club de La Vieja Escuela: un café por mes, descuentos e invitaciones. Con los planes pagos, un café gratis todos los días.",
  manifest: "/libreta.webmanifest",
};

export const viewport: Viewport = { themeColor: "#005938" };

export default function Club() {
  return (
    <div className="papel min-h-dvh">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-5 pb-4">
        <Link href="/" className="inline-flex shrink-0 rounded-md" aria-label="La Vieja Escuela: ir al inicio">
          <Image src="/marca/logo-verde.png" alt="" width={607} height={416} priority className="h-12 w-auto sm:h-14" />
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/libreta" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-verde underline decoration-verde/40 underline-offset-4">
            Ya soy del Club
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-tinta-suave hover:text-tinta">
            <ArrowLeft className="size-4" aria-hidden="true" /> Inicio
          </Link>
        </div>
      </header>
      <main id="contenido" className="px-4 pb-16">
        <ClubPagina />
      </main>
    </div>
  );
}
