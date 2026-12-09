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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          provider: string
          updated_at: string
          user_id: string
          verified_until: string
        }
        ComputedFields: never
        Insert: {
          provider: string
          updated_at?: string
          user_id: string
          verified_until: string
        }
        Update: {
          provider?: string
          updated_at?: string
          user_id?: string
          verified_until?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string | null
          date: string
          description: string | null
          id: string
          kind: string | null
          location: string | null
          picture_url: string | null
          time: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date: string
          description?: string | null
          id?: string
          kind?: string | null
          location?: string | null
          picture_url?: string | null
          time?: string | null
          title: string
        }
        Update: {
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          kind?: string | null
          location?: string | null
          picture_url?: string | null
          time?: string | null
          title?: string
        }
        Relationships: []
      }
      site_data_versions: {
        Row: {
          area: string
          version: number
        }
        ComputedFields: never
        Insert: {
          area: string
          version?: number
        }
        Update: {
          area?: string
          version?: number
        }
        Relationships: []
      }
      team: {
        Row: {
          created_at: string | null
          department: string | null
          github_url: string | null
          id: string
          is_public: boolean | null
          linkedin_url: string | null
          name: string
          picture_url: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          department?: string | null
          github_url?: string | null
          id?: string
          is_public?: boolean | null
          linkedin_url?: string | null
          name: string
          picture_url?: string | null
          role?: string | null
        }
        Update: {
          created_at?: string | null
          department?: string | null
          github_url?: string | null
          id?: string
          is_public?: boolean | null
          linkedin_url?: string | null
          name?: string
          picture_url?: string | null
          role?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      import_events: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_team: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  v2: {
    Tables: {
      buildings: {
        Row: {
          code: string
          created_at: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          name?: string
        }
        Relationships: []
      }
      checkin_attempts: {
        Row: {
          created_at: string
          ip_hash: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ip_hash: string
          kind: string
        }
        Update: {
          created_at?: string
          ip_hash?: string
          kind?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          card_logo_path: string | null
          colour: string
          created_at: string
          id: string
          link: string | null
          logo_path: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          card_logo_path?: string | null
          colour: string
          created_at?: string
          id?: string
          link?: string | null
          logo_path?: string | null
          name: string
        }
        Update: {
          card_logo_path?: string | null
          colour?: string
          created_at?: string
          id?: string
          link?: string | null
          logo_path?: string | null
          name?: string
        }
        Relationships: []
      }
      doodle_strokes: {
        Row: {
          color: string | null
          created_at: string
          id: number
          points: number[]
          size: number
          tool: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: never
          points: number[]
          size: number
          tool: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: never
          points?: number[]
          size?: number
          tool?: string
        }
        Relationships: []
      }
      event_attendance: {
        Row: {
          added_by: string | null
          answers: NonNullable<Json>
          created_at: string
          email: string
          event_id: string
          feedback_key_hash: string | null
          first_name: string
          id: string
          last_name: string
          source: string
          feedback_window: unknown
        }
        ComputedFields: "feedback_window"
        Insert: {
          added_by?: string | null
          answers?: NonNullable<Json>
          created_at?: string
          email: string
          event_id: string
          feedback_key_hash?: string | null
          first_name: string
          id?: string
          last_name: string
          source: string
        }
        Update: {
          added_by?: string | null
          answers?: NonNullable<Json>
          created_at?: string
          email?: string
          event_id?: string
          feedback_key_hash?: string | null
          first_name?: string
          id?: string
          last_name?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_checkin: {
        Row: {
          code: string | null
          enabled: boolean
          event_id: string
          form_url: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          enabled?: boolean
          event_id: string
          form_url?: string | null
        }
        Update: {
          code?: string | null
          enabled?: boolean
          event_id?: string
          form_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_checkin_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_documents: {
        Row: {
          created_at: string
          event_id: string
          id: string
          kind: string
          path: string | null
          sort_order: number
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          kind?: string
          path?: string | null
          sort_order?: number
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          kind?: string
          path?: string | null
          sort_order?: number
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_documents_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_feedback: {
        Row: {
          attendance_id: string
          comment: string | null
          created_at: string
          event_id: string
          rating: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_id: string
          comment?: string | null
          created_at?: string
          event_id: string
          rating: number
          updated_at?: string
        }
        Update: {
          attendance_id?: string
          comment?: string | null
          created_at?: string
          event_id?: string
          rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_feedback_attendance_id_fkey"
            columns: ["attendance_id"]
            isOneToOne: true
            referencedRelation: "event_attendance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_feedback_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_hosts: {
        Row: {
          event_id: string
          guest_id: string | null
          id: string
          sort_order: number
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          event_id: string
          guest_id?: string | null
          id?: string
          sort_order?: number
          team_id?: string | null
        }
        Update: {
          event_id?: string
          guest_id?: string | null
          id?: string
          sort_order?: number
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_hosts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_hosts_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_hosts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team"
            referencedColumns: ["id"]
          },
        ]
      }
      event_partners: {
        Row: {
          company_id: string
          event_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          event_id: string
          sort_order?: number
        }
        Update: {
          company_id?: string
          event_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_partners_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_partners_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_related: {
        Row: {
          event_id: string
          related_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          event_id: string
          related_id: string
          sort_order?: number
        }
        Update: {
          event_id?: string
          related_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_related_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_related_related_id_fkey"
            columns: ["related_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_topics: {
        Row: {
          event_id: string
          icon: string | null
          id: string
          sort_order: number
          text: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          icon?: string | null
          id?: string
          sort_order?: number
          text: string
        }
        Update: {
          event_id?: string
          icon?: string | null
          id?: string
          sort_order?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_topics_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          building_code: string | null
          category: string
          created_at: string
          date: string
          description: string | null
          dress_code: string | null
          end_time: string | null
          format: string
          highlights: string[]
          id: string
          location: string | null
          meeting_url: string | null
          poster_path: string | null
          primary_colour: string | null
          room: string | null
          secondary_colour: string | null
          slug: string | null
          start_time: string | null
          stream_url: string | null
          title: string
          checkin_window: unknown
        }
        ComputedFields: "checkin_window"
        Insert: {
          building_code?: string | null
          category: string
          created_at?: string
          date: string
          description?: string | null
          dress_code?: string | null
          end_time?: string | null
          format?: string
          highlights?: string[]
          id?: string
          location?: string | null
          meeting_url?: string | null
          poster_path?: string | null
          primary_colour?: string | null
          room?: string | null
          secondary_colour?: string | null
          slug?: string | null
          start_time?: string | null
          stream_url?: string | null
          title: string
        }
        Update: {
          building_code?: string | null
          category?: string
          created_at?: string
          date?: string
          description?: string | null
          dress_code?: string | null
          end_time?: string | null
          format?: string
          highlights?: string[]
          id?: string
          location?: string | null
          meeting_url?: string | null
          poster_path?: string | null
          primary_colour?: string | null
          room?: string | null
          secondary_colour?: string | null
          slug?: string | null
          start_time?: string | null
          stream_url?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_building_code_fkey"
            columns: ["building_code"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["code"]
          },
        ]
      }
      guests: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          link_url: string | null
          name: string
          picture_path: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          link_url?: string | null
          name: string
          picture_path?: string | null
          title?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          link_url?: string | null
          name?: string
          picture_path?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      hero_attempts: {
        Row: {
          created_at: string
          ip_hash: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ip_hash: string
          kind: string
        }
        Update: {
          created_at?: string
          ip_hash?: string
          kind?: string
        }
        Relationships: []
      }
      home_settings: {
        Row: {
          drawing_on: boolean
          id: boolean
          room_poster_path: string | null
          sticky_lines: string[]
        }
        ComputedFields: never
        Insert: {
          drawing_on?: boolean
          id?: boolean
          room_poster_path?: string | null
          sticky_lines?: string[]
        }
        Update: {
          drawing_on?: boolean
          id?: boolean
          room_poster_path?: string | null
          sticky_lines?: string[]
        }
        Relationships: []
      }
      photo_guests: {
        Row: {
          guest_id: string
          photo_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          guest_id: string
          photo_id: string
          sort_order?: number
        }
        Update: {
          guest_id?: string
          photo_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "photo_guests_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_guests_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          alt: string | null
          created_at: string
          event_id: string | null
          focus_x: number
          focus_y: number
          height: number
          id: string
          is_team_photo: boolean
          on_event_page: boolean
          path: string
          sort_order: number
          team_sort_order: number
          width: number
        }
        ComputedFields: never
        Insert: {
          alt?: string | null
          created_at?: string
          event_id?: string | null
          focus_x?: number
          focus_y?: number
          height: number
          id?: string
          is_team_photo?: boolean
          on_event_page?: boolean
          path: string
          sort_order?: number
          team_sort_order?: number
          width: number
        }
        Update: {
          alt?: string | null
          created_at?: string
          event_id?: string | null
          focus_x?: number
          focus_y?: number
          height?: number
          id?: string
          is_team_photo?: boolean
          on_event_page?: boolean
          path?: string
          sort_order?: number
          team_sort_order?: number
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "photos_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          id: string
          label: string
          poll_id: string
          position: number
          votes: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          poll_id: string
          position: number
          votes?: number
        }
        Update: {
          id?: string
          label?: string
          poll_id?: string
          position?: number
          votes?: number
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          closed_at: string | null
          closes_at: string
          created_at: string
          id: string
          question: string
          poll_open: boolean | null
        }
        ComputedFields: "poll_open"
        Insert: {
          closed_at?: string | null
          closes_at: string
          created_at?: string
          id?: string
          question: string
        }
        Update: {
          closed_at?: string | null
          closes_at?: string
          created_at?: string
          id?: string
          question?: string
        }
        Relationships: []
      }
      site_data_versions: {
        Row: {
          area: string
          version: number
        }
        ComputedFields: never
        Insert: {
          area: string
          version?: number
        }
        Update: {
          area?: string
          version?: number
        }
        Relationships: []
      }
      team: {
        Row: {
          created_at: string
          department: string
          github_url: string | null
          id: string
          is_public: boolean
          linkedin_url: string | null
          name: string
          picture_path: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department: string
          github_url?: string | null
          id?: string
          is_public?: boolean
          linkedin_url?: string | null
          name: string
          picture_path?: string | null
          role?: string | null
        }
        Update: {
          created_at?: string
          department?: string
          github_url?: string | null
          id?: string
          is_public?: boolean
          linkedin_url?: string | null
          name?: string
          picture_path?: string | null
          role?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      checkin_event: {
        Args: Record<PropertyKey, never>
        Returns: {
          closes_at: string
          enabled: boolean
          event_id: string
          opens_at: string
          state: string
          title: string
        }[]
      }
      checkin_recent_attempts: {
        Args: { ip_hash: string }
        Returns: {
          feedbacks: number
          submits: number
          wrong_codes: number
        }[]
      }
      checkin_record_attempt: {
        Args: { ip_hash: string; kind: string }
        Returns: undefined
      }
      checkin_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          attendance: number
          building_code: string
          date: string
          enabled: boolean
          format: string
          opens_at: string
          room: string
          slug: string
          state: string
          title: string
        }[]
      }
      checkin_submit: {
        Args: {
          code: string
          email: string
          feedback_key_hash?: string
          first_name: string
          last_name: string
          source: string
        }
        Returns: {
          checked_in_at: string
          form_url: string
          list_number: number
          result: string
        }[]
      }
      checkin_window: {
        Args: {
          e: Omit<
            Database["v2"]["Tables"]["events"]["Row"],
            Database["v2"]["Tables"]["events"]["ComputedFields"]
          >
        }
        Returns: unknown
      }
      clear_board: { Args: Record<PropertyKey, never>; Returns: number }
      close_poll: { Args: { poll_id: string }; Returns: number }
      feedback_status: {
        Args: { feedback_key_hash: string }
        Returns: {
          building_code: string
          category: string
          closes_at: string
          comment: string
          date: string
          opens_at: string
          rating: number
          room: string
          slug: string
          state: string
          title: string
          updated_at: string
        }[]
      }
      feedback_submit: {
        Args: { comment: string; feedback_key_hash: string; rating: number }
        Returns: string
      }
      feedback_window: {
        Args: {
          a: Omit<
            Database["v2"]["Tables"]["event_attendance"]["Row"],
            Database["v2"]["Tables"]["event_attendance"]["ComputedFields"]
          >
        }
        Returns: unknown
      }
      hero_draw: {
        Args: { color: string; points: number[]; size: number; tool: string }
        Returns: string
      }
      hero_recent_attempts: {
        Args: { ip_hash: string }
        Returns: {
          strokes: number
          votes: number
        }[]
      }
      hero_record_attempt: {
        Args: { ip_hash: string; kind: string }
        Returns: undefined
      }
      hero_vote: { Args: { option_id: string }; Returns: string }
      import_attendance: {
        Args: { event_id: string; rows: Json }
        Returns: {
          added: number
          skipped: number
        }[]
      }
      import_companies: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_event_documents: {
        Args: { changed_rows: Json }
        Returns: undefined
      }
      import_event_hosts: { Args: { rows: Json }; Returns: undefined }
      import_event_related: { Args: { rows: Json }; Returns: undefined }
      import_events: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_guests: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_photo_guests: { Args: { rows: Json }; Returns: undefined }
      import_team: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      lines_fit: {
        Args: { lines: string[]; max_length: number }
        Returns: boolean
      }
      open_poll: {
        Args: Record<PropertyKey, never>
        Returns: {
          closed_at: string | null
          closes_at: string
          created_at: string
          id: string
          question: string
        }[]
        SetofOptions: {
          from: "*"
          to: "polls"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      poll_open: {
        Args: {
          p: Omit<
            Database["v2"]["Tables"]["polls"]["Row"],
            Database["v2"]["Tables"]["polls"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      reorder_event_photos: {
        Args: { for_event: string; photo_ids: string[] }
        Returns: undefined
      }
      reorder_guest_photos: {
        Args: { for_guest: string; photo_ids: string[] }
        Returns: undefined
      }
      reorder_team_photos: { Args: { photo_ids: string[] }; Returns: undefined }
      require_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
      start_poll: {
        Args: { closes_at: string; options: string[]; question: string }
        Returns: string
      }
      stroke_points_fit: {
        Args: { points: number[]; tool: string }
        Returns: boolean
      }
      undo_recent_strokes: { Args: Record<PropertyKey, never>; Returns: number }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
  v2: {
    Enums: {},
  },
} as const
