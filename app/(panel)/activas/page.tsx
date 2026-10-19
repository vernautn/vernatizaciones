import type { Metadata } from "next";
import { ListaActivas } from "@/components/activas/lista-activas";

export const metadata: Metadata = { title: "Activas" };

export default function PaginaActivas() {
  return <ListaActivas />;
}
