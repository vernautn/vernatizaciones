import { BotonLink } from "@/components/ui/boton";
import { Logo } from "@/components/ui/logo";

export default function NoEncontrada() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4">
      <Logo />
      <h1 className="text-3xl font-semibold">No encontramos esta página</h1>
      <p className="text-texto-2">Puede que el link esté mal escrito o que la página ya no exista.</p>
      <BotonLink href="/">Volver al inicio</BotonLink>
    </div>
  );
}
