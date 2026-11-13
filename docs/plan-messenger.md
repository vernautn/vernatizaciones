# Plan: Facebook Messenger

Estado: **programada y probada sin Meta** (2026-11-13). Implementada según este plan y probada en desarrollo con una conexión de prueba (token inventado): webhook firmado, mensaje guardado, IA, intento de envío a Facebook (Meta rechazó el token, como se esperaba), aviso por mail, Historial, Bandeja, elegir página y desconectar. **Falta la prueba con Meta**: depende de lo mismo que WhatsApp e Instagram, que el usuario pueda crear la app de Meta (hoy Facebook le dice «dispositivo no confiable»). Cuando esté, hay que cargar `META_APP_ID` (y si se usa, `MESSENGER_CONFIG_ID`) en `.env.local` y en `produccion/.env`, y la URL de redireccionamiento `https://<dominio>/api/messenger/callback` en la app.

## Qué gana la empresa

Que los mensajes que le llegan a la **página de Facebook** se respondan igual que los de WhatsApp e Instagram: la IA contesta con la información del negocio, deriva a una persona cuando hace falta, avisa por mail, anota tareas y todo aparece en la Bandeja de mensajes.

## Regla del usuario: ampliar, no duplicar

Messenger es un **tercer canal** de lo que ya existe, no un sistema aparte:

| Pieza | Hoy | Con Messenger |
|---|---|---|
| Conexiones | WhatsApp (token pegado), Instagram (botón) | Suma «Facebook» con botón, igual que Instagram |
| Webhook | `/api/meta/webhook` acepta `whatsapp_business_account` e `instagram` | Suma `object: "page"` (mismo formato `entry[].messaging[]` que Instagram) |
| Mensajes | tabla `mensajes`, `canal in ('whatsapp','instagram')` | Suma `'messenger'` al check (migración, en los dos proyectos) |
| Plantilla | `respuestas-ia-mensajes/plantilla.mjs` con `canal` | Tercer valor de `canal`; `respuestas-ia-messenger/generar.mjs` solo arma la plantilla |
| Catálogo | dos automatizaciones de respuestas con IA | Una tercera: «Respuestas automáticas con IA por Facebook» |
| Bandeja, Reclamos, Lista de clientes | leen `mensajes` por canal | Muestran el canal nuevo (etiqueta y link «Responder en Messenger») |

## Pasos

1. **App de Meta** (lo hace el usuario, con links que le paso): sumar el producto **Messenger** a la misma app de WhatsApp e Instagram; «Facebook Login for Business» con una configuración que pida `pages_show_list`, `pages_manage_metadata`, `pages_messaging`, `pages_read_engagement` y `business_management` (Meta pide `business_management` junto con los otros dos). En el webhook de la página, suscribir el campo `messages`. Misma URL de devolución (`/api/meta/webhook`) y mismo `META_VERIFY_TOKEN`.
2. **Conectar** (`lib/messenger/oauth.ts`, `app/api/messenger/conectar` y `callback`, cookie de `state`, rebote como Instagram):
   código → permiso del usuario → permiso largo → `/me/accounts` (las páginas que administra) → si hay varias, pantalla para elegir una → token de la **página** (si sale de un permiso largo, no vence) → `POST /{page-id}/subscribed_apps?subscribed_fields=messages`. El token va a una credencial `httpQueryAuth` de n8n (`access_token`, solo graph.facebook.com). En `conexiones`: `proveedor = 'messenger'`, `cuenta_id` = id de la página (única entre empresas), `email` = nombre de la página.
3. **Migración** (los dos proyectos): `messenger` en los checks de `conexiones.proveedor` y `mensajes.canal`; slug nuevo en `automatizaciones_activas_tipo_check`. Sin borrar nada.
4. **Webhook**: rama `object === "page"`; mismos filtros que Instagram (sin ecos, borrados ni los propios, `entry.id` = página). Nombre del cliente: por ahora no se busca (queda «Cliente de Facebook»): el token de la página vive solo en n8n. Idea: buscarlo desde el workflow con `GET /{psid}?fields=first_name`.
5. **Plantilla**: enviar con `POST https://graph.facebook.com/<versión>/me/messages` (`recipient.id`, `messaging_type: RESPONSE`, `message.text`, límite 2000 caracteres). Sin renovación semanal (el token de página no vence). Regla de las 24 horas: solo se responde dentro de la ventana; si una persona contesta más tarde, lo hace desde Facebook.
6. **Catálogo, capacidades y plantillas** en los lugares de siempre (`lib/catalogo/automatizaciones.ts`, `capacidades.motor`, `lib/n8n/plantillas.ts`, `SlugAutomatizacion`, `lib/n8n/errores.ts`). Mientras no se pruebe con una página real, la tarjeta de Conexiones **no** dice «Funciona» (igual que hoy WhatsApp e Instagram).
7. **Pruebas**: unitarias del webhook (aviso `page` firmado, ecos ignorados), de la plantilla con `probar.mjs`, y `scripts/mensaje-simulado.mjs` con `canal=messenger`. De punta a punta solo con la app de Meta y una página de prueba del usuario.
8. **Revisión de Meta** (etapa 7, con clientes reales): `pages_messaging` necesita «App Review» y la empresa verificada en el Business Manager. Hasta entonces solo funciona con páginas de personas con rol en la app.

## Qué no se hace

- No se publica en la página ni se responden comentarios (sería otra automatización y otros permisos).
- No se mandan mensajes fuera de la ventana de 24 horas (Meta lo restringe y sería promoción no pedida).

## Esfuerzo

Chico comparado con Instagram: casi todo se reusa. Lo nuevo es el OAuth con elección de página, la rama del webhook y el canal en la plantilla. Se puede programar y probar con avisos simulados antes de tener la app; la prueba real espera a Meta.
