import type { Metadata } from "next";
import { Portada } from "@/components/portada/portada";
import { automatizaciones } from "@/lib/catalogo";
import { MARCA } from "@/lib/marca";

const titulo = `${MARCA}: automatizaciones para tu pyme, sin programar`;
const descripcion = `Ventas de Mercado Pago, facturas que llegan por mail y turnos que se cargan solos en tus planillas de Google. ${automatizaciones.length} automatizaciones que probás y activás sin programar.`;

export const metadata: Metadata = {
  title: { absolute: titulo },
  description: descripcion,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: MARCA,
    url: "/",
    title: titulo,
    description: descripcion,
  },
};

/** La página de inicio pública. Con sesión, el proxy lleva directo al panel (/inicio). */
export default function PaginaInicio() {
  return <Portada />;
}
