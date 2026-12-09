# Etapa 7: puesta en producción

Cómo pasar vernatizaciones de esta PC a un servidor con dominio propio, y qué hay que tramitar afuera (Google, Mercado Pago, Meta, Supabase, Gemini). Cada paso dice **quién lo hace**: «vos» es el dueño de las cuentas (contratar, pagar, iniciar sesión, aceptar términos); lo demás se puede hacer con Claude.

## Cómo queda armado

Un solo servidor (VPS) con Docker y tres contenedores (`produccion/docker-compose.yml`):

| Contenedor | Qué es | A la vista de internet |
|---|---|---|
| `caddy` | Recibe todo por https y pide y renueva solo el certificado. | Sí (puertos 80 y 443) |
| `web` | La web (Next.js), construida con el `Dockerfile` del repositorio. | Solo a través de Caddy |
| `n8n` | El motor. Guarda workflows y credenciales en su volumen. | **No** |

- n8n no se publica: la web le habla por la red interna de Docker, y los avisos de afuera (formularios, Meta, links de clientes) entran siempre por la web. Los endpoints `/api/n8n/*` que usa n8n responden 404 desde internet (lo corta Caddy).
- La base y los usuarios siguen en Supabase.
- Va **una sola copia de la web**: los límites de uso, las colas («de a una») y las memorias cortas viven en el proceso. Por eso no sirve un hosting «serverless» (Vercel y parecidos) sin rehacer esa parte.

Probado en la PC escritorio el 2026-11-12 (la imagen, 326 MB; los tres contenedores; https; encabezados; n8n oculto; web y n8n hablándose). **No** se probó todavía en un servidor real ni con un dominio.

## Lo que hay que conseguir (vos)

| Qué | Para qué | Notas |
|---|---|---|
| Un servidor (VPS) | Correr los tres contenedores | Ubuntu 24.04, 2 núcleos y 4 GB de memoria alcanzan para empezar (n8n es lo que más usa); 40 GB de disco. Cualquier proveedor sirve. Conviene que esté en Sudamérica o el este de EE. UU. |
| Un dominio | La dirección de la web | Con un registro A apuntando a la IP del servidor (y otro para `www`). |
| Supabase | Que la base no se pause | El plan gratis pausa el proyecto a los 7 días sin uso: para clientes reales, pasar a un plan pago (o aceptar ese riesgo al principio). |
| Un servicio de mails (SMTP) | Los mails de «ingresar» de Supabase | El mail gratis de Supabase solo les escribe a miembros de la organización. |

## Paso a paso del servidor

1. **(vos)** Contratar el servidor y el dominio. Apuntar el dominio a la IP (registro A para `tudominio` y para `www`).
2. Entrar al servidor por ssh e instalar Docker (la guía oficial: `docs.docker.com/engine/install/ubuntu`). Abrir solo los puertos 22, 80 y 443 en el firewall (`ufw allow OpenSSH && ufw allow 80,443/tcp && ufw allow 443/udp && ufw enable`).
3. Clonar el repositorio en el servidor y preparar las variables:
   ```bash
   git clone <el repositorio> vernatizaciones && cd vernatizaciones/produccion
   cp .env.example .env && chmod 600 .env
   ```
   Completar `.env` (cada variable está explicada en el archivo). Los secretos de producción son **nuevos**: no reusar los de desarrollo. `N8N_ENCRYPTION_KEY` se genera una vez y se guarda aparte (gestor de contraseñas): sin ella no se pueden leer las credenciales de los clientes.
4. Primer arranque (todavía sin `N8N_API_KEY`):
   ```bash
   docker compose up -d --build
   ```
   A los pocos segundos `https://tudominio/api/salud` tiene que responder `{"ok":true}`.
