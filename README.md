# vernatizaciones (nombre provisorio)

Plataforma web para que una pyme elija automatizaciones de un catálogo, las pruebe con datos de ejemplo y las active, sin saber programar. Toda la interfaz está en español rioplatense.

> **Estado actual: Versión 2 (etapa 2).** Login real con mail y contraseña, empresas y datos guardados en **Supabase** con RLS (cada empresa ve solo lo suyo). Todavía **no se ejecuta ninguna automatización**: el motor (n8n) llega en la etapa 3, y la conexión con Google sigue siendo simulada.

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

Cada empresa conecta su propia cuenta de Google desde **Conexiones**. La web hace el ida y vuelta con Google y guarda los permisos como credenciales de esa empresa en n8n (cifradas por n8n; en la base solo quedan sus ids). Se piden solo dos permisos: **ver planillas** y **enviar mails**.

Para que funcione hace falta un cliente OAuth en [Google Cloud](https://console.cloud.google.com):

1. Creá un proyecto y habilitá **Google Sheets API** y **Gmail API** (APIs y servicios → Biblioteca).
2. En **Google Auth Platform**, configurá la app (público **Externo**) y agregá como **usuarios de prueba** las cuentas de Google con las que vas a probar.
3. En **Clientes → Crear cliente**: tipo **Aplicación web**, con `http://localhost:3000/api/google/callback` como URI de redireccionamiento autorizado.
4. Pegá el ID y el secreto en `.env.local` (`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`) y reiniciá `npm run dev`.

Mientras la app de Google esté en modo **Prueba**, Google vence el permiso a los 7 días: hay que volver a conectar. Para clientes reales hay que publicarla y pasar la verificación de Google.

### Base de datos

El esquema está en `supabase/migrations/` (tablas, RLS y funciones). En el proyecto actual ya está aplicado. Para un proyecto nuevo, pegá cada archivo, en orden, en el **SQL Editor** del panel de Supabase.

En **Authentication → URL Configuration** tiene que estar `http://localhost:3000` como *Site URL* y `http://localhost:3000/**` en *Redirect URLs* (ya está hecho en el proyecto actual).

### Mails de confirmación

Al crear una cuenta, Supabase manda un mail para confirmarla. El servicio de mail gratis que trae Supabase **solo manda a los miembros de tu organización de Supabase** y pocas veces por hora. Para probar con más cuentas sin mail, usá el script de usuarios de prueba (abajo). Para clientes reales hay que configurar un servicio de mail propio (SMTP) en **Authentication → Emails**.

## Cómo probar la Versión 2

1. `npm run dev` y entrá a <http://localhost:3000>. Si intentás abrir `/inicio` sin sesión, te lleva a **Ingresar**.
2. **Crear cuenta** con tu mail (el de tu cuenta de Supabase). Te llega un mail: abrí el link **Confirmar** y entrás directo al onboarding.
3. Completá el **onboarding**. La empresa queda guardada en Supabase (la ves en el panel: **Table Editor → empresas**).
4. Conectá Google (simulado), activá una automatización, pausala y editala. Cerrá sesión, volvé a entrar (o abrí otra computadora): todo sigue ahí.
5. **Historial**: registrá una ejecución como lo va a hacer n8n (cambiá el id por el de tu automatización, que está en **Table Editor → automatizaciones_activas**):

   ```bash
   curl -X POST http://localhost:3000/api/n8n/ejecuciones -H "Content-Type: application/json" -H "x-vz-secreto: TU_N8N_CALLBACK_SECRET" -d "{\"automatizacion_id\":\"ID\",\"resultado\":\"ok\",\"detalle\":\"Prueba manual\"}"
   ```

   En hasta 30 segundos (o al volver a la pestaña) aparece en el **Historial** y en **Activas** como última ejecución.
6. **Cada empresa ve solo lo suyo**: creá dos usuarios de prueba ya confirmados y corré el chequeo de RLS.

   ```bash
   node --env-file=.env.local scripts/crear-usuario-prueba.mjs prueba.a@example.com UnaClaveDePrueba1
   ```

   ```bash
   node --env-file=.env.local scripts/probar-rls.mjs
   ```

   El segundo comando usa `PRUEBA_A_*` y `PRUEBA_B_*` de `.env.local`, le crea una empresa a cada uno si no tienen, y prueba que ninguno pueda leer ni tocar lo del otro. Tiene que terminar con «Todo bien».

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

## Cómo está armado

```
app/                       pantallas (App Router)
  ingresar/                login / registro
  onboarding/              los 3 pasos
  (panel)/                 pantallas internas con la barra lateral
    inicio/ automatizaciones/ activas/ conexiones/ historial/
  auth/confirmar/          destino del link del mail de confirmación
  api/n8n/ejecuciones/     n8n registra acá cada ejecución (con secreto compartido)
  api/google/              ida y vuelta con la pantalla de permisos de Google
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

## Etapas

1. **Versión 1**: toda la web con datos simulados. ✔
2. **Versión 2**: Supabase con login, empresa, activas, configuración e historial guardados de verdad, con RLS. ✔
3. n8n con Docker y la primera automatización real de punta a punta: el Resumen diario.
4. Las otras tres automatizaciones reales.

El detalle de cada versión está en [CHANGELOG.md](CHANGELOG.md).
