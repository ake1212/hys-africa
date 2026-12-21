// Generated from the Supabase schema (Phase 1). Regenerate after migrations.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
          target_organisation_id: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_organisation_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_organisation_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_target_organisation_id_fkey"
            columns: ["target_organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          accepted_at: string
          document: string
          id: number
          user_id: string
          version: string
        }
        Insert: {
          accepted_at?: string
          document: string
          id?: never
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          document?: string
          id?: never
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      counties: {
        Row: { code: number; name: string; region: string }
        Insert: { code: number; name: string; region: string }
        Update: { code?: number; name?: string; region?: string }
        Relationships: []
      }
      organisation_join_codes: {
        Row: { code: string; organisation_id: string; updated_at: string }
        Insert: { code: string; organisation_id: string; updated_at?: string }
        Update: { code?: string; organisation_id?: string; updated_at?: string }
        Relationships: [
          {
            foreignKeyName: "organisation_join_codes_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_members: {
        Row: {
          joined_at: string
          organisation_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Insert: {
          joined_at?: string
          organisation_id: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Update: {
          joined_at?: string
          organisation_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_members_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          county_code: number | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          type: Database["public"]["Enums"]["org_type"]
          updated_at: string
        }
        Insert: {
          county_code?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          type: Database["public"]["Enums"]["org_type"]
          updated_at?: string
        }
        Update: {
          county_code?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          type?: Database["public"]["Enums"]["org_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisations_county_code_fkey"
            columns: ["county_code"]
            isOneToOne: false
            referencedRelation: "counties"
            referencedColumns: ["code"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          county_code: number | null
          created_at: string
          date_of_birth: string | null
          full_name: string
          gender: Database["public"]["Enums"]["gender"] | null
          id: string
          interests: string[]
          is_suspended: boolean
          occupation: Database["public"]["Enums"]["occupation"] | null
          onboarded_at: string | null
          preferred_name: string | null
          skills: string[]
          updated_at: string
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          county_code?: number | null
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          gender?: Database["public"]["Enums"]["gender"] | null
          id: string
          interests?: string[]
          is_suspended?: boolean
          occupation?: Database["public"]["Enums"]["occupation"] | null
          onboarded_at?: string | null
          preferred_name?: string | null
          skills?: string[]
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          county_code?: number | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          gender?: Database["public"]["Enums"]["gender"] | null
          id?: string
          interests?: string[]
          is_suspended?: boolean
          occupation?: Database["public"]["Enums"]["occupation"] | null
          onboarded_at?: string | null
          preferred_name?: string | null
          skills?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_county_code_fkey"
            columns: ["county_code"]
            isOneToOne: false
            referencedRelation: "counties"
            referencedColumns: ["code"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["staff_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_organiser: { Args: { p_email: string; p_org: string }; Returns: string }
      admin_list_users: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          account_type: Database["public"]["Enums"]["account_type"]
          county_name: string
          created_at: string
          email: string
          email_confirmed: boolean
          full_name: string
          id: string
          is_suspended: boolean
          last_sign_in_at: string
          onboarded: boolean
          organisation_name: string
          roles: Database["public"]["Enums"]["staff_role"][]
        }[]
      }
      admin_remove_organiser: { Args: { p_org: string; p_user: string }; Returns: undefined }
      admin_set_account_type: {
        Args: { p_type: Database["public"]["Enums"]["account_type"]; p_user: string }
        Returns: undefined
      }
      admin_set_staff_role: {
        Args: {
          p_grant: boolean
          p_role: Database["public"]["Enums"]["staff_role"]
          p_user: string
        }
        Returns: undefined
      }
      admin_set_suspended: { Args: { p_suspended: boolean; p_user: string }; Returns: undefined }
      has_staff_role: {
        Args: { p_role: Database["public"]["Enums"]["staff_role"] }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_org_organiser: { Args: { p_org: string }; Returns: boolean }
      join_organisation: { Args: { p_code: string }; Returns: string }
      leave_organisation: { Args: Record<PropertyKey, never>; Returns: undefined }
      organises_member: { Args: { p_user: string }; Returns: boolean }
      regenerate_join_code: { Args: { p_org: string }; Returns: string }
    }
    Enums: {
      account_type: "participant" | "staff"
      gender: "female" | "male" | "other" | "prefer_not_to_say"
      occupation: "student" | "employed" | "self_employed" | "seeking_work" | "other"
      org_member_role: "member" | "organiser"
      org_type: "institution" | "community"
      staff_role: "admin" | "judge"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
