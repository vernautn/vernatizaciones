# Verificación de la app de Google

Proyecto de Google Cloud `vernatizaciones` (cuenta brunovernautn@gmail.com; en los links, `authuser=1`). Dominio verificado en Search Console el 2026-12-09 (TXT `google-site-verification` en Cloudflare: no borrarlo).

Se verifican solo los permisos **sensibles** (gratis). `gmail.readonly` (Facturas) es **restringido**: exige la auditoría paga (CASA), que el usuario va a pagar con la versión final. Mientras tanto no va en la lista de la verificación; con la app en producción, quien active Facturas ve el aviso de «app no verificada» para ese permiso (tope de 100 usuarios).

## Estado

- **2026-12-19: APROBADA** por Google para `calendar.events` y `gmail.send` (`drive.file` no es sensible y no necesita aprobación). `gmail.readonly` (Facturas) sigue sin verificar hasta la auditoría paga. Si se suma un permiso o se cambia la pantalla de consentimiento (nombre, logo, dominio, links), hay que pedir otra verificación. Lo de abajo queda como historia.

- 2026-12-10: app **publicada** (estado «En producción»: los permisos ya no vencen a los 7 días; hasta que aprueben, al conectar se ve «Google no verificó esta app» y hay tope de 100 cuentas). Verificación **enviada** con los cuatro permisos sensibles, el video y la aclaración sobre Gemini. Falta la respuesta de Google (llega por mail a brunovernautn@gmail.com).
- La verificación de la marca la rechazó varias veces el revisor automático, con objeciones que cambiaban entre intentos con el mismo contenido. Se corrigió: Privacidad detallada por permiso con resumen en inglés, sección «Qué hacemos con tu cuenta de Google» en la portada (castellano e inglés), el nombre de la app en el título de la portada, y la aclaración de que la IA no genera imágenes (NCII) en portada y Términos. Lo último que quedaba (condiciones de las API / NCII) se **apeló** con revisión humana.
- Si Google pide cambios, contestar el mismo mail. Si objeta Gemini gratis: activar la facturación (tope de aviso US$ 1) y actualizar Privacidad y Términos.

## Marca (Google Auth Platform → Branding)

| Campo | Valor |
|---|---|
| App name | `vernatizaciones` |
| User support email | brunovernautn@gmail.com |
| App logo | vacío (opcional; cargarlo después obliga a revisar la marca de nuevo) |
| Application home page | `https://vernatizaciones.com` |
| Application privacy policy link | `https://vernatizaciones.com/privacidad` |
| Application terms of service link | `https://vernatizaciones.com/terminos` |
| Authorized domains | `vernatizaciones.com` (sacar los de ngrok u otros viejos) |
| Developer contact information | brunovernautn@gmail.com |

## Respuesta de Google del 2026-12-12 (permiso de planillas)

**Contestado el 2026-12-15**: «Confirming narrower scopes», video no listado https://www.youtube.com/watch?v=Uxajnd5XSQU, cuenta de prueba `VIDEO_GOOGLE_MAIL` (en `produccion/.env`; su clave quedó escrita en una conversación: cambiarla cuando termine la revisión) y la sección «Cómo protegemos tus datos» de Privacidad. **Aprobada el 2026-12-19.**

Google pidió cambiar `spreadsheets` y `spreadsheets.readonly` por `drive.file` (opción 1, «Confirming narrower scopes»), un video nuevo y una sección de protección de datos en Privacidad. Decisión del usuario (2026-12-14): opción 1. Desde entonces la app pide `drive.file` + `gmail.send` al conectar, y cada planilla se elige con el selector de Google Drive (Google Picker): `components/configurar/elegir-planilla.tsx`, `lib/google/selector-cliente.ts`, `lib/google/planillas-elegidas.ts` y la tabla `planillas_elegidas`. Las empresas que conectaron antes conservan `spreadsheets` (Google lo suma con `include_granted_scopes`) y no necesitan elegirlas.

Lo que hay que configurar en Google Cloud (proyecto `vernatizaciones`):

1. Habilitar la **Google Picker API**.
2. Crear una **clave de API** limitada a la Google Picker API y a los sitios `https://vernatizaciones.com/*` y `http://localhost:3000/*` → variable `GOOGLE_PICKER_API_KEY`.
3. El **número del proyecto** (Configuración del proyecto) → variable `GOOGLE_PROYECTO_NUMERO`.
4. En el cliente OAuth, **Orígenes autorizados de JavaScript**: `https://vernatizaciones.com` y `http://localhost:3000` (la ventanita de Google que abre el selector los exige).
5. En Data Access, sacar `spreadsheets` y `spreadsheets.readonly` (no estaban aprobados) y dejar `drive.file`.

Sin las dos variables, el selector no aparece y la app no exige elegir las planillas (como antes).

## Permisos (Data Access) y para qué se usan

Para pegar en el formulario de verificación (en inglés, lo leen los revisores):

- **`https://www.googleapis.com/auth/gmail.send`** — Automations send emails from the user's own Gmail account: daily summaries and alerts to the business owner, and payment reminders, appointment confirmations and order updates to the business's customers. The app never reads the user's mailbox with this scope.
- **`https://www.googleapis.com/auth/calendar.events`** — The "Appointment booking" automation reads events from the user's primary calendar to know which time slots are busy, and creates an event when a customer books an appointment (and moves or deletes it if the customer reschedules or cancels from their link).
- **`https://www.googleapis.com/auth/drive.file`** (no sensible) — Per-file access only. In each automation the user selects the Google Sheets it works with using the Google Picker (pre-navigated to the link they pasted). The app reads and writes only those spreadsheets, plus the files it creates itself: a backup copy of the selected spreadsheets and a "Facturas recibidas" folder with supplier invoice PDFs.

## Aclaración sobre Gemini (comentarios del formulario)

Decisión del usuario (2026-12-09): mandar la verificación con el plan gratis de Gemini y esta aclaración; si los revisores lo objetan, activar la facturación y contestar el mismo mail.

> Some automations send spreadsheet rows or invoice PDFs to the Gemini API (Google's own generative AI service) to summarize sales or extract invoice data, only for the feature the user activated. The data is never used by vernatizaciones to train models, never sold and never used for advertising. vernatizaciones is currently in a closed testing stage with no paying customers, using the Gemini API free tier. Before opening to customers we will move the project to the paid tier of the Gemini API, under which Google does not use prompts or responses to improve its products; our privacy policy already states this commitment. If the review requires it, we will enable paid billing immediately.

## Video de demostración

Guion y cuentas de prueba del video nuevo (pedido del 2026-12-12): `docs/video-verificacion-google.md`. Uno solo, subido a YouTube como **no listado**, en inglés o con subtítulos (la interfaz puede estar en castellano). Tiene que mostrar:

1. La barra de direcciones con `https://vernatizaciones.com` y el ingreso a la cuenta.
2. Conexiones → «Conectar Google»: la pantalla de consentimiento de Google con el nombre de la app y el **client ID** visible en la URL (`client_id=…`), y los permisos que pide.
3. Cada permiso en uso:
   - Planillas (ver y editar): activar una automatización con una planilla, «Probar ahora» y mostrar la fila nueva en la planilla.
   - Enviar mails: el mail que llegó.
   - Calendar: reservar un turno desde el link público y mostrar el evento en Google Calendar.
4. Desconectar Google en Conexiones.
