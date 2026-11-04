import type { MetadataRoute } from "next";

const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

/*
  Lo público es la página de inicio (y lo que se sume: Privacidad, Términos).
  El panel pide sesión, y las páginas de reservas de cada empresa llevan
  «noindex» (se dejan rastrear para que los buscadores lo vean).
*/
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${URL_APP}/sitemap.xml`,
  };
}
