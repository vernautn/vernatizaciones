import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/cn";
import { MARCA } from "@/lib/marca";

/*
  Estructura común de Privacidad y Términos: el encabezado con el logo, el
  título con la fecha de actualización y el texto con estilos de lectura.
*/

/** Quién presta el servicio (lo dicen las dos páginas). */
export const TITULAR = {
  nombre: "Bruno Ezequiel Verna",
  lugar: "Bahía Blanca, provincia de Buenos Aires, Argentina",
  mail: "brunovernautn@gmail.com",
};

export function PaginaLegal({
  titulo,
  actualizada,
  children,
}: {
  titulo: string;
  /** Fecha de la última actualización, en palabras. */
  actualizada: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="Página de inicio" className="rounded-control">
          <Logo />
        </Link>
        <Link href="/ingresar" className="rounded-control px-3 py-2 text-sm font-semibold hover:text-marca">
          Ingresar
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{titulo}</h1>
        <p className="mt-3 text-sm text-texto-2">Última actualización: {actualizada}.</p>
        <div className="mt-10 space-y-5 leading-relaxed text-texto-2 [&_a]:font-semibold [&_a]:text-marca [&_a]:underline [&_a]:underline-offset-2 [&_strong]:font-semibold [&_strong]:text-texto">
          {children}
        </div>
      </main>
      <footer className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 border-t border-borde px-4 py-8 text-sm sm:px-6">
        <Link href="/privacidad" className="font-semibold hover:text-marca">
          Privacidad
        </Link>
        <Link href="/terminos" className="font-semibold hover:text-marca">
          Términos
        </Link>
        <a href={`mailto:${TITULAR.mail}`} className="font-semibold hover:text-marca">
          {TITULAR.mail}
        </a>
        <p className="w-full text-texto-2">
          {MARCA} es un servicio de {TITULAR.nombre}.
        </p>
      </footer>
    </div>
  );
}

export function Apartado({ titulo, children, className }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-4 pt-6", className)}>
      <h2 className="text-2xl font-semibold text-texto">{titulo}</h2>
      {children}
    </section>
  );
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-6 marker:text-marca">{children}</ul>;
}
