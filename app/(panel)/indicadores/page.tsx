import type { Metadata } from "next";
import { PanelIndicadores } from "@/components/indicadores/panel";

export const metadata: Metadata = { title: "Indicadores" };

export default function PaginaIndicadores() {
  return <PanelIndicadores />;
}
