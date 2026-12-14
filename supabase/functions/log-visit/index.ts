import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_EVENTS = new Set([
  'site_open',
  'estate_view',
  'estate_add',
  'estate_update',
  'estate_delete',
]);

function cleanText(value: unknown, maxLen = 250): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function extractClientIp(req: Request): string | null {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);

  return null;
}

function isPrivateOrLocalIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  return (
    lower === '::1' ||
    lower.startsWith('127.') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  );
}

async function lookupApproxGeo(ip: string): Promise<{
  country: string | null;
  region: string | null;
  city: string | null;
}> {
  if (!ip || isPrivateOrLocalIp(ip)) {
    return { country: null, region: null, city: null };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,region,city`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return { country: null, region: null, city: null };
    const data = await res.json();
    if (!data?.success) return { country: null, region: null, city: null };

    return {
      country: cleanText(data.country, 100),
      region: cleanText(data.region, 100),
      city: cleanText(data.city, 100),
    };
  } catch {
    return { country: null, region: null, city: null };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Supabase environment not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const rawEvent = cleanText(body?.event_type, 40) || 'site_open';
    const eventType = ALLOWED_EVENTS.has(rawEvent) ? rawEvent : 'site_open';

    const ipAddress = extractClientIp(req);
    const headerCountry = cleanText(
      req.headers.get('cf-ipcountry') || req.headers.get('x-vercel-ip-country'),
      100
    );
    const headerRegion = cleanText(req.headers.get('x-vercel-ip-country-region'), 100);
    const headerCity = cleanText(req.headers.get('x-vercel-ip-city'), 100);

    let geo = {
      country: headerCountry,
      region: headerRegion,
      city: headerCity,
    };

    if (ipAddress && (!geo.country || !geo.city)) {
      const lookedUp = await lookupApproxGeo(ipAddress);
      geo = {
        country: geo.country || lookedUp.country,
        region: geo.region || lookedUp.region,
        city: geo.city || lookedUp.city,
      };
    }

    const metadata =
      body?.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? body.metadata
        : {};

    const record = {
      event_type: eventType,
      session_id: cleanText(body?.session_id, 100),
      visitor_id: cleanText(body?.visitor_id, 100),
      estate_id: cleanText(body?.estate_id, 120),
      estate_name: cleanText(body?.estate_name, 140),
      ip_address: ipAddress,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      timezone: cleanText(body?.timezone, 100),
      language: cleanText(body?.language, 40),
      device_type: cleanText(body?.device_type, 40),
      os: cleanText(body?.os, 60),
      browser: cleanText(body?.browser, 60),
      screen_resolution: cleanText(body?.screen_resolution, 40),
      page_url: cleanText(body?.page_url, 500),
      referrer: cleanText(body?.referrer, 500),
      user_agent: cleanText(req.headers.get('user-agent') || body?.user_agent, 500),
      metadata,
    };

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { error } = await adminClient.from('visit_logs').insert(record);
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
