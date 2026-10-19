import type { Metadata } from "next";
import { FormularioIngreso } from "@/components/auth/formulario-ingreso";
import { Logo } from "@/components/ui/logo";
import { CircleCheck } from "lucide-react";

export const metadata: Metadata = { title: "Ingresar" };

const puntos = [
  "Elegí automatizaciones listas para usar, sin programar.",
  "Probalas con datos de ejemplo antes de activarlas.",
  "Pausalas o cambiales la configuración cuando quieras.",
];

export default function PaginaIngresar() {
  return (
    <div className="flex min-h-dvh flex-col px-4 py-6 sm:px-6 lg:flex-row lg:items-stretch lg:gap-10 lg:p-10">
      <section className="flex flex-col justify-between gap-8 lg:w-1/2 lg:max-w-xl lg:py-6">
        <Logo />
        <div className="hidden lg:block">
          <h1 className="text-5xl font-semibold leading-[1.05]">
            Las tareas repetitivas de tu empresa, en piloto automático.
          </h1>
          <ul className="mt-8 space-y-4">
            {puntos.map((p) => (
              <li key={p} className="flex gap-3 text-lg text-texto-2">
                <CircleCheck aria-hidden className="mt-1 size-5 shrink-0 text-marca" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-sm text-texto-2 lg:block">
          Hecho para pymes y empresas que están creciendo.
        </p>
      </section>
      <section className="mt-8 flex flex-1 items-start justify-center lg:mt-0 lg:items-center">
        <FormularioIngreso />
      </section>
    </div>
  );
}
