import type { MetadataRoute } from "next";

const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

/** Las páginas públicas para indexar. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/privacidad", "/terminos"].map((ruta) => ({ url: `${URL_APP}${ruta}` }));
}
