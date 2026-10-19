# vernatizaciones (nombre provisorio)

Plataforma web para que una pyme elija automatizaciones de un catálogo, las pruebe con datos de ejemplo y las active, sin saber programar. Toda la interfaz está en español rioplatense.

> **Estado actual: Versión 1 (etapa 1).** La web completa funciona con **datos simulados** guardados en tu navegador. Todavía no hay base de datos, login real ni motor de automatizaciones: nada se ejecuta de verdad.

## Requisitos

- [Node.js](https://nodejs.org) 20.9 o más nuevo (probado con Node 24).
- npm (viene con Node).

Desde la etapa 3 también vas a necesitar [Docker Desktop](https://www.docker.com/products/docker-desktop/) para correr n8n.

## Levantarlo en tu computadora

```bash
git clone https://github.com/vernautn/vernatizaciones.git
cd vernatizaciones
npm install
npm run dev
```

Abrí <http://localhost:3000>.

Variables de entorno: en la etapa 1 no hace falta ninguna. Si querés que el link del formulario muestre otra dirección que `localhost`, copiá `.env.example` a `.env.local` y completá `NEXT_PUBLIC_URL_APP`. **Nunca subas `.env` ni `.env.local` al repo** (ya están en `.gitignore`).

## Cómo probar la Versión 1

1. Entrá a <http://localhost:3000>, tocá **Crear cuenta** y usá cualquier mail y una contraseña de 8 caracteres o más (es una demo: no se valida nada).
2. Completá el **onboarding**: nombre de la empresa → tipo de negocio → herramientas. Al terminar te lleva al catálogo con las recomendadas primero.
3. En el **catálogo**: probá el buscador (por ejemplo, «facturas» o «Gmail») y los filtros por área. En «Próximamente», tocá **Avisarme**.
4. Tocá **Probar** en cualquier automatización: se abre el panel lateral con el evento de ejemplo y los pasos ejecutándose uno por uno.
5. Tocá **Activar**: como Google no está conectado, te lleva a **Conexiones**. Conectá la cuenta (es simulado) y tocá **Seguir con la activación**.
6. Completá el formulario. Probá dejar campos vacíos o pegar un link que no sea de Google Sheets para ver los mensajes de error. Al activar, te lleva a **Activas**.
7. En **Activas**: pausá, reanudá y editá la configuración. Si activás *Seguimiento de clientes nuevos*, ahí está el link y el código del formulario para la web.
8. Mirá el **Historial** (con filtros) y el **Inicio**. Al activar *Facturas recibidas a planilla* aparece también una ejecución de ejemplo con error.
9. En **Conexiones**, desconectá Google: las automatizaciones pasan a pausa.
10. Achicá la ventana (o abrila en el celular): la barra lateral se apila arriba.

Los datos de la demo viven en el `localStorage` del navegador. Para empezar de cero, borrá los datos del sitio desde las herramientas del navegador o usá una ventana privada.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la web en modo desarrollo en el puerto 3000. |
| `npm run build` | Compila para producción (sirve para chequear que todo compile). |
| `npm run start` | Sirve la versión compilada. |
| `npm run lint` | Revisa el código con ESLint. |
| `npm run typecheck` | Revisa los tipos de TypeScript. |

## Estructura

```
app/                       pantallas (App Router)
  ingresar/                login / registro
  onboarding/              los 3 pasos
  (panel)/                 pantallas internas con la barra lateral
    inicio/ automatizaciones/ activas/ conexiones/ historial/
components/                componentes de la interfaz (ui/ son los genéricos)
lib/
  catalogo/                definición de cada automatización: textos, pasos, campos y ejemplo de prueba
  datos/                   capa de datos: tipos + implementación demo (localStorage)
public/planillas-modelo/   CSV con las columnas que espera cada automatización
```

- **Colores, tipografías y radios**: están todos en `app/globals.css` (bloque `@theme`). Para cambiar el color principal, cambiá solo `--color-marca`.
- **Catálogo**: vive en `lib/catalogo/automatizaciones.ts`. El formulario de configuración y la simulación de «Probar» se arman solos a partir de ahí.
- **Datos**: las pantallas solo usan `lib/datos` (`useEstado()` y `acciones`). En la etapa 2 se cambia la implementación demo por Supabase sin tocar las pantallas.

## Etapas

1. **Versión 1**: toda la web con datos simulados. ✔
2. Supabase: login con mail, empresa, activas, configuración e historial guardados de verdad, con RLS.
3. n8n con Docker y la primera automatización real de punta a punta: el Resumen diario.
4. Las otras tres automatizaciones reales.

El detalle de cada versión está en [CHANGELOG.md](CHANGELOG.md).
