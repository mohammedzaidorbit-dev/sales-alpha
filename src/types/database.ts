export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "owner" | "manager" | "cashier";
export type PaymentMethodDb = "cash" | "upi" | "card" | "bank_transfer" | "credit";
export type PaymentStatusDb = "paid" | "pending" | "partial";
export type StockMovementType =
  | "purchase"
  | "sale"
  | "adjustment"
  | "return"
  | "damage";
export type NotificationType = "low_stock" | "sale" | "purchase" | "system";

export interface Database {
  public: {
    Tables: {
      businesses: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          owner_name: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          city?: string | null;
          state?: string | null;
          state_code?: string | null;
          pincode?: string | null;
          gst_number: string | null;
          logo_url: string | null;
          currency: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          owner_name?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          city?: string | null;
          state?: string | null;
          state_code?: string | null;
          pincode?: string | null;
          gst_number?: string | null;
          logo_url?: string | null;
          currency?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          owner_name?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          city?: string | null;
          state?: string | null;
          state_code?: string | null;
          pincode?: string | null;
          gst_number?: string | null;
          logo_url?: string | null;
          currency?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          business_id: string | null;
          full_name: string;
          phone: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          business_id?: string | null;
          full_name: string;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string | null;
          full_name?: string;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      suppliers: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          gst_number: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          gst_number?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          name?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          gst_number?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "suppliers_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          business_id: string;
          category_id: string | null;
          supplier_id: string | null;
          name: string;
          sku: string;
          barcode: string | null;
          brand?: string | null;
          compatible_model?: string | null;
          part_number?: string | null;
          hsn_code?: string | null;
          warranty_months?: number | null;
          description: string | null;
          unit: string;
          purchase_price: number;
          selling_price: number;
          tax_rate: number;
          current_stock: number;
          reorder_level: number;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          category_id?: string | null;
          supplier_id?: string | null;
          name: string;
          sku: string;
          barcode?: string | null;
          brand?: string | null;
          compatible_model?: string | null;
          part_number?: string | null;
          hsn_code?: string | null;
          warranty_months?: number | null;
          description?: string | null;
          unit?: string;
          purchase_price?: number;
          selling_price?: number;
          tax_rate?: number;
          current_stock?: number;
          reorder_level?: number;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          category_id?: string | null;
          supplier_id?: string | null;
          name?: string;
          sku?: string;
          barcode?: string | null;
          brand?: string | null;
          compatible_model?: string | null;
          part_number?: string | null;
          hsn_code?: string | null;
          warranty_months?: number | null;
          description?: string | null;
          unit?: string;
          purchase_price?: number;
          selling_price?: number;
          tax_rate?: number;
          current_stock?: number;
          reorder_level?: number;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_supplier_id_fkey";
            columns: ["supplier_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          state?: string | null;
          gstin?: string | null;
          vehicle_number?: string | null;
          car_model?: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          state?: string | null;
          gstin?: string | null;
          vehicle_number?: string | null;
          car_model?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          name?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          state?: string | null;
          gstin?: string | null;
          vehicle_number?: string | null;
          car_model?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      purchases: {
        Row: {
          id: string;
          business_id: string;
          supplier_id: string | null;
          user_id: string | null;
          invoice_number: string;
          purchase_date: string;
          subtotal: number;
          discount_amount: number;
          tax_amount: number;
          total_amount: number;
          payment_status: PaymentStatusDb;
          amount_paid: number;
          due_amount: number;
          notes: string | null;
          is_cancelled: boolean;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          supplier_id?: string | null;
          user_id?: string | null;
          invoice_number: string;
          purchase_date?: string;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          total_amount?: number;
          payment_status?: PaymentStatusDb;
          amount_paid?: number;
          due_amount?: number;
          notes?: string | null;
          is_cancelled?: boolean;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          supplier_id?: string | null;
          user_id?: string | null;
          invoice_number?: string;
          purchase_date?: string;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          total_amount?: number;
          payment_status?: PaymentStatusDb;
          amount_paid?: number;
          due_amount?: number;
          notes?: string | null;
          is_cancelled?: boolean;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "purchases_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchases_supplier_id_fkey";
            columns: ["supplier_id"];
            isOneToOne: false;
            referencedRelation: "suppliers";
            referencedColumns: ["id"];
          },
        ];
      };
      purchase_items: {
        Row: {
          id: string;
          purchase_id: string;
          product_id: string;
          quantity: number;
          purchase_price: number;
          tax_rate: number;
          line_total: number;
        };
        Insert: {
          id?: string;
          purchase_id: string;
          product_id: string;
          quantity: number;
          purchase_price: number;
          tax_rate?: number;
          line_total: number;
        };
        Update: {
          id?: string;
          purchase_id?: string;
          product_id?: string;
          quantity?: number;
          purchase_price?: number;
          tax_rate?: number;
          line_total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_items_purchase_id_fkey";
            columns: ["purchase_id"];
            isOneToOne: false;
            referencedRelation: "purchases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      sales: {
        Row: {
          id: string;
          business_id: string;
          customer_id: string | null;
          user_id: string | null;
          invoice_number: string;
          sale_date: string;
          subtotal: number;
          discount_amount: number;
          tax_amount: number;
          total_amount: number;
          payment_method: PaymentMethodDb;
          payment_status: PaymentStatusDb;
          amount_paid: number;
          due_amount: number;
          customer_state?: string | null;
          customer_gstin?: string | null;
          vehicle_number?: string | null;
          tax_type?: "intra" | "inter";
          cgst_amount?: number;
          sgst_amount?: number;
          igst_amount?: number;
          notes: string | null;
          is_cancelled: boolean;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          customer_id?: string | null;
          user_id?: string | null;
          invoice_number: string;
          sale_date?: string;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          total_amount?: number;
          payment_method?: PaymentMethodDb;
          payment_status?: PaymentStatusDb;
          amount_paid?: number;
          due_amount?: number;
          customer_state?: string | null;
          customer_gstin?: string | null;
          vehicle_number?: string | null;
          tax_type?: "intra" | "inter";
          cgst_amount?: number;
          sgst_amount?: number;
          igst_amount?: number;
          notes?: string | null;
          is_cancelled?: boolean;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          customer_id?: string | null;
          user_id?: string | null;
          invoice_number?: string;
          sale_date?: string;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          total_amount?: number;
          payment_method?: PaymentMethodDb;
          payment_status?: PaymentStatusDb;
          amount_paid?: number;
          due_amount?: number;
          customer_state?: string | null;
          customer_gstin?: string | null;
          vehicle_number?: string | null;
          tax_type?: "intra" | "inter";
          cgst_amount?: number;
          sgst_amount?: number;
          igst_amount?: number;
          notes?: string | null;
          is_cancelled?: boolean;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_items: {
        Row: {
          id: string;
          sale_id: string;
          product_id: string;
          product_name: string;
          hsn_code?: string | null;
          quantity: number;
          unit_price: number;
          cost_price?: number;
          discount_amount: number;
          tax_rate: number;
          line_total: number;
        };
        Insert: {
          id?: string;
          sale_id: string;
          product_id: string;
          product_name: string;
          hsn_code?: string | null;
          quantity: number;
          unit_price: number;
          cost_price?: number;
          discount_amount?: number;
          tax_rate?: number;
          line_total: number;
        };
        Update: {
          id?: string;
          sale_id?: string;
          product_id?: string;
          product_name?: string;
          hsn_code?: string | null;
          quantity?: number;
          unit_price?: number;
          cost_price?: number;
          discount_amount?: number;
          tax_rate?: number;
          line_total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "sale_items_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      stock_movements: {
        Row: {
          id: string;
          business_id: string;
          product_id: string;
          movement_type: StockMovementType;
          quantity_change: number;
          reference_id: string | null;
          reference_type: string | null;
          note: string | null;
          user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          product_id: string;
          movement_type: StockMovementType;
          quantity_change: number;
          reference_id?: string | null;
          reference_type?: string | null;
          note?: string | null;
          user_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          product_id?: string;
          movement_type?: StockMovementType;
          quantity_change?: number;
          reference_id?: string | null;
          reference_type?: string | null;
          note?: string | null;
          user_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stock_movements_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          business_id: string;
          user_id: string | null;
          title: string;
          message: string;
          type: NotificationType;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id?: string | null;
          title: string;
          message: string;
          type?: NotificationType;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string | null;
          title?: string;
          message?: string;
          type?: NotificationType;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_business_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole | null;
      };
      complete_business_onboarding: {
        Args: {
          p_business_name: string;
          p_owner_name: string;
          p_phone?: string | null;
          p_email?: string | null;
          p_currency?: string;
        };
        Returns: string;
      };
      create_sale_atomic: {
        Args: {
          p_customer_id: string | null;
          p_invoice_number: string;
          p_items: Json;
          p_discount_amount?: number;
          p_payment_method?: PaymentMethodDb;
          p_payment_status?: PaymentStatusDb;
          p_amount_paid?: number;
          p_notes?: string | null;
        };
        Returns: string;
      };
      create_purchase_atomic: {
        Args: {
          p_supplier_id: string | null;
          p_invoice_number: string;
          p_purchase_date?: string;
          p_items?: Json;
          p_notes?: string | null;
        };
        Returns: string;
      };
      cancel_sale_atomic: {
        Args: {
          p_sale_id: string;
          p_reason?: string | null;
        };
        Returns: void;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type BusinessRow = Database["public"]["Tables"]["businesses"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
export type SupplierRow = Database["public"]["Tables"]["suppliers"]["Row"];
export type CustomerRow = Database["public"]["Tables"]["customers"]["Row"];
export type PurchaseRow = Database["public"]["Tables"]["purchases"]["Row"];
export type PurchaseItemRow =
  Database["public"]["Tables"]["purchase_items"]["Row"];
export type SaleRow = Database["public"]["Tables"]["sales"]["Row"];
export type SaleItemRow = Database["public"]["Tables"]["sale_items"]["Row"];
export type StockMovementRow =
  Database["public"]["Tables"]["stock_movements"]["Row"];
export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"];
