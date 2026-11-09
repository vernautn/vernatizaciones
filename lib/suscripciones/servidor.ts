import "server-only";
import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  La baja de los mails promocionales (etapa 6b, módulo 6). Cada mail al que
  una empresa le escribe con fines comerciales tiene un identificador al azar
  en «suscripciones»: el link de baja es /baja/<id>, sin el mail en la URL.
  n8n pide los links y quién se dio de baja antes de mandar
  (/api/n8n/suscripciones); la página de baja (app/baja) la marca.
*/

const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");
const ID = /^[A-Za-z0-9_-]{22}$/;
const mailValido = (m: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m) && m.length <= 200;

export const linkBaja = (id: string) => `${URL_APP}/baja/${id}`;

/**
 * Para los mails de una empresa: los links de baja (se crean los que faltan)
 * y cuáles ya se dieron de baja. Los mails van en minúsculas.
 */
export async function suscripcionesDe(empresaId: string, mails: string[]) {
  const unicos = [...new Set(mails.map((m) => m.trim().toLowerCase()).filter(mailValido))].slice(0, 1000);
  const admin = supabaseAdmin();
  const existentes = new Map<string, { id: string; baja_el: string | null }>();
  // De a 200 (la lista va en la URL de la consulta).
  for (let i = 0; i < unicos.length; i += 200) {
    const { data, error } = await admin
      .from("suscripciones")
      .select("id, mail, baja_el")
      .eq("empresa_id", empresaId)
      .in("mail", unicos.slice(i, i + 200));
    if (error) throw error;
    for (const s of data ?? []) existentes.set(s.mail, { id: s.id, baja_el: s.baja_el });
  }
  const faltan = unicos.filter((m) => !existentes.has(m));
  if (faltan.length) {
    const filas = faltan.map((mail) => ({ id: randomBytes(16).toString("base64url").slice(0, 22), empresa_id: empresaId, mail }));
    // Si otra llamada lo creó recién, se ignora el repetido y se vuelve a leer.
    const { error } = await admin.from("suscripciones").upsert(filas, { onConflict: "empresa_id,mail", ignoreDuplicates: true });
    if (error) throw error;
    const { data } = await admin.from("suscripciones").select("id, mail, baja_el").eq("empresa_id", empresaId).in("mail", faltan);
    for (const s of data ?? []) existentes.set(s.mail, { id: s.id, baja_el: s.baja_el });
  }
  const links: Record<string, string> = {};
  const bajas: string[] = [];
  for (const [mail, s] of existentes) {
    links[mail] = linkBaja(s.id);
    if (s.baja_el) bajas.push(mail);
  }
  return { links, bajas };
}

export interface Suscripcion {
  id: string;
  empresa: string;
  /** El mail, con la parte de antes de la @ tapada (la página es pública). */
  mailVisible: string;
  dadoDeBaja: boolean;
}

const tapar = (mail: string) => {
  const [usuario, dominio] = mail.split("@");
  return `${usuario.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, usuario.length - 2)))}@${dominio}`;
};

export async function buscarSuscripcion(id: string): Promise<Suscripcion | null> {
  if (!ID.test(id)) return null;
  const { data } = await supabaseAdmin()
    .from("suscripciones")
    .select("id, mail, baja_el, empresas(nombre)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id, empresa: data.empresas?.nombre ?? "", mailVisible: tapar(data.mail), dadoDeBaja: Boolean(data.baja_el) };
}

/** Darse de baja o volver a recibir los mails. */
export async function cambiarSuscripcion(id: string, baja: boolean) {
  if (!ID.test(id)) return false;
  const { data, error } = await supabaseAdmin()
    .from("suscripciones")
    .update({ baja_el: baja ? new Date().toISOString() : null, baja_desde: baja ? "link" : null })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}
