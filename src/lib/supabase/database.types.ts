// Generated from the Supabase schema (Phase 2). Regenerate after migrations.
// Hand edit: challenge_problems is an internal function, not a column the API
// can read, so it is left out of the challenges row type.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      advancement: {
        Row: {
          added_at: string
          added_by: string | null
          challenge_id: string
          entrant_name: string
          member_ids: string[]
          note: string
          place: number | null
          source: Database["public"]["Enums"]["advancement_source"]
          submission_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "advancement_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advancement_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advancement_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      appeals: {
        Row: {
          challenge_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          details: string
          filed_by: string | null
          id: string
          reason: Database["public"]["Enums"]["appeal_reason"]
          response: string
          status: Database["public"]["Enums"]["appeal_status"]
          submission_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "appeals_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appeals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appeals_filed_by_fkey"
            columns: ["filed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appeals_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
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
      certificates: {
        Row: {
          challenge_id: string
          challenge_title: string
          code: string
          entries: number | null
          id: string
          issued_at: string
          kind: Database["public"]["Enums"]["certificate_kind"]
          organisation_name: string | null
          place: number | null
          recipient_name: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          season_name: string | null
          stage: Database["public"]["Enums"]["challenge_stage"]
          submission_id: string | null
          team_name: string | null
          total: number | null
          track_slug: string
          updated_at: string | null
          user_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "certificates_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_judges: {
        Row: {
          added_at: string
          added_by: string | null
          challenge_id: string
          judge_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "challenge_judges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_criteria: {
        Row: {
          challenge_id: string
          description: string
          id: number
          max_points: number
          name: string
          position: number
        }
        Insert: {
          challenge_id: string
          description?: string
          id?: never
          max_points: number
          name: string
          position: number
        }
        Update: {
          challenge_id?: string
          description?: string
          id?: never
          max_points?: number
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "challenge_criteria_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_entries: {
        Row: {
          challenge_id: string
          id: string
          registered_at: string
          status: Database["public"]["Enums"]["entry_status"]
          team_id: string | null
          user_id: string
          withdrawn_at: string | null
        }
        Insert: {
          challenge_id: string
          id?: string
          registered_at?: string
          status?: Database["public"]["Enums"]["entry_status"]
          user_id: string
          withdrawn_at?: string | null
        }
        Update: {
          challenge_id?: string
          id?: string
          registered_at?: string
          status?: Database["public"]["Enums"]["entry_status"]
          user_id?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "challenge_entries_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenge_entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_results: {
        Row: {
          challenge_id: string
          criteria: Json
          entrant_name: string
          is_team: boolean
          judges: number
          member_ids: string[]
          place: number
          submission_id: string
          total: number
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "challenge_results_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenge_results_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          advance_quota: number | null
          advancement_published_at: string | null
          appeal_days: number
          background: string
          cancel_reason: string | null
          cancelled_at: string | null
          community: string
          created_at: string
          created_by: string | null
          eligibility: string
          entry_mode: Database["public"]["Enums"]["entry_mode"]
          expected_submission: string
          id: string
          limitations: string
          materials: string
          max_age: number
          max_entries: number | null
          min_age: number
          opportunities: string
          organisation_id: string | null
          peoples_choice: boolean
          problem: string
          published_at: string | null
          registration_closes_at: string | null
          registration_opens_at: string | null
          requires_advancement: boolean
          resources: string
          results_at: string | null
          results_released_at: string | null
          rewards: string
          safety: string
          season_id: string | null
          slug: string
          stage: Database["public"]["Enums"]["challenge_stage"]
          status: Database["public"]["Enums"]["challenge_status"]
          submission_deadline: string | null
          summary: string
          team_max: number | null
          team_min: number | null
          tie_break: string
          time_limit: string
          title: string
          track_slug: string
          updated_at: string
        }
        Insert: {
          advance_quota?: number | null
          appeal_days?: number
          background?: string
          community?: string
          eligibility?: string
          entry_mode?: Database["public"]["Enums"]["entry_mode"]
          expected_submission?: string
          limitations?: string
          materials?: string
          max_age?: number
          max_entries?: number | null
          min_age?: number
          opportunities?: string
          organisation_id?: string | null
          peoples_choice?: boolean
          problem?: string
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          requires_advancement?: boolean
          resources?: string
          results_at?: string | null
          rewards?: string
          safety?: string
          season_id?: string | null
          stage?: Database["public"]["Enums"]["challenge_stage"]
          submission_deadline?: string | null
          summary?: string
          team_max?: number | null
          team_min?: number | null
          tie_break?: string
          time_limit?: string
          title: string
          track_slug: string
        }
        Update: {
          advance_quota?: number | null
          appeal_days?: number
          background?: string
          community?: string
          eligibility?: string
          entry_mode?: Database["public"]["Enums"]["entry_mode"]
          expected_submission?: string
          limitations?: string
          materials?: string
          max_age?: number
          max_entries?: number | null
          min_age?: number
          opportunities?: string
          organisation_id?: string | null
          peoples_choice?: boolean
          problem?: string
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          requires_advancement?: boolean
          resources?: string
          results_at?: string | null
          rewards?: string
          safety?: string
          season_id?: string | null
          stage?: Database["public"]["Enums"]["challenge_stage"]
          submission_deadline?: string | null
          summary?: string
          team_max?: number | null
          team_min?: number | null
          tie_break?: string
          time_limit?: string
          title?: string
          track_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenges_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenges_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenges_track_slug_fkey"
            columns: ["track_slug"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["slug"]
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
        Row: {
          code: number
          name: string
          region: string
        }
        Insert: {
          code: number
          name: string
          region: string
        }
        Update: {
          code?: number
          name?: string
          region?: string
        }
        Relationships: []
      }
      judge_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          challenge_id: string
          conflict_reason: string | null
          feedback: string
          flag: string | null
          flag_note: string
          id: string
          judge_id: string
          no_conflict_at: string | null
          scored_at: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          submission_id: string
          updated_at: string
          version: number
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "judge_assignments_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "judge_assignments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      judge_scores: {
        Row: {
          assignment_id: string
          criterion_id: number
          points: number
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "judge_scores_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "judge_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "judge_scores_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "challenge_criteria"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          email_judging: boolean
          email_reminders: boolean
          email_results: boolean
          email_teams: boolean
          updated_at: string
          user_id: string
          whatsapp_number: string | null
          whatsapp_opt_in: boolean
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      organisation_join_codes: {
        Row: {
          code: string
          organisation_id: string
          updated_at: string
        }
        Insert: {
          code: string
          organisation_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          organisation_id?: string
          updated_at?: string
        }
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
      peoples_choice_votes: {
        Row: {
          challenge_id: string
          submission_id: string
          voted_at: string
          voter_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "peoples_choice_votes_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peoples_choice_votes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peoples_choice_votes_voter_id_fkey"
            columns: ["voter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolios: {
        Row: {
          bio: string
          hidden_challenges: string[]
          is_public: boolean
          share_token: string
          show_feedback: boolean
          show_scores: boolean
          updated_at: string
          user_id: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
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
      seasons: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          is_active: boolean
          name: string
          starts_on: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          is_active?: boolean
          name: string
          starts_on: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          is_active?: boolean
          name?: string
          starts_on?: string
        }
        Relationships: []
      }
      submission_files: {
        Row: {
          created_at: string
          id: string
          kind: "photo" | "pdf"
          name: string
          path: string
          removed_at: string | null
          size_bytes: number
          submission_id: string
          uploaded_by: string | null
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "submission_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_versions: {
        Row: {
          body: string
          file_ids: string[]
          id: number
          links: Json
          submission_id: string
          submitted_at: string
          submitted_by: string | null
          title: string
          version: number
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "submission_versions_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          body: string
          challenge_id: string
          created_at: string
          id: string
          links: Json
          status: Database["public"]["Enums"]["submission_status"]
          submitted_at: string | null
          team_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
          user_id: string | null
          version: number
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "submissions_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          captain_id: string | null
          challenge_id: string
          created_at: string
          id: string
          invite_code: string
          name: string
          updated_at: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: [
          {
            foreignKeyName: "teams_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      tracks: {
        Row: {
          is_active: boolean
          name: string
          position: number
          slug: string
        }
        Insert: {
          is_active?: boolean
          name: string
          position: number
          slug: string
        }
        Update: {
          is_active?: boolean
          name?: string
          position?: number
          slug?: string
        }
        Relationships: []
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
      add_challenge_judge: { Args: { p_challenge: string; p_judge: string }; Returns: undefined }
      add_submission_file: {
        Args: { p_name: string; p_path: string; p_submission: string }
        Returns: string
      }
      add_to_advancement: {
        Args: { p_challenge: string; p_note: string; p_submission: string }
        Returns: undefined
      }
      admin_add_organiser: {
        Args: { p_email: string; p_org: string }
        Returns: string
      }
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
      admin_remove_organiser: {
        Args: { p_org: string; p_user: string }
        Returns: undefined
      }
      admin_set_account_type: {
        Args: {
          p_type: Database["public"]["Enums"]["account_type"]
          p_user: string
        }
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
      admin_set_suspended: {
        Args: { p_suspended: boolean; p_user: string }
        Returns: undefined
      }
      advancement_list: {
        Args: { p_challenge: string }
        Returns: {
          added_at: string
          entrant_name: string
          is_me: boolean
          note: string
          place: number
          source: Database["public"]["Enums"]["advancement_source"]
          submission_id: string
        }[]
      }
      assign_judges: { Args: { p_challenge: string; p_per_entry: number }; Returns: number }
      assignment_context: {
        Args: { p_assignment: string }
        Returns: {
          challenge_id: string
          challenge_slug: string
          challenge_title: string
          entrant_name: string
          is_team: boolean
          members: string | null
          organisations: string | null
          results_released: boolean
          submission_id: string
          version: number
        }[]
      }
      can_manage_challenge: { Args: { p_challenge: string }; Returns: boolean }
      cancel_challenge: {
        Args: { p_challenge: string; p_reason: string }
        Returns: undefined
      }
      cast_vote: {
        Args: { p_challenge: string; p_submission: string }
        Returns: undefined
      }
      challenge_appeals: {
        Args: { p_challenge: string }
        Returns: {
          appeal_id: string
          created_at: string
          decided_at: string
          decided_by_name: string
          details: string
          entrant_name: string
          filed_by_name: string
          on_list: boolean
          place: number
          reason: Database["public"]["Enums"]["appeal_reason"]
          response: string
          status: Database["public"]["Enums"]["appeal_status"]
          submission_id: string
          total: number
        }[]
      }
      challenge_entrants: {
        Args: { p_challenge: string }
        Returns: {
          age: number | null
          county_name: string | null
          full_name: string
          organisation_name: string | null
          registered_at: string
          status: Database["public"]["Enums"]["entry_status"]
          submitted_version: number | null
          team_name: string | null
          user_id: string
        }[]
      }
      challenge_entry_counts: {
        Args: { p_challenges: string[] }
        Returns: {
          challenge_id: string
          registered: number
          teams: number
        }[]
      }
      challenge_leaderboard: {
        Args: { p_challenge: string }
        Returns: {
          entrant_name: string
          is_me: boolean
          is_team: boolean
          organisation_name: string | null
          place: number
          total: number
        }[]
      }
      challenge_publish_checklist: {
        Args: { p_challenge: string }
        Returns: string[]
      }
      challenge_ranking: {
        Args: { p_challenge: string }
        Returns: {
          criteria: Json
          entrant_name: string
          is_team: boolean
          judges: number
          place: number
          spread: number | null
          submission_id: string
          tied: boolean
          total: number
        }[]
      }
      challenge_submissions: {
        Args: { p_challenge: string }
        Returns: {
          active: boolean
          entrant_name: string
          links: number
          pdfs: number
          photos: number
          submission_id: string
          submitted_at: string
          team_id: string | null
          version: number
        }[]
      }
      copy_challenge: {
        Args: { p_challenge: string; p_org?: string }
        Returns: string
      }
      create_team: {
        Args: { p_challenge: string; p_name: string }
        Returns: string
      }
      decide_appeal: {
        Args: { p_appeal: string; p_response: string; p_upheld: boolean }
        Returns: undefined
      }
      declare_conflict: { Args: { p_assignment: string; p_conflict: boolean; p_reason: string }; Returns: undefined }
      file_appeal: {
        Args: { p_challenge: string; p_details: string; p_reason: string }
        Returns: string
      }
      has_staff_role: {
        Args: { p_role: Database["public"]["Enums"]["staff_role"] }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_entrant: { Args: { p_submission: string }; Returns: boolean }
      is_org_organiser: { Args: { p_org: string }; Returns: boolean }
      join_organisation: { Args: { p_code: string }; Returns: string }
      join_team: { Args: { p_code: string }; Returns: string }
      judges_file: { Args: { p_file: string }; Returns: boolean }
      judges_version: { Args: { p_submission: string; p_version: number }; Returns: boolean }
      judging_overview: {
        Args: { p_challenge: string }
        Returns: {
          assignment_id: string
          conflict_reason: string | null
          entrant_name: string
          feedback: string
          flag: string | null
          flag_note: string
          judge_id: string
          judge_name: string
          no_conflict: boolean
          scored_at: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          submission_id: string
          total: number | null
        }[]
      }
      leave_organisation: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      leave_team: { Args: { p_team: string }; Returns: string }
      list_judges: {
        Args: Record<PropertyKey, never>
        Returns: { full_name: string; organises: string | null; user_id: string }[]
      }
      make_team_captain: {
        Args: { p_team: string; p_user: string }
        Returns: undefined
      }
      my_advancements: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge_id: string
          season_id: string
          stage: Database["public"]["Enums"]["challenge_stage"]
          track_slug: string
        }[]
      }
      my_appeal: {
        Args: { p_challenge: string }
        Returns: {
          appeal_id: string
          can_appeal: boolean
          created_at: string
          decided_at: string
          details: string
          reason: Database["public"]["Enums"]["appeal_reason"]
          response: string
          status: Database["public"]["Enums"]["appeal_status"]
          window_ends: string
        }[]
      }
      my_assignments: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string
          challenge_id: string
          challenge_slug: string
          challenge_title: string
          entrant_name: string
          is_team: boolean
          no_conflict: boolean
          results_at: string | null
          results_released: boolean
          scored_at: string | null
          status: Database["public"]["Enums"]["assignment_status"]
          submission_title: string
          total: number | null
          track_slug: string
        }[]
      }
      my_result: {
        Args: { p_challenge: string }
        Returns: {
          criteria: Json
          entrant_name: string
          entries: number
          feedback: Json
          judges: number
          place: number
          total: number
        }[]
      }
      my_results: {
        Args: Record<PropertyKey, never>
        Returns: {
          advance_quota: number
          advanced: boolean
          advancement_published: boolean
          appeal_status: Database["public"]["Enums"]["appeal_status"]
          challenge_id: string
          entries: number
          place: number
          released_at: string
          season_id: string
          slug: string
          stage: Database["public"]["Enums"]["challenge_stage"]
          title: string
          total: number
          track_slug: string
        }[]
      }
      my_teams: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge_id: string
          challenge_slug: string
          challenge_title: string
          invite_code: string
          is_captain: boolean
          members: number
          name: string
          registration_closes_at: string | null
          submission_deadline: string | null
          team_id: string
          team_max: number | null
          team_min: number | null
          track_slug: string
        }[]
      }
      new_team_code: { Args: { p_team: string }; Returns: string }
      open_appeals: {
        Args: Record<PropertyKey, never>
        Returns: {
          appeal_id: string
          challenge_id: string
          challenge_title: string
          created_at: string
          entrant_name: string
        }[]
      }
      organisation_leaderboard: {
        Args: { p_season: string }
        Returns: {
          average: number
          best: number
          entries: number
          is_mine: boolean
          members: number
          organisation_id: string
          organisation_name: string
          place: number
        }[]
      }
      organises_member: { Args: { p_user: string }; Returns: boolean }
      pc_file: { Args: { p_file: string }; Returns: boolean }
      pc_version: {
        Args: { p_submission: string; p_version: number }
        Returns: boolean
      }
      peoples_choice_entries: {
        Args: { p_challenge: string }
        Returns: {
          entrant_name: string
          is_mine: boolean
          is_team: boolean
          my_vote: boolean
          submission_id: string
          title: string
          version: number
          votes: number
        }[]
      }
      peoples_choice_results: {
        Args: { p_challenge: string }
        Returns: {
          entrant_name: string
          is_me: boolean
          is_team: boolean
          place: number
          votes: number
        }[]
      }
      prepare_advancement: { Args: { p_challenge: string }; Returns: number }
      publish_advancement: { Args: { p_challenge: string }; Returns: number }
      publish_challenge: { Args: { p_challenge: string }; Returns: undefined }
      regenerate_join_code: { Args: { p_org: string }; Returns: string }
      register_for_challenge: {
        Args: { p_challenge: string }
        Returns: undefined
      }
      release_results: { Args: { p_challenge: string }; Returns: number }
      remove_assignment: { Args: { p_assignment: string }; Returns: undefined }
      remove_challenge_judge: { Args: { p_challenge: string; p_judge: string }; Returns: undefined }
      remove_from_advancement: {
        Args: { p_challenge: string; p_note: string; p_submission: string }
        Returns: undefined
      }
      remove_submission_file: { Args: { p_file: string }; Returns: boolean }
      remove_team_member: {
        Args: { p_team: string; p_user: string }
        Returns: undefined
      }
      rename_team: {
        Args: { p_name: string; p_team: string }
        Returns: undefined
      }
      save_scores: {
        Args: {
          p_assignment: string
          p_feedback: string
          p_flag: string
          p_flag_note: string
          p_scores: Json
          p_submit: boolean
        }
        Returns: undefined
      }
      save_submission: {
        Args: {
          p_body: string
          p_links: Json
          p_submission: string
          p_title: string
        }
        Returns: undefined
      }
      set_challenge_criteria: {
        Args: { p_challenge: string; p_items: Json }
        Returns: undefined
      }
      start_submission: { Args: { p_challenge: string }; Returns: string }
      submit_submission: { Args: { p_submission: string }; Returns: number }
      team_roster: {
        Args: { p_team: string }
        Returns: {
          full_name: string
          is_captain: boolean
          joined_at: string
          user_id: string
        }[]
      }
      track_leaderboard: {
        Args: { p_season: string; p_track: string }
        Returns: {
          best: number
          challenges: number
          full_name: string
          is_me: boolean
          organisation_name: string | null
          place: number
          points: number
        }[]
      }
      unpublish_challenge: { Args: { p_challenge: string }; Returns: undefined }
      my_portfolio_items: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge_id: string
          slug: string
          title: string
          track_slug: string
          stage: Database["public"]["Enums"]["challenge_stage"]
          season_name: string | null
          released_at: string
          place: number
          entries: number
          total: number
          is_team: boolean
          team_name: string | null
          advanced: boolean
          peoples_choice: boolean
          feedback: string[]
          certificate_code: string | null
          certificate_kind: Database["public"]["Enums"]["certificate_kind"] | null
          certificate_revoked: boolean
        }[]
      }
      my_portfolio_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string
          hidden_challenges: string[]
          is_public: boolean
          share_token: string
          show_feedback: boolean
          show_scores: boolean
        }[]
      }
      public_portfolio: {
        Args: { p_token: string }
        Returns: {
          bio: string
          county: string | null
          full_name: string
          interests: string[]
          member_since: string
          organisation_name: string | null
          show_scores: boolean
          skills: string[]
        }[]
      }
      public_portfolio_items: {
        Args: { p_token: string }
        Returns: {
          slug: string
          title: string
          track_slug: string
          stage: Database["public"]["Enums"]["challenge_stage"]
          season_name: string | null
          released_at: string
          place: number | null
          entries: number | null
          total: number | null
          team_name: string | null
          advanced: boolean
          peoples_choice: boolean
          feedback: string[]
          certificate_code: string | null
          certificate_kind: Database["public"]["Enums"]["certificate_kind"] | null
        }[]
      }
      reset_portfolio_link: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      revoke_certificate: {
        Args: { p_code: string; p_reason: string }
        Returns: undefined
      }
      set_portfolio_hidden: {
        Args: { p_challenge: string; p_hidden: boolean }
        Returns: undefined
      }
      update_portfolio: {
        Args: { p_bio: string; p_public: boolean; p_show_feedback: boolean; p_show_scores: boolean }
        Returns: undefined
      }
      verify_certificate: {
        Args: { p_code: string }
        Returns: {
          challenge_slug: string | null
          challenge_title: string
          code: string
          entries: number | null
          is_mine: boolean
          issued_at: string
          kind: Database["public"]["Enums"]["certificate_kind"]
          organisation_name: string | null
          place: number | null
          recipient_name: string
          revoke_reason: string | null
          revoked_at: string | null
          season_name: string | null
          stage: Database["public"]["Enums"]["challenge_stage"]
          team_name: string | null
          track_slug: string
          updated_at: string | null
        }[]
      }
      claim_deliveries: {
        Args: { p_limit?: number; p_secret: string }
        Returns: {
          attempts: number
          body: string
          channel: string
          delivery_id: string
          email: string
          full_name: string | null
          kind: string
          link: string | null
          title: string
          whatsapp_number: string | null
        }[]
      }
      complete_delivery: {
        Args: { p_error?: string; p_id: string; p_secret: string; p_status: string }
        Returns: undefined
      }
      delivery_stats: {
        Args: Record<PropertyKey, never>
        Returns: { channel: string; last_error: string | null; n: number; status: string }[]
      }
      mark_notifications_read: {
        Args: { p_id?: string }
        Returns: number
      }
      open_notification: {
        Args: { p_id: string }
        Returns: string | null
      }
      update_notification_settings: {
        Args: {
          p_judging: boolean
          p_reminders: boolean
          p_results: boolean
          p_teams: boolean
          p_whatsapp: boolean
          p_whatsapp_number: string | null
        }
        Returns: undefined
      }
      withdraw_from_challenge: {
        Args: { p_challenge: string }
        Returns: undefined
      }
    }
    Enums: {
      account_type: "participant" | "staff"
      advancement_source: "quota" | "tie" | "added"
      appeal_reason: "scoring" | "conflict" | "process" | "other"
      appeal_status: "open" | "upheld" | "dismissed"
      assignment_status: "assigned" | "conflict" | "scored"
      certificate_kind: "participation" | "qualifier" | "winner"
      challenge_stage:
        | "discovery"
        | "qualifier"
        | "regional"
        | "national"
        | "continental"
      challenge_status: "draft" | "published" | "cancelled"
      entry_mode: "individual" | "team"
      entry_status: "registered" | "withdrawn"
      gender: "female" | "male" | "other" | "prefer_not_to_say"
      occupation:
        | "student"
        | "employed"
        | "self_employed"
        | "seeking_work"
        | "other"
      org_member_role: "member" | "organiser"
      org_type: "institution" | "community"
      staff_role: "admin" | "judge"
      submission_status: "draft" | "submitted"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      appeal_status: ["open", "upheld", "dismissed"],
      appeal_reason: ["scoring", "conflict", "process", "other"],
      advancement_source: ["quota", "tie", "added"],
      account_type: ["participant", "staff"],
      assignment_status: ["assigned", "conflict", "scored"],
      certificate_kind: ["participation", "qualifier", "winner"],
      challenge_stage: [
        "discovery",
        "qualifier",
        "regional",
        "national",
        "continental",
      ],
      challenge_status: ["draft", "published", "cancelled"],
      entry_mode: ["individual", "team"],
      entry_status: ["registered", "withdrawn"],
      gender: ["female", "male", "other", "prefer_not_to_say"],
      occupation: [
        "student",
        "employed",
        "self_employed",
        "seeking_work",
        "other",
      ],
      org_member_role: ["member", "organiser"],
      org_type: ["institution", "community"],
      staff_role: ["admin", "judge"],
      submission_status: ["draft", "submitted"],
    },
  },
} as const
