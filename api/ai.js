// AI機能（コスメからのメイク提案）。APIキーはサーバー側だけで使う
import { getUser } from './_auth.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'no_api_key' });
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: 'login' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const prompt = String(body.prompt || '').slice(0, 20000);
  if (!prompt) return res.status(400).json({ error: 'prompt' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? 'rate_limited' : 'ai_error', detail: j && j.error && j.error.message });
    res.status(200).json({ text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('') });
  } catch (e) {
    res.status(502).json({ error: 'ai_error' });
  }
}
