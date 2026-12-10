import type { Metadata } from "next";
import Link from "next/link";
import { Apartado, Lista, PaginaLegal, TITULAR } from "@/components/legal/pagina-legal";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: `Las condiciones para usar ${MARCA}: qué ofrecemos, qué te pedimos y qué pasa si algo falla.`,
  alternates: { canonical: "/terminos" },
};

export default function PaginaTerminos() {
  const mail = <a href={`mailto:${TITULAR.mail}`}>{TITULAR.mail}</a>;
  return (
    <PaginaLegal titulo="Términos y condiciones" actualizada="10 de diciembre de 2026">
      <p>
        Estos términos rigen el uso de {MARCA}. El servicio lo presta <strong>{TITULAR.nombre}</strong>, con domicilio
        en {TITULAR.lugar} (contacto: {mail}). Al crear tu cuenta, aceptás estos términos y la{" "}
        <Link href="/privacidad">Política de privacidad</Link>.
      </p>

      <Apartado titulo="Qué es el servicio">
        <p>
          {MARCA} te permite elegir automatizaciones de un catálogo, configurarlas con tus planillas y tus cuentas, y
          activarlas para que trabajen solas: cargar ventas y facturas, mandar avisos y recordatorios, tomar reservas,
          responder mensajes y preguntas, publicar en tus redes lo que aprobaste, entre otras. Cada automatización explica
          antes de activarla qué hace y qué permisos usa.
        </p>
      </Apartado>

      <Apartado titulo="Tu cuenta">
        <Lista>
          <li>Tenés que dar datos verdaderos y ser mayor de edad o representar a una empresa.</li>
          <li>Cuidá tu contraseña: lo que se haga con tu cuenta queda a tu cargo.</li>
          <li>
            Las cuentas que conectás (Google, Mercado Pago, Mercado Libre, WhatsApp, Instagram, Facebook) tienen que ser
            tuyas o de tu empresa. Podés desconectarlas cuando quieras.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="Lo que te pedimos">
        <Lista>
          <li>
            Que solo les escribas a personas con las que tenés una relación (clientes, proveedores, contactos que te
            dejaron sus datos) y que respetes cuando alguien te pide que no le escribas más.
          </li>
          <li>
            Que tengas permiso para usar los datos de tus clientes que cargás o procesás con las automatizaciones. Sobre
            esos datos, vos sos el responsable y nosotros los usamos solo para hacer lo que configuraste.
          </li>
          <li>
            Que cumplas las reglas de los servicios que conectás (Google, Mercado Pago, Mercado Libre y Meta, incluidas
            las políticas de WhatsApp Business).
          </li>
          <li>
            Que lo que publiques en tus redes con las publicaciones programadas sea tuyo o tengas permiso para usarlo
            (textos e imágenes). Lo que sale publicado es responsabilidad tuya.
          </li>
          <li>Que no uses el servicio para nada ilegal, engañoso o que pueda dañar a otros o al servicio.</li>
        </Lista>
        <p>Si no se cumplen, podemos pausar las automatizaciones o suspender la cuenta, y te lo avisamos.</p>
      </Apartado>

      <Apartado titulo="Inteligencia artificial">
        <p>
          Algunas automatizaciones usan inteligencia artificial para leer facturas, resumir ventas o proponer y mandar
          respuestas. Puede equivocarse: revisá lo importante. Las respuestas automáticas usan solo la información de tu
          negocio que cargás en su configuración y, cuando no saben qué contestar, te pasan la conversación.
        </p>
        <p>
          La inteligencia artificial de {MARCA} solo trabaja con texto y documentos de tu negocio: no genera, edita ni
          transforma imágenes de personas. Está prohibido usar {MARCA} (y los datos de Google o de otros servicios que
          conectás) para crear, difundir o guardar imágenes íntimas sin consentimiento, contenido sexual o cualquier
          contenido que viole la ley o las condiciones de Google; si lo detectamos, damos de baja la cuenta.
        </p>
        <p>
          Mientras {MARCA} está en etapa de prueba, usamos el plan gratuito de la inteligencia artificial de Google
          (Gemini). En ese plan, Google puede usar lo que se le manda para mejorar sus productos. Antes de abrir {MARCA} a
          clientes vamos a pasar al plan pago. Más detalles en la <Link href="/privacidad">Política de privacidad</Link>.
        </p>
      </Apartado>

      <Apartado titulo="Precio">
        <p>
          Crear la cuenta y usar {MARCA} es gratis. Más adelante va a haber también planes pagos, con más funciones o más
          uso. Cuando los sumemos, te avisamos con al menos 30 días de anticipación: vas a poder seguir con el plan
          gratis, y no te cobramos nada que no hayas aceptado.
        </p>
      </Apartado>

      <Apartado titulo="Disponibilidad y responsabilidad">
        <p>
          Trabajamos para que todo funcione siempre, pero puede haber interrupciones por mantenimiento, fallas o cambios en
          los servicios que conectás (Google, Mercado Pago, Mercado Libre, Meta), que no dependen de nosotros. Cuando una automatización
          falla, te lo contamos en el Historial.
        </p>
        <p>
          En la medida en que la ley lo permita, no respondemos por daños indirectos ni por decisiones que tomes en base a
          lo que hacen o informan las automatizaciones. Nada de lo que dicen estos términos limita los derechos que te da
          la ley de defensa del consumidor, si te corresponde.
        </p>
      </Apartado>

      <Apartado titulo="Tus datos y nuestro trabajo">
        <p>
          Tus datos y tus planillas son tuyos. La plataforma, su diseño y su código son de {TITULAR.nombre}; no los podés
          copiar ni revender.
        </p>
      </Apartado>

      <Apartado titulo="Dar de baja la cuenta">
        <p>
          Podés pausar o dejar de usar las automatizaciones cuando quieras y desconectar tus cuentas desde Conexiones. Para
          borrar tu cuenta, escribinos a {mail}.
        </p>
      </Apartado>

      <Apartado titulo="Cambios en estos términos">
        <p>
          Si cambiamos algo importante, te avisamos por mail o en la aplicación antes de que empiece a regir. Si no estás de
          acuerdo, podés dar de baja tu cuenta.
        </p>
      </Apartado>

      <Apartado titulo="Ley aplicable">
        <p>
          Estos términos se rigen por las leyes de la República Argentina. Ante cualquier conflicto, son competentes los
          tribunales ordinarios del Departamento Judicial de Bahía Blanca, provincia de Buenos Aires, salvo que la ley te dé
          derecho a reclamar ante los de tu domicilio.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
