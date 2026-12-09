import type { Metadata } from "next";
import { Apartado, Lista, PaginaLegal, TITULAR } from "@/components/legal/pagina-legal";
import { MARCA } from "@/lib/marca";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: `Qué datos usa ${MARCA}, para qué, con quién los comparte y cómo ejercer tus derechos.`,
  alternates: { canonical: "/privacidad" },
};

/*
  Tiene que decir la verdad sobre lo que hace la app: si cambia qué se guarda,
  con quién se comparte o qué permisos se piden, actualizar este texto (y la
  fecha). La cláusula de «Uso limitado» la exige Google para verificar la app.
*/
export default function PaginaPrivacidad() {
  const mail = <a href={`mailto:${TITULAR.mail}`}>{TITULAR.mail}</a>;
  return (
    <PaginaLegal titulo="Política de privacidad" actualizada="9 de diciembre de 2026">
      <p>
        {MARCA} es una plataforma para que las empresas activen automatizaciones sobre sus propias cuentas (Google,
        Mercado Pago, Mercado Libre, WhatsApp, Instagram y Facebook). Esta política explica qué datos usamos, para qué y
        qué derechos tenés.
      </p>

      <Apartado titulo="Quién es el responsable">
        <p>
          El responsable de los datos de las cuentas de {MARCA} es <strong>{TITULAR.nombre}</strong>, con domicilio en{" "}
          {TITULAR.lugar}. Para cualquier consulta sobre tus datos, escribinos a {mail}.
        </p>
        <p>
          Los datos de los clientes de cada empresa (por ejemplo, los que llegan por su formulario, su página de
          reservas o sus planillas) son de esa empresa, que es la responsable de ellos. Nosotros los usamos solo por
          cuenta de ella y para hacer lo que ella configuró.
        </p>
      </Apartado>

      <Apartado titulo="Qué datos usamos">
        <Lista>
          <li>
            <strong>Tu cuenta:</strong> tu mail, tu contraseña (guardada de forma cifrada) y los datos de tu empresa que
            cargás al empezar (nombre, rubro y herramientas que usa).
          </li>
          <li>
            <strong>Las cuentas que conectás:</strong> el mail o usuario de cada cuenta, los permisos que nos diste y los
            accesos que nos entrega cada servicio, que se guardan cifrados.
          </li>
          <li>
            <strong>La configuración de tus automatizaciones:</strong> links de tus planillas, mails, horarios y textos.
          </li>
          <li>
            <strong>El Historial:</strong> un resumen de lo que hizo cada automatización (por ejemplo, «Turno reservado:
            Ana López, jueves a las 10:30»).
          </li>
          <li>
            <strong>Lo necesario para no repetir:</strong> los identificadores de los mails, pagos y mensajes que ya se
            procesaron, para no cargarlos dos veces.
          </li>
          <li>
            <strong>Mensajes de WhatsApp, Instagram y Facebook:</strong> si activás las respuestas automáticas, guardamos
            los mensajes de esas conversaciones para que la respuesta tenga en cuenta lo que se venía hablando, para
            mostrártelos en Mensajes y para avisarte cuando hace falta una persona.
          </li>
          <li>
            <strong>Lo que nos pedís:</strong> lo que escribís en «Contanos qué querés automatizar» se usa para
            recomendarte automatizaciones y no se guarda. Lo que mandás en «Pedí una automatización» sí se guarda: lo
            leemos para decidir qué sumar y te contestamos ahí.
          </li>
          <li>
            <strong>Quién no quiere recibir más mails:</strong> los mails promocionales que mandan tus automatizaciones
            llevan un link para darse de baja. Guardamos quién se dio de baja para no volver a escribirle.
          </li>
          <li>
            <strong>Datos de tus clientes:</strong> lo que tus automatizaciones leen de tus planillas, tus mails o tus
            cobros (nombres, mails, teléfonos, compras, turnos) se procesa para hacer cada tarea y queda en tus planillas.
            No armamos bases propias con esos datos.
          </li>
        </Lista>
        <p>
          Usamos solo las cookies necesarias para mantener tu sesión abierta. No usamos cookies de publicidad ni de
          seguimiento.
        </p>
      </Apartado>

      <Apartado titulo="Para qué los usamos">
        <p>
          Para prestarte el servicio: ejecutar las automatizaciones que activás, mostrarte el Historial, avisarte cuando
          algo falla o una cuenta se desconecta y responder tus consultas. No vendemos tus datos ni los usamos para
          publicidad.
        </p>
      </Apartado>

      <Apartado titulo="Datos de Google">
        <p>
          Cada automatización pide solo los permisos de Google que usa, y en Conexiones te contamos para qué. Por
          ejemplo: ver o editar las planillas que configurás, mandar mails en tu nombre, leer los mails de tus proveedores
          para encontrar facturas, guardar archivos en una carpeta que creamos en tu Drive y agendar turnos en tu
          calendario.
        </p>
        <p>
          El uso y la transferencia a cualquier otra aplicación de la información recibida de las API de Google se
          ajustan a la{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer">
            Política de Datos del Usuario de los Servicios de las API de Google
          </a>
          , incluidos los requisitos de Uso Limitado. En particular:
        </p>
        <Lista>
          <li>Usamos esos datos solo para las funciones que activaste y que ves en la aplicación.</li>
          <li>No los transferimos a terceros, salvo para prestarte esas funciones, por seguridad o si la ley lo exige.</li>
          <li>No los usamos para publicidad ni para entrenar modelos de inteligencia artificial generales.</li>
          <li>
            Ninguna persona los lee, salvo que nos des permiso, que haga falta por seguridad o para cumplir la ley, o
            cuando se trata de datos agregados y anónimos.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="Con quién los compartimos">
        <p>Para funcionar usamos estos servicios, que procesan datos por nuestra cuenta o por la tuya:</p>
        <Lista>
          <li>
            <strong>Supabase:</strong> la base de datos y el inicio de sesión. Sus servidores están en San Pablo, Brasil.
          </li>
          <li>
            <strong>Google:</strong> las API de Sheets, Gmail, Drive y Calendar con tu cuenta, y la API de Gemini para las
            funciones con inteligencia artificial (leer facturas, resumir ventas, proponer respuestas, recomendarte
            automatizaciones).
          </li>
          <li>
            <strong>Mercado Pago</strong>, <strong>Mercado Libre</strong> y <strong>Meta</strong> (WhatsApp, Instagram y
            Facebook), solo si conectás esas cuentas.
          </li>
          <li>
            <strong>DolarApi</strong> (dolarapi.com), solo si activás «Precios al día con el dólar»: le pedimos la
            cotización del día, sin mandarle datos tuyos.
          </li>
          <li>
            <strong>Railway:</strong> los servidores donde corren la web y el motor de automatizaciones, en Estados
            Unidos.
          </li>
          <li>
            <strong>Resend:</strong> manda los mails de tu cuenta (confirmarla y cambiar la contraseña). Recibe tu mail
            y el texto de esos mensajes.
          </li>
        </Lista>
        <p>
          <strong>Sobre Gemini, mientras {MARCA} está en etapa de prueba:</strong> hoy usamos el plan gratuito de la API
          de Gemini. En ese plan, Google puede usar lo que se le manda para mejorar sus productos, y algunas personas de
          Google pueden revisarlo. Por eso, mientras tanto, te pedimos que no actives las automatizaciones con
          inteligencia artificial con datos sensibles. Antes de abrir {MARCA} a clientes vamos a pasar al plan pago, en
          el que Google no usa esos datos para mejorar sus productos, y vamos a actualizar esta política.
        </p>
        <p>
          Algunos de estos servicios guardan datos fuera de Argentina (en Brasil y en Estados Unidos). Los elegimos porque
          ofrecen medidas de seguridad adecuadas. No compartimos tus datos con nadie más, salvo que la ley nos obligue.
        </p>
      </Apartado>

      <Apartado titulo="Cuánto tiempo los guardamos">
        <p>
          Mientras tu cuenta esté activa. Si desconectás una cuenta en Conexiones, borramos sus accesos en el momento. Si
          querés que borremos tu cuenta y sus datos, escribinos a {mail} y lo hacemos dentro de los 30 días, salvo lo que
          la ley nos obligue a conservar.
        </p>
      </Apartado>

      <Apartado titulo="Cómo los cuidamos">
        <p>
          La conexión con la web es cifrada, los accesos a tus cuentas se guardan cifrados y cada empresa ve solo sus
          propios datos. Ninguna medida es infalible: si nos enteramos de un problema que afecte tus datos, te avisamos.
        </p>
      </Apartado>

      <Apartado titulo="Tus derechos">
        <p>
          Podés pedirnos acceder a tus datos, corregirlos, actualizarlos o borrarlos escribiendo a {mail}. Te respondemos
          dentro de los plazos de la Ley 25.326 de Protección de los Datos Personales.
        </p>
        <p>
          El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma
          gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme
          lo establecido en el artículo 14, inciso 3 de la Ley Nº 25.326.
        </p>
        <p>
          La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley Nº 25.326, tiene
          la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos
          por incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
      </Apartado>

      <Apartado titulo="Cambios en esta política">
        <p>
          Si cambiamos algo importante, te avisamos por mail o en la aplicación antes de que empiece a regir. La fecha de
          arriba dice cuándo se actualizó por última vez.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
