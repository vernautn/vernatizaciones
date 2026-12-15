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
    <PaginaLegal titulo="Política de privacidad" actualizada="15 de diciembre de 2026">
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
            <strong>La configuración de tus automatizaciones:</strong> links de las planillas que elegís, mails, horarios y textos.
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
          Cuando conectás tu cuenta de Google en Conexiones, cada automatización pide solo los permisos que usa. Esto es
          lo que hacemos con cada uno:
        </p>
        <Lista>
          <li>
            <strong>Google Drive y Sheets (solo los archivos que elegís o que crea la app):</strong> podemos abrir
            únicamente las planillas que elegís con «Elegir en Google Drive» en una automatización (ventas, stock,
            cobros, turnos, contactos). Las leemos para armar resúmenes y avisos, y escribimos en ellas las filas que la
            automatización tiene que cargar (por ejemplo, una venta de Mercado Pago o un contacto de tu formulario).
            También guardamos los archivos que crea la app: la copia de seguridad de tus planillas y, con «Facturas
            recibidas a planilla», los PDF de las facturas en una carpeta propia. Google no nos deja ver tus otras
            planillas ni tus otros archivos.
          </li>
          <li>
            <strong>Gmail (enviar mails):</strong> mandamos desde tu cuenta los mails que configuraste: resúmenes y
            avisos para vos, y recordatorios, confirmaciones de turnos o novedades de pedidos para tus clientes. Con este
            permiso no leemos tu casilla.
          </li>
          <li>
            <strong>Gmail (leer mails), solo si activás «Facturas recibidas a planilla»:</strong> buscamos los mails con
            facturas adjuntas para leer sus datos y cargarlos en tu planilla. No leemos ni guardamos el resto de tus
            mails.
          </li>
          <li>
            <strong>Google Calendar (eventos):</strong> solo con «Reserva de turnos». Miramos qué horarios tenés
            ocupados en tu calendario principal y creamos, movemos o borramos el evento de cada turno que reservan tus
            clientes.
          </li>
        </Lista>
        <p>
          <strong>Qué guardamos:</strong> los accesos que entrega Google (cifrados, en nuestro motor de
          automatizaciones), tu mail de Google y los permisos que diste. El contenido de tus planillas, mails, eventos y
          archivos se procesa en el momento para hacer cada tarea y no lo guardamos, salvo el resumen que ves en el
          Historial y los identificadores de lo ya procesado (para no repetirlo).
        </p>
        <p>
          <strong>Con quién se comparte:</strong> solo con la API de Gemini de Google, cuando activás una automatización
          con inteligencia artificial (por ejemplo, leer una factura o resumir tus ventas), y únicamente lo que esa
          tarea necesita. No vendemos ni compartimos datos de Google con nadie más.
        </p>
        <p>
          <strong>Cómo se borran:</strong> si tocás «Desconectar» en Conexiones, borramos los accesos de Google y
          pausamos las automatizaciones que los usaban. También podés quitarnos el permiso desde{" "}
          <a href="https://myaccount.google.com/connections" rel="noopener noreferrer">
            tu cuenta de Google
          </a>
          . Si borrás tu cuenta de {MARCA}, borramos todo lo que guardamos de Google dentro de los 30 días.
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

      <Apartado titulo="Cómo protegemos tus datos">
        <p>Estas son las medidas que usamos para proteger tus datos, también los que nos da Google:</p>
        <Lista>
          <li>
            <strong>Conexión cifrada:</strong> la web y todas las llamadas a Google y a los demás servicios van por
            HTTPS (TLS).
          </li>
          <li>
            <strong>Accesos a tus cuentas cifrados:</strong> los accesos que entregan Google y los demás servicios se
            guardan cifrados en nuestro motor de automatizaciones, nunca en la base de datos de la web. Al conectar
            Facebook o Instagram, si tenés varias páginas, el acceso queda cifrado en tu navegador solo 10 minutos,
            mientras elegís cuál usar. El permiso que pide el selector de Google Drive queda solo en la memoria de tu navegador mientras
            elegís la planilla.
          </li>
          <li>
            <strong>El motor no está a la vista:</strong> el motor de automatizaciones no se puede abrir desde internet.
            La web y el motor se hablan por una red privada, con una clave secreta.
          </li>
          <li>
            <strong>Cada empresa ve solo lo suyo:</strong> la base de datos aplica reglas por empresa en cada consulta,
            y los cambios importantes los hace el servidor, comprobando siempre a qué empresa pertenece la persona. Las
            contraseñas se guardan cifradas (nadie puede leerlas, tampoco nosotros) y la base está cifrada en el disco
            por el proveedor (Supabase).
          </li>
          <li>
            <strong>Lo mínimo necesario:</strong> cada automatización pide solo los permisos que usa, abre solo las
            planillas que elegís y no guarda el contenido de tus planillas, mails ni eventos (ver «Datos de Google»).
          </li>
          <li>
            <strong>Links públicos firmados y con límites:</strong> los links que reciben tus clientes (reservar o
            cambiar un turno, ver un presupuesto, darse de baja) llevan una firma que no se puede adivinar, y las páginas
            públicas tienen límites de pedidos para evitar abusos.
          </li>
          <li>
            <strong>Acceso de personas:</strong> solo el responsable (ver arriba) puede entrar a los servidores, a la
            base de datos y al motor, y lo hace únicamente para mantener el servicio, resolver un problema que nos
            pediste o por seguridad.
          </li>
        </Lista>
        <p>
          Ninguna medida es infalible. Si nos enteramos de un problema de seguridad que afecte tus datos, lo resolvemos,
          te avisamos por mail lo antes posible con lo que pasó y lo que hicimos, y cumplimos lo que pide la ley.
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

      <section lang="en" className="space-y-4 pt-6">
        <h2 className="text-2xl font-semibold text-texto">Summary in English: Google user data</h2>
        <p>
          {MARCA} is a web platform where small businesses turn on automations that work with their own accounts. When a
          business connects its Google account, we access only the data needed for the automations it activates:
        </p>
        <Lista>
          <li>
            <strong>Google Drive and Sheets (drive.file, per-file access only):</strong> we can open only the
            spreadsheets the user selects with the Google Picker in an automation, and the files the app creates (a
            backup copy of those spreadsheets and, with the invoices automation, a folder with the invoice PDFs). We read
            the selected spreadsheets and write the rows the automation adds (for example, a sale or a new contact).
            We cannot access any other spreadsheet or file.
          </li>
          <li>
            <strong>Gmail (send):</strong> we send the emails the user configured (summaries and alerts to the business,
            reminders and confirmations to its customers). This permission does not read the mailbox.
          </li>
          <li>
            <strong>Gmail (read), only with the invoices automation:</strong> we find emails with invoice attachments
            and extract their data into the user&apos;s spreadsheet.
          </li>
          <li>
            <strong>Google Calendar:</strong> only with appointment booking; we check busy times and create, move or
            delete the appointment events.
          </li>
        </Lista>
        <p>
          We store only the OAuth tokens (encrypted), the Google email address and the granted scopes. Spreadsheet,
          email, calendar and file contents are processed to run each task and are not stored, except a short activity
          summary and the IDs of already-processed items. Data is shared only with Google&apos;s Gemini API when the
          user turns on an AI feature, and only what that task needs. Users can disconnect Google at any time in
          Connections (we delete the tokens) or revoke access in their Google Account; deleting the {MARCA} account
          deletes all stored Google data within 30 days.
        </p>
        <p>
          <strong>Data protection:</strong> all traffic uses HTTPS (TLS). OAuth tokens are stored encrypted in our
          automation engine, never in the web app database; the token used by the Google Picker stays
          only in the browser&apos;s memory while the user picks a file. The automation engine is not reachable from the
          internet and talks to the web app over a private network with a shared secret. The database enforces
          per-business access rules, sensitive changes are made server-side after checking the user&apos;s business,
          passwords are hashed and the database is encrypted at rest by our provider (Supabase). Each automation
          requests only the scopes it uses and opens only the files the user picked. Only the data controller can
          access the servers, database and automation engine, and only to maintain the service, handle a user request or
          for security. If a security incident affects user data, we will notify affected users by email as soon as
          possible.
        </p>
        <p>
          {MARCA}&apos;s use and transfer of information received from Google APIs to any other app will adhere to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. We do not use Google user data for advertising, do not sell it, and
          do not use it to train generalized AI or machine learning models. Contact: {mail}.
        </p>
      </section>
    </PaginaLegal>
  );
}
