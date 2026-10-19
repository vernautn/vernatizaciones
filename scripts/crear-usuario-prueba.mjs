// Crea un usuario de prueba ya confirmado (sin mandar mail) en el proyecto de Supabase.
// Uso: node --env-file=.env.local scripts/crear-usuario-prueba.mjs <mail> <contraseña>
//
// Sirve para probar con varias empresas: el servicio de mail que trae Supabase
// gratis solo manda correos a los miembros de tu organización.

const [email, clave] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secreta = process.env.SUPABASE_SECRET_KEY;

if (!email || !clave) {
  console.error("Uso: node --env-file=.env.local scripts/crear-usuario-prueba.mjs <mail> <contraseña>");
  process.exit(1);
}
if (!url || !secreta) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}

const respuesta = await fetch(`${url}/auth/v1/admin/users`, {
  method: "POST",
  headers: { apikey: secreta, Authorization: `Bearer ${secreta}`, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password: clave, email_confirm: true }),
});
const cuerpo = await respuesta.json();
if (!respuesta.ok) {
  console.error("No se pudo crear:", cuerpo.msg ?? cuerpo.message ?? cuerpo);
  process.exit(1);
}
console.log(`Listo: ${email} creado y confirmado.`);
