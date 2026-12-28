
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string,"created_at": string,"data": Json | null,"entity": string,"entity_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id": string,"created_at"?: string,"data"?: Json | null,"entity": string,"entity_id": string,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string,"created_at"?: string,"data"?: Json | null,"entity"?: string,"entity_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"bills": {
                  Row: {
                    "amount": number,"due_date": string,"house_id": string,"id": string,"period": string,"status": Database["public"]['Enums']["BillStatus"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"due_date": string,"house_id": string,"id"?: string,"period": string,"status"?: Database["public"]['Enums']["BillStatus"]
                  }
                  Update: {
                    "amount"?: number,"due_date"?: string,"house_id"?: string,"id"?: string,"period"?: string,"status"?: Database["public"]['Enums']["BillStatus"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "bills_house_id_fkey"
      columns: ["house_id"]
isOneToOne: false
      referencedRelation: "houses"
      referencedColumns: ["id"]
    }
                  ]
                },"houses": {
                  Row: {
                    "block": string,"id": string,"is_active": boolean,"number": string
                  }
                  ComputedFields: never
                  Insert: {
                    "block": string,"id"?: string,"is_active"?: boolean,"number": string
                  }
                  Update: {
                    "block"?: string,"id"?: string,"is_active"?: boolean,"number"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ledger_entries": {
                  Row: {
                    "amount": number,"attachment_path": string | null,"category": string,"created_at": string,"created_by": string,"date": string,"description": string,"house_id": string | null,"id": string,"idempotency_key": string | null,"payment_id": string | null,"reason": string | null,"reversal_of": string | null,"type": Database["public"]['Enums']["LedgerType"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"attachment_path"?: string | null,"category": string,"created_at"?: string,"created_by": string,"date": string,"description": string,"house_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"payment_id"?: string | null,"reason"?: string | null,"reversal_of"?: string | null,"type": Database["public"]['Enums']["LedgerType"]
                  }
                  Update: {
                    "amount"?: number,"attachment_path"?: string | null,"category"?: string,"created_at"?: string,"created_by"?: string,"date"?: string,"description"?: string,"house_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"payment_id"?: string | null,"reason"?: string | null,"reversal_of"?: string | null,"type"?: Database["public"]['Enums']["LedgerType"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_house_id_fkey"
      columns: ["house_id"]
isOneToOne: false
      referencedRelation: "houses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_reversal_of_fkey"
      columns: ["reversal_of"]
isOneToOne: false
      referencedRelation: "ledger_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_bills": {
                  Row: {
                    "active": boolean,"amount": number,"bill_id": string | null,"id": string,"payment_id": string,"period": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount": number,"bill_id"?: string | null,"id"?: string,"payment_id": string,"period": string
                  }
                  Update: {
                    "active"?: boolean,"amount"?: number,"bill_id"?: string | null,"id"?: string,"payment_id"?: string,"period"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_bills_bill_id_fkey"
      columns: ["bill_id"]
isOneToOne: false
      referencedRelation: "bills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_bills_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "created_at": string,"created_by": string,"house_id": string,"id": string,"idempotency_key": string,"method": Database["public"]['Enums']["PaymentMethod"],"proof_path": string | null,"reject_reason": string | null,"status": Database["public"]['Enums']["PaymentStatus"],"total": number,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"house_id": string,"id"?: string,"idempotency_key": string,"method": Database["public"]['Enums']["PaymentMethod"],"proof_path"?: string | null,"reject_reason"?: string | null,"status"?: Database["public"]['Enums']["PaymentStatus"],"total": number,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"house_id"?: string,"id"?: string,"idempotency_key"?: string,"method"?: Database["public"]['Enums']["PaymentMethod"],"proof_path"?: string | null,"reject_reason"?: string | null,"status"?: Database["public"]['Enums']["PaymentStatus"],"total"?: number,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_house_id_fkey"
      columns: ["house_id"]
isOneToOne: false
      referencedRelation: "houses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"receipt_counters": {
                  Row: {
                    "last_number": number,"period": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_number"?: number,"period": string
                  }
                  Update: {
                    "last_number"?: number,"period"?: string
                  }
                  Relationships: [
                    
                  ]
                },"receipts": {
                  Row: {
                    "id": string,"issued_at": string,"number": string,"payment_id": string,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"issued_at"?: string,"number": string,"payment_id": string,"voided_at"?: string | null
                  }
                  Update: {
                    "id"?: string,"issued_at"?: string,"number"?: string,"payment_id"?: string,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipts_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "bank_account": string | null,"bank_holder": string | null,"bank_name": string | null,"due_day": number,"fee_amount": number,"id": number,"qris_path": string | null,"rt_name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_account"?: string | null,"bank_holder"?: string | null,"bank_name"?: string | null,"due_day"?: number,"fee_amount": number,"id"?: number,"qris_path"?: string | null,"rt_name": string,"updated_at"?: string
                  }
                  Update: {
                    "bank_account"?: string | null,"bank_holder"?: string | null,"bank_name"?: string | null,"due_day"?: number,"fee_amount"?: number,"id"?: number,"qris_path"?: string | null,"rt_name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"users": {
                  Row: {
                    "failed_attempts": number,"house_id": string | null,"id": string,"is_active": boolean,"locked_until": string | null,"must_change_pin": boolean,"name": string,"phone": string,"pin_hash": string,"role": Database["public"]['Enums']["Role"],"session_version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "failed_attempts"?: number,"house_id"?: string | null,"id"?: string,"is_active"?: boolean,"locked_until"?: string | null,"must_change_pin"?: boolean,"name": string,"phone": string,"pin_hash": string,"role"?: Database["public"]['Enums']["Role"],"session_version"?: number
                  }
                  Update: {
                    "failed_attempts"?: number,"house_id"?: string | null,"id"?: string,"is_active"?: boolean,"locked_until"?: string | null,"must_change_pin"?: boolean,"name"?: string,"phone"?: string,"pin_hash"?: string,"role"?: Database["public"]['Enums']["Role"],"session_version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "users_house_id_fkey"
      columns: ["house_id"]
isOneToOne: false
      referencedRelation: "houses"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_cash_entry":
{ Args: { "p_actor": string,"p_amount": number,"p_attachment_path": string,"p_category": string,"p_date": string,"p_description": string,"p_key": string,"p_today": string,"p_type": Database["public"]['Enums']["LedgerType"] }; Returns: string
                           },
"admin_add_bill":
{ Args: { "p_actor": string,"p_amount": number,"p_house_id": string,"p_period": string }; Returns: string
                           },
"admin_delete_bill":
{ Args: { "p_actor": string,"p_bill_id": string,"p_current": string }; Returns: undefined
                           },
"admin_reset_pin":
{ Args: { "p_actor": string,"p_id": string,"p_pin_hash": string }; Returns: undefined
                           },
"admin_save_house":
{ Args: { "p_actor": string,"p_block": string,"p_id": string,"p_is_active": boolean,"p_number": string }; Returns: string
                           },
"admin_save_qris":
{ Args: { "p_actor": string,"p_path": string }; Returns: undefined
                           },
"admin_save_resident":
{ Args: { "p_actor": string,"p_house_id": string,"p_id": string,"p_is_active": boolean,"p_name": string,"p_phone": string,"p_pin_hash": string,"p_role": Database["public"]['Enums']["Role"] }; Returns: string
                           },
"admin_save_settings":
{ Args: { "p_actor": string,"p_bank_account": string,"p_bank_holder": string,"p_bank_name": string,"p_due_day": number,"p_fee_amount": number,"p_rt_name": string }; Returns: undefined
                           },
"approve_payment":
{ Args: { "p_actor": string,"p_payment_id": string,"p_today": string }; Returns: undefined
                           },
"cash_month":
{ Args: { "p_from": string }; Returns: Json
                           },
"claim_login_attempt":
{ Args: { "p_user_id": string }; Returns: number
                           },
"create_payment":
{ Args: { "p_count": number,"p_current": string,"p_expected_total": number,"p_house_id": string,"p_key": string,"p_method": Database["public"]['Enums']["PaymentMethod"],"p_proof_path": string,"p_user_id": string }; Returns: string
                           },
"generate_bills":
{ Args: { "p_period": string }; Returns: number
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"payable_months":
{ Args: { "p_current": string,"p_house_id": string }; Returns: {
              "amount": number,"bill_id": string,"due_date": string,"period": string
            }[]
                           },
"record_cash_payment":
{ Args: { "p_actor": string,"p_count": number,"p_current": string,"p_expected_total": number,"p_house_id": string,"p_key": string,"p_today": string }; Returns: string
                           },
"reject_payment":
{ Args: { "p_actor": string,"p_current": string,"p_payment_id": string,"p_reason": string }; Returns: undefined
                           },
"reverse_cash_entry":
{ Args: { "p_actor": string,"p_entry_id": string,"p_reason": string,"p_today": string }; Returns: undefined
                           }
          }
          Enums: {
            "BillStatus": "UNPAID"|"PENDING"|"PAID","LedgerType": "OPENING"|"INCOME"|"EXPENSE","PaymentMethod": "QRIS"|"TRANSFER"|"CASH","PaymentStatus": "PENDING"|"APPROVED"|"REJECTED"|"VOIDED","Role": "RESIDENT"|"ADMIN"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "BillStatus": ["UNPAID", "PENDING", "PAID"],"LedgerType": ["OPENING", "INCOME", "EXPENSE"],"PaymentMethod": ["QRIS", "TRANSFER", "CASH"],"PaymentStatus": ["PENDING", "APPROVED", "REJECTED", "VOIDED"],"Role": ["RESIDENT", "ADMIN"]
          }
        }
} as const
