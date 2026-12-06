export interface SheetTabDefinition {
  title: string;
  headers: string[];
}

export interface ContractFeatureFlags {
  enable_fuel_card: boolean;
  enable_maintenance_card: boolean;
  enable_emergency_card: boolean;
  enable_salary_settlement_card: boolean;
  enable_fastag_toll_card: boolean;
  enable_documents_card: boolean;
}

export type ContractPresetKey =
  | 'COMPANY_DRIVER_FULL'
  | 'ATTACHED_MONTHLY_ONLY'
  | 'ATTACHED_FUEL_PLUS_MONTHLY'
  | 'ATTACHED_FUEL_TOLL_MONTHLY'
  | 'CUSTOM';

export const CONTRACT_PRESETS: Record<
  ContractPresetKey,
  {
    label: string;
    description: string;
    roleType: 'COMPANY_DRIVER' | 'ATTACHED_VEHICLE_OWNER';
    flags: ContractFeatureFlags;
  }
> = {
  COMPANY_DRIVER_FULL: {
    label: 'Company Vehicle Driver (All 6 Features Enabled)',
    description: 'Full access to Fuel, Maintenance (₹500 rule), Emergency, Salary/Advance, FASTag Toll & Documents.',
    roleType: 'COMPANY_DRIVER',
    flags: {
      enable_fuel_card: true,
      enable_maintenance_card: true,
      enable_emergency_card: true,
      enable_salary_settlement_card: true,
      enable_fastag_toll_card: true,
      enable_documents_card: true,
    },
  },
  ATTACHED_MONTHLY_ONLY: {
    label: 'Attached Vehicle Owner — Monthly Pay Only (No Fuel / No Maintenance)',
    description: 'Treated like driver login with Monthly Pay/Advance, Documents & Chat only. No company fuel or maintenance.',
    roleType: 'ATTACHED_VEHICLE_OWNER',
    flags: {
      enable_fuel_card: false,
      enable_maintenance_card: false,
      enable_emergency_card: false,
      enable_salary_settlement_card: true,
      enable_fastag_toll_card: false,
      enable_documents_card: true,
    },
  },
  ATTACHED_FUEL_PLUS_MONTHLY: {
    label: 'Attached Vehicle Owner — Company Provides Fuel + Monthly Pay',
    description: 'Company provides Fuel + Fixed Monthly Pay. Maintenance is borne by the attached owner.',
    roleType: 'ATTACHED_VEHICLE_OWNER',
    flags: {
      enable_fuel_card: true,
      enable_maintenance_card: false,
      enable_emergency_card: true,
      enable_salary_settlement_card: true,
      enable_fastag_toll_card: false,
      enable_documents_card: true,
    },
  },
  ATTACHED_FUEL_TOLL_MONTHLY: {
    label: 'Attached Vehicle Owner — Fuel + FASTag Toll + Monthly Pay',
    description: 'Company provides Fuel, reimburses FASTag Tolls, and pays Monthly Settlement on the 10th.',
    roleType: 'ATTACHED_VEHICLE_OWNER',
    flags: {
      enable_fuel_card: true,
      enable_maintenance_card: false,
      enable_emergency_card: true,
      enable_salary_settlement_card: true,
      enable_fastag_toll_card: true,
      enable_documents_card: true,
    },
  },
  CUSTOM: {
    label: 'Custom Contract (Pick Exact Feature Cards)',
    description: 'Manually toggle which cards appear on this user’s mobile app.',
    roleType: 'ATTACHED_VEHICLE_OWNER',
    flags: {
      enable_fuel_card: true,
      enable_maintenance_card: true,
      enable_emergency_card: true,
      enable_salary_settlement_card: true,
      enable_fastag_toll_card: true,
      enable_documents_card: true,
    },
  },
};

/**
 * Master SaaS Control Tabs (Stored in Master SaaS Spreadsheet)
 */
export const MASTER_SAAS_TABS: SheetTabDefinition[] = [
  {
    title: 'Tenants_Master',
    headers: [
      'company_id',
      'company_name',
      'owner_name',
      'owner_email',
      'owner_phone',
      'password_hash',
      'spreadsheet_id',
      'spreadsheet_url',
      'provisioning_mode',
      'drive_folder_id',
      'sheet_shared_with_owner',
      'plan_tier',
      'status',
      'created_at',
    ],
  },
  {
    title: 'Driver_Directory_Index',
    headers: [
      'phone_number',
      'company_id',
      'company_name',
      'user_id',
      'full_name',
      'role_type',
      'status',
      'updated_at',
    ],
  },
  {
    title: 'Sheet_Access_Requests',
    headers: [
      'request_id',
      'company_id',
      'company_name',
      'owner_email',
      'spreadsheet_id',
      'spreadsheet_url',
      'status',
      'requested_at',
      'shared_at',
    ],
  },
];

