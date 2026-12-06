# NS Tours & Travels — Fleet Management PWA SaaS (Project Context)

Read this file first in every new session. It summarizes the live deployment, database, GPS integration, and design rules for this repository.

## 1. Live Deployment & Repository
- **GitHub Repository:** `https://github.com/sssssssstnt-cmd/leet-management-app` (branch: `main`)
- **Live 24/7 Cloud App (Render.com):** `https://ns-tours-fleet-app.onrender.com`
- **Auto-Deploy:** Configured via `render.yaml`. Every `git push origin main` automatically builds the React frontend (`frontend/dist`) + TypeScript backend (`backend/dist`) and deploys to Render.
- **Health Check:** `GET https://ns-tours-fleet-app.onrender.com/api/health`

## 2. Permanent Database (Google Sheets — 11-Tab Multi-Tenant Workbook)
- **Connected Google Sheet:** `https://docs.google.com/spreadsheets/d/1yJxRHzNcWwUDVTDPhoUFck1d4JmjhmBpbF5KLJohNQI/edit`
- **Sheet ID (`MASTER_SAAS_SPREADSHEET_ID`):** `1yJxRHzNcWwUDVTDPhoUFck1d4JmjhmBpbF5KLJohNQI` (set in `render.yaml`)
- **Service Account Email:** `fleet-backend@cellular-line-513701-u8.iam.gserviceaccount.com` (shared as Editor on the sheet)
- **Credentials on Render:** Stored securely in Render Environment Variable `GOOGLE_SERVICE_ACCOUNT_JSON` (never commit `service-account.json` to Git).
- **Persistence Behavior:** On startup (`ensureDemoSeed` → `hydrateOrSyncPrimarySheet` in `backend/src/services/multiTenantSheetsService.ts`), the backend automatically restores all 11 tabs from Google Sheets if data exists (surviving Render Free Tier restarts), or seeds all 11 tabs if the sheet is blank.

## 3. Live LetsTrack GPS Integration
- **Service:** `backend/src/services/letstrackGpsService.ts`
- **Live Vehicle:** `MH12VL7936` (IMEI `863014538459092`, Device ID `173897`) connected via LetsTrack ShareWebLink live JSON endpoint (`ShareWebLink.aspx/getAllDevices`).
- **Owner Portal UI:** Dedicated `🛰️ Live GPS (MH12VL7936)` tab with embedded Google Maps pin popup, live coordinates bar, per-car ShareWebLink paste + save (`POST /api/owner/gps/link`), and remote engine immobilizer toggle.

## 4. Product & UI Guidelines
- **Brand:** `NS tours & travels`
- **Architecture:** Multi-tenant PWA SaaS (Android & iOS installable) with 3 roles:
  1. **SaaS Super Admin** (manage all subscribing companies, lock/unlock accounts, impersonate)
  2. **Fleet Owner** (live voice/card approvals, Live GPS, dynamic contract toggles, 10th-of-month hisaab, Google Sheet sync)
  3. **Driver / Attached Vehicle Owner** (phone + 4-digit PIN login, dynamic cards based on contract)
- **UX Rules:** Keep the UI bright, light-colored, super simple, and low-literacy-friendly (big 1-tap buttons, traffic-light status badges, voice notes, trilingual `EN` / `HI` / `MR`, zero WhatsApp dependency).

## 5. Local Development Commands
```bash
# First time in a fresh clone:
npm --prefix frontend install && npm --prefix frontend run build
npm --prefix backend install

# Run locally (serves both API & built frontend on http://localhost:8090):
npm --prefix backend run dev
```
