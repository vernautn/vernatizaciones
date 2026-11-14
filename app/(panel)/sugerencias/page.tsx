import type { Metadata } from "next";
import { PedidosAutomatizaciones } from "@/components/sugerencias/sugerencias";

export const metadata: Metadata = { title: "Pedí una automatización" };

export default function PaginaSugerencias() {
  return <PedidosAutomatizaciones />;
}
