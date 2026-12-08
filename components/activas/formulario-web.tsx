"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Boton } from "@/components/ui/boton";

/** La dirección de la web para los links públicos (formulario, página de reservas). */
export function urlPublica(ruta: string) {
  const base =
    process.env.NEXT_PUBLIC_URL_APP ??
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${ruta}`;
}

const urlFormulario = (token: string) => urlPublica(`/api/formularios/${token}`);

// «sitio_web» es una trampa para robots: queda oculto y vacío (ver app/api/formularios).
// Los campos ocultos de la campaña los completa el script con los utm_ de la URL
// (los de un anuncio) y el sitio del que llegó la persona.
function snippet(url: string) {
  return `<form action="${url}" method="POST">
  <label>Nombre <input name="nombre" required maxlength="120"></label>
  <label>Email <input name="email" type="email" required></label>
  <label>Teléfono <input name="telefono" type="tel" maxlength="40"></label>
  <label>Mensaje <textarea name="mensaje" maxlength="3000"></textarea></label>
  <label>¿Quién te recomendó? <input name="recomendado_por" maxlength="120"></label>
  <input name="sitio_web" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
  <input type="hidden" name="utm_source"><input type="hidden" name="utm_medium">
  <input type="hidden" name="utm_campaign"><input type="hidden" name="referencia">
  <script>(function(f){var p=new URLSearchParams(location.search);["utm_source","utm_medium","utm_campaign"].forEach(function(k){f[k].value=p.get(k)||""});f.referencia.value=document.referrer})(document.currentScript.parentNode)</script>
  <button type="submit">Enviar</button>
</form>`;
}

export function BotonCopiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <Boton
      variante="secundario"
      onClick={copiar}
      icono={copiado ? <Check aria-hidden className="size-4 text-marca" /> : <Copy aria-hidden className="size-4" />}
    >
      <span aria-live="polite">{copiado ? "Copiado" : etiqueta}</span>
    </Boton>
  );
}

/** Link y código del formulario para pegar en la web del cliente. */
export function FormularioWeb({ token, pendiente }: { token: string; pendiente: boolean }) {
  const url = urlFormulario(token);
  const codigo = snippet(url);
  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <p className="font-semibold">Opción 1: si tu web ya tiene un formulario</p>
        <p className="text-texto-2">
          Pasale este link a quien maneja tu web para que el formulario mande los datos acá. Los
          campos tienen que llamarse <code className="rounded bg-fondo px-1">nombre</code>,{" "}
          <code className="rounded bg-fondo px-1">email</code>,{" "}
          <code className="rounded bg-fondo px-1">telefono</code> y{" "}
          <code className="rounded bg-fondo px-1">mensaje</code> (nombre y email son obligatorios). Si querés
          saber quién te recomendó, sumá <code className="rounded bg-fondo px-1">recomendado_por</code>, y para
          saber de qué anuncio vino, <code className="rounded bg-fondo px-1">utm_source</code>,{" "}
          <code className="rounded bg-fondo px-1">utm_medium</code> y{" "}
          <code className="rounded bg-fondo px-1">utm_campaign</code> (van a la columna «Campaña»). Al enviarlo, la
          persona ve una página de «¡Gracias por escribir!».
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="block min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-control border border-borde bg-fondo px-3 py-2.5 text-xs">
            {url}
          </code>
          <BotonCopiar texto={url} etiqueta="Copiar link" />
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-semibold">Opción 2: pegá este formulario listo</p>
        <p className="text-texto-2">
          Copiá el código y pegalo en la página de contacto de tu web. Si tus anuncios llevan a esa página con{" "}
          <code className="rounded bg-fondo px-1">utm_</code> en el link, en la columna «Campaña» de tu planilla vas a ver de
          cuál vino cada contacto.
        </p>
        <pre className="max-h-56 overflow-auto rounded-control border border-borde bg-fondo p-3 text-xs leading-relaxed">
          <code>{codigo}</code>
        </pre>
        <BotonCopiar texto={codigo} etiqueta="Copiar código" />
      </div>
      {pendiente && (
        <p className="text-texto-2">
          Este link todavía no recibe datos: va a funcionar cuando conectemos el motor de
          automatizaciones.
        </p>
      )}
    </div>
  );
}