5. Crear el usuario dueño de n8n y la clave de la API. Desde tu computadora:
   ```bash
   ssh -L 5678:127.0.0.1:5678 usuario@servidor
   ```
   y abrir `http://localhost:5678`: crear el usuario (contraseña larga, guardada en el gestor), después Settings → n8n API → Create an API key. Pegarla en `N8N_API_KEY` del `.env` y volver a levantar:
   ```bash
   docker compose up -d
   ```
6. Actualizar las direcciones en cada servicio (abajo, «Trámites»): Supabase, Google, Mercado Pago y Meta tienen que conocer el dominio nuevo.
7. Probar con una cuenta propia: crear la cuenta, conectar Google, activar el Resumen diario y usar «Probar ahora».

### Actualizar a una versión nueva

```bash
cd vernatizaciones && git pull && cd produccion
docker compose up -d --build
# Si cambió alguna plantilla, rearmar los workflows que ya existen:
docker compose exec web sh -c 'wget -qO- --header="x-vz-secreto: $N8N_CALLBACK_SECRET" --post-data="" http://127.0.0.1:3000/api/n8n/sincronizar'
```

Las migraciones de la base (`supabase/migrations/`) se aplican antes, con el MCP de Supabase o el panel.

### Respaldos

- **n8n** (workflows y credenciales cifradas): el volumen `vernatizaciones-produccion_n8n_data`. Copia diaria, por ejemplo con cron:
  ```bash
  docker run --rm -v vernatizaciones-produccion_n8n_data:/datos:ro -v /root/respaldos:/destino alpine tar czf /destino/n8n-$(date +%F).tar.gz -C /datos .
  ```
  y llevar esas copias fuera del servidor. Sin `N8N_ENCRYPTION_KEY` la copia no sirve.
- **Base**: los respaldos automáticos de Supabase (plan pago) y, además, `scripts/respaldo-plataforma.mjs` (tablas, usuarios y workflows; tiene datos personales: guardarlo cifrado).
- **Planillas de cada empresa**: cada una puede activar «Copia de seguridad de tus planillas».

### Monitoreo

- `https://tudominio/api/salud` desde un servicio de monitoreo externo (cualquiera gratuito que avise por mail si deja de responder).
- `docker compose ps` y `docker compose logs -f --tail 100 web` (o `n8n`) en el servidor.
- Dentro de la plataforma ya están el mantenimiento automático, los reintentos y «Aviso de problemas» (módulo 1).

## Trámites (vos, con los links y los textos preparados)

### Supabase

- [ ] Authentication → URL Configuration: «Site URL» = `https://tudominio` y sumar `https://tudominio/**` a las «Redirect URLs».
- [x] Authentication → Emails → SMTP propio: Resend (`smtp.resend.com`, puerto 465, usuario `resend`, la clave de API como contraseña), remitente `no-responder@vernatizaciones.com` «vernatizaciones». Plantillas en castellano: `docs/mails-supabase.md`. Hecho y probado el 2026-12-09.
- [ ] Authentication → activar la protección de contraseñas filtradas (el aviso que da el asesor de seguridad).
- [ ] Pasar el proyecto a un plan pago antes de tener clientes (si no, se pausa a los 7 días sin uso).

### Google (verificación de la app)

Hoy la app está en modo «Prueba»: solo usuarios de prueba y el permiso vence a los 7 días. Para clientes reales:

- [ ] Google Cloud → APIs y servicios → Credenciales → el cliente OAuth: sumar `https://tudominio` a los orígenes y `https://tudominio/api/google/callback` a los URI de redireccionamiento.
- [ ] Verificar el dominio en Google Search Console (con la misma cuenta).
- [ ] Pantalla de consentimiento: nombre, logo, página de inicio `https://tudominio`, Privacidad `https://tudominio/privacidad`, Términos `https://tudominio/terminos`. **Antes, revisar esos dos textos** (están a tu nombre).
- [ ] Publicar la app y pedir la verificación. Permisos «sensibles» (sin costo): ver planillas, editar planillas, enviar mails, Drive solo de archivos propios (`drive.file`), eventos del calendario. Google pide para cada uno una explicación y un video corto mostrando dónde se usa: la lista «Para qué la usamos» de Conexiones dice lo mismo que hay que explicar.
- [ ] Permiso «restringido» (leer mails, solo para Facturas recibidas): exige una auditoría de seguridad anual paga (CASA). Decisión tomada: se paga cuando la versión final esté lista. Hasta entonces, Facturas sigue en modo Prueba o se la deja sin ofrecer.
- [ ] Gemini: activar la facturación del proyecto (en el nivel gratis, Google usa los pedidos para mejorar sus productos, y el modelo gratuito respondió 503 durante horas el 2026-11-10).

