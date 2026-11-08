// Copia de seguridad de la plataforma (no de las planillas de las empresas,
// que tienen su propia automatización): las tablas de Supabase, los usuarios
// y los workflows de n8n. Queda en respaldos/AAAA-MM-DD-HHMM/ (fuera del
// repositorio: está en .gitignore, porque tiene datos personales).
//
// Después de guardar, lo verifica: vuelve a leer cada archivo y compara la
// cantidad de filas o workflows con lo que hay ahora en Supabase y en n8n.
//
// Uso: node --env-file=.env.local scripts/respaldo-plataforma.mjs
//
// No incluye los secretos de las credenciales de n8n (la API no los devuelve):
// para eso, dentro del contenedor, `n8n export:credentials --all --backup`
// (quedan cifradas con N8N_ENCRYPTION_KEY, que hay que guardar aparte). En
// producción (etapa 7) esto se programa en el servidor.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { NEXT_PUBLIC_SUPABASE_URL: SUPABASE, SUPABASE_SECRET_KEY: CLAVE, N8N_URL, N8N_API_KEY } = process.env;
if (!SUPABASE || !CLAVE || !N8N_URL || !N8N_API_KEY) {
  console.error("Faltan variables: correlo con node --env-file=.env.local scripts/respaldo-plataforma.mjs");
  process.exit(1);
}

const TABLAS = [
  "empresas", "perfiles", "automatizaciones_activas", "ejecuciones", "conexiones", "avisos", "elementos_vistos",
  "mensajes", "actividad", "eventos_pendientes", "mantenimiento", "copias_planillas",
];
const DE_A = 1000;
const cabeceras = { apikey: CLAVE, authorization: `Bearer ${CLAVE}` };

async function pedir(url, opciones = {}) {
  const r = await fetch(url, { ...opciones, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${r.status} en ${url.split("?")[0]}: ${(await r.text()).slice(0, 200)}`);
  return r;
}

/** Todas las filas de una tabla, de a 1000. */
async function filasDe(tabla) {
  const filas = [];
  for (let desde = 0; ; desde += DE_A) {
    const r = await pedir(`${SUPABASE}/rest/v1/${tabla}?select=*`, {
      headers: { ...cabeceras, range: `${desde}-${desde + DE_A - 1}`, "range-unit": "items" },
    });
    const pagina = await r.json();
    filas.push(...pagina);
    if (pagina.length < DE_A) return filas;
  }
}

/** Cuántas filas tiene ahora la tabla. */
async function cuantasHay(tabla) {
  const r = await pedir(`${SUPABASE}/rest/v1/${tabla}?select=*`, {
    method: "HEAD",
    headers: { ...cabeceras, prefer: "count=exact", range: "0-0" },
  });
  return Number(r.headers.get("content-range")?.split("/")[1] ?? Number.NaN);
}

async function usuarios() {
  const todos = [];
  for (let pagina = 1; ; pagina++) {
    const r = await pedir(`${SUPABASE}/auth/v1/admin/users?page=${pagina}&per_page=200`, { headers: cabeceras });
    const { users } = await r.json();
    // Lo necesario para rearmar las cuentas (sin contraseñas, que Supabase no devuelve).
    todos.push(...users.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at, confirmed_at: u.confirmed_at })));
    if (users.length < 200) return todos;
  }
}

async function workflows() {
  const todos = [];
  let cursor = "";
  do {
    const r = await pedir(`${N8N_URL}/api/v1/workflows?limit=250${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, {
      headers: { "X-N8N-API-KEY": N8N_API_KEY, accept: "application/json" },
    });
    const { data, nextCursor } = await r.json();
    todos.push(...data);
    cursor = nextCursor ?? "";
  } while (cursor);
  return todos;
}

const ahora = new Date();
const nombre = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
}).format(ahora).replace(" ", "-").replace(":", "");
const carpeta = join("respaldos", nombre);
mkdirSync(carpeta, { recursive: true });
const guardar = (archivo, datos) => writeFileSync(join(carpeta, archivo), JSON.stringify(datos, null, 1));

const resumen = { fecha: ahora.toISOString(), tablas: {}, usuarios: 0, workflows: 0 };
for (const tabla of TABLAS) {
  const filas = await filasDe(tabla);
  guardar(`${tabla}.json`, filas);
  resumen.tablas[tabla] = filas.length;
}
const listaUsuarios = await usuarios();
guardar("usuarios.json", listaUsuarios);
resumen.usuarios = listaUsuarios.length;
const listaWorkflows = await workflows();
guardar("n8n-workflows.json", listaWorkflows);
resumen.workflows = listaWorkflows.length;
guardar("resumen.json", resumen);
console.log(`Guardado en ${carpeta}`);

// Verificación: cada archivo se vuelve a leer y se compara con lo que hay ahora.
// (Si alguien cargó algo entre medio, la diferencia se ve y se explica.)
const leer = (archivo) => JSON.parse(readFileSync(join(carpeta, archivo), "utf8"));
let bien = true;
for (const tabla of TABLAS) {
  const guardadas = leer(`${tabla}.json`).length;
  const ahoraHay = await cuantasHay(tabla);
  const ok = guardadas === ahoraHay;
  if (!ok) bien = false;
  console.log(`${ok ? "OK " : "OJO"}  ${tabla.padEnd(26)} ${guardadas} filas${ok ? "" : ` (ahora hay ${ahoraHay}: cambió mientras se copiaba)`}`);
}
const guardadosUsuarios = leer("usuarios.json").length;
console.log(`${guardadosUsuarios === (await usuarios()).length ? "OK " : "OJO"}  ${"usuarios".padEnd(26)} ${guardadosUsuarios}`);
const guardadosWorkflows = leer("n8n-workflows.json");
const workflowsAhora = await workflows();
const okWorkflows =
  guardadosWorkflows.length === workflowsAhora.length && guardadosWorkflows.every((w) => Array.isArray(w.nodes) && w.nodes.length > 0);
if (!okWorkflows) bien = false;
console.log(`${okWorkflows ? "OK " : "OJO"}  ${"workflows de n8n".padEnd(26)} ${guardadosWorkflows.length}`);
console.log(bien ? "\nRespaldo completo y verificado." : "\nRespaldo guardado, pero algo cambió mientras se copiaba: volvé a correrlo.");
process.exit(bien ? 0 : 1);
