import type { Metadata } from "next";
import { Catalogo } from "@/components/catalogo/catalogo";

export const metadata: Metadata = { title: "Automatizaciones" };

export default function PaginaAutomatizaciones() {
  return <Catalogo />;
}
