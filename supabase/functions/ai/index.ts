// Voimo AI (Supabase Edge Function, Deno). The app's AI features call this; it calls Claude.
//   kind "chat"   – AI coach: { messages: [{ role, content }] }            → { text }
//   kind "import" – workout from a photo or text: { image?: { data, mediaType }, text? } → { days: [...] }
//   kind "fridge" – meals from what you have: { ingredients?, image?, kcalLeft, proteinLeft, diet, lang } → { meals: [...] }
//   kind "meal"   – nutrition estimate of a meal eaten out: { text?, url?, image?, lang } → { name, items: [...], confidence, note }
// Only signed-in users; each request takes one use from the daily limits in public.ai_take (supabase/ai.sql).
// Secrets: ANTHROPIC_API_KEY (Edge Functions → Secrets). SUPABASE_URL / SUPABASE_ANON_KEY are provided by Supabase.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk/helpers/zod';
import { z } from 'npm:zod';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'claude-opus-5-5';
const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const COACH = `You are "Voimo Coach", the assistant inside the Voimo training and nutrition app. Only help with training, nutrition, body composition, recovery and digestive health; politely decline anything else. You are not a doctor: never diagnose, and tell the user to see a doctor for warning signs. Never suggest very low calorie intakes or extreme weight loss. Answer in the user's language, concisely, using their data when it is given.`;

const ImportSchema = z.object({
  days: z.array(z.object({
    name: z.string().describe('Workout name as written, e.g. "Day 1 – Push"; empty if none'),
    exercises: z.array(z.object({
      name: z.string().describe('Exercise name in English, standard gym naming, e.g. "Bench Press"'),
      sets: z.number().int(),
      reps: z.number().int().describe('Reps per set; for timed holds the number of seconds'),
      weight: z.number().nullable().describe('Working weight in kg if written, else null'),
      note: z.string().describe('Setup notes such as seat height, grip or "dropset"; empty if none'),
    })),
  })),
  unreadable: z.string().describe('Anything that could not be read; empty if everything was clear'),
});

const FridgeSchema = z.object({
  meals: z.array(z.object({
    name: z.string(),
    minutes: z.number().int(),
    ingredients: z.array(z.object({ name: z.string(), grams: z.number() })),
    steps: z.array(z.string()),
    kcal: z.number(),
    protein: z.number(),
    uses: z.array(z.string()).describe('Which of the user’s ingredients this meal uses'),
    missing: z.array(z.string()).describe('Small things the user may need to buy; empty if none'),
  })),
});

const MealSchema = z.object({
  name: z.string().describe('Short name of the meal, e.g. "Chicken curry with rice"'),
  items: z.array(z.object({
    name: z.string().describe('One component, e.g. "Basmati rice, cooked" or "Cream sauce"'),
    grams: z.number().describe('Estimated eaten amount in grams'),
    kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number(), fiber: z.number(),
  })),
  confidence: z.enum(['low', 'medium', 'high']).describe('How sure the estimate is, given what was described or seen'),
  note: z.string().describe('One short sentence on what the estimate assumes (portion, oil, sauce); empty if nothing'),
});

/** The text of a restaurant's menu page, for the "meal" estimate. Only public https pages, small and quick. */
async function menuText(raw: string): Promise<string> {
  let u: URL;
  try { u = new URL(raw); } catch { return ''; }
  if (u.protocol !== 'https:' || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(u.hostname) || !u.hostname.includes('.')) return '';
  try {
    const res = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'VoimoMenuReader/1.0', Accept: 'text/html,text/plain' } });
    if (!res.ok || !/text\/(html|plain)/.test(res.headers.get('content-type') ?? '')) return '';
    const html = (await res.text()).slice(0, 400_000);
    return html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 15000);
  } catch { return ''; }
}

