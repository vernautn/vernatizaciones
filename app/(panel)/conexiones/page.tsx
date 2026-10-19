import type { Metadata } from "next";
import { Conexiones } from "@/components/conexiones/conexiones";

export const metadata: Metadata = { title: "Conexiones" };

export default function PaginaConexiones() {
  return <Conexiones />;
}
