import type { Metadata } from "next";
import { Bandeja } from "@/components/mensajes/bandeja";

export const metadata: Metadata = { title: "Mensajes" };

export default function PaginaMensajes() {
  return <Bandeja />;
}
