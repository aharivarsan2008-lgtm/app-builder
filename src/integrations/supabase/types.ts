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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      call_attempts: {
        Row: {
          attempt_number: number
          created_at: string
          ended_at: string | null
          id: string
          initiated_at: string
          occurrence_id: string
          provider_call_id: string | null
          result: string
        }
        Insert: {
          attempt_number: number
          created_at?: string
          ended_at?: string | null
          id?: string
          initiated_at?: string
          occurrence_id: string
          provider_call_id?: string | null
          result?: string
        }
        Update: {
          attempt_number?: number
          created_at?: string
          ended_at?: string | null
          id?: string
          initiated_at?: string
          occurrence_id?: string
          provider_call_id?: string | null
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_attempts_occurrence_id_fkey"
            columns: ["occurrence_id"]
            isOneToOne: false
            referencedRelation: "reminder_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      medicines: {
        Row: {
          created_at: string
          current_stock: number
          id: string
          low_stock_threshold: number
          name: string
          quantity_per_confirmed_dose: number
          unit_label: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_stock?: number
          id?: string
          low_stock_threshold?: number
          name: string
          quantity_per_confirmed_dose?: number
          unit_label?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          current_stock?: number
          id?: string
          low_stock_threshold?: number
          name?: string
          quantity_per_confirmed_dose?: number
          unit_label?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medicines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          phone_number: string
          preferred_language: string | null
          preferred_voice: string
          timezone: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          phone_number?: string
          preferred_language?: string | null
          preferred_voice?: string
          timezone?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          phone_number?: string
          preferred_language?: string | null
          preferred_voice?: string
          timezone?: string
        }
        Relationships: []
      }
      reminder_occurrences: {
        Row: {
          call_count: number
          completed_at: string | null
          created_at: string
          id: string
          next_call_at: string | null
          reminder_id: string
          scheduled_at: string
          status: string
        }
        Insert: {
          call_count?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          next_call_at?: string | null
          reminder_id: string
          scheduled_at: string
          status?: string
        }
        Update: {
          call_count?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          next_call_at?: string | null
          reminder_id?: string
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_occurrences_reminder_id_fkey"
            columns: ["reminder_id"]
            isOneToOne: false
            referencedRelation: "reminders"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          category: string
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          language: string
          medicine_id: string | null
          phone_number: string
          reminder_time: string
          repeat_type: string
          selected_days: number[]
          spoken_message: string
          start_date: string
          title: string
          user_id: string
          voice: string
        }
        Insert: {
          category: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          language?: string
          medicine_id?: string | null
          phone_number?: string
          reminder_time: string
          repeat_type?: string
          selected_days?: number[]
          spoken_message: string
          start_date?: string
          title: string
          user_id?: string
          voice?: string
        }
        Update: {
          category?: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          language?: string
          medicine_id?: string | null
          phone_number?: string
          reminder_time?: string
          repeat_type?: string
          selected_days?: number[]
          spoken_message?: string
          start_date?: string
          title?: string
          user_id?: string
          voice?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_medicine_id_fkey"
            columns: ["medicine_id"]
            isOneToOne: false
            referencedRelation: "medicines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_history: {
        Row: {
          change_amount: number
          created_at: string
          id: string
          medicine_id: string
          reason: string
        }
        Insert: {
          change_amount: number
          created_at?: string
          id?: string
          medicine_id: string
          reason: string
        }
        Update: {
          change_amount?: number
          created_at?: string
          id?: string
          medicine_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_history_medicine_id_fkey"
            columns: ["medicine_id"]
            isOneToOne: false
            referencedRelation: "medicines"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_stock_change: {
        Args: { _amount: number; _medicine_id: string; _reason: string }
        Returns: number
      }
      cc_confirm_call: {
        Args: { _now: string; _occurrence_id: string; _user: string }
        Returns: boolean
      }
      cc_end_call: {
        Args: {
          _now: string
          _occurrence_id: string
          _outcome: string
          _user: string
        }
        Returns: boolean
      }
      cc_process_due_reminders: {
        Args: { _now?: string; _user?: string }
        Returns: Json
      }
      cc_process_due_reminders_delayed: {
        Args: { _delay_seconds?: number }
        Returns: Json
      }
      cc_safe_tz: { Args: { _tz: string }; Returns: string }
      confirm_reminder_call: {
        Args: { _occurrence_id: string }
        Returns: boolean
      }
      end_reminder_call: {
        Args: { _occurrence_id: string; _outcome: string }
        Returns: boolean
      }
      run_my_scheduler: { Args: never; Returns: Json }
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
} as const
