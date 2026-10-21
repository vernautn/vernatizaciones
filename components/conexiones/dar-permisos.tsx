import { KeyRound } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";
import { enumerar } from "@/lib/formato";
import { DESCRIPCION, type Alcance } from "@/lib/google/permisos";

/**
 * Lleva a la pantalla de Google para dar los permisos extra de una
 * automatización. Es un <a> común: la ruta redirige a Google y hace falta
 * una navegación completa (un Link de Next la intentaría como pantalla).
 */
export function BotonDarPermisos({ slug }: { slug: string }) {
  return (
    <a href={`/api/google/conectar?para=${encodeURIComponent(slug)}`} className={clasesBoton("primario")}>
      <KeyRound aria-hidden className="size-4" />
      Dar permisos
    </a>
  );
}

/** «leer tus mails, cargar filas en tu planilla y guardar los PDF…» */
export function listaPermisos(permisos: readonly Alcance[]) {
  return enumerar(permisos.map((p) => DESCRIPCION[p]));
}
