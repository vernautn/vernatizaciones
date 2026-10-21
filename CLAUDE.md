@AGENTS.md

# vernatizaciones (nombre provisorio)

Plataforma web donde una pyme elige automatizaciones de un catálogo, las prueba con datos de ejemplo y las activa. Usuarios no técnicos, de cualquier rubro. Toda la interfaz en español rioplatense (voseo).

Stack: Next.js (App Router) + TypeScript + Tailwind v4 · Supabase (auth + base con RLS) · n8n self-hosted en Docker como motor. La web NO ejecuta automatizaciones: las crea, activa y desactiva en n8n por su API REST a partir de las plantillas de `/n8n/templates/*.json`.

## Cómo trabajar en este repo

- Hablar y escribir todo en español rioplatense.
- Al empezar cada sesión:
  1. Ejecutar `hostname` y decir en qué computadora estamos (ver "Computadoras"). Si no está en la lista, preguntar un nombre y anotarla.
  2. Ejecutar `git pull`. Si hay conflictos, frenar y explicarlos antes de tocar nada.
- Commits chicos y frecuentes con mensajes claros en español, y `git push` (hay permiso para commitear y pushear sin preguntar).
- Construir por etapas. Al terminar cada una, cuando funcione y se haya explicado cómo probarla:
  - commit "Versión N: <resumen>" (Versión N = etapa N),
  - tag `version-N` y `git push --tags`,
  - entrada en CHANGELOG.md con versión, fecha, computadora y qué cambió.
- Al final de cada sesión: `git status` limpio y push hecho.
- Nunca subir `.env` ni claves. Nunca `git push --force` ni borrar ramas o tags sin preguntar.

## Etapas

1. Toda la web con datos simulados (sin backend).
2. Supabase: login, empresa, activas, config e historial.
3. n8n con Docker + Resumen diario de punta a punta.
4. Las otras tres automatizaciones reales.

## Computadoras

| Nombre | hostname |
|---|---|
| PC escritorio | Verna |

## Notas técnicas (no obvias)

- **Next 16 conserva las pantallas visitadas** (React `<Activity>`, con `cacheComponents`): al navegar no se desmontan, quedan ocultas con su estado. Consecuencias:
  - Un formulario que tiene que arrancar de cero en cada visita se monta con `key={useRouter().bfcacheId}` (ver `components/configurar/configurar.tsx`), o se limpia en el cleanup de un `useLayoutEffect`.
  - Los filtros que llegan por link (por ejemplo, Historial) se leen de la URL, no de un `useState` inicial.
  - Los `id` del DOM tienen que ser únicos aunque haya varias pantallas ocultas a la vez (usar `useId` o incluir el slug).
