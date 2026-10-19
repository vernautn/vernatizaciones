import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PantallaConfigurar } from "@/components/configurar/configurar";
import { automatizaciones, obtenerAutomatizacion } from "@/lib/catalogo";

export const metadata: Metadata = { title: "Configurar automatización" };

export function generateStaticParams() {
  return automatizaciones.map((a) => ({ slug: a.slug }));
}

export default async function PaginaConfigurar({
  params,
}: PageProps<"/automatizaciones/[slug]/configurar">) {
  const { slug } = await params;
  const auto = obtenerAutomatizacion(slug);
  if (!auto) notFound();
  return <PantallaConfigurar slug={auto.slug} />;
}
