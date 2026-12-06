import { google } from 'googleapis';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive',
];

export interface GoogleSaaSClients {
  configured: boolean;
  sheets?: ReturnType<typeof google.sheets>;
  drive?: ReturnType<typeof google.drive>;
  masterSpreadsheetId?: string;
  masterDriveFolderId?: string;
  serviceAccountEmail?: string;
}

export function getCredentialsPath(): string | null {
  const envPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (envPath) {
    const resolved = path.resolve(process.cwd(), envPath);
    if (fs.existsSync(resolved)) return resolved;
  }

  const candidates = [
    path.resolve(process.cwd(), 'service-account.json'),
    path.resolve(process.cwd(), 'backend/service-account.json'),
    path.resolve(process.cwd(), '../service-account.json'),
    path.resolve(process.cwd(), '../backend/service-account.json'),
    path.resolve(process.cwd(), '../../Fleet-Management/backend/service-account.json'),
  ];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export async function getGoogleSaaSClients(): Promise<GoogleSaaSClients> {
  if (process.env.LOCAL_DUMMY_MODE === 'true') {
    return { configured: false };
  }
  try {
    const credPath = getCredentialsPath();
    let authClient: any = null;
    let serviceAccountEmail = '';

    if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      serviceAccountEmail = credentials.client_email || '';
      authClient = new google.auth.GoogleAuth({
        credentials,
        scopes: SCOPES,
      });
    } else if (credPath) {
      const raw = JSON.parse(fs.readFileSync(credPath, 'utf-8'));
      serviceAccountEmail = raw.client_email || '';
      authClient = new google.auth.GoogleAuth({
        keyFile: credPath,
        scopes: SCOPES,
      });
    }

    if (!authClient) {
      return { configured: false };
    }

    const auth = await authClient.getClient();
    const sheets = google.sheets({ version: 'v4', auth: auth as any });
    const drive = google.drive({ version: 'v3', auth: auth as any });

    return {
      configured: true,
      sheets,
      drive,
      masterSpreadsheetId:
        process.env.MASTER_SAAS_SPREADSHEET_ID || process.env.GOOGLE_SPREADSHEET_ID,
      masterDriveFolderId:
        process.env.MASTER_GOOGLE_DRIVE_FOLDER_ID || process.env.GOOGLE_DRIVE_FOLDER_ID,
      serviceAccountEmail,
    };
  } catch (err: any) {
    console.warn('⚠️ Google API initialization fallback mode:', err.message);
    return { configured: false };
  }
}
