import { supabase, isSupabaseConfigured } from './supabase';

const SESSION_ID_KEY = 'tea_weather_session_id_v1';
const VISITOR_ID_KEY = 'tea_weather_visitor_id_v1';

let hasRecordedSiteOpen = false;
let edgeFunctionUnavailable = false;

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateStorageId(storage, key) {
  try {
    const existing = storage.getItem(key);
    if (existing) return existing;
    const created = generateId();
    storage.setItem(key, created);
    return created;
  } catch {
    return generateId();
  }
}

export function parseDeviceType(ua = '') {
  if (!ua) return 'Unknown';
  if (/iPad|Tablet|PlayBook|Silk|(android(?!.*mobile))/i.test(ua)) return 'Tablet';
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function parseOS(ua = '') {
  if (!ua) return 'Unknown';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other';
}

export function parseBrowser(ua = '') {
  if (!ua) return 'Unknown';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Chrome\/|CriOS/i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua)) return 'Safari';
  return 'Other';
}

function collectClientContext() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  let timezone = null;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    timezone = null;
  }

  const screenResolution =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : null;

  return {
    session_id: typeof sessionStorage !== 'undefined' ? getOrCreateStorageId(sessionStorage, SESSION_ID_KEY) : null,
    visitor_id: typeof localStorage !== 'undefined' ? getOrCreateStorageId(localStorage, VISITOR_ID_KEY) : null,
    timezone,
    language: typeof navigator !== 'undefined' ? navigator.language || null : null,
    device_type: parseDeviceType(ua),
    os: parseOS(ua),
    browser: parseBrowser(ua),
    screen_resolution: screenResolution,
    page_url: typeof window !== 'undefined' ? window.location.href : null,
    referrer: typeof document !== 'undefined' && document.referrer ? document.referrer : null,
    user_agent: ua || null,
  };
}

/**
 * Record a visitor or operations event via the Supabase Edge Function (captures IP & approx geo),
 * falling back to direct write-only table insert if the Edge Function is not deployed yet.
 */
export async function recordVisitEvent(eventType, { estate = null, metadata = {} } = {}) {
  if (!isSupabaseConfigured || !supabase) return false;

  const payload = {
    event_type: eventType,
    estate_id: estate?.id || null,
    estate_name: estate?.name || null,
    metadata,
    ...collectClientContext(),
  };

  if (!edgeFunctionUnavailable) {
    try {
      const { error } = await supabase.functions.invoke('log-visit', {
        body: payload,
      });
      if (!error) return true;
      edgeFunctionUnavailable = true;
    } catch {
      edgeFunctionUnavailable = true;
    }
  }

  try {
    const { error } = await supabase.from('visit_logs').insert(payload);
    return !error;
  } catch {
    return false;
  }
}

/**
 * Record the initial site_open event once per page load (prevents StrictMode/auto-refresh duplicates).
 */
export async function recordSiteOpenOnce({ estate = null } = {}) {
  if (hasRecordedSiteOpen) return false;
  hasRecordedSiteOpen = true;
  const ok = await recordVisitEvent('site_open', { estate });
  return ok;
}

export async function getAuthSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data?.session ?? null;
}

export function subscribeAuthState(callback) {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session ?? null);
  });
  return () => subscription.unsubscribe();
}

export async function signInAdmin(email, password) {
  if (!supabase) {
    throw new Error('Supabase is not configured in environment variables.');
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data?.session ?? null;
}

export async function signOutAdmin() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * Fetch visit logs for authenticated admin users.
 */
export async function fetchVisitLogs({ limit = 250, eventType = 'all' } = {}) {
  if (!supabase) return { rows: [], totalCount: 0 };

  let query = supabase
    .from('visit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (eventType && eventType !== 'all') {
    query = query.eq('event_type', eventType);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    rows: data || [],
    totalCount: count ?? (data ? data.length : 0),
  };
}

export async function deleteVisitLog(id) {
  if (!supabase) return false;
  const { error } = await supabase.from('visit_logs').delete().eq('id', id);
  if (error) throw error;
  return true;
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportLogsToCsv(rows) {
  const headers = [
    'created_at',
    'event_type',
    'estate_name',
    'ip_address',
    'city',
    'region',
    'country',
    'device_type',
    'os',
    'browser',
    'screen_resolution',
    'timezone',
    'language',
    'referrer',
    'page_url',
    'visitor_id',
    'session_id',
    'user_agent',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((row) => headers.map((key) => escapeCsvCell(row[key])).join(',')),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `tea-weather-visit-logs-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
