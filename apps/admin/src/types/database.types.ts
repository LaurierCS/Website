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
      is_admin: { Args: never; Returns: boolean }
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
      event_attendance: {
        Row: {
          added_by: string | null
          answers: NonNullable<Json>
          created_at: string
          email: string
          event_id: string
          first_name: string
          id: string
          last_name: string
          source: string
        }
        Insert: {
          added_by?: string | null
          answers?: NonNullable<Json>
          created_at?: string
          email: string
          event_id: string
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
      event_hosts: {
        Row: {
          event_id: string
          guest_id: string | null
          id: string
          sort_order: number
          team_id: string | null
        }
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
      photo_guests: {
        Row: {
          guest_id: string
          photo_id: string
          sort_order: number
        }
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
      site_data_versions: {
        Row: {
          area: string
          version: number
        }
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
      checkin_window: {
        Args: { e: Omit<Database["v2"]["Tables"]["events"]["Row"], "checkin_window"> }
        Returns: unknown
      }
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
      import_event_hosts: {
        Args: { rows: Json }
        Returns: undefined
      }
      import_event_related: {
        Args: { rows: Json }
        Returns: undefined
      }
      import_events: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_guests: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
      }
      import_photo_guests: {
        Args: { rows: Json }
        Returns: undefined
      }
      import_team: {
        Args: { changed_rows: Json; new_rows: Json }
        Returns: undefined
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
