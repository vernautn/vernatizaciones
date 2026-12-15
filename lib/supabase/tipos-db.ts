// Tipos generados desde el esquema de Supabase (supabase/migrations).
// Si cambiás la base, volvé a generarlos.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      actividad: {
        Row: {
          accion: string;
          detalle: string;
          empresa_id: string;
          fecha: string;
          id: string;
          usuario_email: string | null;
          usuario_id: string | null;
        };
        Insert: {
          accion: string;
          detalle: string;
          empresa_id: string;
          fecha?: string;
          id?: string;
          usuario_email?: string | null;
          usuario_id?: string | null;
        };
        Update: {
          accion?: string;
          detalle?: string;
          empresa_id?: string;
          fecha?: string;
          id?: string;
          usuario_email?: string | null;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "actividad_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      automatizaciones_activas: {
        Row: {
          actualizada_el: string;
          config: Json;
          creada_el: string;
          eliminada_el: string | null;
          empresa_id: string;
          estado: string;
          id: string;
          n8n_workflow_id: string | null;
          tipo: string;
          token_formulario: string | null;
          ultima_ejecucion_el: string | null;
          ultima_vuelta_el: string | null;
          ultima_vuelta_ok: boolean | null;
          reintento_el: string | null;
          reintentos_seguidos: number;
        };
        Insert: {
          actualizada_el?: string;
          config?: Json;
          creada_el?: string;
          eliminada_el?: string | null;
          empresa_id: string;
          estado?: string;
          id?: string;
          n8n_workflow_id?: string | null;
          tipo: string;
          token_formulario?: string | null;
          ultima_ejecucion_el?: string | null;
          ultima_vuelta_el?: string | null;
          ultima_vuelta_ok?: boolean | null;
          reintento_el?: string | null;
          reintentos_seguidos?: number;
        };
        Update: {
          actualizada_el?: string;
          config?: Json;
          creada_el?: string;
          eliminada_el?: string | null;
          empresa_id?: string;
          estado?: string;
          id?: string;
          n8n_workflow_id?: string | null;
          tipo?: string;
          token_formulario?: string | null;
          ultima_ejecucion_el?: string | null;
          ultima_vuelta_el?: string | null;
          ultima_vuelta_ok?: boolean | null;
          reintento_el?: string | null;
          reintentos_seguidos?: number;
        };
        Relationships: [
          {
            foreignKeyName: "automatizaciones_activas_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      avisos: {
        Row: { creado_el: string; empresa_id: string; slug: string };
        Insert: { creado_el?: string; empresa_id: string; slug: string };
        Update: { creado_el?: string; empresa_id?: string; slug?: string };
        Relationships: [
          {
            foreignKeyName: "avisos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      conexiones: {
        Row: {
          conectada: boolean;
          conectada_el: string | null;
          cuenta_id: string | null;
          email: string | null;
          empresa_id: string;
          n8n_credencial: string | null;
          n8n_credencial_calendar: string | null;
          n8n_credencial_drive: string | null;
          n8n_credencial_gmail: string | null;
          n8n_credencial_sheets: string | null;
          permisos: string;
          proveedor: string;
          vencida_el: string | null;
        };
        Insert: {
          conectada?: boolean;
          conectada_el?: string | null;
          cuenta_id?: string | null;
          email?: string | null;
          empresa_id: string;
          n8n_credencial?: string | null;
          n8n_credencial_calendar?: string | null;
          n8n_credencial_drive?: string | null;
          n8n_credencial_gmail?: string | null;
          n8n_credencial_sheets?: string | null;
          permisos?: string;
          proveedor: string;
          vencida_el?: string | null;
        };
        Update: {
          conectada?: boolean;
          conectada_el?: string | null;
          cuenta_id?: string | null;
          email?: string | null;
          empresa_id?: string;
          n8n_credencial?: string | null;
          n8n_credencial_calendar?: string | null;
          n8n_credencial_drive?: string | null;
          n8n_credencial_gmail?: string | null;
          n8n_credencial_sheets?: string | null;
          permisos?: string;
          proveedor?: string;
          vencida_el?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conexiones_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      copias_planillas: {
        Row: {
          automatizacion_id: string;
          celdas: number;
          copia_id: string;
          copiada_el: string;
          empresa_id: string;
          planilla_id: string;
          titulo: string;
          verificada: boolean;
        };
        Insert: {
          automatizacion_id: string;
          celdas?: number;
          copia_id: string;
          copiada_el?: string;
          empresa_id: string;
          planilla_id: string;
          titulo?: string;
          verificada?: boolean;
        };
        Update: {
          automatizacion_id?: string;
          celdas?: number;
          copia_id?: string;
          copiada_el?: string;
          empresa_id?: string;
          planilla_id?: string;
          titulo?: string;
          verificada?: boolean;
        };
        Relationships: [];
      };
      devoluciones: {
        Row: {
          automatizacion_id: string;
          cliente: string;
          devolucion_id: string | null;
          empresa_id: string;
          estado: string;
          id: string;
          monto: number;
          monto_pago: number;
          motivo: string;
          pedida_el: string;
          pedida_por: string | null;
          resuelta_el: string | null;
          resuelta_por: string | null;
          resultado: string | null;
          pago_id: string;
        };
        Insert: {
          automatizacion_id: string;
          cliente?: string;
          devolucion_id?: string | null;
          empresa_id: string;
          estado?: string;
          id?: string;
          monto: number;
          monto_pago: number;
          motivo?: string;
          pedida_el?: string;
          pedida_por?: string | null;
          resuelta_el?: string | null;
          resuelta_por?: string | null;
          resultado?: string | null;
          pago_id: string;
        };
        Update: {
          automatizacion_id?: string;
          cliente?: string;
          devolucion_id?: string | null;
          empresa_id?: string;
          estado?: string;
          id?: string;
          monto?: number;
          monto_pago?: number;
          motivo?: string;
          pedida_el?: string;
          pedida_por?: string | null;
          resuelta_el?: string | null;
          resuelta_por?: string | null;
          resultado?: string | null;
          pago_id?: string;
        };
        Relationships: [];
      };
      elementos_vistos: {
        Row: {
          automatizacion_id: string;
          clave: string;
          visto_el: string;
        };
        Insert: {
          automatizacion_id: string;
          clave: string;
          visto_el?: string;
        };
        Update: {
          automatizacion_id?: string;
          clave?: string;
          visto_el?: string;
        };
        Relationships: [
          {
            foreignKeyName: "elementos_vistos_automatizacion_id_fkey";
            columns: ["automatizacion_id"];
            isOneToOne: false;
            referencedRelation: "automatizaciones_activas";
            referencedColumns: ["id"];
          },
        ];
      };
      ejecuciones: {
        Row: {
          automatizacion_id: string;
          detalle: string;
          empresa_id: string;
          fecha: string;
          id: string;
          n8n_ejecucion_id: string | null;
          resultado: string;
        };
        Insert: {
          automatizacion_id: string;
          detalle?: string;
          empresa_id: string;
          fecha?: string;
          id?: string;
          n8n_ejecucion_id?: string | null;
          resultado: string;
        };
        Update: {
          automatizacion_id?: string;
          detalle?: string;
          empresa_id?: string;
          fecha?: string;
          id?: string;
          n8n_ejecucion_id?: string | null;
          resultado?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ejecuciones_automatizacion_id_fkey";
            columns: ["automatizacion_id"];
            isOneToOne: false;
            referencedRelation: "automatizaciones_activas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ejecuciones_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      eventos_pendientes: {
        Row: {
          automatizacion_id: string;
          creado_el: string;
          datos: Json;
          empresa_id: string;
          estado: string;
          id: string;
          intentos: number;
          origen: string;
          proximo_el: string;
          ultimo_error: string | null;
        };
        Insert: {
          automatizacion_id: string;
          creado_el?: string;
          datos: Json;
          empresa_id: string;
          estado?: string;
          id?: string;
          intentos?: number;
          origen: string;
          proximo_el?: string;
          ultimo_error?: string | null;
        };
        Update: {
          automatizacion_id?: string;
          creado_el?: string;
          datos?: Json;
          empresa_id?: string;
          estado?: string;
          id?: string;
          intentos?: number;
          origen?: string;
          proximo_el?: string;
          ultimo_error?: string | null;
        };
        Relationships: [];
      };
      empresas: {
        Row: {
          creada_el: string;
          herramientas: string[];
          id: string;
          nombre: string;
          rubro: string;
        };
        Insert: {
          creada_el?: string;
          herramientas?: string[];
          id?: string;
          nombre: string;
          rubro: string;
        };
        Update: {
          creada_el?: string;
          herramientas?: string[];
          id?: string;
          nombre?: string;
          rubro?: string;
        };
        Relationships: [];
      };
      indicadores: {
        Row: { automatizacion_id: string; creado_el: string; datos: Json; empresa_id: string; fecha: string; id: string };
        Insert: { automatizacion_id: string; creado_el?: string; datos: Json; empresa_id: string; fecha: string; id?: string };
        Update: { automatizacion_id?: string; creado_el?: string; datos?: Json; empresa_id?: string; fecha?: string; id?: string };
        Relationships: [
          {
            foreignKeyName: "indicadores_automatizacion_id_fkey";
            columns: ["automatizacion_id"];
            isOneToOne: false;
            referencedRelation: "automatizaciones_activas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "indicadores_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      planillas_elegidas: {
        Row: {
          archivo_id: string;
          cuenta: string;
          elegida_el: string;
          empresa_id: string;
          nombre: string | null;
        };
        Insert: {
          archivo_id: string;
          cuenta: string;
          elegida_el?: string;
          empresa_id: string;
          nombre?: string | null;
        };
        Update: {
          archivo_id?: string;
          cuenta?: string;
          elegida_el?: string;
          empresa_id?: string;
          nombre?: string | null;
        };
        Relationships: [];
      };
      pedidos_automatizacion: {
        Row: {
          actualizado_el: string;
          automatizacion: string | null;
          creado_el: string;
          empresa_id: string;
          estado: string;
          id: string;
          origen: string;
          respuesta: string | null;
          texto: string;
          usuario_id: string | null;
        };
        Insert: {
          actualizado_el?: string;
          automatizacion?: string | null;
          creado_el?: string;
          empresa_id: string;
          estado?: string;
          id?: string;
          origen?: string;
          respuesta?: string | null;
          texto: string;
          usuario_id?: string | null;
        };
        Update: {
          actualizado_el?: string;
          automatizacion?: string | null;
          creado_el?: string;
          empresa_id?: string;
          estado?: string;
          id?: string;
          origen?: string;
          respuesta?: string | null;
          texto?: string;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "pedidos_automatizacion_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      mantenimiento: {
        Row: { actualizado_el: string; clave: string; valor: string };
        Insert: { actualizado_el?: string; clave: string; valor: string };
        Update: { actualizado_el?: string; clave?: string; valor?: string };
        Relationships: [];
      };
      mensajes: {
        Row: {
          atendido_el: string | null;
          atendido_por: string | null;
          automatizacion_id: string | null;
          canal: string;
          categoria: string | null;
          contacto: string;
          derivar: boolean | null;
          direccion: string;
          empresa_id: string;
          fecha: string;
          id: string;
          insatisfecho: boolean | null;
          mensaje_id: string | null;
          no_entregado: string | null;
          no_entregado_el: string | null;
          motivo: string | null;
          nombre: string | null;
          puntaje: number | null;
          texto: string;
        };
        Insert: {
          atendido_el?: string | null;
          atendido_por?: string | null;
          automatizacion_id?: string | null;
          canal: string;
          categoria?: string | null;
          contacto: string;
          derivar?: boolean | null;
          direccion: string;
          empresa_id: string;
          fecha?: string;
          id?: string;
          insatisfecho?: boolean | null;
          mensaje_id?: string | null;
          no_entregado?: string | null;
          no_entregado_el?: string | null;
          motivo?: string | null;
          nombre?: string | null;
          puntaje?: number | null;
          texto: string;
        };
        Update: {
          atendido_el?: string | null;
          atendido_por?: string | null;
          automatizacion_id?: string | null;
          canal?: string;
          categoria?: string | null;
          contacto?: string;
          derivar?: boolean | null;
          direccion?: string;
          empresa_id?: string;
          fecha?: string;
          id?: string;
          insatisfecho?: boolean | null;
          mensaje_id?: string | null;
          no_entregado?: string | null;
          no_entregado_el?: string | null;
          motivo?: string | null;
          nombre?: string | null;
          puntaje?: number | null;
          texto?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mensajes_automatizacion_id_fkey";
            columns: ["automatizacion_id"];
            isOneToOne: false;
            referencedRelation: "automatizaciones_activas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mensajes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      perfiles: {
        Row: { creado_el: string; empresa_id: string; id: string; rol: string };
        Insert: { creado_el?: string; empresa_id: string; id: string; rol?: string };
        Update: { creado_el?: string; empresa_id?: string; id?: string; rol?: string };
        Relationships: [
          {
            foreignKeyName: "perfiles_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      suscripciones: {
        Row: { baja_desde: string | null; baja_el: string | null; creada_el: string; empresa_id: string; id: string; mail: string };
        Insert: { baja_desde?: string | null; baja_el?: string | null; creada_el?: string; empresa_id: string; id: string; mail: string };
        Update: { baja_desde?: string | null; baja_el?: string | null; creada_el?: string; empresa_id?: string; id?: string; mail?: string };
        Relationships: [
          {
            foreignKeyName: "suscripciones_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      crear_empresa: {
        Args: { p_herramientas: string[]; p_nombre: string; p_rubro: string };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
