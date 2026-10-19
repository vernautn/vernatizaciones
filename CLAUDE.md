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