### Mercado Pago

- [ ] Mercado Pago Developers → la aplicación → URL de redireccionamiento: `https://tudominio/api/mercadopago/callback` (y dejar vacía `MERCADOPAGO_REDIRECT_URI`: ya no hace falta el túnel).
- [ ] Usar las credenciales de producción en el `.env`.

### Mercado Libre

Las dos automatizaciones de Mercado Libre (preguntas con IA y ventas a la planilla) están programadas y probadas sin cuenta real: falta la aplicación.

- [ ] developers.mercadolibre.com.ar → Mis aplicaciones → Crear aplicación (con la cuenta de vendedor de Mercado Libre). Permisos: lectura y escritura, y «offline_access» (sin eso el permiso se corta a las 6 horas). Temas de notificaciones: no hace falta ninguno (revisamos cada 10 y 15 minutos).
- [ ] URI de redirect: `https://tudominio/api/mercadolibre/callback` (hoy: `https://nimbly-casino-zipfile.ngrok-free.dev/api/mercadolibre/callback`).
- [ ] Copiar el «App ID» y la «Clave secreta» a `MERCADOLIBRE_CLIENT_ID` y `MERCADOLIBRE_CLIENT_SECRET` (en `.env.local` y en `produccion/.env`, pasándolas por el portapapeles).
- [ ] Probar: conectar la cuenta, una pregunta en una publicación propia (con otra cuenta de comprador) en modo «revisar», y una venta. Confirmar que, cuando el permiso deja de renovarse, n8n dice «needs to be reconnected» (así la web muestra «Tu cuenta de Mercado Libre se desconectó»).

### Meta (WhatsApp e Instagram)

Quedó de la etapa 5. Antes que nada, resolver el acceso a tu cuenta de Facebook (no dejaba registrarte como desarrollador y mandaba el código a un contacto desconocido: revisar la seguridad de la cuenta).

- [ ] Crear la app en Meta for Developers (tipo «Empresa») y sumar los productos WhatsApp e Instagram.
- [ ] Webhook: `https://tudominio/api/meta/webhook`, con el «token de verificación» de `META_VERIFY_TOKEN`; suscribir `messages`.
- [ ] Copiar `META_APP_ID`, `META_APP_SECRET`, `MESSENGER_CONFIG_ID` e `INSTAGRAM_CONFIG_ID` al `.env`; URL de redireccionamiento de Instagram (inicio de sesión de Facebook): `https://tudominio/api/instagram/callback`.
- [ ] Probar con un número de WhatsApp y una cuenta profesional de Instagram reales (las dos automatizaciones están programadas y probadas con mensajes simulados; falta el envío real).
- [ ] Para clientes: verificación del negocio en Meta, revisión de la app (permisos de mensajes) y, en WhatsApp, el «registro insertado» para que cada empresa conecte su número con un botón.

## Lo que queda pendiente de programar para producción

- Avisar por mail cuando se desconecta la cuenta de Google de una empresa (hace falta el SMTP propio: su Gmail es justo el que no anda).
- Política de seguridad de contenido (CSP): hoy van los encabezados básicos (HSTS, no-sniff, sin marcos, referrer); una CSP estricta necesita probarse con Next y Supabase en el dominio real.
- Roles dentro del panel (invitar a más personas de una empresa).
- Poder borrar una automatización y una cuenta desde el panel (hoy se hace a pedido).

