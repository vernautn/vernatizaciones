import type { Metadata } from "next";
import { Inicio } from "@/components/inicio/inicio";

export const metadata: Metadata = { title: "Inicio" };

export default function PaginaInicio() {
  return <Inicio />;
}
