/*
  Selector de planillas de Google Drive (Google Picker), del lado del navegador.

  La app pide a Google solo drive.file: puede abrir las planillas que la
  persona elige acá (y las que crea la app). Para abrir el selector hace falta
  un permiso de Google en el navegador: se pide con Google Identity Services
  (una ventanita de Google), con la cuenta conectada como sugerencia, y se
  comprueba que sea esa cuenta (si se elige con otra, la planilla quedaría
  habilitada para la cuenta equivocada).
*/

const ALCANCE = "email https://www.googleapis.com/auth/drive.file";

export interface ConfigSelector {
  disponible: boolean;
  clientId?: string;
  apiKey?: string;
  appId?: string;
  email?: string | null;
  amplio?: boolean;
  elegidas?: string[];
}

export interface PlanillaElegida {
  id: string;
  url: string;
  nombre: string;
}

/* Tipos mínimos de las bibliotecas de Google que usamos. */
interface RespuestaToken {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface ClienteToken {
  requestAccessToken(opciones?: { prompt?: string }): void;
}
interface GooglePicker {
  ViewId: { SPREADSHEETS: string };
  DocsViewMode: { LIST: string };
  Action: { PICKED: string; CANCEL: string };
  DocsView: new (viewId: string) => {
    setMode(modo: string): unknown;
    setFileIds(ids: string): unknown;
  };
  PickerBuilder: new () => ConstructorPicker;
}
interface ConstructorPicker {
  addView(vista: unknown): ConstructorPicker;
  setOAuthToken(token: string): ConstructorPicker;
  setDeveloperKey(clave: string): ConstructorPicker;
  setAppId(id: string): ConstructorPicker;
  setLocale(idioma: string): ConstructorPicker;
  setTitle(titulo: string): ConstructorPicker;
  setCallback(fn: (datos: { action: string; docs?: { id: string; url: string; name: string }[] }) => void): ConstructorPicker;
  build(): { setVisible(visible: boolean): void };
}
interface VentanaGoogle {
  google?: {
    accounts?: {
      oauth2: {
        initTokenClient(opciones: {
          client_id: string;
          scope: string;
          hint?: string;
          callback: (r: RespuestaToken) => void;
          error_callback?: (e: { type?: string }) => void;
        }): ClienteToken;
      };
    };
    picker?: GooglePicker;
  };
  gapi?: { load(modulo: string, opciones: { callback: () => void; onerror: () => void }): void };
}
const ventana = () => window as unknown as VentanaGoogle;

/* --- Estado compartido entre los campos de planilla de la pantalla --- */

let config: ConfigSelector | null = null;
let pedidoConfig: Promise<ConfigSelector> | null = null;
const oyentes = new Set<() => void>();

export function suscribirSelector(fn: () => void) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}
export const configActual = () => config;
const avisar = () => oyentes.forEach((fn) => fn());

/** Pide (una vez) la configuración del selector y las planillas ya elegidas. */
export function cargarConfigSelector(): Promise<ConfigSelector> {
  pedidoConfig ??= fetch("/api/google/selector", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<ConfigSelector>) : { disponible: false }))
    .catch(() => {
      // Falló la red: la próxima pantalla que lo pida vuelve a probar.
      pedidoConfig = null;
      return { disponible: false };
    })
    .then((c) => {
      config = c;
      avisar();
      return c;
    });
  return pedidoConfig;
}

/* --- Bibliotecas de Google --- */

const scripts = new Map<string, Promise<void>>();
function cargarScript(src: string) {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scripts.delete(src);
        reject(new Error("No pudimos cargar el selector de Google."));
      };
      document.head.appendChild(s);
    });
    scripts.set(src, p);
  }
  return p;
}

let pedidoPicker: Promise<GooglePicker> | null = null;
function cargarPicker() {
  pedidoPicker ??= cargarScript("https://apis.google.com/js/api.js")
    .then(
      () =>
        new Promise<GooglePicker>((resolve, reject) => {
          ventana().gapi!.load("picker", {
            callback: () => resolve(ventana().google!.picker!),
            onerror: () => reject(new Error("No pudimos cargar el selector de Google.")),
          });
        }),
    )
    .catch((e) => {
      pedidoPicker = null;
      throw e;
    });
  return pedidoPicker;
}

