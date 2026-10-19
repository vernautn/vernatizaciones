# Cambios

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
