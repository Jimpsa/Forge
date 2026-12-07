# Turning on the AI features

The app already contains the AI coach chat, the AI workout reader (photo or messy text) and
"What can I make?". They stay hidden until the server part runs. These steps switch them on.

Cost guard rails, three layers:
1. Per user per day: 20 coach questions, 10 workout imports, 10 fridge suggestions (`supabase/ai.sql`).
2. The whole app: at most 1,000 AI requests per day (`app_cap` in `supabase/ai.sql`).
3. A monthly spend limit in the Anthropic Console: the hard ceiling.

Rough cost per request (Claude Opus 5.5): coach answer €0.01–0.02, photo import or meal ideas €0.02–0.04.

## 1. Anthropic account and key
1. Sign up at console.anthropic.com (a separate account from claude.ai) and add a payment method.
2. **Settings → Limits:** set a monthly spend limit, for example $20.
3. **API Keys → Create key** named `voimo-supabase`. Copy it; it is shown once. Never paste it in chat or code.

## 2. Supabase
1. **SQL Editor → New query:** paste `supabase/ai.sql` and run it.
2. **Edge Functions → Secrets:** add `ANTHROPIC_API_KEY` with the key from step 1.
3. **Edge Functions → Deploy a new function → Via editor:** name it `ai`, paste `supabase/functions/ai/index.ts`, deploy.
   (Or with the Supabase CLI: `supabase functions deploy ai`.)

## 3. Switch it on in the app
Add `VITE_AI_BACKEND=1` to `.env.production` and push. Before that, update the privacy policy:
AI requests send the question, the relevant app data and photos to Anthropic (United States) to create the answer.
