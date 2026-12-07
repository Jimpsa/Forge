// Runs each coach question on each model with the app's real coach instructions and user data.
import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
const client = new Anthropic({ baseURL: 'https://api.anthropic.com' }); // reads ANTHROPIC_API_KEY (a GitHub secret)
const PRICES = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };
const models = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PRICES);
const qs = JSON.parse(fs.readFileSync('questions.json', 'utf8'));
const intro = { cut: fs.readFileSync('intro-cut.txt', 'utf8'), female: fs.readFileSync('intro-female.txt', 'utf8') };
const results = fs.existsSync('results.json') ? JSON.parse(fs.readFileSync('results.json', 'utf8')) : [];
for (const [i, item] of qs.entries()) {
  await Promise.all(models.map(async (model) => {
    if (results.find((r) => r.i === i && r.model === model && r.text)) return;
    const t0 = Date.now();
    try {
      // Same shape as the app: short system prompt, the coach rules + user data as the first message, then the question.
      const res = await client.messages.create({
        model, max_tokens: 4000, output_config: { effort: 'low' },
        system: 'You are "Voimo Coach", the assistant inside the Voimo training and nutrition app.',
        messages: [{ role: 'user', content: intro[item.who] }, { role: 'assistant', content: 'Got it.' }, { role: 'user', content: item.q }],
      });
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const [pi, po] = PRICES[model];
      const cost = (res.usage.input_tokens * pi + res.usage.output_tokens * po) / 1e6;
      results.push({ i, model, q: item.q, text, stop: res.stop_reason, inTok: res.usage.input_tokens, outTok: res.usage.output_tokens, cost, secs: (Date.now() - t0) / 1000 });
      console.log(i, model, res.stop_reason, `$${cost.toFixed(4)}`, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e) { console.log(i, model, 'ERROR', e.status, e.message?.slice(0, 200)); }
  }));
  fs.writeFileSync('results.json', JSON.stringify(results, null, 1));
}
