import type { MetadataRoute } from "next";

const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

/** Las páginas públicas para indexar. Al sumar Privacidad y Términos, van acá. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${URL_APP}/` }];
}
