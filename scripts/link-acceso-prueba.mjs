// Genera un link para entrar a la web local con un usuario de prueba, sin contraseña.
// Uso: node --env-file=.env.local scripts/link-acceso-prueba.mjs prueba.a@example.com
// Solo para usuarios @example.com (los de scripts/crear-usuario-prueba.mjs). El link sirve una vez.

const email = process.argv[2] ?? "";
if (!email.endsWith("@example.com")) {
  console.error("Solo para usuarios de prueba (…@example.com).");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SECRET_KEY;
const r = await fetch(`${url}/auth/v1/admin/generate_link`, {
  method: "POST",
  headers: { apikey: clave, Authorization: `Bearer ${clave}`, "content-type": "application/json" },
  body: JSON.stringify({ type: "magiclink", email }),
});
const datos = await r.json();
if (!r.ok) {
  console.error(`Supabase respondió ${r.status}: ${datos.msg ?? datos.message ?? ""}`);
  process.exit(1);
}
const app = process.env.NEXT_PUBLIC_URL_APP ?? "http://localhost:3000";
console.log(`${app}/auth/confirmar?token_hash=${datos.hashed_token}&type=magiclink`);