/** Carga todo antes del clic, así la ventanita de Google no queda bloqueada. */
export function prepararSelector() {
  return cargarConfigSelector().then((c) => {
    if (!c.disponible || c.amplio) return;
    void cargarScript("https://accounts.google.com/gsi/client").catch(() => {});
    void cargarPicker().catch(() => {});
  });
}

/* --- Permiso en el navegador --- */

let tokenGuardado: { token: string; vence: number } | null = null;

async function emailDelToken(token: string) {
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
  if (!r.ok) return null;
  const datos = (await r.json()) as { email?: string };
  return datos.email?.toLowerCase() ?? null;
}

async function pedirToken(c: ConfigSelector): Promise<string> {
  if (tokenGuardado && tokenGuardado.vence > Date.now() + 60_000) return tokenGuardado.token;
  await cargarScript("https://accounts.google.com/gsi/client");
  const oauth2 = ventana().google?.accounts?.oauth2;
  if (!oauth2) throw new Error("No pudimos cargar el selector de Google.");

  const respuesta = await new Promise<RespuestaToken>((resolve, reject) => {
    const cliente = oauth2.initTokenClient({
      client_id: c.clientId!,
      scope: ALCANCE,
      hint: c.email ?? undefined,
      callback: resolve,
      error_callback: (e) => {
        console.warn("Selector de Google: la ventana de permiso falló", e);
        reject(
          new Error(
            e.type === "popup_failed_to_open"
              ? "Tu navegador bloqueó la ventana de Google. Permití las ventanas emergentes para esta página y volvé a tocar el botón."
              : e.type === "popup_closed"
                ? "La ventana de Google se cerró antes de terminar. Volvé a tocar el botón; si se cierra sola, probá desde Chrome o Edge."
                : "No pudimos abrir la ventana de Google. Volvé a tocar el botón.",
          ),
        );
      },
    });
    cliente.requestAccessToken({ prompt: "" });
  });
  if (!respuesta.access_token) throw new Error("Google no nos dio permiso para abrir el selector.");

  const email = await emailDelToken(respuesta.access_token);
  if (c.email && email && email !== c.email.toLowerCase()) {
    throw new Error(
      `Elegiste la cuenta de Google ${email}, pero la conectada es ${c.email}. Volvé a tocar el botón y elegí ${c.email}.`,
    );
  }
  tokenGuardado = { token: respuesta.access_token, vence: Date.now() + (respuesta.expires_in ?? 3000) * 1000 };
  return respuesta.access_token;
}

/**
 * Abre el selector (con la planilla del link ya marcada, si hay) y devuelve la
 * elegida, ya anotada en el servidor. null si la persona lo cerró.
 */
export async function elegirPlanilla(idSugerido: string | null): Promise<PlanillaElegida | null> {
  const c = await cargarConfigSelector();
  if (!c.disponible || !c.clientId || !c.apiKey || !c.appId) {
    throw new Error("El selector de Google no está disponible.");
  }
  const token = await pedirToken(c);
  const picker = await cargarPicker();

  const elegida = await new Promise<PlanillaElegida | null>((resolve) => {
    const vista = new picker.DocsView(picker.ViewId.SPREADSHEETS);
    vista.setMode(picker.DocsViewMode.LIST);
    if (idSugerido) vista.setFileIds(idSugerido);
    new picker.PickerBuilder()
      .addView(vista)
      .setOAuthToken(token)
      .setDeveloperKey(c.apiKey!)
      .setAppId(c.appId!)
      .setLocale("es-419")
      .setTitle(idSugerido ? "Confirmá la planilla" : "Elegí la planilla")
      .setCallback((datos) => {
        if (datos.action === picker.Action.PICKED && datos.docs?.[0]) {
          const d = datos.docs[0];
          resolve({ id: d.id, url: d.url, nombre: d.name });
        } else if (datos.action === picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build()
      .setVisible(true);
  });
  if (!elegida) return null;

  const r = await fetch("/api/google/selector", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ archivoId: elegida.id, nombre: elegida.nombre }),
  });
  if (!r.ok) throw new Error("Elegiste la planilla, pero no pudimos guardarlo. Probá de nuevo.");

  if (config && !config.elegidas?.includes(elegida.id)) {
    config = { ...config, elegidas: [...(config.elegidas ?? []), elegida.id] };
    avisar();
  }
  return elegida;
}
