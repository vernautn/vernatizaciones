# vernatizaciones

Plataforma web para que una pyme elija automatizaciones de un catálogo, las pruebe con datos de ejemplo y las active, sin saber programar. Toda la interfaz está en español rioplatense.

> **Estado actual: Versión 4 (etapa 4).** Login y datos en **Supabase** con RLS, motor **n8n** en Docker y conexión **real con Google**. Las cuatro automatizaciones funcionan de punta a punta: **Resumen diario** (planillas → resumen con IA → Gmail), **Facturas recibidas a planilla** (Gmail → IA lee el PDF → Drive → planilla de gastos), **Seguimiento de clientes nuevos** (formulario de la web → aviso al vendedor → planilla → bienvenida) y **Recordatorio de cobros** (planilla de facturas → recordatorios a los clientes → aviso de impagas). Para clientes reales falta publicar la app de Google (verificación, y para Facturas la auditoría paga de Gmail) y subirla a un servidor.

## Requisitos

- [Node.js](https://nodejs.org) 20.9 o más nuevo (probado con Node 24).
- npm (viene con Node).
- Un proyecto de [Supabase](https://supabase.com) (el de este repo se llama `vernatizaciones`, región São Paulo).

Desde la etapa 3 también vas a necesitar [Docker Desktop](https://www.docker.com/products/docker-desktop/) para correr n8n (al instalarlo, elegí «para todos los usuarios»).

## Levantarlo en tu computadora

```bash
git clone https://github.com/vernautn/vernatizaciones.git
cd vernatizaciones
npm install
```

Copiá `.env.example` a `.env.local` y completá los valores de Supabase (panel de Supabase → proyecto → **Project Settings → API Keys**):

| Variable | De dónde sale |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | La URL del proyecto (`https://….supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | La *publishable key* (`sb_publishable_…`). |
| `SUPABASE_SECRET_KEY` | La *secret key* (`sb_secret_…`). Solo la usa el servidor. |
| `N8N_CALLBACK_SECRET` | Cualquier texto largo al azar (el comando está en `.env.example`). |
| `N8N_URL` | `http://localhost:5678` (ver «Motor de automatizaciones» abajo). |
| `N8N_API_KEY` | En n8n: **Settings → n8n API → Create an API key**. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | El cliente OAuth de Google Cloud (ver «Conexión con Google» abajo). |
| `MERCADOPAGO_CLIENT_ID` / `MERCADOPAGO_CLIENT_SECRET` / `MERCADOPAGO_REDIRECT_URI` | La aplicación de Mercado Pago Developers (ver «Conexión con Mercado Pago» abajo). |
| `META_APP_SECRET` / `META_VERIFY_TOKEN` | La app de Meta for Developers (ver «Conexión con WhatsApp e Instagram» abajo). |
| `INSTAGRAM_CONFIG_ID` / `INSTAGRAM_REDIRECT_URI` | La misma app de Meta: configuración «Conectar Instagram» del inicio de sesión con Facebook para empresas. |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com) → **Get API key**. Para los pasos con IA. En el nivel gratis, Google puede usar los pedidos para mejorar sus productos: con clientes reales, activá la facturación del proyecto. |

**Nunca subas `.env` ni `.env.local` al repo** (ya están en `.gitignore`). Para pasar las claves a la otra computadora, copialas a mano o sacalas de nuevo del panel.

```bash
npm run dev
```

Abrí <http://localhost:3000>.

> Si no completás las variables de Supabase, la app arranca igual con los **datos simulados** de la Versión 1 (guardados en el navegador).

### Motor de automatizaciones (n8n)

n8n corre en Docker (`n8n/docker-compose.yml`), en hora de Argentina y accesible solo desde tu computadora. Con Docker Desktop abierto:

```bash
npm run n8n:levantar
```

La primera vez baja la imagen (tarda unos minutos). Después:

1. Abrí <http://localhost:5678> y creá la cuenta de dueño (es solo de tu n8n local).
2. En n8n, **Settings → n8n API → Create an API key**, y pegala en `.env.local` como `N8N_API_KEY`.

Los datos de n8n quedan en el volumen de Docker `vernatizaciones_n8n_data`: sobreviven a `npm run n8n:parar` y a reiniciar la computadora.

### Conexión con Google

Cada empresa conecta su propia cuenta de Google desde **Conexiones**. La web hace el ida y vuelta con Google y guarda los permisos como credenciales de esa empresa en n8n (cifradas por n8n; en la base solo quedan sus ids). Al conectar se piden solo dos permisos: **ver planillas** y **enviar mails**. Las automatizaciones que necesitan más los piden recién al activarse, con un botón «Dar permisos» (ver `lib/google/permisos.ts`): Facturas pide **leer mails**, **editar planillas** y **guardar archivos que crea la app en Drive**; Reserva de turnos, **editar planillas** y **ver y agendar eventos en Google Calendar**.

> **Leer mails es un permiso «restringido» de Google.** En modo Prueba funciona gratis, pero para clientes reales exige, además de la verificación, una auditoría de seguridad anual paga. La decisión de pagarla está pendiente; si no, la entrada de las facturas se puede cambiar (reenvío a una casilla propia o subirlas en la web) sin tocar el resto.

Para que funcione hace falta un cliente OAuth en [Google Cloud](https://console.cloud.google.com):

1. Creá un proyecto y habilitá **Google Sheets API**, **Gmail API**, **Google Drive API** y **Google Calendar API** (APIs y servicios → Biblioteca).
2. En **Google Auth Platform**, configurá la app (público **Externo**) y agregá como **usuarios de prueba** las cuentas de Google con las que vas a probar.
3. En **Clientes → Crear cliente**: tipo **Aplicación web**, con `http://localhost:3000/api/google/callback` como URI de redireccionamiento autorizado.
4. Pegá el ID y el secreto en `.env.local` (`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`) y reiniciá `npm run dev`.

Mientras la app de Google esté en modo **Prueba**, Google vence el permiso a los 7 días: hay que volver a conectar. Para clientes reales hay que publicarla y pasar la verificación de Google.

### Conexión con Mercado Pago

Cada empresa conecta su cuenta de Mercado Pago desde **Conexiones** con un botón (sin copiar claves): la web hace el ida y vuelta por OAuth y le entrega los tokens a n8n como una credencial OAuth2 de esa empresa, que n8n renueva sola. La usa «Pago de Mercado Pago → venta registrada», que **solo lee** los pagos.

Para que funcione hace falta una aplicación en [Mercado Pago Developers](https://www.mercadopago.com.ar/developers/panel/app):

1. **Crear aplicación** (pagos online). En la aplicación, en **Credenciales de producción**, están el *Client ID* y el *Client Secret*: van a `.env.local` como `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET`.
2. En **Editar aplicación → URLs de redireccionamiento**, la dirección de vuelta: `<dirección de la web>/api/mercadopago/callback`. Mercado Pago la exige en **https**. En desarrollo, un túnel hacia esta PC, por ejemplo [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/) (`cloudflared tunnel --url http://localhost:3000`, sin cuenta, la dirección cambia cada vez) o ngrok (con un dominio fijo gratis). Esa misma dirección va en `MERCADOPAGO_REDIRECT_URI`. El callback pasa enseguida a `NEXT_PUBLIC_URL_APP`, donde están la sesión y la cookie: el túnel solo hace falta durante la conexión.
3. Reiniciá `npm run dev`.

Para probar sin plata de verdad: en la aplicación, **Cuentas de prueba → Crear cuenta de prueba**, una de **vendedor** y una de **comprador** (Argentina). La empresa conecta la del vendedor; los pagos los hace el comprador, con las [tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards) (titular `APRO` para que se aprueben).

### Conexión con WhatsApp e Instagram

Las «Respuestas automáticas con IA» usan una app de [Meta for Developers](https://developers.facebook.com/apps/) con los productos **WhatsApp** e **Instagram**. Los mensajes entran por el webhook `/api/meta/webhook`, que tiene que ser una dirección **https** pública (en desarrollo, un túnel como el de Mercado Pago).

1. Creá la app (tipo empresa) y sumale **WhatsApp** e **Instagram**.
2. **Configuración de la app → Básica → Clave secreta** va en `META_APP_SECRET`. En `META_VERIFY_TOKEN` poné un texto al azar.
3. **Webhook** (en WhatsApp → Configuración y en Instagram → Configuración de la API): URL `<dirección https>/api/meta/webhook` y el mismo `META_VERIFY_TOKEN`. Suscribí el campo **messages**.
4. **WhatsApp**: en **Configuración de la API** está el número de prueba de Meta. Agregá tu celular como destinatario (te llega un código por WhatsApp). La empresa conecta el número en **Conexiones → Conectar WhatsApp** pegando el **identificador del número** y el **token**.
5. **Instagram** (cuenta profesional, de empresa o de creador, **vinculada a una página de Facebook**): se conecta con el inicio de sesión de Facebook de la misma app (las apps nuevas de Meta no tienen el de Instagram). En el caso de uso de Instagram con inicio de sesión de Facebook, sumá los permisos `instagram_basic`, `instagram_manage_messages` e `instagram_content_publish`; en **Inicio de sesión con Facebook para empresas → Configuraciones**, creá «Conectar Instagram» con esos permisos más `pages_show_list`, `pages_manage_metadata`, `pages_read_engagement` y `business_management` (su id va en `INSTAGRAM_CONFIG_ID`) y sumá `<dirección https>/api/instagram/callback` a las URL de redireccionamiento. Suscribí la app al objeto **instagram** con el campo **messages** (`POST /{app-id}/subscriptions`). La empresa conecta con **Conexiones → Conectar Instagram**; se usa el token de la página vinculada, que no vence.

Mientras la app de Meta esté en modo desarrollo, solo funciona con las cuentas que tienen un rol en la app. Para clientes reales hace falta la revisión de la app y la verificación del negocio de Meta.

### Base de datos

El esquema está en `supabase/migrations/` (tablas, RLS y funciones). En el proyecto actual ya está aplicado. Para un proyecto nuevo, pegá cada archivo, en orden, en el **SQL Editor** del panel de Supabase.

En **Authentication → URL Configuration** tiene que estar `http://localhost:3000` como *Site URL* y `http://localhost:3000/**` en *Redirect URLs* (ya está hecho en el proyecto actual).

### Mails de confirmación

Al crear una cuenta, Supabase manda un mail para confirmarla. El servicio de mail gratis que trae Supabase **solo manda a los miembros de tu organización de Supabase** y pocas veces por hora. Para probar con más cuentas sin mail, usá el script de usuarios de prueba (abajo). Para clientes reales hay que configurar un servicio de mail propio (SMTP) en **Authentication → Emails**.

## Cómo probar la Versión 3

1. Con Docker Desktop abierto: `npm run n8n:levantar`. Con `.env.local` completo (Supabase, n8n, Google y Gemini): `npm run dev` y entrá a <http://localhost:3000>.
2. Entrá con tu cuenta (o creala: te llega un mail para confirmarla) y completá el **onboarding**. Para usar un usuario de prueba sin contraseña: `node --env-file=.env.local scripts/link-acceso-prueba.mjs prueba.b@example.com` y abrí el link que devuelve.
3. **Conexiones → Conectar cuenta de Google**. Elegí una cuenta que esté como usuario de prueba en Google Cloud; Google avisa que la app no está verificada (normal en modo prueba): **Continuar**, dejá tildados los dos permisos y volvés con «Listo, tu cuenta de Google quedó conectada».
4. Armá una **planilla de prueba** en el Google Drive de esa cuenta, con tres pestañas: **Ventas** (`Fecha | Cliente | Detalle | Monto | Medio de pago`), **Cobros** (`Fecha | Cliente | Monto | Medio de pago`) y **Pendientes** (`Fecha | Detalle | Vence | Estado`). Para que siempre haya datos «de hoy», usá `=TODAY()` y `=TODAY()-1` en las fechas. Si las pestañas no tienen nombre, se reconocen por sus columnas.
5. **Automatizaciones → Resumen diario del negocio → Activar**: el link de la planilla en los tres campos y tu mail en **Destinatarios**. En <http://localhost:5678> aparece su workflow, publicado.
6. Para no esperar a la hora elegida, dispará una ejecución (el id está en **Table Editor → automatizaciones_activas**):

   ```bash
   node --env-file=.env.local scripts/ejecutar-ahora.mjs ID_DE_LA_AUTOMATIZACION
   ```

   En unos segundos te llega el mail «Tu resumen del …» y en el **Historial** aparece «Resumen enviado a 1 destinatario.».
7. **Errores**: cambiá el nombre de la columna «Monto» en la planilla y volvé a dispararla: en el Historial aparece qué falta arreglar. **Pausar** la apaga en n8n; **Desconectar** Google la pausa y borra la cuenta de n8n.
8. **Cada empresa ve solo lo suyo**: creá dos usuarios de prueba ya confirmados y corré el chequeo de RLS.

   ```bash
   node --env-file=.env.local scripts/crear-usuario-prueba.mjs prueba.a@example.com UnaClaveDePrueba1
   ```

   ```bash
   node --env-file=.env.local scripts/probar-rls.mjs
   ```

   El segundo comando usa `PRUEBA_A_*` y `PRUEBA_B_*` de `.env.local`, le crea una empresa a cada uno si no tienen, y prueba que ninguno pueda leer ni tocar lo del otro. Tiene que terminar con «Todo bien».

## Cómo probar Facturas recibidas a planilla

1. En Google Cloud tiene que estar habilitada la **Google Drive API** (además de Sheets y Gmail).
2. Creá una planilla vacía para los gastos (los títulos los agrega la automatización) y copiá su link.
3. **Automatizaciones → Facturas recibidas a planilla**. La primera vez pide **Dar permisos**: Google avisa que la app no está verificada (y que lee mails, que es restringido); **Continuar**, dejá tildado todo y volvés al formulario.
4. En **Remitentes** poné el mail desde el que vas a mandar la factura, pegá el link de la planilla y **Activar**.
5. Generá una factura de prueba y mandala adjunta en un mail desde ese remitente a la cuenta conectada:

   ```bash
   node scripts/factura-de-prueba.mjs factura-de-prueba.pdf
   ```

6. En menos de 10 minutos (o enseguida con `scripts/ejecutar-ahora.mjs`) aparece la fila en la planilla, el PDF en Drive en «Facturas recibidas / AAAA-MM» y «Factura de … cargada en tu planilla y guardada en Drive» en el Historial. Si la volvés a disparar, no la carga de nuevo.
7. Con `node scripts/factura-de-prueba.mjs catalogo.pdf catalogo` podés probar un PDF que no es factura: queda «Salteamos … no parece una factura».

## Cómo probar Seguimiento de clientes nuevos

1. Creá una planilla vacía para los clientes y copiá su link.
2. **Automatizaciones → Seguimiento de clientes nuevos → Activar**: el link, el mail del vendedor y los textos de la bienvenida (con `{nombre}` y `{empresa}`). Pide permiso para editar planillas si la empresa todavía no lo dio.
3. En **Activas → Formulario para tu web** están el link y el código del formulario. Para probarlo sin una web, mandá un contacto como lo haría el formulario (el token es el del link):

   ```bash
   curl -X POST http://localhost:3000/api/formularios/TOKEN -d "nombre=Lucía Fernández" -d "email=tu-mail@gmail.com" -d "telefono=11 5555-0142" -d "mensaje=Quiero un presupuesto"
   ```

4. Le llega al vendedor «Cliente nuevo: …» (respondiéndolo, le escribe al contacto), al contacto la bienvenida con el nombre de la empresa como remitente, aparece la fila en la planilla (con los títulos si estaba vacía) y el Historial lo anota. Un formulario HTML vuelve a la página «¡Gracias por escribir!».

## Cómo probar Recordatorio de cobros

1. Armá una planilla de facturas pendientes con las columnas de la planilla modelo (`Número | Cliente | Mail del cliente | Monto | Vencimiento | Estado`). Para probar, usá tu mail como mail de los clientes y fechas como `=TODAY()+2` (por vencer) o `=TODAY()-7` (vencida).
2. **Automatizaciones → Recordatorio de cobros → Activar**: el link, los días antes y después del vencimiento, los dos textos y tu mail.
3. Corre todos los días a las 9; para no esperar, `node --env-file=.env.local scripts/ejecutar-ahora.mjs ID`.
4. Llega un recordatorio por cada factura que vence dentro de los «días antes» y uno por cada vencida hace «días después» o más; a vos, un aviso con las vencidas. En la columna «Último recordatorio» (si no estaba, se agrega) queda qué se mandó y cuándo: si la volvés a disparar, no repite. Las marcadas «Pagada» se saltean.

## Cómo probar Pago de Mercado Pago → venta registrada

1. Con la aplicación de Mercado Pago armada (ver «Conexión con Mercado Pago»): **Conexiones → Conectar Mercado Pago**, entrando con el usuario y la contraseña de la cuenta de prueba **vendedor**. Volvés con la cuenta conectada.
2. Una planilla de ventas con las columnas de la planilla modelo (`Fecha | Cliente | Detalle | Monto | Medio de pago | N° de operación`); puede ser la misma del Resumen diario.
3. **Automatizaciones → Pago de Mercado Pago → venta registrada → Activar** (pide «Dar permisos» para cargar filas en la planilla).
4. Entrá a Mercado Pago como el **vendedor** de prueba y creá un link de pago; abrilo en una ventana privada, entrá como el **comprador** de prueba y pagá con una tarjeta de prueba.
5. En 5 minutos como mucho (o con `scripts/ejecutar-ahora.mjs`), la venta aparece en la planilla y en el Historial. El comprobante se manda solo si Mercado Pago pasa un mail real del cliente (las cuentas de prueba tienen mails `@testuser.com`, que no reciben).

## Cómo probar Alerta de stock bajo

1. Una planilla de stock con las columnas de la planilla modelo (`Producto | Stock | Mínimo | Proveedor`), con algún producto en su mínimo o por debajo.
2. **Automatizaciones → Alerta de stock bajo → Activar**: el link, la hora y tu mail.
3. Para no esperar la hora: `node --env-file=.env.local scripts/ejecutar-ahora.mjs ID`. Llega un mail con lo que hay que reponer, agrupado por proveedor. Si no hay nada para reponer, no llega nada y en el Historial queda «no hay nada para reponer».

## Cómo probar las Respuestas con IA (WhatsApp e Instagram)

1. Con la app de Meta armada (ver «Conexión con WhatsApp e Instagram») y el túnel levantado: **Conexiones → Conectar WhatsApp** (o **Conectar Instagram**).
2. **Automatizaciones → Respuestas automáticas con IA por WhatsApp** (o **por Instagram**) **→ Activar**: la información del negocio (horarios, precios, envíos…) y tu mail.
3. Escribile al número (o a la cuenta de Instagram) desde tu celular. Contesta la IA en nombre del negocio (no se presenta como asistente automático, pero si le preguntás si es una persona o un bot, dice la verdad). Si preguntás algo que no está en la información, o pedís hacer un pedido, te avisa que te escribe una persona y te llega la conversación por mail.
4. Sin celular: `node --env-file=.env.local scripts/mensaje-simulado.mjs whatsapp <id del número> "¿Hasta qué hora abren?"` manda un mensaje firmado como los de Meta (la respuesta sale de verdad por la API de Meta).

## Cómo probar las automatizaciones nuevas (etapa 6)

Todas se pueden disparar sin esperar su horario con el botón **«Probar ahora»** de Activas (o `node --env-file=.env.local scripts/ejecutar-ahora.mjs ID`), y usan las columnas de las planillas modelo (`public/planillas-modelo/`). Para las que escriben a clientes, poné tu mail como mail de los clientes.

**«Probar ahora»** (Activas, solo en las que están funcionando y no arrancan con un formulario o un mensaje): pide confirmación, porque no es una simulación, y la ejecuta con la configuración real. Al terminar muestra en la tarjeta lo que quedó en el Historial, o «terminó sin novedades» si no había nada nuevo (eso también queda anotado). Entre una prueba y otra de la misma automatización tiene que pasar un minuto.

**Aviso de cuenta desconectada**: si Google o Mercado Pago dejan de dar permiso, n8n falla con «needs to be reconnected»; la conexión queda marcada y el panel muestra «Tu cuenta de … se desconectó» con «Volver a conectar». Para verlo sin esperar a que venza, mandá al endpoint de ejecuciones (con el secreto) un error con `paso` y `error: 'The credential "Google Sheets · <empresa> · <id>" needs to be reconnected.'`, y después poné `vencida_el` en null.

- **Saludo de cumpleaños**: una planilla `Nombre | Mail | Cumpleaños` con alguien que cumpla hoy (`15/03` o `15/03/1990`). Saluda una sola vez por año.
- **Pedido de reseña**: la planilla de ventas con la columna `Mail` y una venta de hace tantos días como elijas. A cada cliente se le pide una sola vez.
- **Recordatorio de turnos**: una planilla `Fecha | Hora | Cliente | Mail | Servicio | Estado` con un turno de mañana (los cancelados no reciben nada).
- **Clientes que dejaron de comprar**: la planilla de ventas con un cliente cuya última compra pasó el límite de días. Los lunes te llega la lista; si elegís escribirles, cada cliente recibe un mensaje por cada vez que deja de comprar.
- **Vencimientos a proveedores**: la planilla de gastos de Facturas (con `Vencimiento` y, si querés, `Estado`) con una factura que venza dentro de los días elegidos.
- **Reporte semanal de ventas con IA**: la planilla de ventas con ventas de la semana pasada (lunes a domingo). Llega el resumen con el comentario de la IA.
- **Resumen mensual de Mercado Pago** y **Aviso de venta grande**: con Mercado Pago conectado. El resumen cuenta el mes anterior; el aviso llega por cada pago que supere el monto (ver «Cómo probar Pago de Mercado Pago» para hacer un pago de prueba).
- **Consultas que no terminaron en compra**: la planilla de contactos del Seguimiento y una de ventas con la columna `Mail`. Con «Días desde la consulta» en 1, avisa de quien consultó ayer o antes y no tiene una venta con su mail desde ese día. Si la volvés a disparar, no repite el aviso.
- **Lista de clientes al día**: una planilla vacía para la lista y, como fuentes, la de contactos y/o la de ventas. Dispará dos veces: la primera agrega a los clientes (juntando a la misma persona aunque venga del formulario y de una venta) y la segunda dice «ya estaba al día».
- **Tareas automáticas**: en Seguimiento de clientes, Pago de Mercado Pago, Respuestas con IA o Consultas sin compra, pegá el link de tu planilla de pendientes (`Fecha | Detalle | Vence | Estado`, o la pestaña de pendientes del Resumen diario). Cada caso deja una fila «Pendiente».
- **Seguimiento con IA**: en su configuración, «Analizar cada consulta con IA» → Sí. Mandá una consulta por el formulario: el aviso al vendedor trae el tipo de consulta, la prioridad y una respuesta sugerida.

## Cómo probar Reserva de turnos

1. En Google Cloud tiene que estar habilitada la **Google Calendar API**.
2. Activala con una planilla de turnos (la planilla modelo `turnos.csv`, o una vacía: se completan los títulos con la primera reserva) y tocá **Dar permisos** (Google suma el permiso de Calendar).
3. En **Activas**, abrí «Tu página de reservas» y reservá un turno con tu mail. Tiene que aparecer en la planilla y en tu Google Calendar, llegarte la confirmación y el aviso, y quedar en el Historial.
4. Volvé a abrir la página: ese horario ya no aparece. Agendá algo en tu Google Calendar (marcado como «ocupado») y ese horario tampoco aparece. Poné «Cancelado» en «Estado» y se libera.

Los horarios libres salen de la configuración (días, desde, hasta, duración, anticipación y días para adelante) menos lo ocupado, que n8n lee de la planilla y del calendario (`lib/reservas/horarios.ts`). La página es pública (`/reservar/<token>`), no se indexa y limita los pedidos por IP y por mail.

## Puesta en producción

El paso a paso (servidor, dominio, Docker, respaldos) y los trámites de Google, Mercado Pago, Meta y Supabase están en [docs/produccion.md](docs/produccion.md). Los archivos del despliegue, en `produccion/`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la web en modo desarrollo en el puerto 3000. |
| `npm run build` | Compila para producción (sirve para chequear que todo compile). |
| `npm run start` | Sirve la versión compilada. |
| `npm run lint` | Revisa el código con ESLint. |
| `npm run typecheck` | Revisa los tipos de TypeScript. |
| `npm run n8n:levantar` | Levanta n8n en Docker en el puerto 5678. |
| `npm run n8n:parar` | Para n8n (los datos quedan guardados). |
| `npm run n8n:logs` | Muestra el registro de n8n en vivo. |
| `node --env-file=.env.local scripts/crear-usuario-prueba.mjs <mail> <clave>` | Crea un usuario ya confirmado, sin mandar mail. |
| `node --env-file=.env.local scripts/probar-rls.mjs` | Verifica que cada empresa vea solo lo suyo. |
| `node --env-file=.env.local scripts/ejecutar-ahora.mjs <id>` | Dispara una automatización activa sin esperar su horario (el id está en **Table Editor → automatizaciones_activas**). |
| `node --env-file=.env.local scripts/link-acceso-prueba.mjs <mail>` | Link de un solo uso para entrar con un usuario de prueba (`…@example.com`) sin contraseña. |
| `node scripts/factura-de-prueba.mjs [destino.pdf] [factura\|catalogo]` | Genera una factura B inventada con fecha de hoy (o un catálogo, que no es factura) para probar Facturas. |
| `node --env-file=.env.local scripts/mensaje-simulado.mjs <whatsapp\|instagram> <cuenta_id> "texto"` | Manda al webhook un mensaje entrante firmado como los de Meta, para probar las Respuestas con IA. |
| `node --env-file=.env.local scripts/sincronizar-workflows.mjs` | Vuelve a armar todos los workflows de n8n desde las plantillas actuales (con la web levantada). Correrlo después de cambiar una plantilla. |

## Cómo está armado

```
app/                       pantallas (App Router)
  page.tsx                 página de inicio pública (con sesión, el proxy lleva a /inicio); robots.ts y sitemap.ts al lado
  ingresar/                login / registro (?crear abre en «Crear cuenta»)
  reservar/                página de reservas de cada empresa (pública, por token)
  onboarding/              los 3 pasos
  (panel)/                 pantallas internas con la barra lateral
    inicio/ automatizaciones/ activas/ conexiones/ historial/
  auth/confirmar/          destino del link del mail de confirmación
  api/n8n/ejecuciones/     n8n registra acá cada ejecución (con secreto compartido)
  api/google/              ida y vuelta con la pantalla de permisos de Google
  api/formularios/         recibe el formulario de la web de cada empresa (público, por token)
  api/reservas/            horarios libres y reservas de la página de reservas (público, por token)
  api/n8n/                 endpoints para n8n: ejecuciones, lo ya procesado, mensajes, contactos y sincronizar
  formulario-enviado/      el «¡Gracias por escribir!» que ve quien completa el formulario
components/                componentes de la interfaz (ui/ son los genéricos)
lib/
  catalogo/                definición de cada automatización: textos, pasos, campos y ejemplo de prueba
  datos/                   capa de datos: tipos, demo (localStorage), Supabase y acciones del servidor
  supabase/                clientes de Supabase (navegador, servidor, admin) y sesión
  n8n/                     cliente de la API de n8n, plantillas, workflows y credenciales
  google/                  OAuth de Google y conexión de cada empresa
proxy.ts                   refresca la sesión y protege las pantallas internas
supabase/migrations/       esquema de la base (SQL)
n8n/                       docker-compose del motor y templates/ (un workflow de n8n por automatización)
  fuentes/                 código de los nodos Code, generador y prueba de cada plantilla
scripts/                   usuarios de prueba y chequeo de RLS
public/planillas-modelo/   CSV con las columnas que espera cada automatización
```

- **Seguridad de los datos**: las pantallas **leen** con la sesión del usuario y RLS (cada empresa ve solo lo suyo). Los **cambios sensibles** (activar, pausar, editar, conexiones) pasan por acciones del servidor (`lib/datos/acciones-servidor.ts`) que verifican al usuario y escriben con la clave secreta, siempre filtrando por su empresa. Desde el navegador no se puede escribir en esas tablas.
- **Colores, tipografías y radios**: están todos en `app/globals.css` (bloque `@theme`). Para cambiar el color principal, cambiá solo `--color-marca`.
- **Catálogo**: vive en `lib/catalogo/automatizaciones.ts`. El formulario de configuración y la simulación de «Probar» se arman solos a partir de ahí.
- **Motor (n8n)**: cada automatización activa de una empresa es un workflow de n8n armado desde `n8n/templates/<automatización>.json`, completando las marcas `%%dato%%` con su configuración. Al activar, pausar, reanudar o editar, la web crea, publica, despublica o actualiza ese workflow por la API de n8n (`lib/n8n/motor.ts`) y recién después guarda el cambio en la base. Cada ejecución avisa a `/api/n8n/ejecuciones`; si falla, avisa el workflow compartido «vernatizaciones · avisar errores». Las automatizaciones sin plantilla siguen guardándose solo en la base.
- **Resumen diario**: lee las planillas con la API de Google Sheets, calcula los números del día, le pide el texto a Gemini (Google) y lo manda con Gmail desde la cuenta de la empresa. El código de sus nodos está en `n8n/fuentes/resumen-diario/`: se edita ahí, se prueba con `node n8n/fuentes/resumen-diario/probar.mjs` y se regenera la plantilla con `node n8n/fuentes/resumen-diario/generar.mjs`. Si un paso falla, el Historial muestra un mensaje pensado para la empresa (`lib/n8n/errores.ts`).
- **Facturas recibidas a planilla**: cada 10 minutos busca en Gmail los mails con PDF de la etiqueta o los remitentes elegidos (desde que se activó), descarta los ya procesados (`/api/n8n/nuevos` y la tabla `elementos_vistos`), y por cada PDF: Gemini lo lee, se guarda en Drive en «Facturas recibidas / AAAA-MM» y se carga una fila en la planilla de gastos siguiendo los títulos de sus columnas. Si una factura falla (PDF ilegible, no es factura, Drive o la planilla), se anota en el Historial y las demás siguen. Código en `n8n/fuentes/facturas-a-planilla/`, con las mismas `probar.mjs` y `generar.mjs`.
- **Seguimiento de clientes nuevos**: el formulario de la web de la empresa manda a `/api/formularios/<token>`, que valida (con un campo trampa para robots) y llama al webhook de su workflow. Primero se avisa al vendedor (así el contacto nunca se pierde), después se guarda en la planilla como texto tal cual (nunca como fórmula) y se manda la bienvenida.
- **Recordatorio de cobros**: todos los días a las 9 lee la planilla de facturas pendientes, manda los recordatorios (antes y después del vencimiento), anota cada uno en «Último recordatorio» para no repetirlo y avisa a la empresa de las vencidas.
- **Pago de Mercado Pago → venta registrada**: cada 5 minutos busca en Mercado Pago (`/v1/payments/search`, con la credencial OAuth2 de la empresa) los pagos aprobados de los últimos 3 días (nunca antes de la activación), se queda con los cobros de la cuenta, descarta los ya registrados (`/api/n8n/nuevos`) y por cada pago carga una fila en la planilla de ventas (con fecha y hora, así el Resumen diario los cuenta) y manda el comprobante. Si la planilla falla, el pago no queda registrado y se reintenta en la vuelta siguiente.
- **Alerta de stock bajo**: todos los días a la hora elegida lee la planilla de stock y, si algún producto está en su mínimo o por debajo, manda un aviso agrupado por proveedor.
- **Las que escriben a clientes** (cumpleaños, reseña, turnos y clientes que dejaron de comprar): leen la planilla, arman la lista de a quiénes escribir, descartan a los que ya se les escribió (`/api/n8n/nuevos`) y mandan un mail a cada uno; solo los que salieron quedan anotados, así los que fallaron se reintentan. Comparten el código de `n8n/fuentes/mails-a-clientes/`.
- **Avisos para la empresa** (vencimientos a proveedores, reporte semanal con IA, resumen mensual de Mercado Pago y aviso de venta grande): leen la planilla o Mercado Pago, calculan y mandan un mail a la empresa.
- **Tareas automáticas**: las automatizaciones que reciben consultas, pedidos o pagos pueden anotar una tarea en la planilla de pendientes (la misma que lee el Resumen diario). El código compartido está en `n8n/fuentes/tareas/` y `nodosTareas` de `comun.mjs`.
- **Consultas que no terminaron en compra**: cruza los contactos del formulario con las ventas (por mail) y avisa una sola vez de quienes consultaron hace unos días y no compraron.
- **Lista de clientes al día**: cada hora junta en una planilla a los clientes del formulario, de las ventas y de WhatsApp/Instagram (`/api/n8n/contactos`), sin repetir a nadie ni tocar lo que escribió la empresa.
- **Respuestas automáticas con IA (WhatsApp e Instagram)**: Meta avisa cada mensaje al webhook `/api/meta/webhook` (con firma), que busca la empresa por la cuenta que lo recibió, lo guarda en la tabla `mensajes` y dispara el workflow con lo último de la conversación. Gemini responde solo con la información del negocio; si no sabe, se deriva a una persona y la conversación le llega por mail a la empresa. Las dos plantillas usan el mismo código de nodos (`n8n/fuentes/respuestas-ia-mensajes/`).
- **Cambiar una plantilla**: editá el código en `n8n/fuentes/<automatización>/`, corré su `probar.mjs` y `generar.mjs`, y después `scripts/sincronizar-workflows.mjs` para que los workflows que ya existen en n8n tomen la versión nueva. Las ayudas compartidas de los generadores y las pruebas están en `n8n/fuentes/comun.mjs` y `prueba.mjs`; las de los nodos, en `n8n/fuentes/ayudas/` (se suman con una línea `// @incluir planillas`).

## Etapas

1. **Versión 1**: toda la web con datos simulados. ✔
2. **Versión 2**: Supabase con login, empresa, activas, configuración e historial guardados de verdad, con RLS. ✔
3. **Versión 3**: n8n con Docker, conexión real con Google y el Resumen diario de punta a punta (planillas → IA → Gmail). ✔
4. **Versión 4**: las otras tres automatizaciones reales: Facturas recibidas a planilla, Seguimiento de clientes nuevos y Recordatorio de cobros. ✔

El detalle de cada versión está en [CHANGELOG.md](CHANGELOG.md).
