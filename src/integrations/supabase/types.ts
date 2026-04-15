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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      product_data: {
        Row: {
          acute_chronic: string | null
          api_name: string | null
          brand_group: string | null
          cogm: number | null
          copa_division: string | null
          country: string | null
          currency: string | null
          data_source: string | null
          division: string | null
          dosage_form: string | null
          fiscal_quarter: string | null
          fiscal_year: number | null
          id: number
          launch_year_date: string | null
          local_code_ndc: string | null
          manufacturing_source: string | null
          margin: number | null
          month_name: string | null
          month_num: number | null
          month_text: string | null
          npl_inline: string | null
          packsize: string | null
          packtype: string | null
          platform: string | null
          product_group: string | null
          region: string | null
          reported_sbu: string | null
          sales: number | null
          sales_channel: string | null
          sales_entity: string | null
          sales_volume: number | null
          sbu: string | null
          scenario: string | null
          segment: string | null
          sku_code: string | null
          sku_desc: string | null
          source_name: string | null
          strength_mg: string | null
          tag_category: string | null
          therapy_area: string | null
          upload_id: string
          uploaded_at: string | null
          year: number | null
        }
        Insert: {
          acute_chronic?: string | null
          api_name?: string | null
          brand_group?: string | null
          cogm?: number | null
          copa_division?: string | null
          country?: string | null
          currency?: string | null
          data_source?: string | null
          division?: string | null
          dosage_form?: string | null
          fiscal_quarter?: string | null
          fiscal_year?: number | null
          id?: number
          launch_year_date?: string | null
          local_code_ndc?: string | null
          manufacturing_source?: string | null
          margin?: number | null
          month_name?: string | null
          month_num?: number | null
          month_text?: string | null
          npl_inline?: string | null
          packsize?: string | null
          packtype?: string | null
          platform?: string | null
          product_group?: string | null
          region?: string | null
          reported_sbu?: string | null
          sales?: number | null
          sales_channel?: string | null
          sales_entity?: string | null
          sales_volume?: number | null
          sbu?: string | null
          scenario?: string | null
          segment?: string | null
          sku_code?: string | null
          sku_desc?: string | null
          source_name?: string | null
          strength_mg?: string | null
          tag_category?: string | null
          therapy_area?: string | null
          upload_id: string
          uploaded_at?: string | null
          year?: number | null
        }
        Update: {
          acute_chronic?: string | null
          api_name?: string | null
          brand_group?: string | null
          cogm?: number | null
          copa_division?: string | null
          country?: string | null
          currency?: string | null
          data_source?: string | null
          division?: string | null
          dosage_form?: string | null
          fiscal_quarter?: string | null
          fiscal_year?: number | null
          id?: number
          launch_year_date?: string | null
          local_code_ndc?: string | null
          manufacturing_source?: string | null
          margin?: number | null
          month_name?: string | null
          month_num?: number | null
          month_text?: string | null
          npl_inline?: string | null
          packsize?: string | null
          packtype?: string | null
          platform?: string | null
          product_group?: string | null
          region?: string | null
          reported_sbu?: string | null
          sales?: number | null
          sales_channel?: string | null
          sales_entity?: string | null
          sales_volume?: number | null
          sbu?: string | null
          scenario?: string | null
          segment?: string | null
          sku_code?: string | null
          sku_desc?: string | null
          source_name?: string | null
          strength_mg?: string | null
          tag_category?: string | null
          therapy_area?: string | null
          upload_id?: string
          uploaded_at?: string | null
          year?: number | null
        }
        Relationships: []
      }
      upload_sessions: {
        Row: {
          description: string | null
          file_name: string | null
          row_count: number | null
          upload_id: string
          uploaded_at: string | null
        }
        Insert: {
          description?: string | null
          file_name?: string | null
          row_count?: number | null
          upload_id?: string
          uploaded_at?: string | null
        }
        Update: {
          description?: string | null
          file_name?: string | null
          row_count?: number | null
          upload_id?: string
          uploaded_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      execute_readonly_query: { Args: { query_text: string }; Returns: Json }
      get_budget_total: {
        Args: {
          p_horizon_quarters?: number
          p_scope_col?: string
          p_scope_val?: string
          p_upload_id: string
        }
        Returns: Json
      }
      get_monthly_actuals: {
        Args: {
          p_scope_col?: string
          p_scope_val?: string
          p_upload_id: string
        }
        Returns: Json
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
