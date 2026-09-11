/**
 * Tipos del esquema de Supabase, escritos a mano a partir de
 * supabase/migrations/. Para regenerarlos contra el proyecto real:
 *
 *   npx supabase gen types typescript --linked > lib/supabase/database.types.ts
 *
 * o, con el stack local corriendo, `--local` en lugar de `--linked`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      lines: {
        Row: {
          id: string;
          name: string;
          color: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          color: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          color?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      routes: {
        Row: {
          id: string;
          name: string;
          full_name: string;
          line_id: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          full_name: string;
          line_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          full_name?: string;
          line_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "routes_line_id_fkey";
            columns: ["line_id"];
            isOneToOne: false;
            referencedRelation: "lines";
            referencedColumns: ["id"];
          },
        ];
      };
      route_directions: {
        Row: {
          route_id: string;
          direction: number;
          label: string;
          headsign: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          route_id: string;
          direction: number;
          label: string;
          headsign?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          route_id?: string;
          direction?: number;
          label?: string;
          headsign?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "route_directions_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["id"];
          },
        ];
      };
      stops: {
        Row: {
          id: number;
          route_id: string;
          direction: number;
          sequence: number;
          name: string;
          latitude: number;
          longitude: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          route_id: string;
          direction: number;
          sequence: number;
          name: string;
          latitude: number;
          longitude: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          route_id?: string;
          direction?: number;
          sequence?: number;
          name?: string;
          latitude?: number;
          longitude?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stops_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["id"];
          },
        ];
      };
      route_shapes: {
        Row: {
          route_id: string;
          direction: number;
          path: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          route_id: string;
          direction: number;
          path: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          route_id?: string;
          direction?: number;
          path?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "route_shapes_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["id"];
          },
        ];
      };
      favorites: {
        Row: {
          user_id: string;
          route_id: string;
          preferred_direction: number | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          route_id: string;
          preferred_direction?: number | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          route_id?: string;
          preferred_direction?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

/** Fila de `routes` con su línea resuelta, la forma que consume la web. */
export type RouteWithLine = Database["public"]["Tables"]["routes"]["Row"] & {
  lines: Pick<
    Database["public"]["Tables"]["lines"]["Row"],
    "id" | "name" | "color"
  > | null;
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Favorite = Database["public"]["Tables"]["favorites"]["Row"];