## Sin servidor ni dominio: desde una computadora propia, con túnel

Para probar todo de punta a punta sin gastar (decisión del usuario, 2026-11-12; el dominio queda para después). La computadora tiene que quedar prendida: si se apaga, la web no responde y lo que corre a horario no corre.

Usa `produccion/docker-compose.tunel.yml`: la web, n8n, Caddy (solo para cortar `/api/n8n/*`) y un túnel de ngrok, que pone el https y una dirección fija gratis (`algo.ngrok-free.app`). No se abre ningún puerto de la red de casa.

1. **(vos)** Crear la cuenta gratis en ngrok y, en su panel, copiar el «authtoken» y la dirección fija («Domains»).
2. `cd produccion`, `cp .env.example .env` y completarlo: `DOMINIO` = la dirección fija (sin `https://`), `NGROK_AUTHTOKEN` y el resto como en un servidor.
3. `docker compose -f docker-compose.tunel.yml up -d --build`
4. El panel de n8n queda en `http://localhost:5679` (solo desde esa computadora): crear el usuario y la clave de la API, pegarla en `.env` y volver a levantar.
5. Actualizar las direcciones en Supabase, Google y Mercado Pago con `https://<la dirección fija>`.

Límites: sin dominio propio no se puede verificar la app de Google (queda en modo Prueba) ni mandar los mails de ingreso con remitente propio, y en el plan gratis de ngrok quien entra por primera vez ve una pantalla de aviso. Para pasar después a un dominio o a un servidor: los datos de n8n están en el volumen `vernatizaciones-tunel_n8n_data` (se copian) y hay que usar la misma `N8N_ENCRYPTION_KEY`.

Estado (2026-11-13): **levantada en la PC escritorio** en `https://nimbly-casino-zipfile.ngrok-free.dev`, con un proyecto de Supabase aparte para producción (`vernatizaciones-produccion`, ref `hkwckchrzfuaepdvtnsn`, São Paulo, plan gratis; mismas tablas que el de pruebas, más `supabase/migrations/20261112010000_permisos_minimos.sql`, porque los proyectos nuevos exponen las tablas por defecto). Hecho: dirección del sitio y de redirección en Supabase, usuario y clave de la API del n8n nuevo, URI de redireccionamiento en el cliente OAuth de Google (se sumó; la de desarrollo sigue). Comprobado desde internet: portada, `/api/salud`, panel sin sesión → ingresar, `/api/n8n/*` → 404, y la web listando workflows del n8n nuevo. Mercado Pago: se sumó `https://nimbly-casino-zipfile.ngrok-free.dev/api/mercadopago/callback` a las URLs de redireccionamiento de la aplicación (acepta varias; la vieja de cloudflared quedó, ya no anda). Guardar en ese panel pide verificación por código y un reCAPTCHA: los hace el usuario. **Probada de punta a punta el 2026-11-13**: el usuario creó su cuenta (empresa «Logistica»), se conectó Google con brunovernautn@gmail.com (la app de Google sigue en modo Prueba: solo entran los usuarios de prueba; otra cuenta da «Access blocked» 403), se activó «Indicadores del negocio» con la planilla de ventas de prueba y «Probar ahora» corrió en el n8n nuevo: leyó Google Sheets, guardó los números (la pantalla «Indicadores» los muestra), mandó el aviso por mail y anotó el Historial. Quedó en pausa. Error encontrado y corregido: detrás del proxy, las redirecciones (conectar Google, Mercado Pago e Instagram, confirmar la cuenta, formulario web) iban a `https://0.0.0.0:3000`; ahora usan `NEXT_PUBLIC_URL_APP` (`lib/origen.ts`). Mercado Pago se conectó en la publicada el mismo día (OAuth de punta a punta: conexión y credencial en el n8n nuevo; todavía sin una automatización de Mercado Pago activa). Sin probar en la publicada: las automatizaciones con IA (Gemini respondía 503 el 2026-11-10).
