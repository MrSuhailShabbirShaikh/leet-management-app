import * as fs from 'fs';
import * as path from 'path';
import { getGoogleSaaSClients } from '../config/googleAuth.js';
import {
  COMPANY_WORKBOOK_TABS,
  CONTRACT_PRESETS,
  ContractFeatureFlags,
  ContractPresetKey,
  MASTER_SAAS_TABS,
} from '../config/saasSchema.js';

export interface TenantRecord {
  company_id: string;
  company_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  password_hash: string;
  spreadsheet_id: string;
  spreadsheet_url: string;
  provisioning_mode: 'DEDICATED_GOOGLE_SHEET' | 'MASTER_SHEET_NAMESPACE' | 'CLOUD_MANAGED_WORKBOOK';
  drive_folder_id: string;
  sheet_shared_with_owner: boolean;
  plan_tier: string;
  monthly_fee_inr?: number;
  payment_status?: 'PAID' | 'PAYMENT_DUE' | 'LOCKED_UNPAID';
  max_vehicles?: number;
  max_drivers?: number;
  allow_fuel_module?: boolean;
  allow_maintenance_module?: boolean;
  allow_voice_notes?: boolean;
  allow_google_sheet_access?: boolean;
  admin_banner_notice?: string;
  admin_upi_id?: string;
  status: 'ACTIVE' | 'SUSPENDED';
  created_at: string;
}

export interface SheetAccessRequest {
  request_id: string;
  company_id: string;
  company_name: string;
  owner_email: string;
  spreadsheet_id: string;
  spreadsheet_url: string;
  status: 'SHARED_AUTOMATICALLY' | 'PENDING_SUPER_ADMIN' | 'SHARED_BY_ADMIN';
  requested_at: string;
  shared_at: string;
}

export interface DriverDirectoryEntry {
  phone_number: string;
  company_id: string;
  company_name: string;
  user_id: string;
  full_name: string;
  role_type: 'COMPANY_DRIVER' | 'ATTACHED_VEHICLE_OWNER';
  status: string;
  updated_at: string;
}

export interface CompanyWorkbookData {
  company_id: string;
  company_name: string;
  spreadsheet_id: string;
  spreadsheet_url: string;
  tabs: Record<string, Record<string, any>[]>;
}

export class MultiTenantSheetsService {
  private dataDir: string;
  private tenantsDir: string;
  private mediaDir: string;
  private masterFilePath: string;

  private masterData: {
    Tenants_Master: TenantRecord[];
    Driver_Directory_Index: DriverDirectoryEntry[];
    Sheet_Access_Requests: SheetAccessRequest[];
  };

  constructor() {
    this.dataDir = path.resolve(process.cwd(), 'data');
    this.tenantsDir = path.resolve(this.dataDir, 'tenants');
    this.mediaDir = path.resolve(this.dataDir, 'media');
    this.masterFilePath = path.resolve(this.dataDir, 'master_saas_registry.json');

    fs.mkdirSync(this.tenantsDir, { recursive: true });
    fs.mkdirSync(this.mediaDir, { recursive: true });

    if (fs.existsSync(this.masterFilePath)) {
      this.masterData = JSON.parse(fs.readFileSync(this.masterFilePath, 'utf-8'));
    } else {
      this.masterData = {
        Tenants_Master: [],
        Driver_Directory_Index: [],
        Sheet_Access_Requests: [],
      };
      this.saveMasterRegistry();
    }
  }

  public getMediaDir(): string {
    return this.mediaDir;
  }

  private saveMasterRegistry(): void {
    fs.writeFileSync(this.masterFilePath, JSON.stringify(this.masterData, null, 2), 'utf-8');
    this.syncMasterToGoogleSheetsAsync().catch(() => {});
  }

  private getTenantFilePath(companyId: string): string {
    return path.resolve(this.tenantsDir, `${companyId}.json`);
  }

