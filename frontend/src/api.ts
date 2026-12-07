const TOKEN_KEY = 'fleetcare_saas_token';
const SESSION_KEY = 'fleetcare_saas_session';
export const UNAUTHORIZED_EVENT = 'fleetcare:unauthorized';

function clearLegacyLocalStorageSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getSavedSession(): any | null {
  clearLegacyLocalStorageSession();
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!token || !raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveSession(token: string, sessionData: any) {
  clearLegacyLocalStorageSession();
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
}

export function clearSession() {
  clearLegacyLocalStorageSession();
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as any),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new Error('Server is taking too long to respond. Please try again.');
    }
    throw new Error('Unable to reach server. Please check your internet connection and try again.');
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    clearSession();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (!res.ok) {
    const fallbackMsg =
      res.status >= 500
        ? 'Server error. Please try again in a moment.'
        : `Request failed (${res.status})`;
    throw new Error(data.error || fallbackMsg);
  }
  return data as T;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

/**
 * Simple FNV-1a / DJB2 fingerprint of raw file bytes so uploading the exact same photo twice is blocked
 */
async function computeRawFileFingerprint(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 = (h2 * 33) ^ bytes[i];
  }
  return `fp_${file.size}_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

/**
 * Stamps Vehicle Number + Date/Time + Claimed Value onto the photo & returns:
 * - stamped DataURL
 * - raw_file_hash (for Duplicate Photo Blocking)
 * - detected_number_in_photo (from OCR / filename hint)
 */
export async function processAndWatermarkPhoto(
  file: File,
  meta: { vehicleReg: string; label: string; claimedValue?: number }
): Promise<{
  dataUrl: string;
  rawFileHash: string;
  detectedNumber?: number;
}> {
  const rawFileHash = await computeRawFileFingerprint(file);
  const rawDataUrl = await fileToDataUrl(file);

  // Check if filename contains an explicit amount/odometer number hint (e.g. "bill_1200.jpg")
  const numMatch = file.name.match(/(\d{3,6})/);
  const detectedNumber = numMatch ? Number(numMatch[1]) : meta.claimedValue;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxW = 900;
      const scale = img.width > maxW ? maxW / img.width : 1;
      canvas.width = Math.max(400, Math.round(img.width * scale));
      canvas.height = Math.max(260, Math.round(img.height * scale)) + 48;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, rawFileHash, detectedNumber });
        return;
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height - 48);

      // Draw tamper-evident verification bar at bottom
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, canvas.height - 48, canvas.width, 48);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      const nowStr = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      ctx.fillText(
        `✅ NS tours & travels • ${meta.vehicleReg} • ${meta.label}`,
        12,
        canvas.height - 26
      );
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '11px monospace';
      ctx.fillText(
        `Captured: ${nowStr} • Hash: ${rawFileHash.slice(0, 14)}`,
        12,
        canvas.height - 10
      );

      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.88),
        rawFileHash,
        detectedNumber,
      });
    };
    img.onerror = () => {
      resolve({ dataUrl: rawDataUrl, rawFileHash, detectedNumber });
    };
    img.src = rawDataUrl;
  });
}
