"use client";

import { usePathname } from "next/navigation";
import { Plug } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { META_HABILITADO } from "@/lib/catalogo";
import type { EstadoApp } from "@/lib/datos";

/*
  Cuando Google, Mercado Pago o Mercado Libre dejan de darnos permiso (lo detecta el endpoint
  de ejecuciones con el error de n8n), o Meta rechaza el de WhatsApp, Instagram o
  Facebook (n8n lo avisa al anotar en el Historial), las automatizaciones que las usan fallan
  hasta que la empresa vuelva a conectar la cuenta. El aviso va arriba de todas
  las pantallas; en Conexiones lo dice la tarjeta de cada cuenta.
*/

const cuentas = [
  { clave: "google", nombre: "Google", ruta: "/api/google/conectar", meta: false },
  { clave: "mercadoPago", nombre: "Mercado Pago", ruta: "/api/mercadopago/conectar", meta: false },
  { clave: "mercadoLibre", nombre: "Mercado Libre", ruta: "/api/mercadolibre/conectar", meta: false },
  { clave: "instagram", nombre: "Instagram", ruta: "/api/instagram/conectar", meta: true },
  { clave: "messenger", nombre: "Facebook", ruta: "/api/messenger/conectar", meta: true },
  // WhatsApp no tiene inicio de sesión: se pega un token nuevo en Conexiones.
  { clave: "whatsapp", nombre: "WhatsApp", ruta: "/conexiones", meta: true },
] as const;

export function AvisoCuentasVencidas({ estado }: { estado: EstadoApp }) {
  const ruta = usePathname();
  if (ruta.startsWith("/conexiones")) return null;

  // Sin Meta habilitado no se pueden reconectar: no se avisa.
  const vencidas = cuentas.filter(
    ({ clave, meta }) => (META_HABILITADO || !meta) && estado[clave].conectada && estado[clave].vencidaEl,
  );
  if (vencidas.length === 0) return null;

  return (
    <div className="mb-6 space-y-3">
      {vencidas.map(({ clave, nombre, ruta: conectar, meta }) => (
        <Mensaje
          key={clave}
          tono="alerta"
          role="alert"
          titulo={`Tu cuenta de ${nombre} se desconectó`}
          acciones={
            // Va a un route handler que redirige afuera: hace falta navegación completa.
            <a href={conectar} className={clasesBoton("primario")}>
              <Plug aria-hidden className="size-4" />
              Volver a conectar
            </a>
          }
        >
          {meta ? `Meta dejó de darnos permiso para usar tu cuenta de ${nombre}` : `${nombre} dejó de darnos permiso para usarla`}{" "}
          (pasa si cambiaste la contraseña, si sacaste el acceso o si venció). Hasta que la vuelvas a conectar, las
          automatizaciones que la usan no pueden trabajar.{" "}
          {clave === "whatsapp"
            ? "En Conexiones, tocá «Cambiar datos» en WhatsApp y pegá un token nuevo."
            : "Conectá la misma cuenta y siguen como antes."}
        </Mensaje>
      ))}
    </div>
  );
}
