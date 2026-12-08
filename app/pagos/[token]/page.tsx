import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { FileX2 } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { PaginaDePagos } from "@/components/pagos/pagina-pagos";
import { dentroDelLimite } from "@/lib/limites";
import { verPagos, type PaginaPagos } from "@/lib/pagos-proveedores/servidor";

// La ven quienes aprueban y pagan en la empresa, desde el link del mail. Cada link es personal: no se indexa.
export const metadata: Metadata = {
  title: { absolute: "Pagos a proveedores" },
  robots: { index: false, follow: false },
};

export default function PaginaDeLosPagos({ params }: PageProps<"/pagos/[token]">) {
  // El token sale de la URL y las facturas de la planilla (por n8n): se leen adentro de Suspense.
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

const DIEZ_MINUTOS = 10 * 60_000;

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Lo que sigue usa la hora (el vencimiento del link y los límites por IP): la página se arma en cada pedido.
  await connection();
  const pedido = await headers();
  const ip = pedido.get("x-forwarded-for")?.split(",")[0]?.trim() || pedido.get("x-real-ip") || "local";

  let pagina: PaginaPagos | null = null;
  let error = false;
  if (!dentroDelLimite(`pagos-ver:${ip}`, 60, DIEZ_MINUTOS)) {
    error = true;
  } else {
    try {
      pagina = await verPagos(token);
    } catch (e) {
      console.error("pagos a proveedores (ver)", e);
      error = true;
    }
  }

  if (!pagina) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <FileX2 aria-hidden className="size-12 text-alerta" strokeWidth={1.75} />
        <h1 className="text-2xl font-semibold">{error ? "No pudimos mostrarte los pagos" : "Este link ya no sirve"}</h1>
        <p className="text-texto-2">
          {error
            ? "Probá abrir el link de nuevo en unos minutos."
            : "Cada link sirve por unos días y es personal. Usá el del último aviso que te llegó por mail."}
        </p>
      </main>
    );
  }
  return <PaginaDePagos token={token} pagina={pagina} />;
}