- **El layout del panel siempre renderiza las páginas** (ocultas mientras cargan los datos). Si devuelve solo un "Cargando", Next avisa que no puede validar la navegación instantánea.
- Las pantallas solo hablan con `lib/datos` (`useEstado()` + `acciones`). Con Supabase configurado usa `lib/datos/supabase.ts`; sin variables, la demo `lib/datos/demo.ts` (localStorage). `capacidades` en `lib/datos/index.ts` dice qué funciona de verdad (motor, Google real, formulario web): prenderlas al terminar cada etapa.
- **Supabase**: proyecto `vernatizaciones` (ref `looutjcavcvcakhlugpa`, org "el-cebil", plan gratis, São Paulo). Se maneja con el MCP de Supabase (migraciones, SQL, advisors); para crear proyectos o ver claves secretas hace falta el panel. Lecturas desde el navegador con RLS; escrituras sensibles en `lib/datos/acciones-servidor.ts` con la clave secreta, filtrando siempre por la empresa del usuario. Las tablas no se exponen solas a la API: cada tabla nueva necesita sus `grant` y su RLS en la migración. Cada migración nueva va también a `supabase/migrations/`.
- El mail gratis de Supabase solo manda a miembros de la organización: para probar con varias cuentas usar `scripts/crear-usuario-prueba.mjs`, y `scripts/probar-rls.mjs` después de tocar la base.
- La documentación de Next que corresponde a la versión instalada está en `node_modules/next/dist/docs/`.
- **Docker en Windows (etapa 3)**: si el motor contesta "500 Internal Server Error" y `wsl` se cuelga, mirar el registro de eventos de Windows (System) por `vmcompute`. En la PC escritorio original (Windows modificado "KernelOS11") el servicio "Hyper-V Host Compute Service" fallaba con "Access is denied (0x80070005)" porque ese Windows trae apagado Control Flow Guard (`Get-ProcessMitigation -System` → CFG: OFF). Se arregla con `Set-ProcessMitigation -System -Enable CFG` en PowerShell de administrador y reiniciando (lo hace el usuario: es una configuración de seguridad). Con un Windows oficial no debería pasar. Con Windows 10 recién instalado, el primer arranque falla con "WSL update required" y Docker actualiza WSL solo; el motor tarda casi un minuto en arrancar: no desinstalar antes de que diga "Engine running".
- **n8n 2.x** (API pública v1, especificación en el contenedor: `/usr/local/lib/node_modules/n8n/dist/public-api/v1/openapi.yml`): los workflows son borradores hasta que se publican (`POST /workflows/{id}/publish` y `/unpublish`; `activate`/`deactivate` están obsoletos). `PUT` vuelve a publicar solo si ya estaba publicado (`publishIfActive`). El workflow de errores **tiene que estar publicado** o n8n no lo ejecuta ("is not active and cannot be executed"). Publicar y despublicar terminan un momento después: justo después de publicar, el webhook responde 404 un rato, y n8n no deja borrar un workflow publicado (despublicar primero; mientras termina, borrar da 409).
- **Plantillas** (`n8n/templates/*.json`, ver `lib/n8n/plantillas.ts`): las marcas `%%dato%%` van solo en valores comunes, nunca dentro de expresiones (textos que empiezan con `=`) ni en el código de un nodo Code, porque un dato de la empresa se ejecutaría. Desde el contenedor, la web es `http://host.docker.internal:3000`. Para probar sin esperar el horario: `scripts/ejecutar-ahora.mjs` (webhook «Ejecutar ahora» con ruta firmada); para entrar como usuario de prueba sin contraseña: `scripts/link-acceso-prueba.mjs`. Para ver lo que pasó en n8n: `GET /api/v1/executions` o `npm run n8n:logs`.
- **Código de los nodos Code**: no editarlo en el JSON de la plantilla. Vive en `n8n/fuentes/<automatización>/*.js` (cuerpo de nodo: usa `$input`/`$` y un `return` suelto, ESLint lo ignora); se prueba con `probar.mjs` y se regenera la plantilla con `generar.mjs`. Los errores pensados para la empresa se tiran como `new Error('vz: …')`; el resto se traduce por nombre de paso en `lib/n8n/errores.ts` (el workflow de errores manda `paso` y `error` al endpoint).
- **IA en las plantillas** (elegida por el usuario: Gemini): llamada directa a `generateContent` de la API de Gemini desde un nodo HTTP Request (modelo `gemini-3.1-flash-lite`, con nivel gratis; se cambia en `MODELO_IA` de `generar.mjs`), con la credencial compartida «vernatizaciones · IA (Gemini)» (`httpHeaderAuth` con `x-goog-api-key`, limitada a generativelanguage.googleapis.com) que la web crea desde `GEMINI_API_KEY`. La respuesta se lee de `candidates[0].content.parts` (sin las partes `thought`); si viene `promptFeedback.blockReason` o un `finishReason` distinto de `STOP`/`MAX_TOKENS`, es un bloqueo. En el nivel gratis, Google usa los pedidos para mejorar sus productos: con clientes reales, activar la facturación.
- **Google real**: la web hace el OAuth (`app/api/google/conectar` y `callback`, cookie de `state`) y guarda los tokens como credenciales de n8n de la empresa (`googleSheetsOAuth2Api` y `gmailOAuth2`, la API acepta `oauthTokenData`); en `conexiones` solo quedan sus ids. Las plantillas las usan con `%%google.credencialSheets%%` y `%%google.credencialGmail%%`. Permisos mínimos en `PERMISOS` de `lib/google/oauth.ts` (la lista «Para qué la usamos» de Conexiones tiene que coincidir). Con OAuth configurado, una conexión simulada de la etapa 2 no cuenta como conectada. En modo «Prueba» de Google Cloud, el permiso vence a los 7 días.
- **Qué automatizaciones se ejecutan de verdad**: `capacidades.motor` en `lib/datos/capacidades.ts` es la lista (hoy solo `resumen-diario`); tiene que coincidir con las plantillas de `lib/n8n/plantillas.ts`. La interfaz avisa por nombre cuáles todavía no se ejecutan. Al sumar una plantilla en la etapa 4, agregarla en los dos lugares.
- **Google Cloud**: proyecto `vernatizaciones` en la cuenta brunovernautn@gmail.com (en el Chrome del usuario hay otra cuenta de Google primero: en los links de la consola usar `authuser=1`). Google Cloud exige verificación en dos pasos para entrar. La app está en modo «Prueba»: solo usuarios de prueba, y el permiso vence a los 7 días (reconectar en Conexiones). Para clientes reales hay que verificarla (los dos permisos son «sensibles», sin auditoría paga) y activar la facturación de Gemini.
- **Estado** (2026-10-20): **Versión 3 cerrada** (tag `version-3`). El Resumen diario anduvo de punta a punta con la cuenta brunovernautn y una planilla de prueba, en la empresa de prueba B (`prueba.b@example.com`, que tiene su Google conectado y el resumen a las 20 h con destinatario brunovernautn@gmail.com: le llega un mail por día mientras n8n esté levantado). El resumen de la cuenta de prueba A (Ferretería Norte) quedó en pausa. **Sigue la etapa 4**: Seguimiento de clientes nuevos (con el formulario web), Facturas recibidas a planilla (ojo: leer mails o Drive son permisos «restringidos» de Google, con auditoría paga) y Recordatorio de cobros. Ideas pendientes: botón «Ejecutar ahora» en Activas (el webhook ya existe: `ejecutarAhora()` en `lib/n8n/motor.ts`).
- **Entorno de la PC escritorio**: Windows 10 Pro oficial (22H2), Node 24, Docker Desktop 4.96 instalado «para todos los usuarios». Si una terminal abierta antes de instalar Docker no encuentra `docker` o `docker-credential-desktop`, agregar `C:\Program Files\Docker\Docker\resources\bin` al PATH (o reabrirla). Plan B si Docker deja de andar: n8n directo con Node en desarrollo (n8n 2.44 pide Node 24 o más nuevo).
