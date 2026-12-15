# Video y cuenta de prueba para la verificación de Google

Lo pidió Google en el mail del 2026-12-12: un video nuevo con la pantalla de consentimiento **completa** (todos los permisos a la vista), y credenciales y pasos para que los revisores prueben la app. Ver también `docs/verificacion-google.md`.

## Cuentas de prueba (creadas el 2026-12-14 en producción)

Las dos son cuentas de vernatizaciones (no de Google), ya confirmadas y sin empresa. Mails y contraseñas en `produccion/.env` (no se sube):

- `REVISOR_GOOGLE_MAIL` / `REVISOR_GOOGLE_CLAVE`: **para los revisores de Google**. No la uses vos: tiene que llegarles limpia (sin empresa ni Google conectado).
- `VIDEO_GOOGLE_MAIL` / `VIDEO_GOOGLE_CLAVE`: **para grabar el video**.

## Antes de grabar

- **Cuenta de Google para el video**: la otra cuenta tuya (la de «Prueba Drive»), **no brunovernautn**. brunovernautn ya le dio a la app el permiso viejo de planillas y Google lo vuelve a sumar: la pantalla de permisos mostraría `spreadsheets` y no aparecería el selector.
- En esa cuenta de Google, dos planillas:
  - «Precios demo»: fila 1 `Producto | Precio USD`; abajo `Mesa | 100` y `Silla | 25`.
  - «Turnos demo»: vacía (las columnas se agregan solas).
- Grabá en **Chrome** con una ventana de incógnito (así no hay otras sesiones), a pantalla completa y con la barra de direcciones a la vista. Sirve la grabadora de Windows (Win + Alt + R con la Xbox Game Bar) u OBS.
- Duración: 4 a 6 minutos. Sin voz alcanza; los textos en inglés van como subtítulos o carteles (abajo, «Texto en pantalla»).
- La interfaz queda en castellano: está bien, los subtítulos explican.

## Guion

| # | Qué hacés | Texto en pantalla (inglés) |
|---|---|---|
| 1 | Abrí `https://vernatizaciones.com`. Mostrá la portada un segundo y bajá hasta «Qué hacemos con tu cuenta de Google». | vernatizaciones is a web platform for small businesses to run automations on their own Google account. |
| 2 | «Ingresar» → mail y contraseña de la cuenta del video (`VIDEO_GOOGLE_…`). Completá el alta: nombre «Demo», rubro «Comercio», «Ver mis automatizaciones». | Signing in to the app with a test business account. |
| 3 | Menú «Conexiones» → «Conectar cuenta de Google». Elegí la otra cuenta de Google. | Connecting Google. |
| 4 | **Pantalla de Google**: hacé clic en la barra de direcciones y mostrá la URL completa hasta que se lea `client_id=…`. Si aparece «Google no verificó esta app», «Configuración avanzada» → «Ir a vernatizaciones». | The OAuth client ID is visible in the URL. |
| 5 | **Pantalla de permisos completa**: frená 3–4 segundos. Si hay «Ver más», «Más información» o flechitas en cada permiso, abrilos todos y bajá hasta el final para que se vean **todos** los permisos. Tienen que ser solo: ver y editar los archivos de Drive que uses con la app, y enviar mails en tu nombre. Tildalos y «Continuar». | The app only requests drive.file (only files the user picks or the app creates) and gmail.send. |
| 6 | De vuelta en la app: «Cuenta de Google — Conectada». | Google is connected. |
| 7 | «Automatizaciones» → «Precios al día con el dólar» → configurar. Tocá **«Elegir en Google Drive»**. Mostrá la ventanita de Google (permiso del selector) y después el **selector de Google** con tus planillas. Elegí «Precios demo». Debe aparecer «Ya nos diste acceso a esta planilla». | drive.file: the user selects the spreadsheet with the Google Picker. The app can only open the files picked here. |
| 8 | En «¿Te mandamos un mail cuando cambien los precios?» elegí «Sí…» y en «Destinatarios» poné tu mail. «Activar automatización». | gmail.send: the automation emails the business owner from their own Gmail. |
| 9 | En «Activas», «Probar ahora» → confirmar. Esperá «La prueba terminó bien». | Running the automation now. |
| 10 | Abrí la planilla «Precios demo» en otra pestaña: se ven «Precio en pesos», «Dólar usado» y «Actualizado el». | drive.file in use: the app read the picked spreadsheet and wrote the prices. |
| 11 | Abrí el Gmail de esa cuenta: mostrá en «Enviados» (o en tu bandeja) el mail «Actualizamos 2 precios con el dólar oficial…». | gmail.send in use: email sent from the user's Gmail. |
| 12 | «Automatizaciones» → «Reserva de turnos» → configurar. Elegí «Turnos demo» con el selector, poné tu mail en los avisos, dejá el resto como viene. Al activar va a pedir **«Dar permisos»** para el calendario: mostrá esa pantalla de Google completa (mismo cuidado que en el paso 5) y aceptá. Activala. | calendar.events is requested only when the user activates "Appointment booking". |
| 13 | En «Activas», copiá el link público de reservas y abrilo en otra pestaña. Reservá un turno con un nombre y tu mail. | A customer books an appointment on the public page. |
| 14 | Abrí Google Calendar de esa cuenta: el evento del turno. Volvé a «Turnos demo»: la fila nueva. | calendar.events in use: the event was created in the user's calendar. |
| 15 | En «Activas», pausá las dos. En «Conexiones», «Desconectar» la cuenta de Google. | The user can disconnect Google at any time. Tokens are stored encrypted and deleted on disconnect. |

