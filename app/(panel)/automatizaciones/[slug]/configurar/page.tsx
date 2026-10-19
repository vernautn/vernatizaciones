import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Cargando } from "@/components/layout/cargando";
import { PantallaConfigurar } from "@/components/configurar/configurar";
import { automatizaciones, obtenerAutomatizacion } from "@/lib/catalogo";

export const metadata: Metadata = { title: "Configurar automatización" };

export function generateStaticParams() {
  return automatizaciones.map((a) => ({ slug: a.slug }));
}

export default function PaginaConfigurar({
  params,
}: PageProps<"/automatizaciones/[slug]/configurar">) {
  // El slug sale de la URL: se lee adentro de Suspense para que la navegación sea instantánea.
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const auto = obtenerAutomatizacion(slug);
  if (!auto) notFound();
  return <PantallaConfigurar slug={auto.slug} />;
}
