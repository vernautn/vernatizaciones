import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { FileX2 } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { PaginaPresupuesto } from "@/components/presupuestos/pagina-presupuesto";
import { dentroDelLimite } from "@/lib/limites";
import { buscarPresupuesto, type PresupuestoEncontrado } from "@/lib/presupuestos/servidor";

// La ven los clientes de la empresa: sin la marca de la plataforma. Cada link es de un presupuesto, no se indexa.
export const metadata: Metadata = {
  title: { absolute: "Tu presupuesto" },
  robots: { index: false, follow: false },
};

export default function PaginaDelPresupuesto({ params }: PageProps<"/presupuesto/[token]">) {
  // El token sale de la URL y el presupuesto de la planilla (por n8n): se leen adentro de Suspense.
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

const DIEZ_MINUTOS = 10 * 60_000;

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Lo que sigue usa la hora (los límites por IP): la página se arma en cada pedido.
  await connection();
  const pedido = await headers();
  const ip = pedido.get("x-forwarded-for")?.split(",")[0]?.trim() || pedido.get("x-real-ip") || "local";

  let encontrado: PresupuestoEncontrado | null = null;
  let error = false;
  if (!dentroDelLimite(`presupuesto-ver:${ip}`, 30, DIEZ_MINUTOS)) {
    error = true;
  } else {
    try {
      encontrado = await buscarPresupuesto(token);
    } catch (e) {
      console.error("presupuestos (ver)", e);
      error = true;
    }
  }

  if (!encontrado) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <FileX2 aria-hidden className="size-12 text-alerta" strokeWidth={1.75} />
        <h1 className="text-2xl font-semibold">
          {error ? "No pudimos mostrarte el presupuesto" : "Este presupuesto no está disponible"}
        </h1>
        <p className="text-texto-2">
          {error
            ? "Probá abrir el link de nuevo en unos minutos."
            : "Puede que el link esté incompleto o que el presupuesto ya no exista. Si lo necesitás, respondé el mail en que te llegó."}
        </p>
      </main>
    );
  }
  return <PaginaPresupuesto token={token} presupuesto={encontrado.presupuesto} />;
}
