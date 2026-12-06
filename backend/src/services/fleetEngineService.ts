import * as fs from 'fs';
import * as path from 'path';
import { MultiTenantSheetsService } from './multiTenantSheetsService.js';
import { CONTRACT_PRESETS, ContractPresetKey } from '../config/saasSchema.js';
import { ImageVerificationService, ImageCrossCheckResult } from './imageVerificationService.js';

export class FleetEngineService {
  private imageVerifier: ImageVerificationService;

  constructor(private sheetsService: MultiTenantSheetsService) {
    this.imageVerifier = new ImageVerificationService(path.resolve(process.cwd(), 'data'));
  }

  private toBool(val: any): boolean {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val.toLowerCase() === 'true' || val === '1' || val.toLowerCase() === 'yes';
    return Boolean(val);
  }

  /**
   * Saves a Voice Note (.webm / .mp4 / .ogg) or Photo (.jpg / .png) uploaded from the PWA
   */
  public saveMediaDataUrl(companyId: string, prefix: string, dataUrl: string): string {
    if (!dataUrl || !dataUrl.startsWith('data:')) return dataUrl || '';

    const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) return '';

    const mimeType = matches[1];
    const base64Data = matches[2];

    let ext = 'bin';
    if (mimeType.includes('webm')) ext = 'webm';
    else if (mimeType.includes('ogg')) ext = 'ogg';
    else if (mimeType.includes('mp4') || mimeType.includes('m4a')) ext = 'm4a';
    else if (mimeType.includes('mpeg') || mimeType.includes('mp3')) ext = 'mp3';
    else if (mimeType.includes('wav')) ext = 'wav';
    else if (mimeType.includes('png')) ext = 'png';
    else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) ext = 'jpg';
    else if (mimeType.includes('pdf')) ext = 'pdf';

    const fileName = `${companyId}_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const filePath = path.resolve(this.sheetsService.getMediaDir(), fileName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

    return `/api/media/${fileName}`;
  }

  /**
   * Normalizes a Driver / Attached Vehicle Owner record with typed boolean feature flags
   */
  public normalizeUserContract(u: Record<string, any>): Record<string, any> {
    return {
      ...u,
      monthly_fixed_pay: Number(u.monthly_fixed_pay || 0),
      advance_limit_pct: Number(u.advance_limit_pct || 50),
      enable_fuel_card: this.toBool(u.enable_fuel_card),
      enable_maintenance_card: this.toBool(u.enable_maintenance_card),
      enable_emergency_card: this.toBool(u.enable_emergency_card),
      enable_salary_settlement_card: this.toBool(u.enable_salary_settlement_card),
      enable_fastag_toll_card: this.toBool(u.enable_fastag_toll_card),
      enable_documents_card: this.toBool(u.enable_documents_card),
    };
  }

  /**
   * Adds or updates a Vehicle in the company's Vehicle_Master tab
   */
  public upsertVehicle(companyId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const tenant = this.sheetsService.getTenantById(companyId);
    const list = wb.tabs['Vehicle_Master'] || [];
    const now = new Date().toISOString();

    const regNo = String(payload.registration_no || '').trim().toUpperCase();
    if (!regNo) throw new Error('Vehicle registration number is required.');

    let vehicle = list.find((v) => v.vehicle_id === payload.vehicle_id || v.registration_no === regNo);
    if (!vehicle && tenant?.max_vehicles && list.length >= Number(tenant.max_vehicles)) {
      throw new Error(
        `Super Admin Limit Reached: Your current plan allows a maximum of ${tenant.max_vehicles} vehicles. Contact Super Admin to upgrade.`
      );
    }
    if (vehicle) {
      Object.assign(vehicle, {
        registration_no: regNo,
        model_name: payload.model_name ?? vehicle.model_name,
        vehicle_type: payload.vehicle_type ?? vehicle.vehicle_type,
        ownership_type: payload.ownership_type ?? vehicle.ownership_type,
        fuel_type: payload.fuel_type ?? vehicle.fuel_type,
        current_odometer: Number(payload.current_odometer ?? vehicle.current_odometer ?? 0),
        expected_kmpl: Number(payload.expected_kmpl ?? vehicle.expected_kmpl ?? 15),
        attached_owner_name: payload.attached_owner_name ?? vehicle.attached_owner_name ?? '',
        attached_owner_phone: payload.attached_owner_phone ?? vehicle.attached_owner_phone ?? '',
        status: payload.status ?? vehicle.status ?? 'ACTIVE',
      });
    } else {
      vehicle = {
        vehicle_id: `VEH-${100 + list.length + 1}`,
        registration_no: regNo,
        model_name: payload.model_name || 'Passenger Fleet Vehicle',
        vehicle_type: payload.vehicle_type || 'SEDAN_4_SEATER',
        ownership_type: payload.ownership_type || 'COMPANY',
        fuel_type: payload.fuel_type || 'CNG',
        current_odometer: Number(payload.current_odometer || 0),
        expected_kmpl: Number(payload.expected_kmpl || 16),
        attached_owner_name: payload.attached_owner_name || '',
        attached_owner_phone: payload.attached_owner_phone || '',
        status: 'ACTIVE',
        created_at: now,
      };
      list.push(vehicle);
    }

    wb.tabs['Vehicle_Master'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Vehicle_Master');
    return vehicle;
  }

  /**
   * Adds or updates a Company Driver OR Attached Vehicle Owner along with their 6 Dynamic Contract Feature Toggles
   */
  public upsertDriverOrAttachedContract(companyId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const tenant = this.sheetsService.getTenantById(companyId);
    if (!tenant) throw new Error('Company not found');

    const list = wb.tabs['Driver_And_Contract_Master'] || [];
    const vehicles = wb.tabs['Vehicle_Master'] || [];
    const now = new Date().toISOString();

    const phone = String(payload.phone_number || '').replace(/\D/g, '').slice(-10);
    if (phone.length < 10) {
      throw new Error('Please provide a valid 10-digit mobile number for login.');
    }

    const presetKey = (payload.contract_preset as ContractPresetKey) || 'CUSTOM';
    const preset = CONTRACT_PRESETS[presetKey] || CONTRACT_PRESETS.CUSTOM;

    const assignedVehicle = vehicles.find(
      (v) => v.vehicle_id === payload.assigned_vehicle_id || v.registration_no === payload.assigned_vehicle_reg
    );

    const flags = {
      enable_fuel_card:
        payload.enable_fuel_card !== undefined ? this.toBool(payload.enable_fuel_card) : preset.flags.enable_fuel_card,
      enable_maintenance_card:
        payload.enable_maintenance_card !== undefined
          ? this.toBool(payload.enable_maintenance_card)
          : preset.flags.enable_maintenance_card,
      enable_emergency_card:
        payload.enable_emergency_card !== undefined
          ? this.toBool(payload.enable_emergency_card)
          : preset.flags.enable_emergency_card,
      enable_salary_settlement_card:
        payload.enable_salary_settlement_card !== undefined
          ? this.toBool(payload.enable_salary_settlement_card)
          : preset.flags.enable_salary_settlement_card,
      enable_fastag_toll_card:
        payload.enable_fastag_toll_card !== undefined
          ? this.toBool(payload.enable_fastag_toll_card)
          : preset.flags.enable_fastag_toll_card,
      enable_documents_card:
        payload.enable_documents_card !== undefined
          ? this.toBool(payload.enable_documents_card)
          : preset.flags.enable_documents_card,
    };

    let record = list.find(
      (u) => u.user_id === payload.user_id || String(u.phone_number).replace(/\D/g, '').slice(-10) === phone
    );

    if (!record && tenant?.max_drivers && list.length >= Number(tenant.max_drivers)) {
      throw new Error(
        `Super Admin Limit Reached: Your current plan allows a maximum of ${tenant.max_drivers} drivers/contracts. Contact Super Admin to upgrade.`
      );
    }

    if (record) {
      Object.assign(record, {
        full_name: payload.full_name ?? record.full_name,
        phone_number: phone,
        pin_code: String(payload.pin_code || record.pin_code || '1234'),
        role_type: payload.role_type || record.role_type || preset.roleType,
        contract_preset: presetKey,
        preferred_language: payload.preferred_language || record.preferred_language || 'EN',
        assigned_vehicle_id: assignedVehicle?.vehicle_id || payload.assigned_vehicle_id || record.assigned_vehicle_id || '',
        assigned_vehicle_reg:
          assignedVehicle?.registration_no || payload.assigned_vehicle_reg || record.assigned_vehicle_reg || '',
        monthly_fixed_pay: Number(payload.monthly_fixed_pay ?? record.monthly_fixed_pay ?? 22000),
        advance_limit_pct: Number(payload.advance_limit_pct ?? record.advance_limit_pct ?? 50),
        ...flags,
        status: payload.status || record.status || 'ACTIVE',
      });
    } else {
      record = {
        user_id: `USR-${String(list.length + 1).padStart(3, '0')}`,
        full_name: payload.full_name || 'Fleet Driver',
        phone_number: phone,
        pin_code: String(payload.pin_code || '1234'),
        role_type: payload.role_type || preset.roleType,
        contract_preset: presetKey,
        preferred_language: payload.preferred_language || 'EN',
        assigned_vehicle_id: assignedVehicle?.vehicle_id || payload.assigned_vehicle_id || '',
        assigned_vehicle_reg: assignedVehicle?.registration_no || payload.assigned_vehicle_reg || '',
        monthly_fixed_pay: Number(payload.monthly_fixed_pay ?? 22000),
        advance_limit_pct: Number(payload.advance_limit_pct ?? 50),
        ...flags,
        status: 'ACTIVE',
        created_at: now,
      };
      list.push(record);
    }

    wb.tabs['Driver_And_Contract_Master'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Driver_And_Contract_Master');

    this.sheetsService.upsertDriverIndex({
      phone_number: phone,
      company_id: companyId,
      company_name: tenant.company_name,
      user_id: record.user_id,
      full_name: record.full_name,
      role_type: record.role_type,
      status: record.status,
      updated_at: now,
    });

    return this.normalizeUserContract(record);
  }

  /**
   * Appends a message or structured action card to the Driver <-> Owner chat thread
   */
  public postChatMessage(
    companyId: string,
    params: {
      thread_user_id: string;
      thread_user_name: string;
      sender_role: 'DRIVER' | 'OWNER' | 'SYSTEM';
      sender_name: string;
      message_type: 'TEXT' | 'VOICE_NOTE' | 'IMAGE' | 'ACTION_CARD';
      text_content: string;
      media_data_url?: string;
      voice_duration_sec?: number;
      linked_record_type?: string;
      linked_record_id?: string;
      card_payload?: Record<string, any>;
    }
  ) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const messages = wb.tabs['Chat_Messages'] || [];
    const now = new Date().toISOString();

    let media_url = '';
    if (params.media_data_url) {
      const prefix = params.message_type === 'VOICE_NOTE' ? 'voice' : 'chatimg';
      media_url = this.saveMediaDataUrl(companyId, prefix, params.media_data_url);
    }

    const msg = {
      message_id: `MSG-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 4)}`,
      thread_user_id: params.thread_user_id,
      thread_user_name: params.thread_user_name,
      sender_role: params.sender_role,
      sender_name: params.sender_name,
      message_type: params.message_type,
      text_content: params.text_content || '',
      media_url,
      voice_duration_sec: Number(params.voice_duration_sec || 0),
      linked_record_type: params.linked_record_type || '',
      linked_record_id: params.linked_record_id || '',
      card_payload_json: params.card_payload ? JSON.stringify(params.card_payload) : '',
      created_at: now,
    };

    messages.push(msg);
    wb.tabs['Chat_Messages'] = messages;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Chat_Messages');
    return msg;
  }

  private updateLinkedChatCardStatus(
    wb: any,
    recordType: string,
    recordId: string,
    status: string,
    upiReference?: string,
    extraPatch?: Record<string, any>
  ) {
    const messages = wb.tabs['Chat_Messages'] || [];
    for (const m of messages) {
      if (m.linked_record_type === recordType && m.linked_record_id === recordId) {
        try {
          const payload = m.card_payload_json ? JSON.parse(m.card_payload_json) : {};
          payload.status = status;
          if (upiReference) payload.upi_reference = upiReference;
          if (extraPatch) Object.assign(payload, extraPatch);
          m.card_payload_json = JSON.stringify(payload);
        } catch {
          // ignore
        }
      }
    }
  }

  /**
   * 1. FUEL REQUEST & FULL-TANK MILEAGE ENGINE
   */
  public submitFuelRequest(companyId: string, userId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const userRaw = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === userId);
    if (!userRaw) throw new Error('User not found.');
    const user = this.normalizeUserContract(userRaw);

    if (!user.enable_fuel_card) {
      throw new Error('Fuel requests are not enabled for your current contract.');
    }

    const vehicles = wb.tabs['Vehicle_Master'] || [];
    const vehicle =
      vehicles.find((v) => v.vehicle_id === (payload.vehicle_id || user.assigned_vehicle_id)) ||
      vehicles[0];
    if (!vehicle) throw new Error('No assigned vehicle found.');

    const currentOdo = Number(payload.odometer_km || 0);
    const prevOdo = Number(vehicle.current_odometer || 0);
    const litresOrKg = Number(payload.litres_or_kg || 0);
    const requestedAmount = Number(payload.requested_amount || 0);

    if (currentOdo <= 0 || requestedAmount <= 0) {
      throw new Error('Please enter valid odometer reading and fuel amount.');
    }

    const distance = prevOdo > 0 && currentOdo > prevOdo ? currentOdo - prevOdo : 0;
    const expectedMileage = Number(vehicle.expected_kmpl || 16);
    const calculatedMileage =
      distance > 0 && litresOrKg > 0 ? Number((distance / litresOrKg).toFixed(2)) : expectedMileage;
    const lowMileageAlert =
      calculatedMileage < expectedMileage * 0.85 ? 'LOW_MILEAGE_WARNING' : 'NORMAL';

    vehicle.current_odometer = Math.max(prevOdo, currentOdo);

    const fuelList = wb.tabs['Fuel_Transactions'] || [];
    const fuelId = `FUEL-${1000 + fuelList.length + 1}`;
    const now = new Date().toISOString();

    let verification: ImageCrossCheckResult | null = null;
    if (payload.odometer_photo_data_url) {
      verification = this.imageVerifier.verifyAndRegisterImage({
        company_id: companyId,
        record_type: 'FUEL_ODO',
        record_id: fuelId,
        user_name: user.full_name,
        data_url: payload.odometer_photo_data_url,
        raw_file_hash: payload.raw_file_hash,
        claimed_value: currentOdo,
        ocr_hint_number: payload.detected_number_in_photo,
        watermarked: true,
      });
      if (verification.is_duplicate) {
        throw new Error(verification.summary_en);
      }
    }

    const odoPhotoUrl = payload.odometer_photo_data_url
      ? this.saveMediaDataUrl(companyId, 'odo', payload.odometer_photo_data_url)
      : '';

    const record = {
      fuel_id: fuelId,
      user_id: user.user_id,
      user_name: user.full_name,
      vehicle_id: vehicle.vehicle_id,
      registration_no: vehicle.registration_no,
      fuel_type: vehicle.fuel_type,
      odometer_km: currentOdo,
      previous_odometer_km: prevOdo,
      distance_km: distance,
      litres_or_kg: litresOrKg,
      requested_amount: requestedAmount,
      calculated_mileage: calculatedMileage,
      expected_mileage: expectedMileage,
      low_mileage_alert: lowMileageAlert,
      odometer_photo_url: odoPhotoUrl,
      bill_photo_url: '',
      status: 'PENDING_APPROVAL',
      upi_reference: '',
      owner_note: verification ? verification.summary_en : '',
      photo_verification: verification,
      created_at: now,
    };

    fuelList.unshift(record);
    wb.tabs['Fuel_Transactions'] = fuelList;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Fuel_Transactions');

    this.postChatMessage(companyId, {
      thread_user_id: user.user_id,
      thread_user_name: user.full_name,
      sender_role: 'DRIVER',
      sender_name: user.full_name,
      message_type: 'ACTION_CARD',
      text_content: `⛽ Fuel Request #${fuelId}: ₹${requestedAmount} for ${vehicle.registration_no} @ ${currentOdo} km`,
      media_data_url: payload.odometer_photo_data_url,
      linked_record_type: 'FUEL',
      linked_record_id: fuelId,
      card_payload: {
        title: `⛽ Fuel Request #${fuelId}`,
        subtitle: `${vehicle.registration_no} • Odo: ${currentOdo} km`,
        amount: requestedAmount,
        status: 'PENDING_APPROVAL',
        low_mileage_alert: lowMileageAlert,
        photo_verification: verification,
      },
    });

    return record;
  }

  /**
   * 2. MAINTENANCE & GARAGE REPAIR ENGINE (Enforces configurable ₹500 auto-approval rule)
   */
  public submitMaintenanceTicket(companyId: string, userId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const userRaw = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === userId);
    if (!userRaw) throw new Error('User not found.');
    const user = this.normalizeUserContract(userRaw);

    if (!user.enable_maintenance_card) {
      throw new Error('Maintenance requests are not enabled for your current contract.');
    }

    const vehicles = wb.tabs['Vehicle_Master'] || [];
    const vehicle =
      vehicles.find((v) => v.vehicle_id === (payload.vehicle_id || user.assigned_vehicle_id)) ||
      vehicles[0];

    const settings = wb.tabs['Company_Settings'] || [];
    const autoLimitSetting = settings.find((s) => s.setting_key === 'MAINTENANCE_AUTO_APPROVE_LIMIT_INR');
    const autoLimit = Number(autoLimitSetting?.setting_value || 500);

    const estimatedCost = Number(payload.estimated_cost || 0);
    const isAutoApproved = estimatedCost <= autoLimit;

    const list = wb.tabs['Maintenance_Tickets'] || [];
    const ticketId = `MNT-${2000 + list.length + 1}`;
    const now = new Date().toISOString();

    let verification: ImageCrossCheckResult | null = null;
    if (payload.estimate_photo_data_url) {
      verification = this.imageVerifier.verifyAndRegisterImage({
        company_id: companyId,
        record_type: 'MAINTENANCE',
        record_id: ticketId,
        user_name: user.full_name,
        data_url: payload.estimate_photo_data_url,
        raw_file_hash: payload.raw_file_hash,
        claimed_value: estimatedCost,
        ocr_hint_number: payload.detected_number_in_photo,
        watermarked: true,
      });
      if (verification.is_duplicate) {
        throw new Error(verification.summary_en);
      }
    }

    const photoUrl = payload.estimate_photo_data_url
      ? this.saveMediaDataUrl(companyId, 'maint', payload.estimate_photo_data_url)
      : '';

    const record = {
      ticket_id: ticketId,
      user_id: user.user_id,
      user_name: user.full_name,
      vehicle_id: vehicle?.vehicle_id || '',
      registration_no: vehicle?.registration_no || user.assigned_vehicle_reg,
      category: payload.category || 'General Garage Repair',
      description: payload.description || '',
      estimated_cost: estimatedCost,
      auto_approved_500_rule: isAutoApproved ? 'YES' : 'NO',
      status: isAutoApproved ? 'AUTO_APPROVED_UNDER_500' : 'PENDING_APPROVAL',
      upi_reference: isAutoApproved ? `AUTO-RULE-LE-${autoLimit}` : '',
      estimate_photo_url: photoUrl,
      final_bill_photo_url: '',
      owner_note: verification ? verification.summary_en : isAutoApproved ? `Auto-approved (<= ₹${autoLimit} rule)` : '',
      photo_verification: verification,
      created_at: now,
    };

    list.unshift(record);
    wb.tabs['Maintenance_Tickets'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Maintenance_Tickets');

    this.postChatMessage(companyId, {
      thread_user_id: user.user_id,
      thread_user_name: user.full_name,
      sender_role: 'DRIVER',
      sender_name: user.full_name,
      message_type: 'ACTION_CARD',
      text_content: `🔧 Repair #${ticketId}: ${record.category} (₹${estimatedCost})`,
      media_data_url: payload.estimate_photo_data_url,
      linked_record_type: 'MAINTENANCE',
      linked_record_id: ticketId,
      card_payload: {
        title: `🔧 Garage Ticket #${ticketId}`,
        subtitle: `${record.category} • ${record.registration_no}`,
        amount: estimatedCost,
        status: record.status,
        auto_approved: isAutoApproved,
        photo_verification: verification,
      },
    });

    return record;
  }

  /**
   * 3. EMERGENCY BREAKDOWN / TYRE ALERT ENGINE
   */
  public submitEmergencyBreakdown(companyId: string, userId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const userRaw = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === userId);
    if (!userRaw) throw new Error('User not found.');
    const user = this.normalizeUserContract(userRaw);

    if (!user.enable_emergency_card) {
      throw new Error('Emergency card is not enabled for your current contract.');
    }

    const photoUrl = payload.photo_data_url
      ? this.saveMediaDataUrl(companyId, 'emg_img', payload.photo_data_url)
      : '';
    const voiceUrl = payload.voice_data_url
      ? this.saveMediaDataUrl(companyId, 'emg_voice', payload.voice_data_url)
      : '';

    const list = wb.tabs['Emergency_Breakdowns'] || [];
    const emergencyId = `EMG-${500 + list.length + 1}`;
    const now = new Date().toISOString();

    const record = {
      emergency_id: emergencyId,
      user_id: user.user_id,
      user_name: user.full_name,
      vehicle_id: user.assigned_vehicle_id,
      registration_no: user.assigned_vehicle_reg,
      emergency_type: payload.emergency_type || 'Breakdown / Flat Tyre',
      location_text: payload.location_text || 'On Highway Duty',
      gps_coords: payload.gps_coords || '',
      description: payload.description || '',
      photo_url: photoUrl,
      voice_note_url: voiceUrl,
      status: 'URGENT_OPEN',
      resolution_note: '',
      created_at: now,
    };

    list.unshift(record);
    wb.tabs['Emergency_Breakdowns'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Emergency_Breakdowns');

    this.postChatMessage(companyId, {
      thread_user_id: user.user_id,
      thread_user_name: user.full_name,
      sender_role: 'DRIVER',
      sender_name: user.full_name,
      message_type: 'ACTION_CARD',
      text_content: `🚨 URGENT BREAKDOWN #${emergencyId}: ${record.emergency_type} near ${record.location_text} (${record.registration_no})`,
      media_data_url: payload.photo_data_url,
      linked_record_type: 'EMERGENCY',
      linked_record_id: emergencyId,
      card_payload: {
        title: `🚨 Emergency Alert #${emergencyId}`,
        subtitle: `${record.emergency_type} • ${record.location_text}`,
        amount: 0,
        status: 'URGENT_OPEN',
      },
    });

    return record;
  }

  /**
   * 4. FASTAG / TOLL REIMBURSEMENT ENGINE
   */
  public submitFastagToll(companyId: string, userId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const userRaw = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === userId);
    if (!userRaw) throw new Error('User not found.');
    const user = this.normalizeUserContract(userRaw);

    if (!user.enable_fastag_toll_card) {
      throw new Error('FASTag / Toll reimbursement is not enabled in your contract.');
    }

    const receiptUrl = payload.receipt_photo_data_url
      ? this.saveMediaDataUrl(companyId, 'toll', payload.receipt_photo_data_url)
      : '';

    const list = wb.tabs['Fastag_Toll_Logs'] || [];
    const tollId = `TOLL-${3000 + list.length + 1}`;
    const amount = Number(payload.amount || 0);
    const now = new Date().toISOString();

    const record = {
      toll_id: tollId,
      user_id: user.user_id,
      user_name: user.full_name,
      vehicle_id: user.assigned_vehicle_id,
      registration_no: user.assigned_vehicle_reg,
      toll_plaza_name: payload.toll_plaza_name || 'Highway Toll Plaza',
      trip_route: payload.trip_route || '',
      amount,
      receipt_photo_url: receiptUrl,
      status: 'PENDING_APPROVAL',
      upi_reference: '',
      created_at: now,
    };

    list.unshift(record);
    wb.tabs['Fastag_Toll_Logs'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Fastag_Toll_Logs');

    this.postChatMessage(companyId, {
      thread_user_id: user.user_id,
      thread_user_name: user.full_name,
      sender_role: 'DRIVER',
      sender_name: user.full_name,
      message_type: 'ACTION_CARD',
      text_content: `🛣️ FASTag Toll Claim #${tollId}: ₹${amount} at ${record.toll_plaza_name}`,
      media_data_url: payload.receipt_photo_data_url,
      linked_record_type: 'TOLL',
      linked_record_id: tollId,
      card_payload: {
        title: `🛣️ FASTag Toll #${tollId}`,
        subtitle: `${record.toll_plaza_name} • ${record.registration_no}`,
        amount,
        status: 'PENDING_APPROVAL',
      },
    });

    return record;
  }

  /**
   * 5. SALARY / CONTRACT ADVANCE ENGINE (With Overdraft Protection)
   */
  public submitSalaryAdvance(companyId: string, userId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const userRaw = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === userId);
    if (!userRaw) throw new Error('User not found.');
    const user = this.normalizeUserContract(userRaw);

    if (!user.enable_salary_settlement_card) {
      throw new Error('Salary / Advance requests are not enabled for your contract.');
    }

    const now = new Date().toISOString();
    const monthKey = now.slice(0, 7);
    const requestedAmount = Number(payload.requested_amount || 0);
    if (requestedAmount <= 0) throw new Error('Please enter a valid advance amount.');

    const list = wb.tabs['Salary_Advances_Ledger'] || [];
    const currentMonthAdvances = list
      .filter(
        (a) =>
          a.user_id === user.user_id &&
          a.month_key === monthKey &&
          a.status !== 'REJECTED'
      )
      .reduce((sum, a) => sum + Number(a.requested_amount || 0), 0);

    const maxAllowed = Math.round((user.monthly_fixed_pay * user.advance_limit_pct) / 100);
    if (currentMonthAdvances + requestedAmount > maxAllowed) {
      throw new Error(
        `Overdraft Protection: Advance exceeds your ${user.advance_limit_pct}% monthly limit (Max ₹${maxAllowed}, Already taken/requested: ₹${currentMonthAdvances}).`
      );
    }

    const advanceId = `ADV-${4000 + list.length + 1}`;
    const record = {
      advance_id: advanceId,
      user_id: user.user_id,
      user_name: user.full_name,
      role_type: user.role_type,
      month_key: monthKey,
      requested_amount: requestedAmount,
      monthly_fixed_pay: user.monthly_fixed_pay,
      cumulative_advances_month: currentMonthAdvances + requestedAmount,
      reason: payload.reason || 'Mid-month advance',
      status: 'PENDING_APPROVAL',
      upi_reference: '',
      owner_note: '',
      created_at: now,
    };

    list.unshift(record);
    wb.tabs['Salary_Advances_Ledger'] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Salary_Advances_Ledger');

    this.postChatMessage(companyId, {
      thread_user_id: user.user_id,
      thread_user_name: user.full_name,
      sender_role: 'DRIVER',
      sender_name: user.full_name,
      message_type: 'ACTION_CARD',
      text_content: `💵 Advance Request #${advanceId}: ₹${requestedAmount} (${record.reason})`,
      linked_record_type: 'ADVANCE',
      linked_record_id: advanceId,
      card_payload: {
        title: `💵 Advance Request #${advanceId}`,
        subtitle: `${record.reason} • Cumulative this month: ₹${record.cumulative_advances_month}`,
        amount: requestedAmount,
        status: 'PENDING_APPROVAL',
      },
    });

    return record;
  }

  /**
   * 6. OWNER APPROVAL / REJECTION / BILL UPLOAD HANDLER
   * Updates the record in its respective sheet tab AND updates the inline card in the Chat thread + posts an Owner notification
   */
  public decideRequest(
    companyId: string,
    params: {
      record_type: 'FUEL' | 'MAINTENANCE' | 'EMERGENCY' | 'TOLL' | 'ADVANCE';
      record_id: string;
      decision: 'APPROVED' | 'REJECTED' | 'RESOLVED';
      upi_reference?: string;
      owner_note?: string;
    }
  ) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    let targetTab = '';
    let idField = '';

    switch (params.record_type) {
      case 'FUEL':
        targetTab = 'Fuel_Transactions';
        idField = 'fuel_id';
        break;
      case 'MAINTENANCE':
        targetTab = 'Maintenance_Tickets';
        idField = 'ticket_id';
        break;
      case 'EMERGENCY':
        targetTab = 'Emergency_Breakdowns';
        idField = 'emergency_id';
        break;
      case 'TOLL':
        targetTab = 'Fastag_Toll_Logs';
        idField = 'toll_id';
        break;
      case 'ADVANCE':
        targetTab = 'Salary_Advances_Ledger';
        idField = 'advance_id';
        break;
    }

    const list = wb.tabs[targetTab] || [];
    const item = list.find((r) => r[idField] === params.record_id);
    if (!item) throw new Error(`${params.record_type} record ${params.record_id} not found.`);

    item.status = params.decision;
    if (params.upi_reference !== undefined) item.upi_reference = params.upi_reference;
    if (params.owner_note !== undefined) {
      item.owner_note = params.owner_note;
      if (params.record_type === 'EMERGENCY') item.resolution_note = params.owner_note;
    }

    this.updateLinkedChatCardStatus(
      wb,
      params.record_type,
      params.record_id,
      params.decision,
      params.upi_reference
    );

    wb.tabs[targetTab] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, targetTab);

    const emoji = params.decision === 'APPROVED' || params.decision === 'RESOLVED' ? '✅' : '❌';
    const upiText = params.upi_reference ? ` • UPI Ref: ${params.upi_reference}` : '';
    const noteText = params.owner_note ? ` — "${params.owner_note}"` : '';

    this.postChatMessage(companyId, {
      thread_user_id: item.user_id,
      thread_user_name: item.user_name,
      sender_role: 'OWNER',
      sender_name: 'Fleet Owner',
      message_type: 'TEXT',
      text_content: `${emoji} ${params.record_type} #${params.record_id} ${params.decision}${upiText}${noteText}`,
    });

    return item;
  }

  /**
   * Driver uploads a Fuel Bill or Final Garage Bill photo after payment
   */
  public uploadBillReceipt(
    companyId: string,
    params: {
      record_type: 'FUEL' | 'MAINTENANCE';
      record_id: string;
      bill_photo_data_url: string;
      raw_file_hash?: string;
      detected_number_in_photo?: number;
    }
  ) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const tabName = params.record_type === 'FUEL' ? 'Fuel_Transactions' : 'Maintenance_Tickets';
    const idField = params.record_type === 'FUEL' ? 'fuel_id' : 'ticket_id';

    const list = wb.tabs[tabName] || [];
    const item = list.find((r) => r[idField] === params.record_id);
    if (!item) throw new Error('Record not found.');

    const claimedAmt = Number(item.requested_amount || item.estimated_cost || 0);
    const verification = this.imageVerifier.verifyAndRegisterImage({
      company_id: companyId,
      record_type: params.record_type === 'FUEL' ? 'FUEL_BILL' : 'MAINTENANCE',
      record_id: params.record_id,
      user_name: item.user_name || 'Driver',
      data_url: params.bill_photo_data_url,
      raw_file_hash: params.raw_file_hash,
      claimed_value: claimedAmt,
      ocr_hint_number: params.detected_number_in_photo,
      watermarked: true,
    });

    if (verification.is_duplicate) {
      throw new Error(verification.summary_en);
    }

    const billUrl = this.saveMediaDataUrl(companyId, 'bill', params.bill_photo_data_url);
    if (params.record_type === 'FUEL') {
      item.bill_photo_url = billUrl;
      item.status = 'BILL_VERIFIED';
    } else {
      item.final_bill_photo_url = billUrl;
      item.status = 'BILL_VERIFIED';
    }
    item.photo_verification = verification;
    item.owner_note = verification.summary_en;

    this.updateLinkedChatCardStatus(wb, params.record_type, params.record_id, 'BILL_VERIFIED', item.upi_reference, {
      bill_photo_url: billUrl,
      photo_verification: verification,
    });

    wb.tabs[tabName] = list;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, tabName);

    this.postChatMessage(companyId, {
      thread_user_id: item.user_id,
      thread_user_name: item.user_name,
      sender_role: 'DRIVER',
      sender_name: item.user_name,
      message_type: 'IMAGE',
      text_content: `🧾 Final Bill Uploaded for #${params.record_id}\n${verification.summary_en}`,
      media_data_url: params.bill_photo_data_url,
    });

    return { item, verification };
  }

  /**
   * 7. 10TH-OF-MONTH SETTLEMENT & PAYROLL CALCULATOR
   * Dynamically computes settlements for both Company Drivers and Attached Vehicle Owners
   * honoring each person's enabled contract toggles!
   */
  public calculateMonthlySettlements(companyId: string, monthKey?: string) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const targetMonth = monthKey || new Date().toISOString().slice(0, 7);
    const users = (wb.tabs['Driver_And_Contract_Master'] || []).map((u) => this.normalizeUserContract(u));
    const fuels = wb.tabs['Fuel_Transactions'] || [];
    const maints = wb.tabs['Maintenance_Tickets'] || [];
    const tolls = wb.tabs['Fastag_Toll_Logs'] || [];
    const advances = wb.tabs['Salary_Advances_Ledger'] || [];

    const settlements = users.map((u) => {
      const approvedStatuses = ['APPROVED', 'BILL_VERIFIED', 'AUTO_APPROVED_UNDER_500'];

      // For Attached Vehicle Owners, if fuel/toll/maintenance is enabled in their contract and not yet paid out separately, or tracked as part of their contract summary:
      const fuelTotal = u.enable_fuel_card
        ? fuels
            .filter(
              (f) =>
                f.user_id === u.user_id &&
                String(f.created_at).startsWith(targetMonth) &&
                approvedStatuses.includes(f.status)
            )
            .reduce((s, f) => s + Number(f.requested_amount || 0), 0)
        : 0;

      const maintTotal = u.enable_maintenance_card
        ? maints
            .filter(
              (m) =>
                m.user_id === u.user_id &&
                String(m.created_at).startsWith(targetMonth) &&
                approvedStatuses.includes(m.status)
            )
            .reduce((s, m) => s + Number(m.estimated_cost || 0), 0)
        : 0;

      const tollTotal = u.enable_fastag_toll_card
        ? tolls
            .filter(
              (t) =>
                t.user_id === u.user_id &&
                String(t.created_at).startsWith(targetMonth) &&
                approvedStatuses.includes(t.status)
            )
            .reduce((s, t) => s + Number(t.amount || 0), 0)
        : 0;

      const advancesTotal = advances
        .filter(
          (a) =>
            a.user_id === u.user_id &&
            a.month_key === targetMonth &&
            approvedStatuses.includes(a.status)
        )
        .reduce((s, a) => s + Number(a.requested_amount || 0), 0);

      const enabledFeaturesList: string[] = ['Monthly Pay'];
      if (u.enable_fuel_card) enabledFeaturesList.push('Fuel');
      if (u.enable_maintenance_card) enabledFeaturesList.push('Maintenance');
      if (u.enable_fastag_toll_card) enabledFeaturesList.push('FASTag Toll');
      if (u.enable_emergency_card) enabledFeaturesList.push('Emergency');

      // Net 10th Settlement Payable:
      // For Attached Vehicle Owner: Base Monthly Contract Pay + Reimbursable Toll - Advances (Fuel is either direct UPI or included in summary)
      // For Company Driver: Base Monthly Salary - Advances
      const reimbursementsInSettlement = u.role_type === 'ATTACHED_VEHICLE_OWNER' ? tollTotal : 0;
      const netPayable = Math.max(0, u.monthly_fixed_pay + reimbursementsInSettlement - advancesTotal);

      return {
        settlement_id: `SET-${targetMonth.replace('-', '')}-${u.user_id}`,
        month_key: targetMonth,
        user_id: u.user_id,
        user_name: u.full_name,
        role_type: u.role_type,
        vehicle_reg: u.assigned_vehicle_reg,
        base_monthly_pay: u.monthly_fixed_pay,
        approved_fuel_reimbursement: fuelTotal,
        approved_maintenance_reimbursement: maintTotal,
        approved_toll_reimbursement: tollTotal,
        approved_advances_deducted: advancesTotal,
        net_payable_on_10th: netPayable,
        enabled_contract_summary: enabledFeaturesList.join(' + '),
        status: 'DUE_ON_10TH',
        upi_reference: '',
        generated_at: new Date().toISOString(),
      };
    });

    wb.tabs['Monthly_Settlements'] = settlements;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Monthly_Settlements');
    return settlements;
  }

  /**
   * 8. VEHICLE DOCUMENTS & 30-DAY EXPIRY REMINDERS
   */
  public upsertVehicleDocument(companyId: string, payload: Record<string, any>) {
    const wb = this.sheetsService.getCompanyWorkbook(companyId);
    const docs = wb.tabs['Vehicle_Documents'] || [];
    const expiryDate = payload.expiry_date || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const daysRemaining = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86400000);
    const alertStatus =
      daysRemaining < 0
        ? 'EXPIRED'
        : daysRemaining <= 30
        ? 'EXPIRING_WITHIN_30_DAYS'
        : 'VALID';

    const fileUrl = payload.file_data_url
      ? this.saveMediaDataUrl(companyId, 'doc', payload.file_data_url)
      : payload.file_url || '';

    const doc = {
      doc_id: `DOC-${5000 + docs.length + 1}`,
      vehicle_id: payload.vehicle_id || '',
      registration_no: String(payload.registration_no || '').toUpperCase(),
      doc_type: payload.doc_type || 'INSURANCE',
      document_number: payload.document_number || '',
      expiry_date: expiryDate,
      days_remaining: daysRemaining,
      alert_status: alertStatus,
      file_url: fileUrl,
      next_service_odometer_km: Number(payload.next_service_odometer_km || 50000),
      updated_at: new Date().toISOString(),
    };

    docs.unshift(doc);
    wb.tabs['Vehicle_Documents'] = docs;
    this.sheetsService.saveCompanyWorkbook(companyId, wb, 'Vehicle_Documents');
    return doc;
  }
}
