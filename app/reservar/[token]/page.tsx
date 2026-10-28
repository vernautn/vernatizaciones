import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarX2 } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { PaginaReservas } from "@/components/reservas/pagina-reservas";
import { buscarPaginaReservas } from "@/lib/reservas/servidor";

// La ven los clientes de la empresa: sin la marca de la plataforma. El link es de cada empresa, no se indexa.
export const metadata: Metadata = {
  title: { absolute: "Reservá tu turno" },
  robots: { index: false, follow: false },
};

export default function PaginaReservar({ params }: PageProps<"/reservar/[token]">) {
  // El token sale de la URL y la empresa de la base: se leen adentro de Suspense.
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pagina = await buscarPaginaReservas(token);
  if (!pagina) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <CalendarX2 aria-hidden className="size-12 text-alerta" strokeWidth={1.75} />
        <h1 className="text-2xl font-semibold">Esta página de reservas no está disponible</h1>
        <p className="text-texto-2">Probá pedir el turno por otro medio. Disculpá las molestias.</p>
      </main>
    );
  }
  return (
    <PaginaReservas
      token={token}
      empresa={pagina.empresa}
      servicios={pagina.config.servicios}
      duracion={pagina.config.duracion}
    />
  );
}
