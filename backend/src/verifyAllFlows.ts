import { MultiTenantSheetsService } from './services/multiTenantSheetsService.js';
import { FleetEngineService } from './services/fleetEngineService.js';
import * as assert from 'assert';

async function verify() {
  console.log('🔍 Starting End-to-End Verification of FleetCare Multi-Tenant PWA SaaS...');

  const sheetsService = new MultiTenantSheetsService();
  await sheetsService.ensureDemoSeed();
  const engine = new FleetEngineService(sheetsService);

  // 1. Verify Demo Tenant #1 (CMP-0001)
  const tenantsBefore = sheetsService.getAllTenants();
  assert.ok(tenantsBefore.length >= 1, 'Demo company CMP-0001 should exist');
  const cmp1 = tenantsBefore[0];
  console.log(`✅ 1. Demo Company Verified: ${cmp1.company_name} (${cmp1.company_id}) -> Sheet: ${cmp1.spreadsheet_id}`);

  // 2. Verify Attached Owner #1 (Suresh Deshmukh — Monthly Pay Only, No Fuel/Maintenance)
  const sureshLookup = sheetsService.findDriverByPhone('9876543211');
  assert.ok(sureshLookup, 'Suresh Deshmukh lookup by phone should succeed');
  const suresh = engine.normalizeUserContract(sureshLookup.driverRecord);
  assert.strictEqual(suresh.enable_fuel_card, false, 'Suresh fuel card must be FALSE');
  assert.strictEqual(suresh.enable_maintenance_card, false, 'Suresh maintenance card must be FALSE');
  assert.strictEqual(suresh.enable_salary_settlement_card, true, 'Suresh salary card must be TRUE');

  let blockedFuel = false;
  try {
    engine.submitFuelRequest(cmp1.company_id, suresh.user_id, {
      odometer_km: 83000,
      litres_or_kg: 20,
      requested_amount: 1800,
    });
  } catch {
    blockedFuel = true;
  }
  assert.strictEqual(blockedFuel, true, 'Attached Owner without fuel contract must be blocked from submitting fuel requests');
  console.log('✅ 2. Dynamic Contract Enforcement Verified (Monthly-Pay-Only Attached Owner blocked from Fuel/Maintenance)');

  // 3. Verify Attached Owner #2 (Mahesh Shinde — Company Fuel + FASTag Toll + Monthly Pay)
  const maheshLookup = sheetsService.findDriverByPhone('9876543212');
  assert.ok(maheshLookup, 'Mahesh Shinde lookup by phone should succeed');
  const mahesh = engine.normalizeUserContract(maheshLookup.driverRecord);
  assert.strictEqual(mahesh.enable_fuel_card, true);
  assert.strictEqual(mahesh.enable_fastag_toll_card, true);

  const tollRecord = engine.submitFastagToll(cmp1.company_id, mahesh.user_id, {
    toll_plaza_name: 'Talegaon Toll Plaza',
    trip_route: 'Pune to Mumbai',
    amount: 240,
  });
  assert.ok(tollRecord.toll_id, 'Mahesh FASTag Toll claim should succeed');
  console.log(`✅ 3. Custom Attached Contract (Fuel + Toll + Monthly Pay) Verified: Created ${tollRecord.toll_id}`);

  // 4. Verify Voice Note Upload & Chat Card Approval Flow
  const dummyVoiceDataUrl = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
  const voiceMsg = engine.postChatMessage(cmp1.company_id, {
    thread_user_id: 'USR-001',
    thread_user_name: 'Ramesh Patil',
    sender_role: 'DRIVER',
    sender_name: 'Ramesh Patil',
    message_type: 'VOICE_NOTE',
    text_content: '🎤 Voice Note (4s)',
    media_data_url: dummyVoiceDataUrl,
    voice_duration_sec: 4,
  });
  assert.ok(voiceMsg.media_url.startsWith('/api/media/'), 'Voice note media URL should be generated');
  console.log(`✅ 4. In-App Voice Note Recording & Storage Verified: ${voiceMsg.media_url}`);

  // 5. Verify On-Demand Google Sheet Sharing for Owner
  const shareRes = await sheetsService.shareCompanySheetWithOwner(cmp1.company_id, cmp1.owner_email);
  assert.strictEqual(shareRes.shared, true);
  console.log(`✅ 5. On-Demand Google Sheet Sharing Verified: ${shareRes.message}`);

  // 6. Verify Image Cross-Check & Duplicate Photo Blocking
  const testPhotoDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const fuelWithPhoto = engine.submitFuelRequest(cmp1.company_id, 'USR-001', {
    odometer_km: 46000,
    litres_or_kg: 15,
    requested_amount: 1500,
    odometer_photo_data_url: testPhotoDataUrl,
    raw_file_hash: 'fp_unique_receipt_hash_991',
    detected_number_in_photo: 46000,
  });
  assert.strictEqual(fuelWithPhoto.photo_verification?.verification_status, 'VERIFIED_MATCH');
  console.log(`✅ 6A. Image Cross-Check Match Verified: ${fuelWithPhoto.photo_verification?.summary_en}`);

  let duplicateBlocked = false;
  try {
    engine.submitFuelRequest(cmp1.company_id, 'USR-001', {
      odometer_km: 46500,
      litres_or_kg: 15,
      requested_amount: 1500,
      odometer_photo_data_url: testPhotoDataUrl,
      raw_file_hash: 'fp_unique_receipt_hash_991',
    });
  } catch (err: any) {
    duplicateBlocked = err.message.includes('Duplicate Photo Blocked');
  }
  assert.strictEqual(duplicateBlocked, true, 'Uploading the same photo twice must be blocked');
  console.log('✅ 6B. Duplicate Photo Anti-Fraud Blocker Verified!');

  console.log('🎉 ALL MULTI-TENANT PWA SAAS FLOWS VERIFIED SUCCESSFULLY!');
}

verify().catch((e) => {
  console.error('Verification failed:', e);
  process.exit(1);
});
