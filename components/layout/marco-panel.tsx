"use client";

import { Fragment, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { tituloDe } from "@/lib/catalogo";
import { seEjecuta, useEstado } from "@/lib/datos";
import { AvisoCuentasVencidas } from "./aviso-cuentas-vencidas";
import { BarraLateral } from "./barra-lateral";
import { Cargando } from "./cargando";

/**
 * Layout de las pantallas internas: exige sesión y empresa creada.
 * Sin sesión lleva a /ingresar; sin empresa, al onboarding.
 *
 * Las pantallas se renderizan siempre (ocultas mientras se cargan los datos)
 * para que Next pueda prerenderizarlas y validar la navegación instantánea.
 * Cuando llegan los datos se vuelven a montar, así arrancan con su estado real.
 */
export function MarcoPanel({ children }: { children: ReactNode }) {
  const estado = useEstado();
  const router = useRouter();
  const listo = Boolean(estado.cargado && estado.usuario && estado.empresa);
  // Las que la empresa activó pero el motor todavía no ejecuta (llegan en la etapa 4).
  const pendientes = estado.activas.filter((a) => !seEjecuta(a.tipo)).map((a) => tituloDe(a.tipo));

  useEffect(() => {
    if (!estado.cargado) return;
    if (!estado.usuario) router.replace("/ingresar");
    else if (!estado.empresa) router.replace("/onboarding");
  }, [estado.cargado, estado.usuario, estado.empresa, router]);

  return (
    <>
      {!listo && <Cargando />}
      <div hidden={!listo} className="min-h-dvh lg:flex">
        <a
          href="#contenido"
          className="sr-only z-50 rounded-control bg-marca px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Saltar al contenido
        </a>
        <BarraLateral />
        <main id="contenido" className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
          <div className="mx-auto max-w-6xl">
            {(estado.modoDemo || pendientes.length > 0) && (
              <p className="mb-6 flex items-start gap-2 rounded-control border border-alerta-borde bg-alerta-suave px-3 py-2 text-sm text-texto">
                <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-alerta" />
                {estado.modoDemo ? (
                  <span>
                    <strong className="font-semibold">Versión de demostración.</strong> Los datos son
                    de ejemplo y nada se ejecuta de verdad todavía.
                  </span>
                ) : pendientes.length === 1 ? (
                  <span>
                    <strong className="font-semibold">Todavía no se ejecuta: «{pendientes[0]}».</strong>{" "}
                    Queda guardada con tu configuración y empieza a funcionar en la próxima versión.
                  </span>
                ) : (
                  <span>
                    <strong className="font-semibold">
                      Todavía no se ejecutan: {pendientes.map((t) => `«${t}»`).join(", ")}.
                    </strong>{" "}
                    Quedan guardadas con tu configuración y empiezan a funcionar en la próxima versión.
                  </span>
                )}
              </p>
            )}
            <AvisoCuentasVencidas estado={estado} />
            <Fragment key={listo ? "listo" : "cargando"}>{children}</Fragment>
          </div>
        </main>
      </div>
    </>
  );
}