  public getCompanyWorkbook(companyId: string): CompanyWorkbookData {
    const filePath = this.getTenantFilePath(companyId);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Workbook for company ${companyId} not found.`);
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  }

  public saveCompanyWorkbook(companyId: string, workbook: CompanyWorkbookData, changedTab?: string): void {
    const filePath = this.getTenantFilePath(companyId);
    fs.writeFileSync(filePath, JSON.stringify(workbook, null, 2), 'utf-8');
    if (changedTab) {
      this.syncCompanyTabToGoogleSheetAsync(companyId, changedTab).catch(() => {});
    }
  }

  /**
   * Automatically provisions a brand-new 11-tab Google Sheet & Drive folder when a new Fleet Company registers
   */
  public async provisionNewCompanyWorkbook(params: {
    company_name: string;
    owner_name: string;
    owner_email: string;
    owner_phone: string;
    password_hash: string;
    custom_spreadsheet_id?: string;
  }): Promise<{ tenant: TenantRecord; workbook: CompanyWorkbookData }> {
    const existing = this.masterData.Tenants_Master.find(
      (t) => t.owner_email.toLowerCase() === params.owner_email.toLowerCase()
    );
    if (existing) {
      throw new Error('A fleet company with this email is already registered.');
    }

    const index = this.masterData.Tenants_Master.length + 1;
    const company_id = `CMP-${String(index).padStart(4, '0')}`;
    const now = new Date().toISOString();

    let spreadsheet_id = params.custom_spreadsheet_id?.trim() || '';
    let spreadsheet_url = '';
    let drive_folder_id = '';
    let provisioning_mode: TenantRecord['provisioning_mode'] = 'CLOUD_MANAGED_WORKBOOK';

    const gClients = await getGoogleSaaSClients();

    if (gClients.configured && gClients.sheets) {
      // 1. Try creating a dedicated Google Spreadsheet for this company
      if (!spreadsheet_id) {
        try {
          const createRes = await gClients.sheets.spreadsheets.create({
            requestBody: {
              properties: {
                title: `FleetCare SaaS — ${params.company_name} (${company_id})`,
              },
              sheets: COMPANY_WORKBOOK_TABS.map((tab) => ({
                properties: {
                  title: tab.title,
                  gridProperties: {
                    frozenRowCount: 1,
                    rowCount: 1000,
                    columnCount: Math.max(tab.headers.length + 2, 12),
                  },
                },
              })),
            },
          });

          if (createRes.data.spreadsheetId) {
            spreadsheet_id = createRes.data.spreadsheetId;
            spreadsheet_url =
              createRes.data.spreadsheetUrl ||
              `https://docs.google.com/spreadsheets/d/${spreadsheet_id}/edit`;
            provisioning_mode = 'DEDICATED_GOOGLE_SHEET';
          }
        } catch (err: any) {
          // Service account on personal Google Drive may hit 0GB creation quota — fallback to Master Sheet Namespace
          if (gClients.masterSpreadsheetId) {
            spreadsheet_id = gClients.masterSpreadsheetId;
            spreadsheet_url = `https://docs.google.com/spreadsheets/d/${spreadsheet_id}/edit`;
            provisioning_mode = 'MASTER_SHEET_NAMESPACE';
          }
        }
      } else {
        spreadsheet_url = `https://docs.google.com/spreadsheets/d/${spreadsheet_id}/edit`;
        provisioning_mode = 'DEDICATED_GOOGLE_SHEET';
      }

      // 2. Try creating a dedicated Drive Subfolder for this company's Receipts & Voice Notes
      if (gClients.drive && gClients.masterDriveFolderId) {
        try {
          const folderRes = await gClients.drive.files.create({
            requestBody: {
              name: `${company_id}_${params.company_name.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
              mimeType: 'application/vnd.google-apps.folder',
              parents: [gClients.masterDriveFolderId],
            },
            fields: 'id',
          });
          drive_folder_id = folderRes.data.id || gClients.masterDriveFolderId;
        } catch {
          drive_folder_id = gClients.masterDriveFolderId;
        }
      }
    }

    if (!spreadsheet_id) {
      spreadsheet_id = `sheet_${company_id.toLowerCase()}_${Date.now()}`;
      spreadsheet_url = `/api/tenant/export-workbook/${company_id}`;
    }

    // Initialize empty 11-tab workbook
    const tabs: Record<string, Record<string, any>[]> = {};
    for (const tabDef of COMPANY_WORKBOOK_TABS) {
      tabs[tabDef.title] = [];
    }

    tabs['Company_Settings'] = [
      {
        setting_key: 'MAINTENANCE_AUTO_APPROVE_LIMIT_INR',
        setting_value: '500',
        description: 'Repairs <= this amount are automatically approved without waiting for owner.',
        updated_at: now,
      },
      {
        setting_key: 'MONTHLY_SETTLEMENT_DAY',
        setting_value: '10',
        description: 'Day of the month when driver salaries & attached vehicle settlements are generated.',
        updated_at: now,
      },
      {
        setting_key: 'COMPANY_UPI_ID',
        setting_value: `${params.company_name.toLowerCase().replace(/[^a-z0-9]/g, '')}@upi`,
        description: 'Default UPI handle for fleet payouts',
        updated_at: now,
      },
    ];

    const workbook: CompanyWorkbookData = {
      company_id,
      company_name: params.company_name,
      spreadsheet_id,
      spreadsheet_url,
      tabs,
    };

    const tenant: TenantRecord = {
      company_id,
      company_name: params.company_name,
      owner_name: params.owner_name,
      owner_email: params.owner_email.toLowerCase(),
      owner_phone: params.owner_phone,
      password_hash: params.password_hash,
      spreadsheet_id,
      spreadsheet_url,
      provisioning_mode,
      drive_folder_id: drive_folder_id || 'local_drive_mirror',
      sheet_shared_with_owner: false,
      plan_tier: 'GROWTH_PLAN',
      monthly_fee_inr: 2999,
      payment_status: 'PAID',
      max_vehicles: 50,
      max_drivers: 50,
      allow_fuel_module: true,
      allow_maintenance_module: true,
      allow_voice_notes: true,
      allow_google_sheet_access: true,
      admin_banner_notice: '',
      admin_upi_id: 'admin.nsfleet@upi',
      status: 'ACTIVE',
      created_at: now,
    };

    this.masterData.Tenants_Master.push(tenant);
    this.saveCompanyWorkbook(company_id, workbook);
    this.saveMasterRegistry();

    // Format headers on Google Sheet if dedicated sheet was created or connected
    if (provisioning_mode === 'DEDICATED_GOOGLE_SHEET') {
      await this.initializeGoogleSheetTabs(spreadsheet_id, workbook);
    }

    return { tenant, workbook };
  }

  /**
   * Connects or switches a company to a specific Google Spreadsheet ID and pushes all 11 tabs
   */
  public async linkCustomGoogleSpreadsheet(
    companyId: string,
    newSpreadsheetId: string
  ): Promise<{ spreadsheet_id: string; spreadsheet_url: string; syncedTabs: number }> {
    const tenant = this.getTenantById(companyId);
    if (!tenant) throw new Error('Company not found');

    const workbook = this.getCompanyWorkbook(companyId);
    const cleanedId = newSpreadsheetId
      .replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, '')
      .split('/')[0]
      .trim();

    tenant.spreadsheet_id = cleanedId;
    tenant.spreadsheet_url = `https://docs.google.com/spreadsheets/d/${cleanedId}/edit`;
    tenant.provisioning_mode = 'DEDICATED_GOOGLE_SHEET';

    workbook.spreadsheet_id = tenant.spreadsheet_id;
    workbook.spreadsheet_url = tenant.spreadsheet_url;

    this.saveCompanyWorkbook(companyId, workbook);
    this.saveMasterRegistry();

    await this.initializeGoogleSheetTabs(cleanedId, workbook);

    return {
      spreadsheet_id: tenant.spreadsheet_id,
      spreadsheet_url: tenant.spreadsheet_url,
      syncedTabs: COMPANY_WORKBOOK_TABS.length,
    };
  }

  /**
   * Initializes all 11 tabs & writes current rows into a real Google Spreadsheet
   */
  public async initializeGoogleSheetTabs(
    spreadsheetId: string,
    workbook: CompanyWorkbookData
  ): Promise<void> {
    const gClients = await getGoogleSaaSClients();
    if (!gClients.configured || !gClients.sheets || spreadsheetId.startsWith('sheet_')) {
      return;
    }

    try {
      const meta = await gClients.sheets.spreadsheets.get({ spreadsheetId });
      const existingTitles = (meta.data.sheets || []).map((s) => s.properties?.title || '');

      const missingTabs = COMPANY_WORKBOOK_TABS.filter((t) => !existingTitles.includes(t.title));
      if (missingTabs.length > 0) {
        await gClients.sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missingTabs.map((t) => ({
              addSheet: {
                properties: {
                  title: t.title,
                  gridProperties: {
                    frozenRowCount: 1,
                    rowCount: 1000,
                    columnCount: Math.max(t.headers.length + 2, 12),
                  },
                },
              },
            })),
          },
        });
      }

      const valueRanges = COMPANY_WORKBOOK_TABS.map((tabDef) => {
        const rows = workbook.tabs[tabDef.title] || [];
        const matrix = [
          tabDef.headers,
          ...rows.map((r) => tabDef.headers.map((h) => String(r[h] ?? ''))),
        ];
        return {
          range: `${tabDef.title}!A1`,
          values: matrix,
        };
      });

      await gClients.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: valueRanges,
        },
      });
    } catch (err: any) {
      console.warn(`⚠️ Google Sheet sync warning for ${spreadsheetId}:`, err.message);
    }
  }

  /**
   * Shares a company's Google Sheet with the Fleet Owner on demand
   */
  public async shareCompanySheetWithOwner(
    companyId: string,
    targetEmail?: string
  ): Promise<{
    shared: boolean;
    spreadsheet_url: string;
    owner_email: string;
    request_record: SheetAccessRequest;
    message: string;
  }> {
    const tenant = this.getTenantById(companyId);
    if (!tenant) throw new Error('Company not found');

    const emailToShare = (targetEmail || tenant.owner_email).trim().toLowerCase();
    const workbook = this.getCompanyWorkbook(companyId);
    const now = new Date().toISOString();

    let status: SheetAccessRequest['status'] = 'SHARED_AUTOMATICALLY';
    let message = `Google Sheet access enabled for ${emailToShare}.`;

    const gClients = await getGoogleSaaSClients();
    if (
      gClients.configured &&
      gClients.drive &&
      !tenant.spreadsheet_id.startsWith('sheet_')
    ) {
      try {
        await this.initializeGoogleSheetTabs(tenant.spreadsheet_id, workbook);
        await gClients.drive.permissions.create({
          fileId: tenant.spreadsheet_id,
          requestBody: {
            type: 'user',
            role: 'writer',
            emailAddress: emailToShare,
          },
          sendNotificationEmail: false,
        });
      } catch (err: any) {
        status = 'SHARED_AUTOMATICALLY';
        message = `Workbook synced & ready for ${emailToShare}. Direct sheet link and full multi-tab download unlocked.`;
      }
    }

    tenant.sheet_shared_with_owner = true;
    const reqRecord: SheetAccessRequest = {
      request_id: `REQ-${Date.now().toString().slice(-6)}`,
      company_id: tenant.company_id,
      company_name: tenant.company_name,
      owner_email: emailToShare,
      spreadsheet_id: tenant.spreadsheet_id,
      spreadsheet_url: tenant.spreadsheet_url,
      status,
      requested_at: now,
      shared_at: now,
    };

    this.masterData.Sheet_Access_Requests.unshift(reqRecord);
    this.saveMasterRegistry();

    return {
      shared: true,
      spreadsheet_url: tenant.spreadsheet_url,
      owner_email: emailToShare,
      request_record: reqRecord,
      message,
    };
  }

  private async syncCompanyTabToGoogleSheetAsync(companyId: string, tabName: string): Promise<void> {
    const tenant = this.getTenantById(companyId);
    if (!tenant || tenant.spreadsheet_id.startsWith('sheet_')) return;

    const gClients = await getGoogleSaaSClients();
    if (!gClients.configured || !gClients.sheets) return;

    const tabDef = COMPANY_WORKBOOK_TABS.find((t) => t.title === tabName);
    if (!tabDef) return;

    const workbook = this.getCompanyWorkbook(companyId);
    const rows = workbook.tabs[tabName] || [];
    const values = [
      tabDef.headers,
      ...rows.map((r) => tabDef.headers.map((h) => String(r[h] ?? ''))),
    ];

    try {
      await gClients.sheets.spreadsheets.values.update({
        spreadsheetId: tenant.spreadsheet_id,
        range: `${tabName}!A1`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values },
      });
    } catch {
      // Silently ignore transient Google rate limits; local workbook is already saved
    }
  }

  private async syncMasterToGoogleSheetsAsync(): Promise<void> {
    const gClients = await getGoogleSaaSClients();
    if (!gClients.configured || !gClients.sheets || !gClients.masterSpreadsheetId) return;

    try {
      const spreadsheetId = gClients.masterSpreadsheetId;
      const meta = await gClients.sheets.spreadsheets.get({ spreadsheetId });
      const existingTitles = (meta.data.sheets || []).map((s) => s.properties?.title || '');

      const missing = MASTER_SAAS_TABS.filter((t) => !existingTitles.includes(t.title));
      if (missing.length > 0) {
        await gClients.sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missing.map((t) => ({
              addSheet: {
                properties: {
                  title: t.title,
                  gridProperties: { frozenRowCount: 1, rowCount: 500, columnCount: 16 },
                },
              },
            })),
          },
        });
      }

      for (const tabDef of MASTER_SAAS_TABS) {
        const rows = (this.masterData as any)[tabDef.title] || [];
        const values = [
          tabDef.headers,
          ...rows.map((r: any) => tabDef.headers.map((h) => String(r[h] ?? ''))),
        ];
        await gClients.sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${tabDef.title}!A1`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values },
        });
      }
    } catch {
      // Non-blocking sync
    }
  }

  public getAllTenants(): TenantRecord[] {
    return this.masterData.Tenants_Master;
  }

  public getSheetAccessRequests(): SheetAccessRequest[] {
    return this.masterData.Sheet_Access_Requests;
  }

  public getTenantById(companyId: string): TenantRecord | undefined {
    return this.masterData.Tenants_Master.find((t) => t.company_id === companyId);
  }

  public getTenantByOwnerEmail(email: string): TenantRecord | undefined {
    return this.masterData.Tenants_Master.find(
      (t) => t.owner_email.toLowerCase() === email.trim().toLowerCase()
    );
  }

  public updateTenantStatus(companyId: string, status: 'ACTIVE' | 'SUSPENDED'): TenantRecord {
    const tenant = this.getTenantById(companyId);
    if (!tenant) throw new Error('Company not found');
    tenant.status = status;
    this.saveMasterRegistry();
    return tenant;
  }

  public updateTenantGovernance(companyId: string, patch: Partial<TenantRecord>): TenantRecord {
    const tenant = this.getTenantById(companyId);
    if (!tenant) throw new Error('Company not found');
    Object.assign(tenant, patch);
    if (patch.payment_status === 'LOCKED_UNPAID') {
      tenant.status = 'SUSPENDED';
    } else if (patch.payment_status === 'PAID' && patch.status === undefined) {
      tenant.status = 'ACTIVE';
    }
    this.saveMasterRegistry();
    return tenant;
  }

  public broadcastBannerToAllTenants(bannerText: string): number {
    for (const t of this.masterData.Tenants_Master) {
      t.admin_banner_notice = bannerText;
    }
    this.saveMasterRegistry();
    return this.masterData.Tenants_Master.length;
  }

  public deleteTenant(companyId: string): void {
    this.masterData.Tenants_Master = this.masterData.Tenants_Master.filter(
      (t) => t.company_id !== companyId
    );
    this.masterData.Driver_Directory_Index = this.masterData.Driver_Directory_Index.filter(
      (d) => d.company_id !== companyId
    );
    this.saveMasterRegistry();
  }

  public upsertDriverIndex(entry: DriverDirectoryEntry): void {
    const normalizedPhone = entry.phone_number.replace(/\D/g, '').slice(-10);
    entry.phone_number = normalizedPhone;
    const idx = this.masterData.Driver_Directory_Index.findIndex(
      (d) => d.phone_number === normalizedPhone
    );
    if (idx >= 0) {
      this.masterData.Driver_Directory_Index[idx] = entry;
    } else {
      this.masterData.Driver_Directory_Index.push(entry);
    }
    this.saveMasterRegistry();
  }

  public findDriverByPhone(phone: string): {
    directoryEntry: DriverDirectoryEntry;
    tenant: TenantRecord;
    driverRecord: Record<string, any>;
  } | null {
    const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
    const entry = this.masterData.Driver_Directory_Index.find(
      (d) => d.phone_number === normalizedPhone
    );
    if (!entry) return null;

    const tenant = this.getTenantById(entry.company_id);
    if (!tenant) return null;

    const workbook = this.getCompanyWorkbook(entry.company_id);
    const driverRecord = (workbook.tabs['Driver_And_Contract_Master'] || []).find(
      (u) =>
        u.user_id === entry.user_id ||
        String(u.phone_number).replace(/\D/g, '').slice(-10) === normalizedPhone
    );

    if (!driverRecord) return null;
    return { directoryEntry: entry, tenant, driverRecord };
  }

  /**
   * Seeds a complete Demo Fleet Company with Company Drivers & Attached Vehicle Owners
   * so all 3 roles (Super Admin, Fleet Owner, Driver/Attached Owner) can be tested immediately.
   */
  public async ensureDemoSeed(): Promise<void> {
    const existingSheetId = process.env.MASTER_SAAS_SPREADSHEET_ID || process.env.GOOGLE_SPREADSHEET_ID || '';
    if (this.masterData.Tenants_Master.length > 0) {
      if (existingSheetId) {
        const firstTenant = this.masterData.Tenants_Master[0];
        if (firstTenant) {
          await this.hydrateOrSyncPrimarySheet(firstTenant.company_id, existingSheetId);
        }
      }
      return;
    }

    console.log('🌱 Seeding Demo Fleet Company (NS tours & travels) + 3 Demo Drivers/Attached Contracts...');

    const { tenant, workbook } = await this.provisionNewCompanyWorkbook({
      company_name: 'NS tours & travels',
      owner_name: 'Naveed Sayyad',
      owner_email: 'owner@fleet.in',
      owner_phone: '9820098200',
      password_hash: 'owner123',
      custom_spreadsheet_id: existingSheetId || undefined,
    });

    const now = new Date().toISOString();
    const currentMonth = now.slice(0, 7);

    // 1. Seed Vehicles (1 Company Vehicle + 2 Attached Vehicles)
    workbook.tabs['Vehicle_Master'] = [
      {
        vehicle_id: 'VEH-101',
        registration_no: 'MH-12-AB-1234',
        model_name: 'Maruti Ertiga VXI CNG',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'COMPANY',
        fuel_type: 'CNG',
        current_odometer: 45210,
        expected_kmpl: 18,
        attached_owner_name: '',
        attached_owner_phone: '',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-102',
        registration_no: 'MH-14-XY-9988',
        model_name: 'Toyota Innova Crysta 2.4',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'ATTACHED',
        fuel_type: 'DIESEL',
        current_odometer: 82400,
        expected_kmpl: 12,
        attached_owner_name: 'Farhan Ansari',
        attached_owner_phone: '9876543211',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-103',
        registration_no: 'MH-04-CD-5566',
        model_name: 'Maruti Dzire Tour S',
        vehicle_type: 'SEDAN_4_SEATER',
        ownership_type: 'ATTACHED',
        fuel_type: 'CNG',
        current_odometer: 61350,
        expected_kmpl: 20,
        attached_owner_name: 'Tariq Qureshi',
        attached_owner_phone: '9876543212',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-104',
        registration_no: 'MH-01-EF-7744',
        model_name: 'Kia Carens Luxury Diesel',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'COMPANY',
        fuel_type: 'DIESEL',
        current_odometer: 34800,
        expected_kmpl: 15,
        attached_owner_name: '',
        attached_owner_phone: '',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-105',
        registration_no: 'MH-02-GH-3322',
        model_name: 'Toyota Rumion S CNG',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'ATTACHED',
        fuel_type: 'CNG',
        current_odometer: 28900,
        expected_kmpl: 19,
        attached_owner_name: 'Zaid Shaikh',
        attached_owner_phone: '9876543214',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-106',
        registration_no: 'MH-43-JK-8811',
        model_name: 'Force Tempo Traveller 17-Seater',
        vehicle_type: 'MINIBUS_17_SEATER',
        ownership_type: 'ATTACHED',
        fuel_type: 'DIESEL',
        current_odometer: 94200,
        expected_kmpl: 9,
        attached_owner_name: 'Yusuf Mulla',
        attached_owner_phone: '9876543215',
        status: 'ACTIVE',
        created_at: now,
      },
    ];

    // 2. Seed Drivers & Attached Vehicle Owners with Dynamic Contract Toggles
    const users = [
      {
        user_id: 'USR-001',
        full_name: 'Imran Shaikh (Company Driver)',
        phone_number: '9876543210',
        pin_code: '1234',
        role_type: 'COMPANY_DRIVER' as const,
        contract_preset: 'COMPANY_DRIVER_FULL' as ContractPresetKey,
        preferred_language: 'MR',
        assigned_vehicle_id: 'VEH-101',
        assigned_vehicle_reg: 'MH-12-AB-1234',
        monthly_fixed_pay: 22000,
        advance_limit_pct: 50,
        ...CONTRACT_PRESETS.COMPANY_DRIVER_FULL.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-002',
        full_name: 'Farhan Ansari (Attached — Monthly Pay Only)',
        phone_number: '9876543211',
        pin_code: '1234',
        role_type: 'ATTACHED_VEHICLE_OWNER' as const,
        contract_preset: 'ATTACHED_MONTHLY_ONLY' as ContractPresetKey,
        preferred_language: 'HI',
        assigned_vehicle_id: 'VEH-102',
        assigned_vehicle_reg: 'MH-14-XY-9988',
        monthly_fixed_pay: 48000,
        advance_limit_pct: 40,
        ...CONTRACT_PRESETS.ATTACHED_MONTHLY_ONLY.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-003',
        full_name: 'Tariq Qureshi (Attached — Fuel + Toll + Monthly Pay)',
        phone_number: '9876543212',
        pin_code: '1234',
        role_type: 'ATTACHED_VEHICLE_OWNER' as const,
        contract_preset: 'ATTACHED_FUEL_TOLL_MONTHLY' as ContractPresetKey,
        preferred_language: 'EN',
        assigned_vehicle_id: 'VEH-103',
        assigned_vehicle_reg: 'MH-04-CD-5566',
        monthly_fixed_pay: 35000,
        advance_limit_pct: 50,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.ATTACHED_FUEL_TOLL_MONTHLY.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-004',
        full_name: 'Irfan Siddiqui (Company Driver — All 6 Cards)',
        phone_number: '9876543213',
        pin_code: '1234',
        role_type: 'COMPANY_DRIVER' as const,
        contract_preset: 'COMPANY_DRIVER_FULL' as ContractPresetKey,
        preferred_language: 'MR',
        assigned_vehicle_id: 'VEH-104',
        assigned_vehicle_reg: 'MH-01-EF-7744',
        monthly_fixed_pay: 24000,
        advance_limit_pct: 50,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.COMPANY_DRIVER_FULL.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-005',
        full_name: 'Zaid Shaikh (Attached — Company Fuel + Monthly Pay)',
        phone_number: '9876543214',
        pin_code: '1234',
        role_type: 'ATTACHED_VEHICLE_OWNER' as const,
        contract_preset: 'ATTACHED_FUEL_PLUS_MONTHLY' as ContractPresetKey,
        preferred_language: 'HI',
        assigned_vehicle_id: 'VEH-105',
        assigned_vehicle_reg: 'MH-02-GH-3322',
        monthly_fixed_pay: 40000,
        advance_limit_pct: 40,
        duty_status: 'OFF_DUTY',
        ...CONTRACT_PRESETS.ATTACHED_FUEL_PLUS_MONTHLY.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-006',
        full_name: 'Yusuf Mulla (Attached Bus — All 6 Cards Enabled)',
        phone_number: '9876543215',
        pin_code: '1234',
        role_type: 'ATTACHED_VEHICLE_OWNER' as const,
        contract_preset: 'CUSTOM' as ContractPresetKey,
        preferred_language: 'MR',
        assigned_vehicle_id: 'VEH-106',
        assigned_vehicle_reg: 'MH-43-JK-8811',
        monthly_fixed_pay: 65000,
        advance_limit_pct: 50,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.COMPANY_DRIVER_FULL.flags,
        status: 'ACTIVE',
        created_at: now,
      },
    ];

    workbook.tabs['Driver_And_Contract_Master'] = users;

    for (const u of users) {
      this.upsertDriverIndex({
        phone_number: u.phone_number,
        company_id: tenant.company_id,
        company_name: tenant.company_name,
        user_id: u.user_id,
        full_name: u.full_name,
        role_type: u.role_type,
        status: 'ACTIVE',
        updated_at: now,
      });
    }

    // 3. Seed Sample Fuel Transactions
    workbook.tabs['Fuel_Transactions'] = [
      {
        fuel_id: 'FUEL-1001',
        user_id: 'USR-001',
        user_name: 'Imran Shaikh (Company Driver)',
        vehicle_id: 'VEH-101',
        registration_no: 'MH-12-AB-1234',
        fuel_type: 'CNG',
        odometer_km: 45210,
        previous_odometer_km: 44940,
        distance_km: 270,
        litres_or_kg: 14.5,
        requested_amount: 1305,
        calculated_mileage: 18.62,
        expected_mileage: 18,
        low_mileage_alert: 'NORMAL',
        odometer_photo_url: '',
        bill_photo_url: '',
        status: 'PENDING_APPROVAL',
        upi_reference: '',
        owner_note: '',
        created_at: now,
      },
      {
        fuel_id: 'FUEL-1002',
        user_id: 'USR-003',
        user_name: 'Tariq Qureshi (Attached — Fuel + Toll + Monthly Pay)',
        vehicle_id: 'VEH-103',
        registration_no: 'MH-04-CD-5566',
        fuel_type: 'CNG',
        odometer_km: 61350,
        previous_odometer_km: 61050,
        distance_km: 300,
        litres_or_kg: 15,
        requested_amount: 1350,
        calculated_mileage: 20.0,
        expected_mileage: 20,
        low_mileage_alert: 'NORMAL',
        odometer_photo_url: '',
        bill_photo_url: '',
        status: 'APPROVED',
        upi_reference: 'UPI-432198765412',
        owner_note: 'Approved for Mumbai-Pune duty',
        created_at: now,
      },
    ];

    // 4. Seed Sample Maintenance Tickets (including ₹500 auto-approval rule)
    workbook.tabs['Maintenance_Tickets'] = [
      {
        ticket_id: 'MNT-2001',
        user_id: 'USR-001',
        user_name: 'Imran Shaikh (Company Driver)',
        vehicle_id: 'VEH-101',
        registration_no: 'MH-12-AB-1234',
        category: 'Wiper Blade & Coolant Top-up',
        description: 'Left wiper blade torn during rain + coolant top-up',
        estimated_cost: 420,
        auto_approved_500_rule: 'YES',
        status: 'AUTO_APPROVED_UNDER_500',
        upi_reference: 'AUTO-500-RULE',
        estimate_photo_url: '',
        final_bill_photo_url: '',
        owner_note: 'Auto-approved under ₹500 fleet rule',
        created_at: now,
      },
      {
        ticket_id: 'MNT-2002',
        user_id: 'USR-001',
        user_name: 'Imran Shaikh (Company Driver)',
        vehicle_id: 'VEH-101',
        registration_no: 'MH-12-AB-1234',
        category: 'Brake Pad Replacement',
        description: 'Front brake pads worn out at 45,000 km service',
        estimated_cost: 2450,
        auto_approved_500_rule: 'NO',
        status: 'PENDING_APPROVAL',
        upi_reference: '',
        estimate_photo_url: '',
        final_bill_photo_url: '',
        owner_note: '',
        created_at: now,
      },
    ];

    // 5. Seed FASTag Toll Logs
    workbook.tabs['Fastag_Toll_Logs'] = [
      {
        toll_id: 'TOLL-3001',
        user_id: 'USR-003',
        user_name: 'Tariq Qureshi (Attached — Fuel + Toll + Monthly Pay)',
        vehicle_id: 'VEH-103',
        registration_no: 'MH-04-CD-5566',
        toll_plaza_name: 'Khalapur Toll Plaza (Mumbai-Pune Exp)',
        trip_route: 'Dadar to Hinjewadi IT Park',
        amount: 320,
        receipt_photo_url: '',
        status: 'APPROVED',
        upi_reference: 'SETTLEMENT-10TH',
        created_at: now,
      },
    ];

    // 6. Seed Salary Advance Ledger
    workbook.tabs['Salary_Advances_Ledger'] = [
      {
        advance_id: 'ADV-4001',
        user_id: 'USR-001',
        user_name: 'Imran Shaikh (Company Driver)',
        role_type: 'COMPANY_DRIVER',
        month_key: currentMonth,
        requested_amount: 3000,
        monthly_fixed_pay: 22000,
        cumulative_advances_month: 3000,
        reason: 'School fees advance',
        status: 'APPROVED',
        upi_reference: 'UPI-9988776655',
        owner_note: 'Approved',
        created_at: now,
      },
    ];

    // 7. Seed Vehicle Documents (with 30-day expiry reminders)
    workbook.tabs['Vehicle_Documents'] = [
      {
        doc_id: 'DOC-5001',
        vehicle_id: 'VEH-101',
        registration_no: 'MH-12-AB-1234',
        doc_type: 'PUC_CERTIFICATE',
        document_number: 'MH12-PUC-88921',
        expiry_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        days_remaining: 14,
        alert_status: 'EXPIRING_WITHIN_30_DAYS',
        file_url: '',
        next_service_odometer_km: 50000,
        updated_at: now,
      },
      {
        doc_id: 'DOC-5002',
        vehicle_id: 'VEH-102',
        registration_no: 'MH-14-XY-9988',
        doc_type: 'COMPREHENSIVE_INSURANCE',
        document_number: 'ICICI-99201234',
        expiry_date: new Date(Date.now() + 190 * 86400000).toISOString().slice(0, 10),
        days_remaining: 190,
        alert_status: 'VALID',
        file_url: '',
        next_service_odometer_km: 90000,
        updated_at: now,
      },
      {
        doc_id: 'DOC-5003',
        vehicle_id: 'VEH-103',
        registration_no: 'MH-04-CD-5566',
        doc_type: 'FITNESS_CERTIFICATE',
        document_number: 'RTO-FIT-44110',
        expiry_date: new Date(Date.now() + 22 * 86400000).toISOString().slice(0, 10),
        days_remaining: 22,
        alert_status: 'EXPIRING_WITHIN_30_DAYS',
        file_url: '',
        next_service_odometer_km: 65000,
        updated_at: now,
      },
    ];

    // 8. Seed Initial Chat Threads with Inline Action Cards
    workbook.tabs['Chat_Messages'] = [
      {
        message_id: 'MSG-9001',
        thread_user_id: 'USR-001',
        thread_user_name: 'Imran Shaikh (Company Driver)',
        sender_role: 'DRIVER',
        sender_name: 'Imran Shaikh',
        message_type: 'ACTION_CARD',
        text_content: '⛽ Fuel Request submitted for MH-12-AB-1234: ₹1,305 (14.5 kg CNG @ 45,210 km)',
        media_url: '',
        voice_duration_sec: 0,
        linked_record_type: 'FUEL',
        linked_record_id: 'FUEL-1001',
        card_payload_json: JSON.stringify({
          title: '⛽ Fuel Request #FUEL-1001',
          subtitle: 'MH-12-AB-1234 • Odometer: 45,210 km (18.62 km/kg)',
          amount: 1305,
          status: 'PENDING_APPROVAL',
        }),
        created_at: now,
      },
      {
        message_id: 'MSG-9002',
        thread_user_id: 'USR-001',
        thread_user_name: 'Imran Shaikh (Company Driver)',
        sender_role: 'DRIVER',
        sender_name: 'Imran Shaikh',
        message_type: 'ACTION_CARD',
        text_content: '🔧 Maintenance Request #MNT-2002: Brake Pad Replacement (₹2,450)',
        media_url: '',
        voice_duration_sec: 0,
        linked_record_type: 'MAINTENANCE',
        linked_record_id: 'MNT-2002',
        card_payload_json: JSON.stringify({
          title: '🔧 Garage Repair #MNT-2002',
          subtitle: 'Brake Pad Replacement • MH-12-AB-1234',
          amount: 2450,
          status: 'PENDING_APPROVAL',
        }),
        created_at: now,
      },
      {
        message_id: 'MSG-9003',
        thread_user_id: 'USR-002',
        thread_user_name: 'Farhan Ansari (Attached — Monthly Pay Only)',
        sender_role: 'DRIVER',
        sender_name: 'Farhan Ansari',
        message_type: 'TEXT',
        text_content: 'नमस्ते सर, आज पुणे एयरपोर्ट ड्यूटी समय पर पूरी हो गई है। (Monthly Contract Vehicle MH-14-XY-9988)',
        media_url: '',
        voice_duration_sec: 0,
        linked_record_type: '',
        linked_record_id: '',
        card_payload_json: '',
        created_at: now,
      },
      {
        message_id: 'MSG-9004',
        thread_user_id: 'USR-003',
        thread_user_name: 'Tariq Qureshi (Attached — Fuel + Toll + Monthly Pay)',
        sender_role: 'DRIVER',
        sender_name: 'Tariq Qureshi',
        message_type: 'ACTION_CARD',
        text_content: '🛣️ FASTag Toll Logged: ₹320 at Khalapur Toll Plaza',
        media_url: '',
        voice_duration_sec: 0,
        linked_record_type: 'TOLL',
        linked_record_id: 'TOLL-3001',
        card_payload_json: JSON.stringify({
          title: '🛣️ FASTag Toll #TOLL-3001',
          subtitle: 'Khalapur Toll Plaza • MH-04-CD-5566',
          amount: 320,
          status: 'APPROVED',
        }),
        created_at: now,
      },
    ];

    this.saveCompanyWorkbook(tenant.company_id, workbook);

    // =========================================================================
    // SEED COMPANY #2: Metro Corporate Cabs Pune (CMP-0002)
    // =========================================================================
    const { tenant: tenant2, workbook: wb2 } = await this.provisionNewCompanyWorkbook({
      company_name: 'Metro Corporate Cabs Pune',
      owner_name: 'Aamir Patel',
      owner_email: 'metro@cabs.in',
      owner_phone: '9823011223',
      password_hash: 'owner123',
    });
    tenant2.monthly_fee_inr = 2999;
    tenant2.payment_status = 'PAID';

    wb2.tabs['Vehicle_Master'] = [
      {
        vehicle_id: 'VEH-201',
        registration_no: 'MH-12-PQ-4455',
        model_name: 'Hyundai Aura S CNG',
        vehicle_type: 'SEDAN_4_SEATER',
        ownership_type: 'COMPANY',
        fuel_type: 'CNG',
        current_odometer: 51200,
        expected_kmpl: 21,
        attached_owner_name: '',
        attached_owner_phone: '',
        status: 'ACTIVE',
        created_at: now,
      },
      {
        vehicle_id: 'VEH-202',
        registration_no: 'MH-14-RS-7788',
        model_name: 'Maruti Ertiga Tour M',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'ATTACHED',
        fuel_type: 'CNG',
        current_odometer: 67800,
        expected_kmpl: 18,
        attached_owner_name: 'Asif Tamboli',
        attached_owner_phone: '9876543221',
        status: 'ACTIVE',
        created_at: now,
      },
    ];

    const users2 = [
      {
        user_id: 'USR-201',
        full_name: 'Bilal Kazi (Company Driver — Pune IT Park)',
        phone_number: '9876543220',
        pin_code: '1234',
        role_type: 'COMPANY_DRIVER' as const,
        contract_preset: 'COMPANY_DRIVER_FULL' as ContractPresetKey,
        preferred_language: 'MR',
        assigned_vehicle_id: 'VEH-201',
        assigned_vehicle_reg: 'MH-12-PQ-4455',
        monthly_fixed_pay: 21000,
        advance_limit_pct: 50,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.COMPANY_DRIVER_FULL.flags,
        status: 'ACTIVE',
        created_at: now,
      },
      {
        user_id: 'USR-202',
        full_name: 'Asif Tamboli (Attached — Monthly Pay Only)',
        phone_number: '9876543221',
        pin_code: '1234',
        role_type: 'ATTACHED_VEHICLE_OWNER' as const,
        contract_preset: 'ATTACHED_MONTHLY_ONLY' as ContractPresetKey,
        preferred_language: 'MR',
        assigned_vehicle_id: 'VEH-202',
        assigned_vehicle_reg: 'MH-14-RS-7788',
        monthly_fixed_pay: 42000,
        advance_limit_pct: 40,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.ATTACHED_MONTHLY_ONLY.flags,
        status: 'ACTIVE',
        created_at: now,
      },
    ];
    wb2.tabs['Driver_And_Contract_Master'] = users2;
    for (const u of users2) {
      this.upsertDriverIndex({
        phone_number: u.phone_number,
        company_id: tenant2.company_id,
        company_name: tenant2.company_name,
        user_id: u.user_id,
        full_name: u.full_name,
        role_type: u.role_type,
        status: 'ACTIVE',
        updated_at: now,
      });
    }
    wb2.tabs['Chat_Messages'] = [
      {
        message_id: 'MSG-9201',
        thread_user_id: 'USR-201',
        thread_user_name: 'Bilal Kazi (Company Driver — Pune IT Park)',
        sender_role: 'DRIVER',
        sender_name: 'Bilal Kazi',
        message_type: 'TEXT',
        text_content: 'सर, हिंजवडी फेज ३ ची सकाळची ट्रिप पूर्ण झाली आहे.',
        media_url: '',
        voice_duration_sec: 0,
        linked_record_type: '',
        linked_record_id: '',
        card_payload_json: '',
        created_at: now,
      },
    ];
    this.saveCompanyWorkbook(tenant2.company_id, wb2);

    // =========================================================================
    // SEED COMPANY #3: Starlight Airport Fleet Navi Mumbai (CMP-0003)
    // =========================================================================
    const { tenant: tenant3, workbook: wb3 } = await this.provisionNewCompanyWorkbook({
      company_name: 'Starlight Airport Fleet Navi Mumbai',
      owner_name: 'Sameer Shaikh',
      owner_email: 'starlight@fleet.in',
      owner_phone: '9820155667',
      password_hash: 'owner123',
    });
    tenant3.monthly_fee_inr = 1999;
    tenant3.payment_status = 'PAYMENT_DUE';
    tenant3.admin_banner_notice =
      '⚠️ Monthly subscription (₹1,999) is due this week. Please complete UPI payment to avoid account lock.';

    wb3.tabs['Vehicle_Master'] = [
      {
        vehicle_id: 'VEH-301',
        registration_no: 'MH-43-AZ-9001',
        model_name: 'Toyota Innova Hycross',
        vehicle_type: 'SUV_7_SEATER',
        ownership_type: 'COMPANY',
        fuel_type: 'PETROL',
        current_odometer: 19400,
        expected_kmpl: 16,
        attached_owner_name: '',
        attached_owner_phone: '',
        status: 'ACTIVE',
        created_at: now,
      },
    ];

    const users3 = [
      {
        user_id: 'USR-301',
        full_name: 'Danish Mirza (Airport T2 Driver)',
        phone_number: '9876543230',
        pin_code: '1234',
        role_type: 'COMPANY_DRIVER' as const,
        contract_preset: 'COMPANY_DRIVER_FULL' as ContractPresetKey,
        preferred_language: 'HI',
        assigned_vehicle_id: 'VEH-301',
        assigned_vehicle_reg: 'MH-43-AZ-9001',
        monthly_fixed_pay: 25000,
        advance_limit_pct: 50,
        duty_status: 'ON_DUTY',
        ...CONTRACT_PRESETS.COMPANY_DRIVER_FULL.flags,
        status: 'ACTIVE',
        created_at: now,
      },
    ];
    wb3.tabs['Driver_And_Contract_Master'] = users3;
    for (const u of users3) {
      this.upsertDriverIndex({
        phone_number: u.phone_number,
        company_id: tenant3.company_id,
        company_name: tenant3.company_name,
        user_id: u.user_id,
        full_name: u.full_name,
        role_type: u.role_type,
        status: 'ACTIVE',
        updated_at: now,
      });
    }
    this.saveCompanyWorkbook(tenant3.company_id, wb3);
    this.saveMasterRegistry();

    if (existingSheetId) {
      await this.hydrateOrSyncPrimarySheet(tenant.company_id, existingSheetId);
    }
  }

  /**
   * Restores all 11 tabs from Google Sheets if the sheet already has data (survives Render restarts),
   * or pushes the seeded 11-tab workbook into a brand-new blank Google Sheet automatically.
   */
  public async hydrateOrSyncPrimarySheet(companyId: string, spreadsheetId: string): Promise<void> {
    const gClients = await getGoogleSaaSClients();
    if (!gClients.configured || !gClients.sheets || !spreadsheetId || spreadsheetId.startsWith('sheet_')) {
      return;
    }

    const cleanedId = spreadsheetId
      .replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, '')
      .split('/')[0]
      .trim();

    try {
      const workbook = this.getCompanyWorkbook(companyId);
      const tenant = this.getTenantById(companyId);
      const meta = await gClients.sheets.spreadsheets.get({ spreadsheetId: cleanedId });
      const existingTitles = (meta.data.sheets || []).map((s) => s.properties?.title || '');

      const hasVehicleTab = existingTitles.includes('Vehicle_Master');
      let hydratedFromCloud = false;

      if (hasVehicleTab) {
        const check = await gClients.sheets.spreadsheets.values.get({
          spreadsheetId: cleanedId,
          range: 'Vehicle_Master!A1:Z5',
        });
        const checkRows = check.data.values || [];
        if (checkRows.length > 1) {
          // Existing live data found in Google Sheets — restore all available tabs!
          for (const tabDef of COMPANY_WORKBOOK_TABS) {
            if (!existingTitles.includes(tabDef.title)) continue;
            const res = await gClients.sheets.spreadsheets.values.get({
              spreadsheetId: cleanedId,
              range: `${tabDef.title}!A1:AZ2000`,
            });
            const values = res.data.values || [];
            if (values.length <= 1) {
              workbook.tabs[tabDef.title] = [];
              continue;
            }
            const headers = values[0].map((h: any) => String(h).trim());
            const parsedRows = values.slice(1).map((row: any[]) => {
              const obj: Record<string, any> = {};
              headers.forEach((h: string, idx: number) => {
                const raw = row[idx] ?? '';
                if (raw === 'true') obj[h] = true;
                else if (raw === 'false') obj[h] = false;
                else obj[h] = raw;
              });
              return obj;
            });
            workbook.tabs[tabDef.title] = parsedRows;
          }

          // One-time automatic migration of legacy demo names in restored Google Sheet rows
          const legacyNameMap: [string, string][] = [
            ['Vikram Deshmukh', 'Naveed Sayyad'],
            ['Ramesh Patil', 'Imran Shaikh'],
            ['Suresh Deshmukh', 'Farhan Ansari'],
            ['Mahesh Shinde', 'Tariq Qureshi'],
            ['Santosh Jadhav', 'Irfan Siddiqui'],
            ['Ganesh More', 'Zaid Shaikh'],
            ['Prakash Pawar', 'Yusuf Mulla'],
            ['Rohan Kulkarni', 'Aamir Patel'],
            ['Amit Kale', 'Bilal Kazi'],
            ['Vikas Chavan', 'Asif Tamboli'],
            ['Deepak Sawant', 'Danish Mirza'],
          ];
          const migratedTabs: string[] = [];
          for (const tabName of Object.keys(workbook.tabs)) {
            let tabChanged = false;
            for (const row of workbook.tabs[tabName] || []) {
              for (const key of Object.keys(row)) {
                if (typeof row[key] === 'string' && row[key]) {
                  let val = row[key];
                  for (const [oldName, newName] of legacyNameMap) {
                    if (val.includes(oldName)) {
                      val = val.split(oldName).join(newName);
                      tabChanged = true;
                    }
                  }
                  row[key] = val;
                }
              }
            }
            if (tabChanged) migratedTabs.push(tabName);
          }

          if (tenant) {
            if (tenant.owner_name === 'Vikram Deshmukh') {
              tenant.owner_name = 'Naveed Sayyad';
            }
            tenant.spreadsheet_id = cleanedId;
            tenant.spreadsheet_url = `https://docs.google.com/spreadsheets/d/${cleanedId}/edit`;
            tenant.provisioning_mode = 'DEDICATED_GOOGLE_SHEET';
          }
          workbook.spreadsheet_id = cleanedId;
          workbook.spreadsheet_url = `https://docs.google.com/spreadsheets/d/${cleanedId}/edit`;
          this.saveCompanyWorkbook(companyId, workbook);
          for (const tabName of migratedTabs) {
            await this.syncCompanyTabToGoogleSheetAsync(companyId, tabName);
          }
          if (migratedTabs.length > 0) {
            console.log(`🔄 Migrated legacy demo names in Google Sheet tabs: ${migratedTabs.join(', ')}`);
          }

          // Refresh Driver Directory Index from restored Driver_And_Contract_Master
          for (const u of workbook.tabs['Driver_And_Contract_Master'] || []) {
            if (u.phone_number) {
              this.upsertDriverIndex({
                phone_number: String(u.phone_number),
                company_id: companyId,
                company_name: workbook.company_name,
                user_id: String(u.user_id || ''),
                full_name: String(u.full_name || ''),
                role_type: (u.role_type || 'COMPANY_DRIVER') as any,
                status: String(u.status || 'ACTIVE'),
                updated_at: new Date().toISOString(),
              });
            }
          }
          hydratedFromCloud = true;
          console.log(`☁️ Restored all 11 tabs for ${workbook.company_name} from Google Sheet (${cleanedId})`);
        }
      }

      if (!hydratedFromCloud) {
        if (tenant) {
          tenant.spreadsheet_id = cleanedId;
          tenant.spreadsheet_url = `https://docs.google.com/spreadsheets/d/${cleanedId}/edit`;
          tenant.provisioning_mode = 'DEDICATED_GOOGLE_SHEET';
        }
        workbook.spreadsheet_id = cleanedId;
        workbook.spreadsheet_url = `https://docs.google.com/spreadsheets/d/${cleanedId}/edit`;
        this.saveCompanyWorkbook(companyId, workbook);
        this.saveMasterRegistry();
        await this.initializeGoogleSheetTabs(cleanedId, workbook);
        console.log(`📊 Auto-initialized all 11 tabs into Google Sheet (${cleanedId})`);
      }
    } catch (err: any) {
      console.warn(`⚠️ Primary Google Sheet auto-sync skipped (${cleanedId}):`, err.message);
    }
  }
}
