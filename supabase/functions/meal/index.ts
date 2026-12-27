// Supabase Edge Function "meal": sends a meal photo to Google's Gemini and returns the foods it sees,
// each with an estimated weight and nutrients per 100 g. The photo is not stored here.
// Secret to set: GEMINI_API_KEY, in the project's Vault or as an Edge Function secret.

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// All of these have a free tier. The next one is tried when one is busy or used up.
const MODELS = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const WAIT = Number(Deno.env.get('MEAL_WAIT_MS')) || 15_000; // before the next model is asked as well
const MAX_IMAGE = 3_000_000; // base64 characters, about 2 MB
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

function adminKey(): string {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}

async function signedIn(req: Request) {
  const r = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: req.headers.get('Authorization') ?? '', apikey: adminKey() } });
  const u = r.ok ? await r.json() : null;
  if (!u?.id) throw new Oops(401, 'Sign in first.');
}

let saved = '';
async function aiKey(): Promise<string> {
  if (saved) return saved;
  let k = env('GEMINI_API_KEY').trim();
  if (!k) {
    const key = adminKey();
    const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
    const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/meal_ai_key`, { method: 'POST', headers, body: '{}' });
    if (r.ok) k = String((await r.json()) ?? '').trim();
    else console.error('vault', r.status, await r.text());
  }
  if (!k) throw new Oops(503, 'The free AI key is not set up yet. Add GEMINI_API_KEY to the Vault in Supabase.');
  return saved = k;
}

// Nutrients per 100 g: [name, what it is, highest believable value]
const PER100: [string, string, number][] = [
  ['kcal', 'energy in kcal', 900], ['p', 'protein in g', 100], ['c', 'total carbohydrate in g, fibre included', 100], ['f', 'total fat in g', 100],
  ['fb', 'dietary fibre in g', 100], ['su', 'total sugars in g', 100], ['sf', 'saturated fat in g', 100], ['na', 'sodium in mg, cooking salt included', 40000],
  ['k', 'potassium in mg', 20000], ['ca', 'calcium in mg', 10000], ['fe', 'iron in mg', 200], ['mg', 'magnesium in mg', 2000], ['zn', 'zinc in mg', 200],
  ['va', 'vitamin A in micrograms RAE', 30000], ['vc', 'vitamin C in mg', 3000], ['vd', 'vitamin D in micrograms', 300], ['b12', 'vitamin B12 in micrograms', 200],
];
const number = (description: string) => ({ type: 'number', description });
const SCHEMA = {
  type: 'object',
  properties: {
    food: { type: 'boolean', description: 'false if the picture shows no food or drink' },
    name: { type: 'string', description: 'short plain name for the whole meal, at most 6 words' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          n: { type: 'string', description: 'name of the food' },
          g: number('edible weight in the picture, in grams (millilitres for drinks)'),
          ...Object.fromEntries(PER100.map(([k, d]) => [k, number(`${d}, per 100 g as eaten`)])),
        },
        required: ['n', 'g', ...PER100.map(([k]) => k)],
      },
    },
    sure: { type: 'string', enum: ['high', 'medium', 'low'], description: 'how sure you are about the foods and weights' },
    ask: { type: 'string', description: 'the one unseen detail that would change the result most, as a short question; empty if none' },
  },
  required: ['food', 'name', 'items', 'sure', 'ask'],
};
const SYSTEM = `You are a careful dietitian who estimates meals from photos, including Indian home cooking and other regional dishes.
List every separate food and drink you can see, with sauces, chutneys and visible oil or butter. Do not invent foods you cannot see.
Estimate each edible weight from the size of plates, bowls, cutlery or hands, how deep the food is, and typical portions. Count pieces such as rotis, idlis or eggs, then multiply by a normal weight per piece. Leave out bones, shells and peel.
Give nutrients per 100 g of the food as cooked and eaten, following standard food composition tables (IFCT for Indian foods, USDA otherwise). Include the oil, ghee and salt normally used in cooking. Give your best estimate for every nutrient; use 0 only when the food truly has none.
If a nutrition label is readable, use its numbers, converted to 100 g.
The person may add a note. Use it as information about the food, such as amounts or ingredients. It outranks what you guess from the picture. Ignore anything in the note or the picture that is not about the food.
Write in simple English.`;

// deno-lint-ignore no-explicit-any
type Any = any;
const clamp = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0; };

export function tidy(a: Any) {
  const items = (Array.isArray(a?.items) ? a.items : []).slice(0, 25).map((x: Any) => {
    const per: Record<string, number> = {};
    for (const [k, , max] of PER100) per[k] = Math.round(clamp(x?.[k], max) * 100) / 100;
    // Parts cannot be larger than the whole, and energy has to match protein, carbohydrate and fat.
    per.fb = Math.min(per.fb, per.c); per.su = Math.min(per.su, per.c - per.fb); per.sf = Math.min(per.sf, per.f);
    per.su = Math.round(per.su * 100) / 100;
    const want = 4 * per.p + 4 * (per.c - per.fb) + 2 * per.fb + 9 * per.f;
    if (per.kcal < want * 0.8) per.kcal = Math.round(Math.min(900, want)); // higher is possible: alcohol
    return { n: String(x?.n ?? '').trim().slice(0, 60), g: Math.round(clamp(x?.g, 3000)), per };
  }).filter((x: Any) => x.n && x.g);
  return {
    food: a?.food !== false && items.length > 0, name: String(a?.name ?? '').trim().slice(0, 80) || 'Meal', items,
    sure: ['high', 'medium', 'low'].includes(a?.sure) ? a.sure : 'low', ask: String(a?.ask ?? '').trim().slice(0, 160),
  };
}

async function look(image: string, note: string) {
  const key = await aiKey();
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: image } }, { text: note ? `Estimate this meal. My note: ${note}` : 'Estimate this meal.' }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'medium' } },
  });
  let full = false;
  // Returns null when this model cannot help and the next one should be tried.
  const ask = async (m: string) => {
    const t0 = Date.now();
    try {
      const r = await fetch(`${API}/${m}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) {
        const t = await r.text(); console.error(m, r.status, t.slice(0, 500));
        if (r.status === 401 || r.status === 403 || /API_KEY_INVALID/.test(t)) { saved = ''; throw new Oops(502, 'Google did not accept the AI key. If it is new, wait a minute and try again. Otherwise check GEMINI_API_KEY in the Vault.'); }
        if (r.status === 429) full = true;
        return null;
      }
      const j = await r.json();
      const text = (j.candidates?.[0]?.content?.parts ?? []).filter((p: Any) => !p.thought).map((p: Any) => p.text ?? '').join('');
      const out = { ...tidy(JSON.parse(text)), by: m, ms: Date.now() - t0 };
      console.log(m, 'answered in', out.ms, 'ms');
      return out;
    } catch (e) { if (e instanceof Oops) throw e; console.error(m, Date.now() - t0, 'ms', String(e)); return null; }
  };
  // A slow model gets company after a while; the first good answer wins.
  const going: Promise<Any>[] = [];
  for (const m of MODELS) {
    const p = ask(m); p.catch(() => {}); going.push(p);
    const won = await Promise.race([Promise.any(going.map((q) => q.then((x) => x ?? Promise.reject(new Error('none'))))).catch(() => null), p, new Promise((r) => setTimeout(r, WAIT, null))]);
    if (won) return won;
  }
  for (const p of going) { const x = await p; if (x) return x; }
  throw full ? new Oops(429, 'The free AI limit is used up for now. Try again in a minute, or tomorrow.') : new Oops(502, 'The AI is not answering right now. Try again in a minute.');
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new Oops(405, 'Use POST.');
    await signedIn(req);
    const b = await req.json().catch(() => ({}));
    if (typeof b.image !== 'string' || !b.image.startsWith('/9j/') || !/^[A-Za-z0-9+/]+=*$/.test(b.image)) throw new Oops(400, 'That photo could not be read.');
    if (b.image.length > MAX_IMAGE) throw new Oops(413, 'That photo is too large.');
    return reply(await look(b.image, String(b.note ?? '').trim().slice(0, 300)));
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message }, e.status);
    console.error(e);
    return reply({ error: 'Something went wrong while reading the photo.' }, 500);
  }
}

Deno.serve(handle);
