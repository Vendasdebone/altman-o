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
      brands: {
        Row: {
          active: boolean
          created_at: string
          id: string
          logo_url: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          ends_at: string | null
          id: string
          kind: Database["public"]["Enums"]["coupon_kind"]
          max_uses: number | null
          min_subtotal: number
          once_per_customer: boolean
          starts_at: string | null
          used_count: number
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          ends_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["coupon_kind"]
          max_uses?: number | null
          min_subtotal?: number
          once_per_customer?: boolean
          starts_at?: string | null
          used_count?: number
          value: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["coupon_kind"]
          max_uses?: number | null
          min_subtotal?: number
          once_per_customer?: boolean
          starts_at?: string | null
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      order_events: {
        Row: {
          created_at: string
          id: string
          note: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          color_name: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          color_name: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          color_name?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_confirmations: {
        Row: {
          amount: number
          bank_reference: string
          confirmed_by: string
          created_at: string
          id: string
          order_id: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          bank_reference: string
          confirmed_by: string
          created_at?: string
          id?: string
          order_id: string
          received_at: string
        }
        Update: {
          amount?: number
          bank_reference?: string
          confirmed_by?: string
          created_at?: string
          id?: string
          order_id?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_confirmations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_resolutions: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          note: string
          order_id: string
          reference: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          kind: string
          note: string
          order_id: string
          reference?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          note?: string
          order_id?: string
          reference?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_resolutions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_number: string
          cep: string
          city: string
          complement: string | null
          coupon_code: string | null
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string
          discount: number
          district: string | null
          id: string
          notes: string | null
          number: number
          payment_due_at: string | null
          payment_ready_at: string | null
          pix_receiver: Json | null
          request_key: string | null
          shipping_cost: number
          shipping_mode: string
          state: string
          status: Database["public"]["Enums"]["order_status"]
          street: string
          subtotal: number
          total: number
          tracking_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_number: string
          cep: string
          city: string
          complement?: string | null
          coupon_code?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_phone: string
          discount?: number
          district?: string | null
          id?: string
          notes?: string | null
          number?: never
          payment_due_at?: string | null
          payment_ready_at?: string | null
          pix_receiver?: Json | null
          request_key?: string | null
          shipping_cost?: number
          shipping_mode?: string
          state: string
          status?: Database["public"]["Enums"]["order_status"]
          street: string
          subtotal?: number
          total?: number
          tracking_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_number?: string
          cep?: string
          city?: string
          complement?: string | null
          coupon_code?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string
          discount?: number
          district?: string | null
          id?: string
          notes?: string | null
          number?: never
          payment_due_at?: string | null
          payment_ready_at?: string | null
          pix_receiver?: Json | null
          request_key?: string | null
          shipping_cost?: number
          shipping_mode?: string
          state?: string
          status?: Database["public"]["Enums"]["order_status"]
          street?: string
          subtotal?: number
          total?: number
          tracking_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          path: string | null
          product_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path?: string | null
          product_id: string
          sort_order?: number
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          path?: string | null
          product_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color_hex: string | null
          color_name: string
          created_at: string
          id: string
          low_stock_threshold: number
          product_id: string
          size: string | null
          sku: string | null
          stock: number
        }
        ComputedFields: never
        Insert: {
          color_hex?: string | null
          color_name: string
          created_at?: string
          id?: string
          low_stock_threshold?: number
          product_id: string
          size?: string | null
          sku?: string | null
          stock?: number
        }
        Update: {
          color_hex?: string | null
          color_name?: string
          created_at?: string
          id?: string
          low_stock_threshold?: number
          product_id?: string
          size?: string | null
          sku?: string | null
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          brand_id: string | null
          category_id: string | null
          cost: number
          created_at: string
          description: string | null
          featured: boolean
          height_cm: number | null
          id: string
          length_cm: number | null
          name: string
          price: number
          promo_price: number | null
          sku: string | null
          slug: string
          status: Database["public"]["Enums"]["product_status"]
          supplier_id: string | null
          updated_at: string
          weight_g: number | null
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          cost?: number
          created_at?: string
          description?: string | null
          featured?: boolean
          height_cm?: number | null
          id?: string
          length_cm?: number | null
          name: string
          price?: number
          promo_price?: number | null
          sku?: string | null
          slug: string
          status?: Database["public"]["Enums"]["product_status"]
          supplier_id?: string | null
          updated_at?: string
          weight_g?: number | null
          width_cm?: number | null
        }
        Update: {
          barcode?: string | null
          brand_id?: string | null
          category_id?: string | null
          cost?: number
          created_at?: string
          description?: string | null
          featured?: boolean
          height_cm?: number | null
          id?: string
          length_cm?: number | null
          name?: string
          price?: number
          promo_price?: number | null
          sku?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["product_status"]
          supplier_id?: string | null
          updated_at?: string
          weight_g?: number | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          cpf: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          cpf?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          quantity: number
          reason: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          user_id: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quantity: number
          reason?: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          user_id?: string | null
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          quantity?: number
          reason?: string | null
          type?: Database["public"]["Enums"]["stock_movement_type"]
          user_id?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          about: string | null
          announcement: string | null
          auto_cancel_hours: number | null
          contact_email: string | null
          exchange_policy: string | null
          free_shipping_min: number | null
          id: boolean
          instagram: string | null
          pix_city: string | null
          pix_key: string | null
          pix_key_type: string | null
          pix_name: string | null
          privacy_policy: string | null
          shipping_fixed: number
          shipping_mode: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          announcement?: string | null
          auto_cancel_hours?: number | null
          contact_email?: string | null
          exchange_policy?: string | null
          free_shipping_min?: number | null
          id?: boolean
          instagram?: string | null
          pix_city?: string | null
          pix_key?: string | null
          pix_key_type?: string | null
          pix_name?: string | null
          privacy_policy?: string | null
          shipping_fixed?: number
          shipping_mode?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          about?: string | null
          announcement?: string | null
          auto_cancel_hours?: number | null
          contact_email?: string | null
          exchange_policy?: string | null
          free_shipping_min?: number | null
          id?: boolean
          instagram?: string | null
          pix_city?: string | null
          pix_key?: string | null
          pix_key_type?: string | null
          pix_name?: string | null
          privacy_policy?: string | null
          shipping_fixed?: number
          shipping_mode?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          contact_name: string | null
          created_at: string
          document: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          contact_name?: string | null
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          document?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      admin_set_role: {
        Args: {
          p_email: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      cancel_expired_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      check_coupon: {
        Args: { p_code: string; p_subtotal: number }
        Returns: Json
      }
      confirm_order_pix: {
        Args: {
          p_amount: number
          p_order: string
          p_received_at: string
          p_reference: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      place_order: {
        Args: { p_customer: Json; p_items: Json }
        Returns: string
      }
      public_store_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          about: string
          announcement: string
          auto_cancel_hours: number
          contact_email: string
          exchange_policy: string
          free_shipping_min: number
          id: boolean
          instagram: string
          pix_city: string
          pix_key: string
          pix_key_type: string
          pix_name: string
          privacy_policy: string
          shipping_fixed: number
          shipping_mode: string
          updated_at: string
          whatsapp: string
        }[]
      }
      record_order_resolution: {
        Args: {
          p_amount: number
          p_kind: string
          p_note: string
          p_order: string
          p_reference: string
        }
        Returns: undefined
      }
      resolve_coupon: {
        Args: { p_code: string; p_subtotal: number; p_user: string }
        Returns: {
          code: string
          coupon_id: string
          discount: number
        }[]
      }
      set_order_shipping: {
        Args: { p_cost: number; p_order: string }
        Returns: undefined
      }
      set_order_status: {
        Args: {
          p_note?: string
          p_order: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      shipping_quote: { Args: { p_amount: number }; Returns: Json }
      staff_list_customers: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          full_name: string
          last_order_at: string
          orders_count: number
          paid_total: number
          phone: string
          user_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "employee" | "customer"
      coupon_kind: "percent" | "fixed"
      order_status:
        | "pending_payment"
        | "paid"
        | "preparing"
        | "shipped"
        | "delivered"
        | "cancelled"
      product_status: "available" | "sold_out" | "coming_soon" | "hidden"
      stock_movement_type:
        | "entry"
        | "purchase"
        | "adjustment"
        | "loss"
        | "sale"
        | "return"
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
      app_role: ["admin", "employee", "customer"],
      coupon_kind: ["percent", "fixed"],
      order_status: [
        "pending_payment",
        "paid",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      product_status: ["available", "sold_out", "coming_soon", "hidden"],
      stock_movement_type: [
        "entry",
        "purchase",
        "adjustment",
        "loss",
        "sale",
        "return",
      ],
    },
  },
} as const
