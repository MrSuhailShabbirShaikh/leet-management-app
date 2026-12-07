import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { MultiTenantSheetsService } from './services/multiTenantSheetsService.js';
import { FleetEngineService } from './services/fleetEngineService.js';
import { LetsTrackGpsService } from './services/letstrackGpsService.js';
import { CONTRACT_PRESETS, COMPANY_WORKBOOK_TABS } from './config/saasSchema.js';

const PORT = Number(process.env.PORT || 8090);
const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'admin@fleetcare.in').toLowerCase();
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'admin123';
const JWT_SECRET = process.env.JWT_SECRET || 'fleetcare_saas_pwa_super_secret_2026';

export interface AuthTokenPayload {
  role: 'SUPER_ADMIN' | 'FLEET_OWNER' | 'DRIVER';
  company_id?: string;
  user_id?: string;
  email?: string;
  name: string;
}

function signToken(payload: AuthTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(authHeader?: string): AuthTokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }
}

async function startServer() {
  const app = Fastify({
    logger: false,
    bodyLimit: 25 * 1024 * 1024, // 25MB limit for voice notes & high-res odometer/receipt photos
  });

  await app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Global API error handler — prevents stack trace leaks & ensures clean JSON responses
  app.setErrorHandler((err: any, req, reply) => {
    const statusCode =
      typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
        ? err.statusCode
        : 500;
    console.error(`❌ [${req.method} ${req.url}] (${statusCode}):`, err?.message || err);
    reply.code(statusCode).send({
      error: statusCode >= 500 ? 'Internal server error. Please try again.' : err?.message || 'Request failed',
    });
  });

  const sheetsService = new MultiTenantSheetsService();
  await sheetsService.ensureDemoSeed();
  const fleetEngine = new FleetEngineService(sheetsService);
  const gpsService = new LetsTrackGpsService(sheetsService);

  // Health & System Info
  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'FleetCare Multi-Tenant PWA SaaS',
    tenants_count: sheetsService.getAllTenants().length,
    contract_presets: CONTRACT_PRESETS,
    workbook_tabs: COMPANY_WORKBOOK_TABS.map((t) => t.title),
  }));

  // 1-Click Demo Credentials helper for easy testing of all 3 roles & contract types
  app.get('/api/auth/demo-accounts', async () => ({
    super_admin: {
      role: 'SUPER_ADMIN',
      label: 'SaaS Super Admin (You)',
      email: SUPER_ADMIN_EMAIL,
      password: SUPER_ADMIN_PASSWORD,
      description: 'Manage all subscribing Fleet Companies, auto-created Google Sheets & on-demand Sheet sharing.',
    },
    fleet_owner: {
      role: 'FLEET_OWNER',
      label: 'Fleet Owner — NS tours & travels (Naveed Sayyad)',
      email: 'owner@fleet.in',
      password: 'owner123',
      description: 'Full Owner Dashboard: Live Voice/Card Chat, Contract Feature Toggles, Mileage, Maintenance & 10th Settlements.',
    },
    drivers_and_attached: [
      {
        label: 'Imran Shaikh — Company Driver (All 6 Cards ON)',
        phone: '9876543210',
        pin: '1234',
        vehicle: 'MH-12-AB-1234 (Ertiga CNG)',
        contract: 'Fuel + Maintenance (₹500 rule) + Emergency + Salary/Advance + FASTag Toll + Documents',
      },
      {
        label: 'Farhan Ansari — Attached Owner (Monthly Pay Only)',
        phone: '9876543211',
        pin: '1234',
        vehicle: 'MH-14-XY-9988 (Innova Crysta)',
        contract: 'NO Fuel & NO Maintenance cards — Only Monthly Pay/Advance, Documents & Voice/Text Chat',
      },
      {
        label: 'Tariq Qureshi — Attached Owner (Company Fuel + Toll + Monthly Pay)',
        phone: '9876543212',
        pin: '1234',
        vehicle: 'MH-04-CD-5566 (Dzire CNG)',
        contract: 'Fuel Card + FASTag Toll Card + Monthly Pay/Advance + Emergency (No Maintenance)',
      },
    ],
  }));

  // ============================================================================
  // AUTHENTICATION & FREE COMPANY REGISTRATION (Auto-Creates New Google Sheet)
  // ============================================================================

  app.post('/api/auth/register-company', async (req, reply) => {
    try {
      const body = req.body as Record<string, any>;
      const company_name = String(body.company_name || '').trim();
      const owner_name = String(body.owner_name || '').trim();
      const owner_email = String(body.owner_email || '').trim().toLowerCase();
      const owner_phone = String(body.owner_phone || '').trim();
      const password = String(body.password || '').trim();

      if (!company_name || !owner_name || !owner_email || !password) {
        return reply.code(400).send({ error: 'Company name, owner name, email, and password are required.' });
      }

      const { tenant } = await sheetsService.provisionNewCompanyWorkbook({
        company_name,
        owner_name,
        owner_email,
        owner_phone,
        password_hash: password,
        custom_spreadsheet_id: body.custom_spreadsheet_id,
      });

      const token = signToken({
        role: 'FLEET_OWNER',
        company_id: tenant.company_id,
        email: tenant.owner_email,
        name: tenant.owner_name,
      });

      return {
        token,
        role: 'FLEET_OWNER',
        tenant,
        message: `Welcome! Dedicated 11-tab Google Sheet workbook created for ${tenant.company_name}.`,
      };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/auth/login-owner', async (req, reply) => {
    const body = req.body as Record<string, any>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    // Check Super Admin first
    if (email === SUPER_ADMIN_EMAIL && password === SUPER_ADMIN_PASSWORD) {
      const token = signToken({
        role: 'SUPER_ADMIN',
        email: SUPER_ADMIN_EMAIL,
        name: 'SaaS Super Admin',
      });
      return {
        token,
        role: 'SUPER_ADMIN',
        user: {
          email: SUPER_ADMIN_EMAIL,
          name: 'SaaS Platform Super Admin',
        },
      };
    }

    const tenant = sheetsService.getTenantByOwnerEmail(email);
    if (!tenant || tenant.password_hash !== password) {
      return reply.code(401).send({ error: 'Invalid email or password.' });
    }

    const token = signToken({
      role: 'FLEET_OWNER',
      company_id: tenant.company_id,
      email: tenant.owner_email,
      name: tenant.owner_name,
    });

    return {
      token,
      role: 'FLEET_OWNER',
      tenant,
    };
  });

  app.post('/api/auth/login-driver', async (req, reply) => {
    const body = req.body as Record<string, any>;
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
    const pin = String(body.pin || '').trim();

    const found = sheetsService.findDriverByPhone(phone);
    if (!found || String(found.driverRecord.pin_code) !== pin) {
      return reply.code(401).send({ error: 'Invalid 10-digit mobile number or 4-digit PIN.' });
    }

    if (found.tenant.status === 'SUSPENDED') {
      return reply.code(403).send({ error: 'Fleet company account is suspended.' });
    }

    const normalizedContract = fleetEngine.normalizeUserContract(found.driverRecord);
    const token = signToken({
      role: 'DRIVER',
      company_id: found.tenant.company_id,
      user_id: normalizedContract.user_id,
      name: normalizedContract.full_name,
    });

    return {
      token,
      role: 'DRIVER',
      company: {
        company_id: found.tenant.company_id,
        company_name: found.tenant.company_name,
      },
      driver: normalizedContract,
    };
  });

  // ============================================================================
  // MEDIA SERVING (VOICE NOTES & RECEIPT PHOTOS)
  // ============================================================================
  app.get('/api/media/:fileName', async (req, reply) => {
    const { fileName } = req.params as { fileName: string };
    const safeName = path.basename(fileName);
    const fullPath = path.resolve(sheetsService.getMediaDir(), safeName);
    if (!fs.existsSync(fullPath)) {
      return reply.code(404).send({ error: 'Media file not found' });
    }
    const ext = path.extname(safeName).toLowerCase();
    let mime = 'application/octet-stream';
    if (ext === '.webm') mime = 'audio/webm';
    else if (ext === '.ogg') mime = 'audio/ogg';
    else if (ext === '.m4a' || ext === '.mp4') mime = 'audio/mp4';
    else if (ext === '.mp3') mime = 'audio/mpeg';
    else if (ext === '.wav') mime = 'audio/wav';
    else if (ext === '.png') mime = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
    else if (ext === '.pdf') mime = 'application/pdf';

    reply.header('Content-Type', mime);
    reply.header('Cache-Control', 'public, max-age=86400');
    return reply.send(fs.createReadStream(fullPath));
  });

  // ============================================================================
  // ON-DEMAND WORKBOOK VIEWER / EXCEL-HTML EXPORT FOR FLEET OWNERS & SUPER ADMIN
  // ============================================================================
  app.get('/api/tenant/export-workbook/:companyId', async (req, reply) => {
    const { companyId } = req.params as { companyId: string };
    try {
      const tenant = sheetsService.getTenantById(companyId);
      const wb = sheetsService.getCompanyWorkbook(companyId);
      if (!tenant) return reply.code(404).send({ error: 'Company not found' });

      const format = (req.query as any)?.format || 'html';
      if (format === 'json') {
        return wb;
      }

      // Render a rich interactive multi-tab Google-Sheet-style viewer + 1-Click CSV/Excel export
      const tabsHtml = COMPANY_WORKBOOK_TABS.map((tabDef) => {
        const rows = wb.tabs[tabDef.title] || [];
        const ths = tabDef.headers
          .map((h) => `<th style="background:#0f172a;color:#fff;padding:8px 12px;font-size:12px;text-align:left;border:1px solid #334155;">${h}</th>`)
          .join('');
        const trs =
          rows.length === 0
            ? `<tr><td colspan="${tabDef.headers.length}" style="padding:14px;color:#64748b;text-align:center;">No rows yet in ${tabDef.title}</td></tr>`
            : rows
                .map(
                  (r) =>
                    `<tr>${tabDef.headers
                      .map(
                        (h) =>
                          `<td style="padding:8px 12px;border:1px solid #e2e8f0;font-size:12px;font-family:monospace;">${String(
                            r[h] ?? ''
                          )
                            .replace(/</g, '&lt;')
                            .slice(0, 120)}</td>`
                      )
                      .join('')}</tr>`
                )
                .join('');

        return `
          <div style="margin-bottom:32px;background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.1);overflow:hidden;">
            <div style="background:#f8fafc;padding:12px 16px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:14px;color:#0f172a;">📑 Tab: ${tabDef.title} (${rows.length} rows)</strong>
            </div>
            <div style="overflow-x:auto;">
              <table style="border-collapse:collapse;width:100%;">${ths}${trs}</table>
            </div>
          </div>
        `;
      }).join('');

      const html = `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Google Sheet Workbook — ${tenant.company_name} (${tenant.company_id})</title>
        </head>
        <body style="font-family:system-ui,-apple-system,sans-serif;background:#f1f5f9;margin:0;padding:24px;">
          <div style="max-width:1400px;margin:0 auto;">
            <div style="background:#0f172a;color:#fff;padding:20px 24px;border-radius:14px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div>
                <h1 style="margin:0;font-size:20px;">📊 ${tenant.company_name} — 11-Tab Company Sheet Workbook</h1>
                <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;">Company ID: ${tenant.company_id} • Owner: ${tenant.owner_email} • Sheet ID: ${tenant.spreadsheet_id}</p>
              </div>
              <button onclick="window.print()" style="background:#10b981;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-weight:600;cursor:pointer;">⬇ Print / Save as PDF</button>
            </div>
            ${tabsHtml}
          </div>
        </body>
      </html>`;

      reply.header('Content-Type', 'text/html; charset=utf-8');
      return reply.send(html);
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  // ============================================================================
  // SUPER ADMIN ROUTES (GOD-MODE DOMINANCE)
  // ============================================================================
  app.get('/api/super-admin/overview', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }

    const globalActivity: any[] = [];

    const tenants = sheetsService.getAllTenants().map((t) => {
      try {
        const wb = sheetsService.getCompanyWorkbook(t.company_id);
        const vehicles = wb.tabs['Vehicle_Master'] || [];
        const drivers = (wb.tabs['Driver_And_Contract_Master'] || []).map((u) =>
          fleetEngine.normalizeUserContract(u)
        );
        const messages = wb.tabs['Chat_Messages'] || [];
        const fuels = wb.tabs['Fuel_Transactions'] || [];
        const maints = wb.tabs['Maintenance_Tickets'] || [];

        messages.slice(-4).forEach((m: any) => {
          globalActivity.push({
            company_id: t.company_id,
            company_name: t.company_name,
            sender_name: m.sender_name,
            sender_role: m.sender_role,
            text_content: m.text_content,
            created_at: m.created_at,
          });
        });

        return {
          ...t,
          monthly_fee_inr: Number(t.monthly_fee_inr ?? 2999),
          payment_status: t.payment_status || (t.status === 'SUSPENDED' ? 'LOCKED_UNPAID' : 'PAID'),
          max_vehicles: Number(t.max_vehicles ?? 50),
          max_drivers: Number(t.max_drivers ?? 50),
          allow_fuel_module: t.allow_fuel_module !== false,
          allow_maintenance_module: t.allow_maintenance_module !== false,
          allow_voice_notes: t.allow_voice_notes !== false,
          allow_google_sheet_access: t.allow_google_sheet_access !== false,
          admin_banner_notice: t.admin_banner_notice || '',
          admin_upi_id: t.admin_upi_id || 'admin.nsfleet@upi',
          vehicles_count: vehicles.length,
          drivers_count: drivers.length,
          messages_count: messages.length,
          pending_count:
            fuels.filter((f: any) => f.status === 'PENDING_APPROVAL').length +
            maints.filter((m: any) => m.status === 'PENDING_APPROVAL').length,
          drivers_list: drivers,
          vehicles_list: vehicles,
        };
      } catch {
        return {
          ...t,
          vehicles_count: 0,
          drivers_count: 0,
          messages_count: 0,
          pending_count: 0,
          drivers_list: [],
          vehicles_list: [],
        };
      }
    });

    globalActivity.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    const totalVehicles = tenants.reduce((s, t) => s + t.vehicles_count, 0);
    const totalDrivers = tenants.reduce((s, t) => s + t.drivers_count, 0);
    const totalMonthlyRevenue = tenants.reduce(
      (s, t) => s + Number((t as any).monthly_fee_inr || 0),
      0
    );
    const collectedRevenue = tenants
      .filter((t) => (t as any).payment_status === 'PAID')
      .reduce((s, t) => s + Number((t as any).monthly_fee_inr || 0), 0);

    const adminProfilePath = path.resolve(process.cwd(), 'data/super_admin_profile.json');
    let adminPhotoUrl = '';
    try {
      if (fs.existsSync(adminProfilePath)) {
        const parsed = JSON.parse(fs.readFileSync(adminProfilePath, 'utf-8'));
        adminPhotoUrl = String(parsed.profile_photo_url || '');
      }
    } catch {
      adminPhotoUrl = '';
    }

    return {
      admin_profile_photo_url: adminPhotoUrl,
      kpis: {
        total_companies: tenants.length,
        active_companies: tenants.filter((t) => t.status === 'ACTIVE').length,
        locked_companies: tenants.filter((t) => t.status === 'SUSPENDED').length,
        total_vehicles: totalVehicles,
        total_drivers: totalDrivers,
        total_monthly_revenue_inr: totalMonthlyRevenue,
        collected_revenue_inr: collectedRevenue,
        due_revenue_inr: totalMonthlyRevenue - collectedRevenue,
      },
      tenants,
      global_activity: globalActivity.slice(0, 12),
      sheet_access_requests: sheetsService.getSheetAccessRequests(),
    };
  });

  app.post('/api/super-admin/impersonate', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { target_role, company_id, user_id } = req.body as {
      target_role: 'FLEET_OWNER' | 'DRIVER';
      company_id: string;
      user_id?: string;
    };

    const tenant = sheetsService.getTenantById(company_id);
    if (!tenant) return reply.code(404).send({ error: 'Company not found' });

    if (target_role === 'FLEET_OWNER') {
      const token = signToken({
        role: 'FLEET_OWNER',
        company_id: tenant.company_id,
        email: tenant.owner_email,
        name: `${tenant.owner_name} (Super Admin God-Mode)`,
      });
      return {
        token,
        role: 'FLEET_OWNER',
        impersonated_by_super_admin: true,
        tenant,
      };
    } else {
      const wb = sheetsService.getCompanyWorkbook(company_id);
      const rawDriver = (wb.tabs['Driver_And_Contract_Master'] || []).find(
        (u) => u.user_id === user_id
      );
      if (!rawDriver) return reply.code(404).send({ error: 'Driver not found' });
      const normalized = fleetEngine.normalizeUserContract(rawDriver);
      const token = signToken({
        role: 'DRIVER',
        company_id: tenant.company_id,
        user_id: normalized.user_id,
        name: normalized.full_name,
      });
      return {
        token,
        role: 'DRIVER',
        impersonated_by_super_admin: true,
        company: {
          company_id: tenant.company_id,
          company_name: tenant.company_name,
        },
        driver: normalized,
      };
    }
  });

  app.post('/api/super-admin/governance', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const body = req.body as Record<string, any>;
    const { company_id, ...patch } = body;
    const updated = sheetsService.updateTenantGovernance(company_id, patch);
    return { tenant: updated };
  });

  app.post('/api/super-admin/broadcast-banner', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { banner_text } = req.body as { banner_text: string };
    const count = sheetsService.broadcastBannerToAllTenants(banner_text || '');
    return { updated_companies: count };
  });

  app.delete('/api/super-admin/tenant/:companyId', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { companyId } = req.params as { companyId: string };
    sheetsService.deleteTenant(companyId);
    return { deleted: companyId };
  });

  app.post('/api/super-admin/share-sheet', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { company_id, target_email } = req.body as { company_id: string; target_email?: string };
    const res = await sheetsService.shareCompanySheetWithOwner(company_id, target_email);
    return res;
  });

  app.post('/api/super-admin/link-sheet', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { company_id, spreadsheet_id } = req.body as { company_id: string; spreadsheet_id: string };
    return await sheetsService.linkCustomGoogleSpreadsheet(company_id, spreadsheet_id);
  });

  app.post('/api/super-admin/tenant-status', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'SUPER_ADMIN') {
      return reply.code(403).send({ error: 'Super Admin authorization required.' });
    }
    const { company_id, status } = req.body as { company_id: string; status: 'ACTIVE' | 'SUSPENDED' };
    return sheetsService.updateTenantStatus(company_id, status);
  });

  // ============================================================================
  // UNIVERSAL PROFILE PHOTO UPDATE (SUPER ADMIN, FLEET OWNER & DRIVERS)
  // ============================================================================

  app.post('/api/profile/photo', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth) {
      return reply.code(401).send({ error: 'Authentication required.' });
    }
    const { photo_data_url } = (req.body || {}) as { photo_data_url?: string };
    const cleaned = String(photo_data_url || '').trim();
    if (!cleaned.startsWith('data:image/')) {
      return reply.code(400).send({ error: 'Please upload a valid image file.' });
    }
    if (cleaned.length > 350_000) {
      return reply.code(400).send({ error: 'Profile photo is too large. Please choose a smaller image.' });
    }

    if (auth.role === 'SUPER_ADMIN') {
      const dataDir = path.resolve(process.cwd(), 'data');
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(
        path.resolve(dataDir, 'super_admin_profile.json'),
        JSON.stringify({ profile_photo_url: cleaned, updated_at: new Date().toISOString() }, null, 2),
        'utf-8'
      );
      return { profile_photo_url: cleaned };
    }

    if (auth.role === 'FLEET_OWNER' && auth.company_id) {
      const tenant = sheetsService.getTenantById(auth.company_id);
      if (!tenant) return reply.code(404).send({ error: 'Company not found.' });
      (tenant as any).owner_photo_url = cleaned;
      const wb = sheetsService.getCompanyWorkbook(auth.company_id);
      const settings = wb.tabs['Company_Settings'] || [];
      const existing = settings.find((s: any) => s.setting_key === 'OWNER_PROFILE_PHOTO');
      if (existing) {
        existing.setting_value = cleaned;
      } else {
        settings.push({
          setting_key: 'OWNER_PROFILE_PHOTO',
          setting_value: cleaned,
          description: 'Fleet Owner profile photo (compressed avatar)',
        });
      }
      wb.tabs['Company_Settings'] = settings;
      sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Company_Settings');
      return { profile_photo_url: cleaned };
    }

    if (auth.role === 'DRIVER' && auth.company_id && auth.user_id) {
      const wb = sheetsService.getCompanyWorkbook(auth.company_id);
      const users = wb.tabs['Driver_And_Contract_Master'] || [];
      const driver = users.find((u: any) => u.user_id === auth.user_id);
      if (!driver) return reply.code(404).send({ error: 'Driver profile not found.' });
      driver.profile_photo_url = cleaned;
      wb.tabs['Driver_And_Contract_Master'] = users;
      sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Driver_And_Contract_Master');
      return { profile_photo_url: cleaned };
    }

    return reply.code(400).send({ error: 'Unable to update profile photo for this account.' });
  });

  // ============================================================================
  // FLEET OWNER ROUTES
  // ============================================================================
  app.get('/api/owner/dashboard', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || (auth.role !== 'FLEET_OWNER' && auth.role !== 'SUPER_ADMIN')) {
      return reply.code(401).send({ error: 'Owner authorization required.' });
    }
    const companyId = (req.query as any)?.company_id || auth.company_id;
    if (!companyId) return reply.code(400).send({ error: 'Missing company_id' });

    const tenant = sheetsService.getTenantById(companyId);
    if (!tenant) return reply.code(404).send({ error: 'Company not found' });

    const settlements = fleetEngine.calculateMonthlySettlements(companyId);
    const wb = sheetsService.getCompanyWorkbook(companyId);
    const letstrack_gps = await gpsService.getCompanyFleetTelemetry(companyId);

    const ownerPhotoSetting = (wb.tabs['Company_Settings'] || []).find(
      (s: any) => s.setting_key === 'OWNER_PROFILE_PHOTO'
    );
    const owner_photo_url =
      (tenant as any).owner_photo_url || ownerPhotoSetting?.setting_value || '';

    return {
      tenant,
      owner_photo_url,
      letstrack_gps,
      contract_presets: CONTRACT_PRESETS,
      vehicles: wb.tabs['Vehicle_Master'] || [],
      contracts: (wb.tabs['Driver_And_Contract_Master'] || []).map((u) =>
        fleetEngine.normalizeUserContract(u)
      ),
      fuel_transactions: wb.tabs['Fuel_Transactions'] || [],
      maintenance_tickets: wb.tabs['Maintenance_Tickets'] || [],
      emergency_breakdowns: wb.tabs['Emergency_Breakdowns'] || [],
      fastag_tolls: wb.tabs['Fastag_Toll_Logs'] || [],
      salary_advances: wb.tabs['Salary_Advances_Ledger'] || [],
      monthly_settlements: settlements,
      vehicle_documents: wb.tabs['Vehicle_Documents'] || [],
      chat_messages: wb.tabs['Chat_Messages'] || [],
      company_settings: wb.tabs['Company_Settings'] || [],
    };
  });

  app.post('/api/owner/vehicles', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    try {
      const vehicle = fleetEngine.upsertVehicle(auth.company_id, req.body as Record<string, any>);
      return { vehicle };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/owner/contracts', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    try {
      const contract = fleetEngine.upsertDriverOrAttachedContract(
        auth.company_id,
        req.body as Record<string, any>
      );
      return { contract };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/owner/decide', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    try {
      const updated = fleetEngine.decideRequest(auth.company_id, req.body as any);
      return { updated };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/owner/chat', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const body = req.body as Record<string, any>;
    const msg = fleetEngine.postChatMessage(auth.company_id, {
      thread_user_id: body.thread_user_id,
      thread_user_name: body.thread_user_name || 'Driver',
      sender_role: 'OWNER',
      sender_name: auth.name || 'Fleet Owner',
      message_type: body.message_type || 'TEXT',
      text_content: body.text_content || '',
      media_data_url: body.media_data_url,
      voice_duration_sec: body.voice_duration_sec,
    });
    return { message: msg };
  });

  app.post('/api/owner/documents', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const doc = fleetEngine.upsertVehicleDocument(auth.company_id, req.body as Record<string, any>);
    return { document: doc };
  });

  app.post('/api/owner/gps/immobilize', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const { vehicle_id, immobilize } = req.body as { vehicle_id: string; immobilize: boolean };
    const updated = await gpsService.toggleEngineImmobilizer(
      auth.company_id,
      vehicle_id,
      Boolean(immobilize)
    );
    return { telemetry: updated };
  });

  app.post('/api/owner/gps/link', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const { vehicle_id, letstrack_share_url } = req.body as {
      vehicle_id: string;
      letstrack_share_url: string;
    };
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    const vehicles = wb.tabs['Vehicle_Master'] || [];
    const target = vehicles.find((v) => v.vehicle_id === vehicle_id);
    if (!target) return reply.code(404).send({ error: 'Vehicle not found' });
    target.letstrack_share_url = String(letstrack_share_url || '').trim();
    wb.tabs['Vehicle_Master'] = vehicles;
    sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Vehicle_Master');
    return { vehicle: target };
  });

  app.post('/api/owner/settings', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const body = req.body as Record<string, string>;
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    const settings = wb.tabs['Company_Settings'] || [];
    const now = new Date().toISOString();

    for (const [key, val] of Object.entries(body)) {
      const existing = settings.find((s) => s.setting_key === key);
      if (existing) {
        existing.setting_value = String(val);
        existing.updated_at = now;
      } else {
        settings.push({
          setting_key: key,
          setting_value: String(val),
          description: key,
          updated_at: now,
        });
      }
    }
    wb.tabs['Company_Settings'] = settings;
    sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Company_Settings');
    return { company_settings: settings };
  });

  app.delete('/api/owner/contracts/:userId', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const { userId } = req.params as { userId: string };
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    wb.tabs['Driver_And_Contract_Master'] = (wb.tabs['Driver_And_Contract_Master'] || []).filter(
      (u) => u.user_id !== userId
    );
    sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Driver_And_Contract_Master');
    return { deleted: userId };
  });

  app.delete('/api/owner/vehicles/:vehicleId', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const { vehicleId } = req.params as { vehicleId: string };
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    wb.tabs['Vehicle_Master'] = (wb.tabs['Vehicle_Master'] || []).filter(
      (v) => v.vehicle_id !== vehicleId
    );
    sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Vehicle_Master');
    return { deleted: vehicleId };
  });

  app.post('/api/owner/request-sheet', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const body = (req.body as Record<string, any>) || {};
    return await sheetsService.shareCompanySheetWithOwner(auth.company_id, body.email);
  });

  app.post('/api/owner/link-sheet', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || !auth.company_id) return reply.code(401).send({ error: 'Unauthorized' });
    const { spreadsheet_id } = req.body as { spreadsheet_id: string };
    return await sheetsService.linkCustomGoogleSpreadsheet(auth.company_id, spreadsheet_id);
  });

  // ============================================================================
  // DRIVER & ATTACHED VEHICLE OWNER ROUTES
  // ============================================================================
  app.get('/api/driver/me', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Driver authorization required.' });
    }

    const tenant = sheetsService.getTenantById(auth.company_id);
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    const rawUser = (wb.tabs['Driver_And_Contract_Master'] || []).find(
      (u) => u.user_id === auth.user_id
    );
    if (!rawUser) return reply.code(404).send({ error: 'Driver profile not found.' });

    const driver = fleetEngine.normalizeUserContract(rawUser);
    const vehicle =
      (wb.tabs['Vehicle_Master'] || []).find((v) => v.vehicle_id === driver.assigned_vehicle_id) ||
      null;
    const vehicle_gps = await gpsService.getVehicleGpsSnapshot(
      auth.company_id,
      driver.assigned_vehicle_id || driver.assigned_vehicle_reg
    );

    const settlements = fleetEngine.calculateMonthlySettlements(auth.company_id);
    const mySettlement = settlements.find((s) => s.user_id === driver.user_id) || null;

    const myMessages = (wb.tabs['Chat_Messages'] || []).filter(
      (m) => m.thread_user_id === driver.user_id
    );
    const myFuels = (wb.tabs['Fuel_Transactions'] || []).filter((f) => f.user_id === driver.user_id);
    const myMaints = (wb.tabs['Maintenance_Tickets'] || []).filter(
      (m) => m.user_id === driver.user_id
    );
    const myTolls = (wb.tabs['Fastag_Toll_Logs'] || []).filter((t) => t.user_id === driver.user_id);
    const myAdvances = (wb.tabs['Salary_Advances_Ledger'] || []).filter(
      (a) => a.user_id === driver.user_id
    );
    const myDocs = (wb.tabs['Vehicle_Documents'] || []).filter(
      (d) =>
        !driver.assigned_vehicle_id ||
        d.vehicle_id === driver.assigned_vehicle_id ||
        d.registration_no === driver.assigned_vehicle_reg
    );

    return {
      company: {
        company_id: tenant?.company_id,
        company_name: tenant?.company_name,
      },
      driver,
      vehicle,
      vehicle_gps,
      settlement: mySettlement,
      chat_messages: myMessages,
      fuel_transactions: myFuels,
      maintenance_tickets: myMaints,
      fastag_tolls: myTolls,
      salary_advances: myAdvances,
      vehicle_documents: myDocs,
    };
  });

  app.post('/api/driver/language', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    const { language } = req.body as { language: 'EN' | 'HI' | 'MR' };
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    const user = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === auth.user_id);
    if (user) {
      user.preferred_language = language;
      sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Driver_And_Contract_Master');
    }
    return { preferred_language: language };
  });

  app.post('/api/driver/duty', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    const { duty_status } = req.body as { duty_status: 'ON_DUTY' | 'OFF_DUTY' };
    const wb = sheetsService.getCompanyWorkbook(auth.company_id);
    const user = (wb.tabs['Driver_And_Contract_Master'] || []).find((u) => u.user_id === auth.user_id);
    if (user) {
      user.duty_status = duty_status;
      user.duty_updated_at = new Date().toISOString();
      sheetsService.saveCompanyWorkbook(auth.company_id, wb, 'Driver_And_Contract_Master');

      fleetEngine.postChatMessage(auth.company_id, {
        thread_user_id: user.user_id,
        thread_user_name: user.full_name,
        sender_role: 'DRIVER',
        sender_name: user.full_name,
        message_type: 'TEXT',
        text_content:
          duty_status === 'ON_DUTY'
            ? `🟢 Started Duty on ${user.assigned_vehicle_reg}`
            : `🔴 Ended Duty on ${user.assigned_vehicle_reg}`,
      });
    }
    return { duty_status };
  });

  app.post('/api/driver/fuel', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const record = fleetEngine.submitFuelRequest(
        auth.company_id,
        auth.user_id,
        req.body as Record<string, any>
      );
      return { record };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/maintenance', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const record = fleetEngine.submitMaintenanceTicket(
        auth.company_id,
        auth.user_id,
        req.body as Record<string, any>
      );
      return { record };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/emergency', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const record = fleetEngine.submitEmergencyBreakdown(
        auth.company_id,
        auth.user_id,
        req.body as Record<string, any>
      );
      return { record };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/toll', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const record = fleetEngine.submitFastagToll(
        auth.company_id,
        auth.user_id,
        req.body as Record<string, any>
      );
      return { record };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/advance', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const record = fleetEngine.submitSalaryAdvance(
        auth.company_id,
        auth.user_id,
        req.body as Record<string, any>
      );
      return { record };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/upload-bill', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    try {
      const updated = fleetEngine.uploadBillReceipt(auth.company_id, req.body as any);
      return { updated };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/driver/chat', async (req, reply) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth || auth.role !== 'DRIVER' || !auth.company_id || !auth.user_id) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
    const body = req.body as Record<string, any>;
    const msg = fleetEngine.postChatMessage(auth.company_id, {
      thread_user_id: auth.user_id,
      thread_user_name: auth.name,
      sender_role: 'DRIVER',
      sender_name: auth.name,
      message_type: body.message_type || 'TEXT',
      text_content: body.text_content || '',
      media_data_url: body.media_data_url,
      voice_duration_sec: body.voice_duration_sec,
    });
    return { message: msg };
  });

  // Serve built PWA frontend if present
  const frontendDist = path.resolve(process.cwd(), '../frontend/dist');
  if (fs.existsSync(frontendDist)) {
    await app.register(fastifyStatic, {
      root: frontendDist,
      prefix: '/',
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) {
        reply.code(404).send({ error: 'API route not found' });
      } else {
        reply.sendFile('index.html');
      }
    });
  }

  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`🚀 FleetCare Multi-Tenant PWA SaaS Backend running on http://localhost:${PORT}`);
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
