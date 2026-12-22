// Supabase Edge Function "whoop": keeps the WHOOP secret and access keys on the server,
// and hands the signed-in person their own recovery, sleep, strain and workouts.
// Secrets to set: WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET, either as Edge Function secrets
// or in the project's Vault. Supabase provides the rest.

const AUTH = 'https://api.prod.whoop.com/oauth/oauth2';
const API = 'https://api.prod.whoop.com/developer/v2';
const SCOPES = 'offline read:recovery read:cycles read:sleep read:workout';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

class Oops extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const env = (k: string) => Deno.env.get(k) ?? '';
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const sleepMs = (ms: number) => new Promise((r) => setTimeout(r, ms));

function adminKey(): string {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}

async function whoIs(req: Request): Promise<string> {
  const authorization = req.headers.get('Authorization') ?? '';
  const r = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: authorization, apikey: adminKey() } });
  const u = r.ok ? await r.json() : null;
  if (!u?.id) throw new Oops(401, 'Sign in first.');
  return u.id;
}

// deno-lint-ignore no-explicit-any
async function db(method: string, query: string, body?: unknown): Promise<any[]> {
  const key = adminKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=representation,resolution=merge-duplicates' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`; // older keys are JWTs, newer ones are not
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/whoop_tokens${query}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { console.error('database', r.status, await r.text()); throw new Oops(500, 'The WHOOP table is missing. Run supabase/schema.sql again.'); }
  return await r.json();
}

// The app's own WHOOP keys: Edge Function secrets first, then the Vault.
let app: { id: string; secret: string } | null = null;
async function appKeys() {
  if (app) return app;
  let id = env('WHOOP_CLIENT_ID').trim(), secret = env('WHOOP_CLIENT_SECRET').trim();
  if (!id || !secret) {
    const key = adminKey();
    const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
    const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/whoop_app_keys`, { method: 'POST', headers, body: '{}' });
    if (r.ok) { const k = await r.json(); id = (k?.WHOOP_CLIENT_ID ?? '').trim(); secret = (k?.WHOOP_CLIENT_SECRET ?? '').trim(); }
    else console.error('vault', r.status, await r.text());
  }
  const missing = [!id && 'WHOOP_CLIENT_ID', !secret && 'WHOOP_CLIENT_SECRET'].filter(Boolean);
  if (missing.length) throw new Oops(500, `Add ${missing.join(' and ')} to the Vault or the Edge Function secrets in Supabase.`);
  return app = { id, secret };
}

async function askToken(fields: Record<string, string>) {
  const { id, secret } = await appKeys();
  const r = await fetch(`${AUTH}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...fields, client_id: id, client_secret: secret }),
  });
  if (!r.ok) { console.error('whoop token', r.status, await r.text()); return { status: r.status, t: null }; }
  const t = await r.json();
  return { status: 200, t: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString() } };
}

// Each refresh key works once, so two devices must not refresh together.
async function accessFor(user: string): Promise<string | null> {
  const me = `?user_id=eq.${user}`;
  for (let i = 0; i < 12; i++) {
    const [row] = await db('GET', me);
    if (!row) return null;
    if (Date.parse(row.expires_at) > Date.now() + 60_000) return row.access_token;
    const now = new Date().toISOString();
    const [mine] = await db('PATCH', `${me}&locked_until=lt.${now}`, { locked_until: new Date(Date.now() + 20_000).toISOString() });
    if (!mine) { await sleepMs(1000); continue; }
    if (Date.parse(mine.expires_at) > Date.now() + 60_000) { await db('PATCH', me, { locked_until: now }); return mine.access_token; }
    const { status, t } = await askToken({ grant_type: 'refresh_token', refresh_token: mine.refresh_token, scope: 'offline' });
    if (t) { await db('PATCH', me, { ...t, locked_until: now }); return t.access_token; }
    if (status === 400 || status === 401) { await db('DELETE', me); return null; } // WHOOP wants a new sign-in
    await db('PATCH', me, { locked_until: now });
    throw new Oops(502, 'WHOOP is not answering. Try again later.');
  }
  throw new Oops(503, 'WHOOP is busy. Try again in a minute.');
}

