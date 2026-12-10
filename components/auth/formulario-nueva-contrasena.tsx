"use client";

import { useId, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import { Tarjeta } from "@/components/ui/tarjeta";
import { acciones, useEstado } from "@/lib/datos";

/**
 * Se llega con el link de «¿Olvidaste tu contraseña?»: el link ya dejó la
 * sesión abierta, acá solo se elige la contraseña nueva.
 */
export function FormularioNuevaContrasena() {
  const estado = useEstado();
  const router = useRouter();
  const [contrasena, setContrasena] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);
  const idContrasena = useId();
  const ayuda = "Al menos 8 caracteres.";

  // Next mantiene viva la pantalla al navegar: al salir la dejamos limpia.
  useLayoutEffect(
    () => () => {
      setContrasena("");
      setError(null);
      setErrorCampo(undefined);
      setEnviando(false);
    },
    [],
  );

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorCampo(undefined);
    if (contrasena.length < 8) {
      setErrorCampo("Usá al menos 8 caracteres.");
      return;
    }
    setEnviando(true);
    const r = await acciones.cambiarContrasena(contrasena);
    if (!r.ok) {
      setError(r.error);
      setEnviando(false);
      return;
    }
    router.replace("/inicio");
  }

  return (
    <Tarjeta className="w-full max-w-md p-6 sm:p-8">
      <h1 className="text-xl font-semibold">Elegí tu contraseña nueva</h1>
      <p className="mt-1 text-sm text-texto-2">
        {estado.usuario
          ? `Para la cuenta ${estado.usuario.email}. Después entrás directo.`
          : "Después entrás directo."}
      </p>

      <form onSubmit={enviar} className="mt-6 space-y-4" noValidate>
        <Campo id={idContrasena} etiqueta="Contraseña nueva" ayuda={ayuda} error={errorCampo}>
          <div className="relative">
            <Entrada
              id={idContrasena}
              type={ver ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              aria-invalid={errorCampo ? true : undefined}
              aria-describedby={describirCampo(idContrasena, ayuda, errorCampo)}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              aria-pressed={ver}
              className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-control text-texto-2 hover:text-texto"
            >
              {ver ? (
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
          Guardar contraseña
        </Boton>
      </form>
    </Tarjeta>
  );
}