type Img = { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' };
const imageBlock = (img: Img) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: img.mediaType, data: img.data } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  // Signed-in users only, acting as themselves (so the usage limits apply to them).
  const auth = req.headers.get('Authorization') ?? '';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: user } = await db.auth.getUser();
  if (!user?.user) return json({ error: 'not_signed_in' }, 401);

  let body: { kind?: string; [k: string]: unknown };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const kind = body.kind;
  if (kind !== 'chat' && kind !== 'import' && kind !== 'fridge' && kind !== 'meal') return json({ error: 'bad_request' }, 400);

  const { data: take, error: takeErr } = await db.rpc('ai_take', { p_kind: kind });
  if (takeErr) return json({ error: 'server' }, 500);
  if (!take?.ok) return json({ error: take?.reason === 'busy' ? 'busy' : 'limit', limit: take?.limit }, 429);

  try {
    if (kind === 'chat') {
      const messages = (Array.isArray(body.messages) ? body.messages : [])
        .filter((m: { role?: string; content?: unknown }) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-20)
        .map((m: { role: 'user' | 'assistant'; content: string }) => ({ role: m.role, content: m.content.slice(0, 60000) }));
      if (!messages.length || messages[0].role !== 'user') return json({ error: 'bad_request' }, 400);
      const res = await anthropic.beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: COACH,
        messages,
      });
      if (res.stop_reason === 'refusal') return json({ error: 'refused' }, 422);
      const text = res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('');
      return json({ text, truncated: res.stop_reason === 'max_tokens', used: take.used, limit: take.limit });
    }

    if (kind === 'import') {
      const img = body.image as Img | undefined;
      const text = typeof body.text === 'string' ? body.text.slice(0, 20000) : '';
      if (!img && !text) return json({ error: 'bad_request' }, 400);
      const res = await anthropic.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: 'medium', format: zodOutputFormat(ImportSchema) },
        messages: [{ role: 'user', content: [
          ...(img ? [imageBlock(img)] : []),
          { type: 'text' as const, text: `Read the strength-training workout(s) ${img ? 'in this image (notes, a screenshot, a whiteboard or handwriting)' : 'in this text'}. Split it into separate workouts where the writer starts a new day or session. For each exercise give sets, reps and the working weight in kg if written. When a line gives only a weight and reps, it is one working set. Translate exercise names to standard English gym names. Do not invent exercises that are not there.${text ? `\n\nTEXT:\n${text}` : ''}` },
        ] }],
      });
      if (res.stop_reason === 'refusal' || !res.parsed_output) return json({ error: 'unreadable' }, 422);
      return json({ ...res.parsed_output, used: take.used, limit: take.limit });
    }

    if (kind === 'meal') {
      const img = body.image as Img | undefined;
      const text = typeof body.text === 'string' ? body.text.slice(0, 4000) : '';
      const url = typeof body.url === 'string' ? body.url.slice(0, 500) : '';
      if (!img && !text && !url) return json({ error: 'bad_request' }, 400);
      const menu = url ? await menuText(url) : '';
      const lang = body.lang === 'fi' ? 'Finnish' : body.lang === 'sv' ? 'Swedish' : 'English';
      const res = await anthropic.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: 'medium', format: zodOutputFormat(MealSchema) },
        messages: [{ role: 'user', content: [
          ...(img ? [imageBlock(img)] : []),
          { type: 'text' as const, text: `Estimate the nutrition of one meal I ate${img ? ', shown in this photo' : ''}. It is usually a lunch restaurant or canteen meal in Finland, so assume typical Finnish lunch portions unless told otherwise.
Split it into its main components (protein, carbs, vegetables, sauce, cooking fat, bread, drink) with realistic eaten grams, and give kcal, protein, carbs, fat and fiber for each component. Include hidden calories such as oil, butter, cream and dressings. Be honest rather than optimistic, and lower the confidence when the description is vague.${img ? ' In a photo, judge amounts from the plate, cutlery and glass sizes (a standard dinner plate is about 26 cm), and assume oil or butter was used in anything fried or glossy.' : ''}${text ? `\n\nWhat I ate: ${text}` : ''}${url ? `\n\nRestaurant link: ${url}` : ''}${menu ? `\n\nThe text of that page (find the dish I named there; use its ingredients and allergens info):\n${menu}` : url ? '\n\n(The page could not be read; estimate from the description.)' : ''}
Write the names and the note in ${lang}.` },
        ] }],
      });
      if (res.stop_reason === 'refusal' || !res.parsed_output) return json({ error: 'unreadable' }, 422);
      return json({ ...res.parsed_output, used: take.used, limit: take.limit });
    }

    // fridge
    const img = body.image as Img | undefined;
    const ingredients = typeof body.ingredients === 'string' ? body.ingredients.slice(0, 4000) : '';
    if (!img && !ingredients) return json({ error: 'bad_request' }, 400);
    const kcal = Math.round(Number(body.kcalLeft) || 600), protein = Math.round(Number(body.proteinLeft) || 40);
    const lang = body.lang === 'fi' ? 'Finnish' : body.lang === 'sv' ? 'Swedish' : 'English';
    const diet = typeof body.diet === 'string' ? body.diet.slice(0, 40) : 'any';
    const res = await anthropic.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: 'medium', format: zodOutputFormat(FridgeSchema) },
      messages: [{ role: 'user', content: [
        ...(img ? [imageBlock(img)] : []),
        { type: 'text' as const, text: `Suggest 3 simple home-cooked meals I can make now${img ? ' from what is visible in this photo of my fridge or pantry' : ''}${ingredients ? ` from these ingredients: ${ingredients}` : ''}. Assume salt, pepper, oil and common spices are available. Each meal should be about ${kcal} kcal and give as much protein as is sensible, ideally around ${protein} g. Diet: ${diet}. Use realistic gram amounts and short, clear steps. Estimate kcal and protein honestly. Write everything in ${lang}.` },
      ] }],
    });
    if (res.stop_reason === 'refusal' || !res.parsed_output) return json({ error: 'unreadable' }, 422);
    return json({ ...res.parsed_output, used: take.used, limit: take.limit });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: 'ai_unavailable', status: e.status }, 502);
    return json({ error: 'server' }, 500);
  }
});
