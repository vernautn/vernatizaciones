"use client";

import { Suspense, useEffect, useId, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada, describirCampo } from "@/components/ui/campo";
import { Mensaje } from "@/components/ui/mensaje";
import { Tarjeta } from "@/components/ui/tarjeta";
import { acciones, useEstado } from "@/lib/datos";
import { cn } from "@/lib/cn";

type Modo = "ingresar" | "registrarse" | "recuperar";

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
  const [aviso, setAviso] = useState<string | null>(null);
  const idEmail = useId();
  const idContrasena = useId();

  // Next mantiene viva la pantalla al navegar: al salir de acá la dejamos limpia
  // para que, si vuelve después de cerrar sesión, no aparezca cargando.
  useLayoutEffect(
    () => () => {
      setEnviando(false);
      setContrasena("");
      setError(null);
      setAviso(null);
    },
    [],
  );

  // Si ya hay sesión, no tiene sentido quedarse acá (el panel manda al onboarding si falta la empresa).
  useEffect(() => {
    if (estado.cargado && estado.usuario && !enviando) router.replace("/inicio");
  }, [estado.cargado, estado.usuario, enviando, router]);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError(null);
    setAviso(null);
    setErrorContrasena(undefined);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    setErrorContrasena(undefined);
    if (modo === "recuperar") {
      setEnviando(true);
      const r = await acciones.recuperarContrasena(email);
      setEnviando(false);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setAviso(
        `Si hay una cuenta con ${email.trim()}, te mandamos un mail con un link para elegir una contraseña nueva. Abrilo en este mismo navegador.`,
      );
      setModo("ingresar");
      return;
    }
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
    if ("requiereConfirmacion" in r && r.requiereConfirmacion) {
      // La cuenta existe pero hay que confirmar el mail antes de entrar.
      setAviso(
        `Te mandamos un mail a ${email.trim()}. Abrí el link que dice «Confirmar» y vas a entrar directo.`,
      );
      setModo("ingresar");
      setContrasena("");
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
            aria-pressed={modo === valor || (modo === "recuperar" && valor === "ingresar")}
            onClick={() => cambiarModo(valor)}
            className={cn(
              "min-h-11 rounded-[8px] text-sm font-semibold transition-colors",
              modo === valor || (modo === "recuperar" && valor === "ingresar")
                ? "bg-tarjeta text-texto shadow-sm"
                : "text-texto-2 hover:text-texto",
            )}
          >
            {texto}
          </button>
        ))}
      </div>

      <h2 className="mt-6 text-xl font-semibold">
        {modo === "ingresar"
          ? "Qué bueno verte de nuevo"
          : modo === "recuperar"
            ? "Recuperá tu contraseña"
            : "Creá tu cuenta gratis"}
      </h2>
      <p className="mt-1 text-sm text-texto-2">
        {modo === "ingresar"
          ? "Ingresá con tu mail y tu contraseña."
          : modo === "recuperar"
            ? "Escribí el mail de tu cuenta y te mandamos un link para elegir una nueva."
            : "En dos minutos dejás lista tu primera automatización."}
      </p>

      <Suspense fallback={null}>
        <ErrorConfirmacion />
        <ModoDelLink fijar={setModo} />
      </Suspense>

      {aviso && (
        <Mensaje tono="exito" role="status" titulo="Revisá tu mail" className="mt-6">
          {aviso} Si no lo ves, fijate en el correo no deseado.
        </Mensaje>
      )}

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
        {modo !== "recuperar" && (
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
        )}

        {modo === "ingresar" && (
          <button
            type="button"
            onClick={() => cambiarModo("recuperar")}
            className="text-sm font-semibold text-marca underline underline-offset-2"
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}

        {error && (
          <Mensaje tono="error" role="alert">
            {error}
          </Mensaje>
        )}

        <Boton type="submit" cargando={enviando} className="w-full">
          {modo === "ingresar"
            ? "Ingresar"
            : modo === "recuperar"
              ? "Mandarme el link"
              : "Crear cuenta"}
        </Boton>
        {modo === "recuperar" && (
          <button
            type="button"
            onClick={() => cambiarModo("ingresar")}
            className="w-full text-center text-sm font-semibold text-texto-2 hover:text-texto"
          >
            Volver a ingresar
          </button>
        )}
        {modo === "registrarse" && (
          <p className="text-center text-xs text-texto-2">
            Al crear tu cuenta aceptás los{" "}
            <Link
              href="/terminos"
              className="font-semibold text-marca underline underline-offset-2"
            >
              Términos
            </Link>{" "}
            y la{" "}
            <Link
              href="/privacidad"
              className="font-semibold text-marca underline underline-offset-2"
            >
              Política de privacidad
            </Link>
            .
          </p>
        )}
      </form>

      {estado.modoDemo && (
        <p className="mt-6 rounded-control bg-fondo px-3 py-2 text-xs text-texto-2">
          Versión de demostración: los datos se guardan solo en este navegador y cualquier
          contraseña sirve.
        </p>
      )}
    </Tarjeta>
  );
}

/** «Crear mi cuenta» de la página de inicio llega con ?crear: abre directo en «Crear cuenta». */
function ModoDelLink({ fijar }: { fijar: (modo: Modo) => void }) {
  const crear = useSearchParams().has("crear");
  useEffect(() => {
    if (crear) fijar("registrarse");
  }, [crear, fijar]);
  return null;
}

/** Si el link de confirmación vino vencido o roto, lo avisamos. */
function ErrorConfirmacion() {
  const params = useSearchParams();
  if (params.get("error") === "recuperacion") {
    return (
      <Mensaje
        tono="error"
        role="alert"
        className="mt-6"
        titulo="El link para cambiar la contraseña no anduvo"
      >
        Venció, ya se usó o lo abriste en otro navegador. Tocá «¿Olvidaste tu contraseña?» y abrí el
        mail nuevo en este mismo navegador.
      </Mensaje>
    );
  }
  if (params.get("error") !== "confirmacion") return null;
  return (
    <Mensaje tono="error" role="alert" className="mt-6" titulo="No pudimos confirmar tu mail">
      El link venció o ya se usó. Ingresá con tu mail y contraseña; si no te deja, creá la cuenta de
      nuevo y usá el último mail que te llegue.
    </Mensaje>
  );
}
