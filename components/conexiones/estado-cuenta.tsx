import { CircleCheck, TriangleAlert } from "lucide-react";
import { Insignia } from "@/components/ui/insignia";
import { fechaLarga } from "@/lib/formato";

/* Cómo está una cuenta conectada: la insignia y el texto de cuando dejó de darnos permiso. */

export function InsigniaConexion({
  conectada,
  vencida,
  conectado = "Conectada",
}: {
  conectada: boolean;
  vencida: boolean;
  /** «Conectada» o «Conectado» (el número de WhatsApp). */
  conectado?: string;
}) {
  if (conectada && vencida) {
    return (
      <Insignia tono="alerta" icono={<TriangleAlert aria-hidden className="size-3.5" />}>
        Hay que volver a conectarla
      </Insignia>
    );
  }
  return conectada ? (
    <Insignia tono="exito" icono={<CircleCheck aria-hidden className="size-3.5" />}>
      {conectado}
    </Insignia>
  ) : (
    <Insignia tono="neutro">Sin conectar</Insignia>
  );
}

export function TextoVencida({
  nombre,
  email,
  desde,
  quien = nombre,
}: {
  nombre: string;
  email: string | null;
  desde: string;
  /** Quién dejó de dar permiso (para las cuentas de Meta, «Meta»). */
  quien?: string;
}) {
  return (
    <>
      {quien === nombre
        ? `${nombre} dejó de darnos permiso`
        : `${quien} dejó de darnos permiso para usar tu cuenta de ${nombre}`}{" "}
      el {fechaLarga(desde)}. Volvé a conectar la misma cuenta
      {email && (
        <>
          {" "}
          (<strong className="font-semibold text-texto">{email}</strong>)
        </>
      )}{" "}
      y tus automatizaciones siguen como antes.
    </>
  );
}
