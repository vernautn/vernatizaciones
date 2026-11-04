"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { History, House, LayoutGrid, LogOut, Plug, Zap, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { acciones, cantidadActivas, useEstado } from "@/lib/datos";
import { cn } from "@/lib/cn";
import { MARCA } from "@/lib/marca";

const items: { href: string; nombre: string; Icono: LucideIcon; contador?: boolean }[] = [
  { href: "/inicio", nombre: "Inicio", Icono: House },
  { href: "/automatizaciones", nombre: "Automatizaciones", Icono: LayoutGrid },
  { href: "/activas", nombre: "Activas", Icono: Zap, contador: true },
  { href: "/conexiones", nombre: "Conexiones", Icono: Plug },
  { href: "/historial", nombre: "Historial", Icono: History },
];

export function BarraLateral() {
  const estado = useEstado();
  const pathname = usePathname();
  const router = useRouter();
  const [saliendo, setSaliendo] = useState(false);
  const activas = cantidadActivas(estado);

  async function salir() {
    setSaliendo(true);
    await acciones.salir();
    router.replace("/ingresar");
  }

  const botonSalir = (
    <button
      type="button"
      onClick={salir}
      disabled={saliendo}
      className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-sm font-medium text-texto-2 hover:bg-fondo hover:text-texto disabled:opacity-60"
    >
      <LogOut aria-hidden className="size-4" />
      Salir
    </button>
  );

  return (
    <aside className="border-b border-borde bg-tarjeta lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-4 pt-3 lg:px-5 lg:pt-6">
        <Link
          href="/inicio"
          className="inline-flex min-h-11 items-center rounded-control"
          aria-label={`${MARCA}, ir al inicio`}
        >
          <Logo />
        </Link>
        <div className="flex min-w-0 items-center gap-1 lg:hidden">
          <span className="truncate text-sm font-semibold">{estado.empresa?.nombre}</span>
          {botonSalir}
        </div>
      </div>

      <nav aria-label="Principal" className="sin-barra mt-2 overflow-x-auto px-2 pb-2 lg:mt-8 lg:flex-1 lg:px-3">
        <ul className="flex gap-1 lg:flex-col">
          {items.map(({ href, nombre, Icono, contador }) => {
            const actual = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={actual ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 whitespace-nowrap rounded-control px-3 text-sm font-semibold transition-colors",
                    actual
                      ? "bg-marca-suave text-marca"
                      : "text-texto-2 hover:bg-fondo hover:text-texto",
                  )}
                >
                  <Icono aria-hidden className="size-5" strokeWidth={1.75} />
                  {nombre}
                  {contador && activas > 0 && (
                    <span
                      className={cn(
                        "ml-auto min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold",
                        actual ? "bg-marca text-white" : "bg-fondo text-texto",
                      )}
                    >
                      {activas}
                      <span className="sr-only"> en funcionamiento</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="hidden border-t border-borde p-4 lg:block">
        <p className="px-1 text-xs font-medium uppercase tracking-wide text-texto-2">Empresa</p>
        <p className="mt-1 truncate px-1 font-titulo text-base font-semibold">
          {estado.empresa?.nombre}
        </p>
        <p className="truncate px-1 text-sm text-texto-2">{estado.usuario?.email}</p>
        <div className="mt-2">{botonSalir}</div>
      </div>
    </aside>
  );
}
