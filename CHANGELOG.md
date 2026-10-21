# Cambios

## Versión 3 — 2026-10-20 — PC escritorio

Etapa 3: el motor (n8n) y la primera automatización real, el Resumen diario.

- **n8n 2.44 en Docker** (`n8n/docker-compose.yml`, `npm run n8n:levantar`): solo accesible desde la computadora, en hora de Argentina, con sus datos en un volumen.
- **La web maneja los workflows por la API de n8n**: activar, editar, pausar, reanudar y desconectar Google crean, actualizan, publican o despublican el workflow de cada empresa antes de guardar el cambio en la base. Cada automatización se arma desde su plantilla (`n8n/templates/*.json`) completando las marcas `%%dato%%` con la configuración.
- **Historial real**: cada ejecución avisa a `/api/n8n/ejecuciones`. Si algo falla, un workflow compartido avisa el error y la web lo traduce a un mensaje para la empresa («No pudimos abrir tus planillas…», «En la pestaña «Hoja 1» falta la columna «Monto»…»).
- **Conexión real con Google** (OAuth): cada empresa conecta su cuenta desde Conexiones y sus permisos quedan como credenciales de n8n (en la base solo sus ids). Se piden solo dos permisos: ver planillas y enviar mails. Desconectar borra las credenciales.
- **Resumen diario de punta a punta**: lee las planillas (una o varias; elige la pestaña por nombre, por el link o por sus columnas), calcula ventas de hoy contra ayer, cobros y pendientes vencidos o por vencer, le pide a **Gemini** (`gemini-3.1-flash-lite`) un texto corto en rioplatense y lo manda por **Gmail** desde la cuenta de la empresa. Probado con una cuenta y una planilla reales.
- La interfaz dice qué automatizaciones todavía no se ejecutan (las otras tres, de la etapa 4) en lugar de un aviso general.
- Scripts para probar: `scripts/ejecutar-ahora.mjs` (dispara una automatización sin esperar el horario) y `scripts/link-acceso-prueba.mjs` (entrar con un usuario de prueba sin contraseña). El código de los nodos del Resumen diario vive en `n8n/fuentes/resumen-diario/`, con su generador y una prueba con datos simulados.
- `npm run typecheck` genera los tipos de Next antes de revisar (en una copia recién clonada fallaba).

## Versión 2 — 2026-10-19 — PC escritorio

Etapa 2: Supabase. Login real y datos guardados en la base, con RLS.

- Proyecto de Supabase `vernatizaciones` (región São Paulo) con el esquema en `supabase/migrations/`: empresas, perfiles, automatizaciones_activas, ejecuciones, conexiones y avisos.
- RLS en todas las tablas: cada empresa ve solo lo suyo. Desde el navegador solo se puede leer (y pedir «Avisarme»); activar, pausar, editar y las conexiones pasan por acciones del servidor que verifican al usuario y filtran por su empresa.
- Login y registro con mail y contraseña (Supabase Auth), con confirmación por mail (`/auth/confirmar`) y mensajes de error en español.
- `proxy.ts`: refresca la sesión y, sin sesión, las pantallas internas llevan a «Ingresar».
- Onboarding: crea la empresa, el perfil y la conexión de Google en un solo paso (función `crear_empresa`).
- Endpoint `POST /api/n8n/ejecuciones` (con secreto compartido) para que n8n registre cada ejecución en el Historial. La app refresca los datos cada 30 segundos y al volver a la pestaña.
- Avisos en pantalla de lo que todavía no funciona de verdad: el motor de automatizaciones, la conexión real con Google y el link del formulario web.
- Scripts para crear usuarios de prueba confirmados y para verificar el aislamiento entre empresas (`scripts/probar-rls.mjs`: 21 chequeos).
- Sin variables de Supabase, la app sigue funcionando con los datos simulados de la Versión 1.

## Versión 1 — 2026-10-19 — PC escritorio

Etapa 1: toda la web funcionando con datos simulados, sin backend.

- Proyecto Next.js 16 (App Router) + TypeScript + Tailwind v4, con los tokens de diseño en un solo lugar (`app/globals.css`) y las tipografías Bricolage Grotesque y Manrope.
- Barra lateral con Inicio, Automatizaciones, Activas (con contador), Conexiones, Historial y la empresa abajo. En celular se apila arriba.
- Login y registro (simulados, los datos quedan en el navegador).
- Onboarding de 3 pasos: nombre de la empresa, tipo de negocio y herramientas que usa.
- Catálogo con buscador, filtros por área, recomendadas primero según el onboarding, sección «Para empezar» con las 4 automatizaciones y «Próximamente» con botón «Avisarme».
- Panel «Probar» con el evento de ejemplo y los pasos ejecutándose uno por uno, aclarando que es una simulación.
- Configurar y activar: formulario según cada automatización, con validaciones en español (links de Google Sheets y Drive, mails, números). Si falta Google, primero lleva a Conexiones.
- Activas: estado, última ejecución, pausar / reanudar y editar configuración. Link y código del formulario para la web en «Seguimiento de clientes nuevos».
- Conexiones: conectar y desconectar la cuenta de Google (simulado). Al desconectar se pausan las automatizaciones que la usan.
- Historial con filtros por automatización y resultado (también desde la URL).
- Planillas modelo en CSV con las columnas que espera cada automatización.
- README con instrucciones para levantarlo y `.env.example`.
