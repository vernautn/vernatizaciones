const ZONA = "America/Argentina/Buenos_Aires";

const formatoFechaHora = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const relativo = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

const lista = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** "Gmail, Google Sheets y Google Drive" */
export function enumerar(textos: string[]) {
  return lista.format(textos);
}

export function fechaHora(iso: string) {
  return formatoFechaHora.format(new Date(iso));
}

export function fechaLarga(iso: string) {
  return formatoFecha.format(new Date(iso));
}

/** "hace 5 minutos", "ayer", "hace 3 días"… */
export function haceCuanto(iso: string, ahora = Date.now()) {
  const segundos = Math.round((new Date(iso).getTime() - ahora) / 1000);
  const abs = Math.abs(segundos);
  if (abs < 45) return "recién";
  if (abs < 3600) return relativo.format(Math.round(segundos / 60), "minute");
  if (abs < 86400) return relativo.format(Math.round(segundos / 3600), "hour");
  if (abs < 86400 * 30) return relativo.format(Math.round(segundos / 86400), "day");
  return fechaLarga(iso);
}
