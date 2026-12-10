# Verificación de la app de Google

Proyecto de Google Cloud `vernatizaciones` (cuenta brunovernautn@gmail.com; en los links, `authuser=1`). Dominio verificado en Search Console el 2026-12-09 (TXT `google-site-verification` en Cloudflare: no borrarlo).

Se verifican solo los permisos **sensibles** (gratis). `gmail.readonly` (Facturas) es **restringido**: exige la auditoría paga (CASA), que el usuario va a pagar con la versión final. Mientras tanto no va en la lista de la verificación; con la app en producción, quien active Facturas ve el aviso de «app no verificada» para ese permiso (tope de 100 usuarios).

## Estado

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

## Permisos (Data Access) y para qué se usan

Para pegar en el formulario de verificación (en inglés, lo leen los revisores):

- **`https://www.googleapis.com/auth/spreadsheets.readonly`** — vernatizaciones runs automations the business owner configures. It reads the Google Sheets the user links in each automation (sales, stock, invoices due, appointments) to build daily summaries, low-stock alerts and payment reminders that are emailed to the business owner or their customers.
- **`https://www.googleapis.com/auth/spreadsheets`** — Some automations write to the spreadsheets the user selected: they append each Mercado Pago payment as a sale row, save each contact from the business's web form, mark when a reminder was sent so it is not repeated, and update order and appointment status. The app only writes to spreadsheets the user explicitly configured.
- **`https://www.googleapis.com/auth/gmail.send`** — Automations send emails from the user's own Gmail account: daily summaries and alerts to the business owner, and payment reminders, appointment confirmations and order updates to the business's customers. The app never reads the user's mailbox with this scope.
- **`https://www.googleapis.com/auth/calendar.events`** — The "Appointment booking" automation reads events from the user's primary calendar to know which time slots are busy, and creates an event when a customer books an appointment (and moves or deletes it if the customer reschedules or cancels from their link).
- **`https://www.googleapis.com/auth/drive.file`** (no sensible) — Saves the supplier invoice PDFs in a "Facturas recibidas" folder that the app creates in the user's Drive. Only files created by the app.

## Aclaración sobre Gemini (comentarios del formulario)

Decisión del usuario (2026-12-09): mandar la verificación con el plan gratis de Gemini y esta aclaración; si los revisores lo objetan, activar la facturación y contestar el mismo mail.

> Some automations send spreadsheet rows or invoice PDFs to the Gemini API (Google's own generative AI service) to summarize sales or extract invoice data, only for the feature the user activated. The data is never used by vernatizaciones to train models, never sold and never used for advertising. vernatizaciones is currently in a closed testing stage with no paying customers, using the Gemini API free tier. Before opening to customers we will move the project to the paid tier of the Gemini API, under which Google does not use prompts or responses to improve its products; our privacy policy already states this commitment. If the review requires it, we will enable paid billing immediately.

## Video de demostración

Uno solo, subido a YouTube como **no listado**, en inglés o con subtítulos (la interfaz puede estar en castellano). Tiene que mostrar:

1. La barra de direcciones con `https://vernatizaciones.com` y el ingreso a la cuenta.
2. Conexiones → «Conectar Google»: la pantalla de consentimiento de Google con el nombre de la app y el **client ID** visible en la URL (`client_id=…`), y los permisos que pide.
3. Cada permiso en uso:
   - Planillas (ver y editar): activar una automatización con una planilla, «Probar ahora» y mostrar la fila nueva en la planilla.
   - Enviar mails: el mail que llegó.
   - Calendar: reservar un turno desde el link público y mostrar el evento en Google Calendar.
4. Desconectar Google en Conexiones.