Después de grabar: pausadas las dos, la cuenta del video puede quedar así (no la usan los revisores).

## Subirlo

YouTube → «Crear» → «Subir video», visibilidad **«No listado»**, título «vernatizaciones – Google OAuth verification demo». El link va en el formulario de verificación (Google Cloud → «Centro de verificación»).

## Para los revisores (pegar en el formulario o en la respuesta al mail)

Reemplazá `<MAIL>` y `<CONTRASEÑA>` por `REVISOR_GOOGLE_MAIL` y `REVISOR_GOOGLE_CLAVE` de `produccion/.env`.

> **Test credentials**
> App: https://vernatizaciones.com — "Ingresar" (Sign in)
> Email: `<MAIL>`
> Password: `<CONTRASEÑA>`
>
> **Steps**
> 1. Sign in. On first sign-in the app asks for a business name and type: enter any name, pick any option and click "Siguiente" / "Ver mis automatizaciones".
> 2. Go to "Conexiones" (Connections) → "Conectar cuenta de Google" and sign in with any Google account. The consent screen requests only `drive.file` and `gmail.send`.
> 3. In that Google account, create a spreadsheet with "Producto" and "Precio USD" in row 1 and a couple of rows below (e.g. "Mesa", 100).
> 4. Go to "Automatizaciones" → "Precios al día con el dólar" (Prices in pesos from USD). Click "Elegir en Google Drive" (Choose in Google Drive) and select the spreadsheet in the Google Picker. Choose "Sí" for the email option, enter your email in "Destinatarios" and click "Activar automatización".
> 5. In "Activas" click "Probar ahora" (Run now) and confirm. The spreadsheet gets the columns "Precio en pesos", "Dólar usado" and "Actualizado el", and an email is sent from the connected Gmail account (`gmail.send`).
> 6. Optional, `calendar.events`: activate "Reserva de turnos" (Appointment booking) with an empty spreadsheet chosen with the Picker; the app asks for calendar access ("Dar permisos"). Open the public booking link shown in "Activas", book a slot and the event appears in Google Calendar.
> 7. "Conexiones" → "Desconectar" removes the connection.
>
> The interface is in Spanish (Argentina). The demo video shows the same flow with English captions.
