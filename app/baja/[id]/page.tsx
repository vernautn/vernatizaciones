import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MailX } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { PaginaBaja } from "@/components/suscripciones/pagina-baja";
import { buscarSuscripcion } from "@/lib/suscripciones/servidor";

// La ven los clientes de la empresa: sin la marca de la plataforma. Cada link es de una persona, no se indexa.
export const metadata: Metadata = {
  title: { absolute: "Dejar de recibir mails" },
  robots: { index: false, follow: false },
};

export default function PaginaDeBaja({ params }: PageProps<"/baja/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const suscripcion = await buscarSuscripcion(id);
  if (!suscripcion) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <MailX aria-hidden className="size-12 text-alerta" strokeWidth={1.75} />
        <h1 className="text-2xl font-semibold">Este link no está disponible</h1>
        <p className="text-texto-2">Puede que esté incompleto. Si no querés recibir más mails, respondé el último que te llegó.</p>
      </main>
    );
  }
  return <PaginaBaja suscripcion={suscripcion} />;
}
