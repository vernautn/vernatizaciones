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
          empresa_id: string;
          estado: string;
          id: string;
          n8n_workflow_id: string | null;
          tipo: string;
          token_formulario: string | null;
          ultima_ejecucion_el: string | null;
        };
        Insert: {
          actualizada_el?: string;
          config?: Json;
          creada_el?: string;
          empresa_id: string;
          estado?: string;
          id?: string;
          n8n_workflow_id?: string | null;
          tipo: string;
          token_formulario?: string | null;
          ultima_ejecucion_el?: string | null;
        };
        Update: {
          actualizada_el?: string;
          config?: Json;
          creada_el?: string;
          empresa_id?: string;
          estado?: string;
          id?: string;
          n8n_workflow_id?: string | null;
          tipo?: string;
          token_formulario?: string | null;
          ultima_ejecucion_el?: string | null;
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
      mensajes: {
        Row: {
          automatizacion_id: string | null;
          canal: string;
          contacto: string;
          direccion: string;
          empresa_id: string;
          fecha: string;
          id: string;
          mensaje_id: string | null;
          nombre: string | null;
          texto: string;
        };
        Insert: {
          automatizacion_id?: string | null;
          canal: string;
          contacto: string;
          direccion: string;
          empresa_id: string;
          fecha?: string;
          id?: string;
          mensaje_id?: string | null;
          nombre?: string | null;
          texto: string;
        };
        Update: {
          automatizacion_id?: string | null;
          canal?: string;
          contacto?: string;
          direccion?: string;
          empresa_id?: string;
          fecha?: string;
          id?: string;
          mensaje_id?: string | null;
          nombre?: string | null;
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
