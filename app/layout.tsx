import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { ProveedorNotificaciones } from "@/components/ui/notificaciones";
import { MARCA } from "@/lib/marca";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Las URL de la metadata (canónica, Open Graph, sitemap) salen de la dirección pública de la web.
  metadataBase: new URL(process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000"),
  title: {
    default: MARCA,
    template: `%s · ${MARCA}`,
  },
  description:
    "Automatizá las tareas repetitivas de tu empresa: elegí, probá y activá automatizaciones sin saber programar.",
  // Verificación del dominio en Meta (portfolio «Vernatizaciones»). Es pública; no borrarla.
  other: { "facebook-domain-verification": "hgi0aofe11x46f7x9ho02uhlivquvs" },
};

export const viewport: Viewport = {
  themeColor: "#f5f6f3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      className={`${bricolage.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ProveedorNotificaciones>{children}</ProveedorNotificaciones>
      </body>
    </html>
  );
}
