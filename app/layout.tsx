import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { ProveedorNotificaciones } from "@/components/ui/notificaciones";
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
  title: {
    default: "vernatizaciones",
    template: "%s · vernatizaciones",
  },
  description:
    "Automatizá las tareas repetitivas de tu empresa: elegí, probá y activá automatizaciones sin saber programar.",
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