/**
 * Per-Company Auto-Provisioned Workbook Tabs (11 Standardized Tabs created for every new company)
 */
export const COMPANY_WORKBOOK_TABS: SheetTabDefinition[] = [
  {
    title: 'Vehicle_Master',
    headers: [
      'vehicle_id',
      'registration_no',
      'model_name',
      'vehicle_type',
      'ownership_type',
      'fuel_type',
      'current_odometer',
      'expected_kmpl',
      'attached_owner_name',
      'attached_owner_phone',
      'status',
      'created_at',
    ],
  },
  {
    title: 'Driver_And_Contract_Master',
    headers: [
      'user_id',
      'full_name',
      'phone_number',
      'pin_code',
      'role_type',
      'contract_preset',
      'preferred_language',
      'assigned_vehicle_id',
      'assigned_vehicle_reg',
      'monthly_fixed_pay',
      'advance_limit_pct',
      'enable_fuel_card',
      'enable_maintenance_card',
      'enable_emergency_card',
      'enable_salary_settlement_card',
      'enable_fastag_toll_card',
      'enable_documents_card',
      'status',
      'created_at',
    ],
  },
  {
    title: 'Fuel_Transactions',
    headers: [
      'fuel_id',
      'user_id',
      'user_name',
      'vehicle_id',
      'registration_no',
      'fuel_type',
      'odometer_km',
      'previous_odometer_km',
      'distance_km',
      'litres_or_kg',
      'requested_amount',
      'calculated_mileage',
      'expected_mileage',
      'low_mileage_alert',
      'odometer_photo_url',
      'bill_photo_url',
      'status',
      'upi_reference',
      'owner_note',
      'created_at',
    ],
  },
  {
    title: 'Maintenance_Tickets',
    headers: [
      'ticket_id',
      'user_id',
      'user_name',
      'vehicle_id',
      'registration_no',
      'category',
      'description',
      'estimated_cost',
      'auto_approved_500_rule',
      'status',
      'upi_reference',
      'estimate_photo_url',
      'final_bill_photo_url',
      'owner_note',
      'created_at',
    ],
  },
  {
    title: 'Emergency_Breakdowns',
    headers: [
      'emergency_id',
      'user_id',
      'user_name',
      'vehicle_id',
      'registration_no',
      'emergency_type',
      'location_text',
      'gps_coords',
      'description',
      'photo_url',
      'voice_note_url',
      'status',
      'resolution_note',
      'created_at',
    ],
  },
  {
    title: 'Fastag_Toll_Logs',
    headers: [
      'toll_id',
      'user_id',
      'user_name',
      'vehicle_id',
      'registration_no',
      'toll_plaza_name',
      'trip_route',
      'amount',
      'receipt_photo_url',
      'status',
      'upi_reference',
      'created_at',
    ],
  },
  {
    title: 'Salary_Advances_Ledger',
    headers: [
      'advance_id',
      'user_id',
      'user_name',
      'role_type',
      'month_key',
      'requested_amount',
      'monthly_fixed_pay',
      'cumulative_advances_month',
      'reason',
      'status',
      'upi_reference',
      'owner_note',
      'created_at',
    ],
  },
  {
    title: 'Monthly_Settlements',
    headers: [
      'settlement_id',
      'month_key',
      'user_id',
      'user_name',
      'role_type',
      'vehicle_reg',
      'base_monthly_pay',
      'approved_fuel_reimbursement',
      'approved_maintenance_reimbursement',
      'approved_toll_reimbursement',
      'approved_advances_deducted',
      'net_payable_on_10th',
      'enabled_contract_summary',
      'status',
      'upi_reference',
      'generated_at',
    ],
  },
  {
    title: 'Vehicle_Documents',
    headers: [
      'doc_id',
      'vehicle_id',
      'registration_no',
      'doc_type',
      'document_number',
      'expiry_date',
      'days_remaining',
      'alert_status',
      'file_url',
      'next_service_odometer_km',
      'updated_at',
    ],
  },
  {
    title: 'Chat_Messages',
    headers: [
      'message_id',
      'thread_user_id',
      'thread_user_name',
      'sender_role',
      'sender_name',
      'message_type',
      'text_content',
      'media_url',
      'voice_duration_sec',
      'linked_record_type',
      'linked_record_id',
      'card_payload_json',
      'created_at',
    ],
  },
  {
    title: 'Company_Settings',
    headers: ['setting_key', 'setting_value', 'description', 'updated_at'],
  },
];
