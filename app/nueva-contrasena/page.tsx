import type { Metadata } from "next";
import { FormularioNuevaContrasena } from "@/components/auth/formulario-nueva-contrasena";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Contraseña nueva",
  robots: { index: false },
};

export default function PaginaNuevaContrasena() {
  return (
    <div className="flex min-h-dvh flex-col gap-8 px-4 py-6 sm:px-6 lg:p-10">
      <Logo />
      <div className="flex flex-1 items-start justify-center lg:items-center">
        <FormularioNuevaContrasena />
      </div>
    </div>
  );
}
