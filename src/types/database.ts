export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      bill_payments: {
        Row: {
          amount: number;
          bill_id: string;
          bill_name: string;
          created_at: string;
          due_date: string;
          expense_id: string | null;
          household_id: string;
          id: string;
          paid_by: string | null;
          paid_on: string;
          recorded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bill_id: string;
          bill_name: string;
          created_at?: string;
          due_date: string;
          expense_id?: string | null;
          household_id: string;
          id?: string;
          paid_by?: string | null;
          paid_on: string;
          recorded_by?: string | null;
        };
        Update: {
          amount?: number;
          bill_id?: string;
          bill_name?: string;
          created_at?: string;
          due_date?: string;
          expense_id?: string | null;
          household_id?: string;
          id?: string;
          paid_by?: string | null;
          paid_on?: string;
          recorded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bill_payments_bill_fk";
            columns: ["bill_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "bills";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "bill_payments_expense_fk";
            columns: ["expense_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "bill_payments_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bill_payments_paid_by_fkey";
            columns: ["paid_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bill_payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bills: {
        Row: {
          amount: number;
          category: string;
          created_at: string;
          created_by: string | null;
          due_date: string;
          household_id: string;
          id: string;
          name: string;
          notes: string | null;
          paid_at: string | null;
          recurrence: string;
          reference: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          due_date: string;
          household_id: string;
          id?: string;
          name: string;
          notes?: string | null;
          paid_at?: string | null;
          recurrence?: string;
          reference?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          amount?: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string;
          household_id?: string;
          id?: string;
          name?: string;
          notes?: string | null;
          paid_at?: string | null;
          recurrence?: string;
          reference?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bills_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_events: {
        Row: {
          all_day: boolean;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_at: string;
          household_id: string;
          id: string;
          location: string | null;
          member_ids: string[];
          reminder_minutes: number | null;
          starts_at: string;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at: string;
          household_id: string;
          id?: string;
          location?: string | null;
          member_ids?: string[];
          reminder_minutes?: number | null;
          starts_at: string;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          all_day?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at?: string;
          household_id?: string;
          id?: string;
          location?: string | null;
          member_ids?: string[];
          reminder_minutes?: number | null;
          starts_at?: string;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chore_completions: {
        Row: {
          chore_id: string;
          chore_title: string;
          completed_at: string;
          completed_by: string | null;
          due_date: string | null;
          household_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          chore_id: string;
          chore_title: string;
          completed_at?: string;
          completed_by?: string | null;
          due_date?: string | null;
          household_id: string;
          id?: string;
        };
        Update: {
          chore_id?: string;
          chore_title?: string;
          completed_at?: string;
          completed_by?: string | null;
          due_date?: string | null;
          household_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chore_completions_chore_fk";
            columns: ["chore_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "chores";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "chore_completions_completed_by_fkey";
            columns: ["completed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chore_completions_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      chores: {
        Row: {
          assigned_to: string | null;
          completed_at: string | null;
          completed_by: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          due_date: string | null;
          household_id: string;
          id: string;
          priority: string;
          recurrence: string;
          recurrence_interval: number;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          due_date?: string | null;
          household_id: string;
          id?: string;
          priority?: string;
          recurrence?: string;
          recurrence_interval?: number;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          assigned_to?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          due_date?: string | null;
          household_id?: string;
          id?: string;
          priority?: string;
          recurrence?: string;
          recurrence_interval?: number;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "chores_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chores_completed_by_fkey";
            columns: ["completed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chores_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chores_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chores_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_shares: {
        Row: {
          amount: number;
          expense_id: string;
          household_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          expense_id: string;
          household_id: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          expense_id?: string;
          household_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expense_shares_expense_fk";
            columns: ["expense_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "expense_shares_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_shares_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount: number;
          category: string;
          created_at: string;
          created_by: string | null;
          description: string;
          household_id: string;
          id: string;
          notes: string | null;
          paid_by: string | null;
          spent_on: string;
          split_method: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          household_id: string;
          id?: string;
          notes?: string | null;
          paid_by?: string | null;
          spent_on: string;
          split_method?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          amount?: number;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          household_id?: string;
          id?: string;
          notes?: string | null;
          paid_by?: string | null;
          spent_on?: string;
          split_method?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_paid_by_fkey";
            columns: ["paid_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      grocery_items: {
        Row: {
          category: string;
          created_at: string;
          created_by: string | null;
          household_id: string;
          id: string;
          is_purchased: boolean;
          list_id: string;
          name: string;
          notes: string | null;
          purchased_at: string | null;
          purchased_by: string | null;
          quantity: number;
          unit: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          household_id: string;
          id?: string;
          is_purchased?: boolean;
          list_id: string;
          name: string;
          notes?: string | null;
          purchased_at?: string | null;
          purchased_by?: string | null;
          quantity?: number;
          unit?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          household_id?: string;
          id?: string;
          is_purchased?: boolean;
          list_id?: string;
          name?: string;
          notes?: string | null;
          purchased_at?: string | null;
          purchased_by?: string | null;
          quantity?: number;
          unit?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "grocery_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_items_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_items_list_fk";
            columns: ["list_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "grocery_lists";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "grocery_items_purchased_by_fkey";
            columns: ["purchased_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_items_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      grocery_lists: {
        Row: {
          created_at: string;
          created_by: string | null;
          household_id: string;
          id: string;
          is_default: boolean;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          household_id: string;
          id?: string;
          is_default?: boolean;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          household_id?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grocery_lists_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_lists_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      household_activity_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          household_id: string;
          id: string;
          metadata: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          household_id: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          household_id?: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "household_activity_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "household_activity_logs_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
        ];
      };
      household_invitations: {
        Row: {
          code_hash: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          failed_attempts: number;
          household_id: string;
          id: string;
          invited_by: string | null;
          message: string | null;
          responded_at: string | null;
          responded_by: string | null;
          role: Database["public"]["Enums"]["household_role"];
          status: Database["public"]["Enums"]["invitation_status"];
        };
        ComputedFields: never;
        Insert: {
          code_hash?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          failed_attempts?: number;
          household_id: string;
          id?: string;
          invited_by?: string | null;
          message?: string | null;
          responded_at?: string | null;
          responded_by?: string | null;
          role?: Database["public"]["Enums"]["household_role"];
          status?: Database["public"]["Enums"]["invitation_status"];
        };
        Update: {
          code_hash?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          failed_attempts?: number;
          household_id?: string;
          id?: string;
          invited_by?: string | null;
          message?: string | null;
          responded_at?: string | null;
          responded_by?: string | null;
          role?: Database["public"]["Enums"]["household_role"];
          status?: Database["public"]["Enums"]["invitation_status"];
        };
        Relationships: [
          {
            foreignKeyName: "household_invitations_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "household_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "household_invitations_responded_by_fkey";
            columns: ["responded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      household_members: {
        Row: {
          color: string;
          household_id: string;
          id: string;
          joined_at: string;
          role: Database["public"]["Enums"]["household_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          household_id: string;
          id?: string;
          joined_at?: string;
          role?: Database["public"]["Enums"]["household_role"];
          user_id: string;
        };
        Update: {
          color?: string;
          household_id?: string;
          id?: string;
          joined_at?: string;
          role?: Database["public"]["Enums"]["household_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "household_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      households: {
        Row: {
          created_at: string;
          created_by: string | null;
          currency: string;
          description: string | null;
          id: string;
          name: string;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description?: string | null;
          id?: string;
          name: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          description?: string | null;
          id?: string;
          name?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "households_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_documents: {
        Row: {
          created_at: string;
          file_name: string;
          file_path: string;
          household_id: string;
          id: string;
          item_id: string;
          kind: string;
          mime_type: string | null;
          size_bytes: number | null;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          file_name: string;
          file_path: string;
          household_id: string;
          id?: string;
          item_id: string;
          kind?: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          file_path?: string;
          household_id?: string;
          id?: string;
          item_id?: string;
          kind?: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_documents_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_documents_item_fk";
            columns: ["item_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "inventory_documents_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_items: {
        Row: {
          brand: string | null;
          category: string;
          created_at: string;
          created_by: string | null;
          household_id: string;
          id: string;
          location: string | null;
          model: string | null;
          name: string;
          notes: string | null;
          photo_path: string | null;
          purchase_date: string | null;
          purchase_price: number | null;
          serial_number: string | null;
          updated_at: string;
          updated_by: string | null;
          warranty_expires_on: string | null;
        };
        ComputedFields: never;
        Insert: {
          brand?: string | null;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          household_id: string;
          id?: string;
          location?: string | null;
          model?: string | null;
          name: string;
          notes?: string | null;
          photo_path?: string | null;
          purchase_date?: string | null;
          purchase_price?: number | null;
          serial_number?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          warranty_expires_on?: string | null;
        };
        Update: {
          brand?: string | null;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          household_id?: string;
          id?: string;
          location?: string | null;
          model?: string | null;
          name?: string;
          notes?: string | null;
          photo_path?: string | null;
          purchase_date?: string | null;
          purchase_price?: number | null;
          serial_number?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          warranty_expires_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_items_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_items_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      maintenance_records: {
        Row: {
          cost: number | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          household_id: string;
          id: string;
          inventory_item_id: string | null;
          schedule_id: string | null;
          service_date: string;
          technician_contact: string | null;
          technician_name: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          household_id: string;
          id?: string;
          inventory_item_id?: string | null;
          schedule_id?: string | null;
          service_date: string;
          technician_contact?: string | null;
          technician_name?: string | null;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          cost?: number | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          household_id?: string;
          id?: string;
          inventory_item_id?: string | null;
          schedule_id?: string | null;
          service_date?: string;
          technician_contact?: string | null;
          technician_name?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_records_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_records_item_fk";
            columns: ["inventory_item_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "maintenance_records_schedule_fk";
            columns: ["schedule_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "maintenance_schedules";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "maintenance_records_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      maintenance_schedules: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string | null;
          household_id: string;
          id: string;
          interval_months: number;
          inventory_item_id: string | null;
          is_active: boolean;
          last_service_date: string | null;
          next_due_date: string;
          remind_days_before: number;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          household_id: string;
          id?: string;
          interval_months: number;
          inventory_item_id?: string | null;
          is_active?: boolean;
          last_service_date?: string | null;
          next_due_date: string;
          remind_days_before?: number;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          household_id?: string;
          id?: string;
          interval_months?: number;
          inventory_item_id?: string | null;
          is_active?: boolean;
          last_service_date?: string | null;
          next_due_date?: string;
          remind_days_before?: number;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_schedules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_schedules_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_schedules_item_fk";
            columns: ["inventory_item_id", "household_id"];
            isOneToOne: false;
            referencedRelation: "inventory_items";
            referencedColumns: ["id", "household_id"];
          },
          {
            foreignKeyName: "maintenance_schedules_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      pantry_items: {
        Row: {
          category: string;
          created_at: string;
          created_by: string | null;
          expires_on: string | null;
          household_id: string;
          id: string;
          name: string;
          notes: string | null;
          quantity: number;
          storage: string;
          unit: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          expires_on?: string | null;
          household_id: string;
          id?: string;
          name: string;
          notes?: string | null;
          quantity?: number;
          storage?: string;
          unit?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          expires_on?: string | null;
          household_id?: string;
          id?: string;
          name?: string;
          notes?: string | null;
          quantity?: number;
          storage?: string;
          unit?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "pantry_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pantry_items_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pantry_items_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      settlements: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          from_user: string | null;
          household_id: string;
          id: string;
          note: string | null;
          settled_on: string;
          to_user: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          from_user?: string | null;
          household_id: string;
          id?: string;
          note?: string | null;
          settled_on: string;
          to_user?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          from_user?: string | null;
          household_id?: string;
          id?: string;
          note?: string | null;
          settled_on?: string;
          to_user?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "settlements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_from_user_fkey";
            columns: ["from_user"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_household_id_fkey";
            columns: ["household_id"];
            isOneToOne: false;
            referencedRelation: "households";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_to_user_fkey";
            columns: ["to_user"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invitation: { Args: { p_code: string; p_invitation_id: string }; Returns: Json };
      clear_purchased_grocery_items: { Args: { p_household_id: string }; Returns: number };
      complete_chore: { Args: { p_chore_id: string }; Returns: string };
      create_household: { Args: { p_description?: string; p_name: string }; Returns: string };
      decline_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      get_household_balances: {
        Args: { p_household_id: string };
        Returns: {
          net: number;
          paid: number;
          settled_in: number;
          settled_out: number;
          share: number;
          user_id: string;
        }[];
      };
      get_my_invitations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          expires_at: string;
          household_id: string;
          household_name: string;
          id: string;
          invited_by_name: string;
          message: string;
          role: Database["public"]["Enums"]["household_role"];
        }[];
      };
      invite_household_member: {
        Args: {
          p_email: string;
          p_household_id: string;
          p_message?: string;
          p_role?: Database["public"]["Enums"]["household_role"];
        };
        Returns: {
          code: string;
          invitation_id: string;
        }[];
      };
      pay_bill: {
        Args: {
          p_amount: number;
          p_bill_id: string;
          p_paid_by: string;
          p_paid_on: string;
          p_split_with?: string[];
        };
        Returns: string;
      };
      regenerate_invitation_code: { Args: { p_invitation_id: string }; Returns: string };
      remove_household_member: { Args: { p_member_id: string }; Returns: undefined };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      save_expense: {
        Args: {
          p_amount: number;
          p_category?: string;
          p_custom_amounts?: number[];
          p_description: string;
          p_expense_id?: string;
          p_household_id: string;
          p_notes?: string;
          p_paid_by: string;
          p_participants: string[];
          p_spent_on: string;
          p_split_method?: string;
        };
        Returns: string;
      };
      transfer_household_ownership: { Args: { p_member_id: string }; Returns: undefined };
      undo_bill_payment: { Args: { p_bill_id: string }; Returns: undefined };
      undo_chore_completion: { Args: { p_chore_id: string }; Returns: undefined };
      update_member_role: {
        Args: { p_member_id: string; p_role: Database["public"]["Enums"]["household_role"] };
        Returns: undefined;
      };
    };
    Enums: {
      household_role: "owner" | "admin" | "member";
      invitation_status: "pending" | "accepted" | "declined" | "revoked";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      household_role: ["owner", "admin", "member"],
      invitation_status: ["pending", "accepted", "declined", "revoked"],
    },
  },
} as const;
