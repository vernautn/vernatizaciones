import type { NextConfig } from "next";

/**
  Encabezados de seguridad para todas las respuestas. HSTS solo cuando la web
  publicada es https (en Railway no hay un Caddy delante que lo ponga).
*/
const encabezados = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(process.env.NEXT_PUBLIC_URL_APP?.startsWith("https://")
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Para la imagen de Docker de producción (Dockerfile): solo lo necesario para correr.
  // En Windows, sin esa variable, se construye como siempre (la salida standalone necesita enlaces simbólicos).
  ...(process.env.SALIDA_STANDALONE ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: encabezados }];
  },
  // El indicador de desarrollo tapaba el botón "Salir" de la barra lateral.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