// deno-lint-ignore no-explicit-any
type Rec = any;
async function list(path: string, start: string, token: string): Promise<Rec[]> {
  const out: Rec[] = [];
  let next = '';
  do {
    const q = new URLSearchParams({ limit: '25', start });
    if (next) q.set('nextToken', next);
    const r = await fetch(`${API}${path}?${q}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 429) throw new Oops(429, 'WHOOP asked us to slow down. Try again in a minute.');
    if (!r.ok) { console.error('whoop', path, r.status, await r.text()); throw new Oops(502, 'WHOOP could not send your data. Try again later.'); }
    const j = await r.json();
    out.push(...(j.records ?? []));
    next = j.next_token ?? '';
  } while (next && out.length < 500);
  return out;
}

// The wearer's own calendar date, from WHOOP's UTC time and offset ("+05:30" or "Z").
export function localTime(iso: string, offset: string): Date {
  const m = /^([+-])(\d\d):?(\d\d)$/.exec(offset ?? '');
  const mins = m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
  return new Date(Date.parse(iso) + mins * 60_000);
}
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const min = (ms: number) => Math.round((ms ?? 0) / 60_000);

export function shape(cycles: Rec[], recoveries: Rec[], sleeps: Rec[], workouts: Rec[]) {
  // A WHOOP day runs from falling asleep to falling asleep again: it belongs to the date of waking up.
  const night = new Map<number, Rec>();
  for (const s of sleeps) {
    if (s.nap) continue;
    const o = night.get(s.cycle_id);
    if (!o || Date.parse(s.end) - Date.parse(s.start) > Date.parse(o.end) - Date.parse(o.start)) night.set(s.cycle_id, s);
  }
  const rec = new Map<number, Rec>(recoveries.map((r) => [r.cycle_id, r]));
  const days: Record<string, Rec> = {};
  for (const c of [...cycles].reverse()) { // oldest first
    const s = night.get(c.id), r = rec.get(c.id);
    let date: string;
    if (s) date = dayOf(localTime(s.end, s.timezone_offset));
    else { const l = localTime(c.start, c.timezone_offset); if (l.getUTCHours() >= 15) l.setUTCDate(l.getUTCDate() + 1); date = dayOf(l); }
    const d: Rec = (days[date] ??= { date });
    if (c.score_state === 'SCORED' && c.score) { d.strain = Math.round(c.score.strain * 10) / 10; d.kcal = Math.round(c.score.kilojoule / 4.184); }
    if (typeof c.step_count === 'number') d.steps = c.step_count;
    if (r?.score_state === 'SCORED' && r.score) { d.rec = Math.round(r.score.recovery_score); d.hrv = Math.round(r.score.hrv_rmssd_milli); d.rhr = Math.round(r.score.resting_heart_rate); }
    if (s?.score_state === 'SCORED' && s.score) {
      const g = s.score.stage_summary, n = s.score.sleep_needed;
      d.sleep = min(g.total_light_sleep_time_milli + g.total_slow_wave_sleep_time_milli + g.total_rem_sleep_time_milli);
      d.need = min(n.baseline_milli + n.need_from_sleep_debt_milli + n.need_from_recent_strain_milli + n.need_from_recent_nap_milli);
    }
  }
  return {
    days: Object.values(days),
    workouts: workouts.map((w) => ({
      whoopId: w.id, date: dayOf(localTime(w.start, w.timezone_offset)), sport: String(w.sport_name ?? 'activity'),
      min: min(Date.parse(w.end) - Date.parse(w.start)),
      strain: w.score ? Math.round(w.score.strain * 10) / 10 : 0, hr: w.score ? Math.round(w.score.average_heart_rate) : 0,
      km: w.score?.distance_meter ? Math.round(w.score.distance_meter / 10) / 100 : 0,
    })),
  };
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new Oops(405, 'Use POST.');
    const { id: clientId } = await appKeys();
    const user = await whoIs(req);
    const body = await req.json().catch(() => ({}));

    if (body.action === 'start') {
      if (!/^[A-Za-z0-9]{8}$/.test(body.state ?? '')) throw new Oops(400, 'Bad request.');
      const q = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: String(body.redirect), scope: SCOPES, state: body.state });
      return reply({ url: `${AUTH}/auth?${q}` });
    }
    if (body.action === 'connect') {
      const { t } = await askToken({ grant_type: 'authorization_code', code: String(body.code), redirect_uri: String(body.redirect) });
      if (!t?.refresh_token) throw new Oops(400, 'WHOOP did not accept the connection. Try connecting again.');
      await db('POST', '?on_conflict=user_id', { user_id: user, ...t, locked_until: '-infinity' });
      return reply({ connected: true });
    }
    if (body.action === 'disconnect') {
      const token = await accessFor(user).catch(() => null);
      if (token) await fetch(`${API}/user/access`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
      await db('DELETE', `?user_id=eq.${user}`);
      return reply({ connected: false });
    }
    if (body.action === 'sync') {
      const token = await accessFor(user);
      if (!token) return reply({ connected: false });
      const back = Math.min(90, Math.max(2, Number(body.days) || 7));
      const start = new Date(Date.now() - back * 864e5).toISOString();
      const [c, r, s, w] = await Promise.all(['/cycle', '/recovery', '/activity/sleep', '/activity/workout'].map((p) => list(p, start, token)));
      return reply({ connected: true, ...shape(c, r, s, w) });
    }
    throw new Oops(400, 'Unknown action.');
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message }, e.status);
    console.error(e);
    return reply({ error: 'Something went wrong with the WHOOP connection.' }, 500);
  }
}

Deno.serve(handle);
