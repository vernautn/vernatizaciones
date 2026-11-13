# Plan: Google Business Profile (reseñas de Google Maps)

Estado: **plan, para la etapa 7** (decisión del usuario, 2026-11-13). No hay nada programado todavía. El pedido de acceso se intentó el 2026-11-13 y Google lo frenó: «Business profile not found» (brunovernautn no administra ningún perfil de negocio). Primero hay que crear y verificar el perfil de vernatizaciones en business.google.com (como negocio de servicios, sin dirección a la vista) y recién ahí pedir el acceso.

## Qué gana la empresa

«Respuestas sugeridas para tus reseñas» hoy trabaja con una **planilla**: alguien tiene que copiar las reseñas. Con Google Business Profile conectado:

- las reseñas nuevas de Google Maps entran solas;
- la IA sugiere la respuesta y avisa las negativas (como hoy);
- la empresa **aprueba** la respuesta y la web la publica en Google (nunca se publica sola: lo que responde la empresa queda a la vista de todos).

## Regla del usuario: ampliar, no duplicar

No es una automatización nueva: es una **fuente** nueva de la que ya existe. En su configuración, «¿De dónde salen las reseñas?»: «De una planilla» (como hoy) o «De Google Maps». La planilla puede seguir usándose para anotar las reseñas y las respuestas.

## El trámite (lo hace el usuario)

1. En el proyecto `vernatizaciones` de Google Cloud, habilitar **My Business Account Management API** y **My Business Business Information API** (y la de reseñas, que sigue en la API v4 `mybusiness.googleapis.com`).
2. Pedir el **acceso básico** desde https://support.google.com/business/workflow/16726127 (el formulario de soporte, «Application For Basic API Access», manda ahí; la cuenta tiene que administrar un perfil verificado). Hasta que lo aprueben, la cuota es **0** (todo pedido falla). Google dice que revisa en unos 14 días; hay reportes de demoras más largas. Pide un perfil de negocio verificado y activo, y una web del producto: la portada publicada sirve (mejor con el dominio definitivo).
3. Permiso nuevo en la pantalla de consentimiento: `https://www.googleapis.com/auth/business.manage` («sensible»: entra en la verificación de la app de la etapa 7, sin costo).

## Pasos de programación

1. **Permiso por automatización**: sumar `business.manage` en `ALCANCES` y en `PERMISOS_EXTRA["respuestas-resenas"]` (`lib/google/permisos.ts`), solo cuando la fuente es Google Maps. Se pide con «Dar permisos», como Calendar. Lista «Para qué la usamos» de Conexiones actualizada. Quinta credencial de n8n si hace falta (`googleBusinessProfileOAuth2Api` o una `oAuth2Api` genérica con el mismo token; a confirmar en n8n 2.x).
2. **Elegir el local**: al configurar, la web lista las cuentas (`accounts.list`) y los locales (`accounts/{id}/locations`) y la empresa elige uno; se guarda en la configuración (`ubicacion`).
3. **Leer reseñas** (n8n, cada hora): `GET .../accounts/{a}/locations/{l}/reviews?orderBy=updateTime desc`, solo las nuevas o cambiadas desde la activación; clave por `reviewId` + `updateTime` en `elementos_vistos`. Las que ya tienen respuesta del dueño no se tocan.
4. **Sugerir y aprobar**: misma IA y mismos avisos de hoy. El mail del aviso trae un link firmado (como Presupuestos y Pagos a proveedores: HMAC con `N8N_CALLBACK_SECRET`) a `/resena/<token>`, donde se puede editar el texto y tocar «Publicar en Google». Opción en la configuración «Publicar sin preguntar las de 4 y 5 estrellas» (apagada por defecto).
5. **Publicar**: `PUT .../reviews/{id}/reply` con el texto; se anota en el Historial y en la planilla si la hay.
6. **Pruebas**: unitarias (claves, filtros, firma del link) y de la plantilla con respuestas simuladas de la API. De punta a punta solo con el acceso aprobado y un perfil real del usuario (o de alguien que lo autorice).

## Riesgos

- **Que Google no apruebe** o tarde: la automatización sigue andando con la planilla, sin cambios.
- **Cuota**: el acceso básico alcanza para pocos locales por empresa; para muchos clientes habrá que pedir más cuota con uso real.
- **Publicar en nombre de la empresa**: por eso la aprobación humana por defecto.

## Orden sugerido

Pedir el acceso ya (lo hace el usuario; tarda). Mientras tanto, Messenger o lo que falte de la etapa 7. Cuando Google apruebe, programar y probar de punta a punta.
