import {
  MessagesSquare,
  BadgeDollarSign,
  BellRing,
  Bot,
  CalendarCheck,
  CalendarClock,
  ChartColumn,
  ChartLine,
  ChartPie,
  ClipboardList,
  Contact,
  UsersRound,
  ListTodo,
  FileBadge,
  FileSearch,
  MessageSquareHeart,
  Route,
  Megaphone,
  MessageSquareWarning,
  TrendingUp,
  Truck,
  PackageX,
  PackageCheck,
  HandCoins,
  HeartHandshake,
  FileSignature,
  ShoppingBasket,
  RefreshCcw,
  Repeat,
  Undo2,
  ShieldAlert,
  CreditCard,
  Scale,
  DatabaseBackup,
  FileCheck,
  FolderOpen,
  Gift,
  Camera,
  Mail,
  MessageCircle,
  MessageCircleQuestion,
  PackageMinus,
  Receipt,
  Sheet,
  ShieldCheck,
  Sparkles,
  Star,
  UserPlus,
  UserX,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Herramienta, NombreIcono } from "@/lib/catalogo";
import { cn } from "@/lib/cn";

const iconos: Record<NombreIcono, LucideIcon> = {
  "usuario-nuevo": UserPlus,
  factura: Receipt,
  campana: BellRing,
  grafico: ChartLine,
  mensaje: Bot,
  billetera: Wallet,
  stock: PackageMinus,
  regalo: Gift,
  estrella: Star,
  calendario: CalendarCheck,
  "usuario-ausente": UserX,
  vencimiento: CalendarClock,
  reporte: ChartColumn,
  resumen: ChartPie,
  "venta-grande": BadgeDollarSign,
  seguimiento: MessageCircleQuestion,
  "lista-clientes": Contact,
  escudo: ShieldCheck,
  "planilla-revisada": FileCheck,
  copia: DatabaseBackup,
  "balanza": Scale,
  "pago-pendiente": CreditCard,
  "alerta-pago": ShieldAlert,
  "devolucion": Undo2,
  "suscripcion": Repeat,
  "recompra": RefreshCcw,
  "venta-cruzada": ShoppingBasket,
  "presupuesto": FileSignature,
  "referidos": HeartHandshake,
  "link-pago": HandCoins,
  "pedidos": PackageCheck,
  "cambio": PackageX,
  "orden-compra": Truck,
  "rentabilidad": TrendingUp,
  "reclamo": MessageSquareWarning,
  "periodico": Repeat,
  "campania": Megaphone,
  "etapas": Route,
  "contenido": Sparkles,
  "resena-respuesta": MessageSquareHeart,
  "puntos": Gift,
  "lupa-gastos": FileSearch,
  "pagos-proveedores": HandCoins,
  "documentos": FileBadge,
  "tareas-equipo": ListTodo,
  "equipo": UsersRound,
  "indicadores": ChartColumn,
};

export function IconoAutomatizacion({
  nombre,
  className,
}: {
  nombre: NombreIcono;
  className?: string;
}) {
  const Icono = iconos[nombre];
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-xl bg-marca-suave text-marca",
        className,
      )}
    >
      <Icono className="size-5" strokeWidth={1.75} />
    </span>
  );
}

export const iconoHerramienta: Record<Herramienta, LucideIcon> = {
  formulario: ClipboardList,
  gmail: Mail,
  sheets: Sheet,
  drive: FolderOpen,
  calendar: CalendarCheck,
  ia: Sparkles,
  whatsapp: MessageCircle,
  instagram: Camera,
  messenger: MessagesSquare,
  mercadopago: Wallet,
};
