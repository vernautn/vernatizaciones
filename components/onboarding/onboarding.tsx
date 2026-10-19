"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Factory,
  Mail,
  MessageCircle,
  Plus,
  Shapes,
  Sheet,
  Store,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { Logo } from "@/components/ui/logo";
import { Mensaje } from "@/components/ui/mensaje";
import { Tarjeta } from "@/components/ui/tarjeta";
import { herramientasEmpresa, rubros } from "@/lib/catalogo";
import { acciones, useEstado, type HerramientaEmpresa, type Rubro } from "@/lib/datos";
import { cn } from "@/lib/cn";

const iconoRubro: Record<Rubro, LucideIcon> = {
  comercio: Store,
  servicios: Briefcase,
  gastronomia: UtensilsCrossed,
  industria: Factory,
  otro: Shapes,
};

const iconoHerramienta: Record<HerramientaEmpresa, LucideIcon> = {
  gmail: Mail,
  sheets: Sheet,
  whatsapp: MessageCircle,
  mercadopago: Wallet,
  otra: Plus,
};

const TOTAL = 3;

const opcion =
  "relative flex min-h-16 cursor-pointer items-center gap-3 rounded-tarjeta border border-borde bg-tarjeta p-4 transition-colors hover:border-texto-2/40 has-[:checked]:border-marca has-[:checked]:bg-marca-suave has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-marca";

export function Onboarding() {
  const estado = useEstado();
  const router = useRouter();
  const [paso, setPaso] = useState(1);
  const [nombre, setNombre] = useState("");
  const [rubro, setRubro] = useState<Rubro | null>(null);
  const [herramientas, setHerramientas] = useState<HerramientaEmpresa[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const idNombre = useId();
  const primerPaso = useRef(true);

  useEffect(() => {
    if (!estado.cargado) return;
    if (!estado.usuario) router.replace("/ingresar");
    else if (estado.empresa && !guardando) router.replace("/inicio");
  }, [estado.cargado, estado.usuario, estado.empresa, guardando, router]);

  // Al cambiar de paso, llevamos el foco al título para lectores de pantalla.
  useEffect(() => {
    if (primerPaso.current) {
      primerPaso.current = false;
      return;
    }
    tituloRef.current?.focus();
  }, [paso]);

  if (!estado.cargado || !estado.usuario || (estado.empresa && !guardando)) {
    return <Cargando />;
  }

  function siguiente(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (paso === 1 && nombre.trim().length < 2) {
      setError("Escribí el nombre de tu empresa.");
      return;
    }
    if (paso === 2 && !rubro) {
      setError("Elegí una opción para seguir.");
      return;
    }
    if (paso < TOTAL) {
      setPaso(paso + 1);
      return;
    }
    terminar();
  }

  async function terminar() {
    if (!rubro) return;
    setGuardando(true);
    const r = await acciones.crearEmpresa({ nombre: nombre.trim(), rubro, herramientas });
    if (!r.ok) {
      setError(r.error);
      setGuardando(false);
      return;
    }
    router.replace("/automatizaciones?bienvenida=1");
  }

  function alternarHerramienta(h: HerramientaEmpresa) {
    setHerramientas((actual) =>
      actual.includes(h) ? actual.filter((x) => x !== h) : [...actual, h],
    );
  }

  const titulos = [
    "¿Cómo se llama tu empresa?",
    `¿A qué se dedica ${nombre.trim() || "tu empresa"}?`,
    "¿Qué herramientas usan hoy?",
  ];
  const descripciones = [
    "Así la vas a ver en tu panel. Lo podés cambiar después.",
    "Con esto te recomendamos las automatizaciones que más le sirven a tu rubro.",
    "Elegí todas las que quieras. Si no usás ninguna, seguí igual.",
  ];

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <Logo />
      <div className="mt-10">
        <p className="text-sm font-semibold text-texto-2">
          Paso {paso} de {TOTAL}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2" aria-hidden>
          {Array.from({ length: TOTAL }, (_, i) => (
            <span
              key={i}
              className={cn("h-1.5 rounded-full", i < paso ? "bg-marca" : "bg-borde")}
            />
          ))}
        </div>
      </div>

      <Tarjeta className="mt-6 p-6 sm:p-8">
        <form onSubmit={siguiente} noValidate>
          <h1 ref={tituloRef} tabIndex={-1} className="text-2xl font-semibold sm:text-3xl">
            {titulos[paso - 1]}
          </h1>
          <p className="mt-2 text-texto-2">{descripciones[paso - 1]}</p>

          <div className="mt-6">
            {paso === 1 && (
              <Campo id={idNombre} etiqueta="Nombre de la empresa" error={error ?? undefined}>
                <Entrada
                  id={idNombre}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  autoComplete="organization"
                  placeholder="Por ejemplo, Panadería La Espiga"
                  autoFocus
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describirCampo(idNombre, undefined, error)}
                />
              </Campo>
            )}

            {paso === 2 && (
              <fieldset>
                <legend className="sr-only">Tipo de negocio</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {rubros.map((r) => {
                    const Icono = iconoRubro[r.id];
                    return (
                      <label key={r.id} className={opcion}>
                        <input
                          type="radio"
                          name="rubro"
                          value={r.id}
                          checked={rubro === r.id}
                          onChange={() => setRubro(r.id)}
                          className="sr-only"
                        />
                        <Icono aria-hidden className="size-6 shrink-0 text-marca" strokeWidth={1.75} />
                        <span>
                          <span className="block font-semibold">{r.nombre}</span>
                          <span className="block text-sm text-texto-2">{r.descripcion}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {paso === 3 && (
              <fieldset>
                <legend className="sr-only">Herramientas que usan</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {herramientasEmpresa.map((h) => {
                    const Icono = iconoHerramienta[h.id];
                    const marcada = herramientas.includes(h.id);
                    return (
                      <label key={h.id} className={opcion}>
                        <input
                          type="checkbox"
                          checked={marcada}
                          onChange={() => alternarHerramienta(h.id)}
                          className="sr-only"
                        />
                        <Icono aria-hidden className="size-6 shrink-0 text-marca" strokeWidth={1.75} />
                        <span className="flex-1 font-semibold">{h.nombre}</span>
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-6 items-center justify-center rounded-md border",
                            marcada ? "border-marca bg-marca text-white" : "border-borde bg-tarjeta",
                          )}
                        >
                          {marcada && <Check className="size-4" strokeWidth={2.5} />}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {error && paso > 1 && (
              <Mensaje tono="error" role="alert" className="mt-4">
                {error}
              </Mensaje>
            )}
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            {paso > 1 ? (
              <Boton
                variante="secundario"
                onClick={() => {
                  setError(null);
                  setPaso(paso - 1);
                }}
                icono={<ArrowLeft aria-hidden className="size-4" />}
              >
                Atrás
              </Boton>
            ) : (
              <span />
            )}
            <Boton type="submit" cargando={guardando}>
              {paso < TOTAL ? "Siguiente" : "Ver mis automatizaciones"}
              {!guardando && <ArrowRight aria-hidden className="size-4" />}
            </Boton>
          </div>
        </form>
      </Tarjeta>
    </div>
  );
}
