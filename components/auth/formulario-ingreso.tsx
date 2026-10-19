"use client";

import { useEffect, useId, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import { Tarjeta } from "@/components/ui/tarjeta";
import { acciones, useEstado } from "@/lib/datos";
import { cn } from "@/lib/cn";

type Modo = "ingresar" | "registrarse";

export function FormularioIngreso() {
  const estado = useEstado();
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("ingresar");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [verContrasena, setVerContrasena] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorContrasena, setErrorContrasena] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);
  const idEmail = useId();
  const idContrasena = useId();

  // Next mantiene viva la pantalla al navegar: al salir de acá la dejamos limpia
  // para que, si vuelve después de cerrar sesión, no aparezca cargando.
  useLayoutEffect(
    () => () => {
      setEnviando(false);
      setContrasena("");
      setError(null);
    },
    [],
  );

  // Si ya hay sesión, no tiene sentido quedarse acá.
  useEffect(() => {
    if (estado.cargado && estado.usuario && !enviando) router.replace("/");
  }, [estado.cargado, estado.usuario, enviando, router]);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError(null);
    setErrorContrasena(undefined);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorContrasena(undefined);
    if (modo === "registrarse" && contrasena.length < 8) {
      setErrorContrasena("Usá al menos 8 caracteres.");
      return;
    }
    setEnviando(true);
    const r =
      modo === "ingresar"
        ? await acciones.ingresar(email, contrasena)
        : await acciones.registrarse(email, contrasena);
    if (!r.ok) {
      setError(r.error);
      setEnviando(false);
      return;
    }
    router.replace(modo === "ingresar" ? "/inicio" : "/onboarding");
  }

  const ayudaContrasena = modo === "registrarse" ? "Al menos 8 caracteres." : undefined;

  return (
    <Tarjeta className="w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-semibold lg:sr-only">
        Las tareas repetitivas de tu empresa, en piloto automático.
      </h1>
      <div
        className="mt-6 grid grid-cols-2 gap-1 rounded-control bg-fondo p-1 lg:mt-0"
        role="group"
        aria-label="Elegí una opción"
      >
        {(
          [
            ["ingresar", "Ingresar"],
            ["registrarse", "Crear cuenta"],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={modo === valor}
            onClick={() => cambiarModo(valor)}
            className={cn(
              "min-h-11 rounded-[8px] text-sm font-semibold transition-colors",
              modo === valor
                ? "bg-tarjeta text-texto shadow-sm"
                : "text-texto-2 hover:text-texto",
            )}
          >
            {texto}
          </button>
        ))}
      </div>

      <h2 className="mt-6 text-xl font-semibold">
        {modo === "ingresar" ? "Qué bueno verte de nuevo" : "Creá tu cuenta gratis"}
      </h2>
      <p className="mt-1 text-sm text-texto-2">
        {modo === "ingresar"
          ? "Ingresá con tu mail y tu contraseña."
          : "En dos minutos dejás lista tu primera automatización."}
      </p>

      <form onSubmit={enviar} className="mt-6 space-y-4" noValidate>
        <Campo id={idEmail} etiqueta="Mail">
          <Entrada
            id={idEmail}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vos@tuempresa.com"
          />
        </Campo>
        <Campo
          id={idContrasena}
          etiqueta="Contraseña"
          ayuda={ayudaContrasena}
          error={errorContrasena}
        >
          <div className="relative">
            <Entrada
              id={idContrasena}
              type={verContrasena ? "text" : "password"}
              autoComplete={modo === "ingresar" ? "current-password" : "new-password"}
              required
              minLength={modo === "registrarse" ? 8 : undefined}
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              aria-invalid={errorContrasena ? true : undefined}
              aria-describedby={describirCampo(idContrasena, ayudaContrasena, errorContrasena)}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setVerContrasena((v) => !v)}
              aria-pressed={verContrasena}
              className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-control text-texto-2 hover:text-texto"
            >
              {verContrasena ? (
                <EyeOff aria-hidden className="size-5" />
              ) : (
                <Eye aria-hidden className="size-5" />
              )}
              <span className="sr-only">Mostrar contraseña</span>
            </button>
          </div>
        </Campo>

        {error && (
          <Mensaje tono="error" role="alert">
            {error}
          </Mensaje>
        )}

        <Boton type="submit" cargando={enviando} className="w-full">
          {modo === "ingresar" ? "Ingresar" : "Crear cuenta"}
        </Boton>
      </form>

      <p className="mt-6 rounded-control bg-fondo px-3 py-2 text-xs text-texto-2">
        Versión de demostración: los datos se guardan solo en este navegador y cualquier
        contraseña sirve.
      </p>
    </Tarjeta>
  );
}
