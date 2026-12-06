# FleetCare PWA SaaS — Multi-Tenant Role-Based Fleet Management App

An installable **Progressive Web App (PWA)** for **Android & iOS** designed to be sold as a multi-tenant service to multiple Fleet Owners—with **zero WhatsApp API costs** and **per-company dedicated Google Sheets**.

---

## Core Capabilities

1. **Installable PWA on Android & iOS (`manifest.json` + `sw.js`):**
   - Fleet Owners, Company Drivers, and Attached Vehicle Owners install the exact same app from your website onto their phone home screen.
   - Displays a custom interface based on who logs in.

2. **Per-Company Auto-Provisioned 11-Tab Google Sheet Workbook:**
   - Every time a new Fleet Company registers, the backend automatically creates an isolated **11-tab workbook** (`Vehicle_Master`, `Driver_And_Contract_Master`, `Fuel_Transactions`, `Maintenance_Tickets`, `Emergency_Breakdowns`, `Fastag_Toll_Logs`, `Salary_Advances_Ledger`, `Monthly_Settlements`, `Vehicle_Documents`, `Chat_Messages`, `Company_Settings`).
   - Hidden behind the scenes by default, with a 1-click **"Send / Share My Google Sheet"** button for on-demand access whenever a Fleet Owner wants their sheet.

3. **Dynamic 6-Card Contract Engine (Company Drivers vs. Attached Vehicle Owners):**
   - Attached Vehicle Owners log in just like Drivers (using **10-Digit Mobile + 4-Digit PIN**), and their app screen dynamically shows **ONLY** the cards enabled in their contract:
     - `⛽ Fuel Request & Full-Tank Mileage Card`
     - `🔧 Maintenance & Garage Repair Card (with ≤ ₹500 Auto-Approval Rule)`
     - `🚨 Emergency Breakdown / Tyre Alert Card`
     - `💵 Monthly Pay, Advance & 10th Settlement Card`
     - `🛣️ FASTag / Toll Reimbursement Card`
     - `📄 Vehicle Documents Digital Wallet Card`

4. **In-App Live Chat with Voice Notes, Photos & Inline Action Cards:**
   - Replaces WhatsApp completely.
   - Drivers and Owners can send **Voice Notes (recorded from the microphone)**, **Photos**, **Text**, and **Interactive Request Cards** in **English, हिंदी, and मराठी**.

---

## Instant Demo Logins (Pre-Seeded on First Start)

| Role | Credentials | What You Will See |
| :--- | :--- | :--- |
| **SaaS Super Admin (You)** | Email: `admin@fleetcare.in` / Pass: `admin123` | View all registered Fleet Companies, their 11-tab Google Sheets, and send/share sheets on demand |
| **Fleet Owner** | Email: `owner@fleet.in` / Pass: `owner123` | Full Owner Dashboard (`NS tours & travels` — `Naveed Sayyad`): Live Voice/Card Chat Inbox, Contract Feature Checkboxes, Mileage, ₹500 Rule, 10th Settlements & Google Sheet Access |
| **Company Driver (All 6 Cards)** | Phone: `9876543210` / PIN: `1234` | `Imran Shaikh` (`MH-12-AB-1234`) — Sees all 6 Quick Action Cards + Live Voice/Card Chat |
| **Attached Owner #1 (Monthly Pay Only)** | Phone: `9876543211` / PIN: `1234` | `Farhan Ansari` (`MH-14-XY-9988`) — **No Fuel & No Maintenance cards!** Only sees Monthly Pay/Advance, Vehicle Papers & Chat |
| **Attached Owner #2 (Fuel + Toll + Pay)** | Phone: `9876543212` / PIN: `1234` | `Tariq Qureshi` (`MH-04-CD-5566`) — Sees Fuel Card, FASTag Toll Card, Monthly Pay/Advance & Emergency (No Maintenance) |

---

## Running Locally

```bash
# 1. Start the Backend Server (Port 8090 — also serves the built PWA!)
cd backend
npm run dev

# 2. (Optional) Start Vite Dev Server with HMR (Port 5180)
cd frontend
npm run dev
```
