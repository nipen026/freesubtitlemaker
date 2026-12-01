/**
 * Free Subtitle Maker - speech-to-text backend (Cloudflare Worker).
 * Receives a WAV audio part from the site, forwards it to a Whisper API
 * (Groq by default, OpenAI optional) and returns timed segments.
 * Nothing is stored. Audio only passes through.
 *
 * Settings (Worker → Settings → Variables and Secrets):
 *   GROQ_API_KEY      secret, required when PROVIDER is groq (default)
 *   OPENAI_API_KEY    secret, required when PROVIDER is openai
 *   PROVIDER          "groq" (default) or "openai"
 *   ALLOWED_ORIGINS   comma list, default "https://freesubtitlemaker.com,https://www.freesubtitlemaker.com"
 *   DAILY_MINUTES     minutes of audio per visitor per day, default 120
 * Optional KV binding named LIMITS turns on the daily limit.
 */
const MAX_BYTES = 24 * 1024 * 1024;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || 'https://freesubtitlemaker.com,https://www.freesubtitlemaker.com').split(',').map(s => s.trim());
  const ok = allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin || '');
  return { ok, headers: { 'Access-Control-Allow-Origin': ok ? origin : allowed[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const { ok, headers } = cors(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/health') return json({ ok: true }, 200, headers);
    if (req.method !== 'POST' || url.pathname !== '/transcribe') return json({ error: 'Not found' }, 404, headers);
    if (!ok) return json({ error: 'This service only works from the Free Subtitle Maker website.' }, 403, headers);

    let form;
    try { form = await req.formData(); } catch { return json({ error: 'Bad request' }, 400, headers); }
    const file = form.get('audio');
    const seconds = Math.max(0, Math.min(900, Number(form.get('seconds')) || 0));
    const language = String(form.get('language') || '').slice(0, 5);
    const task = form.get('task') === 'translate' ? 'translate' : 'transcribe';
    if (!file || typeof file === 'string') return json({ error: 'No audio received' }, 400, headers);
    if (file.size > MAX_BYTES) return json({ error: 'Audio part is too large' }, 413, headers);

    // daily limit per visitor (needs a KV namespace bound as LIMITS)
    const limit = Number(env.DAILY_MINUTES || 120) * 60;
    let key = null, used = 0;
    if (env.LIMITS) {
      const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
      key = `u:${new Date().toISOString().slice(0, 10)}:${ip}`;
      used = Number(await env.LIMITS.get(key)) || 0;
      if (used + seconds > limit) return json({ error: `Daily free limit reached (${Math.round(limit / 60)} minutes of audio per day). Please try again tomorrow, or use "On this device" quality.`, code: 'limit' }, 429, headers);
    }

    const provider = (env.PROVIDER || 'groq').toLowerCase();
    const isGroq = provider !== 'openai';
    const apiKey = isGroq ? env.GROQ_API_KEY : env.OPENAI_API_KEY;
    if (!apiKey) return json({ error: 'Server is not set up yet (missing API key).' }, 500, headers);
    const base = isGroq ? 'https://api.groq.com/openai/v1/audio/' : 'https://api.openai.com/v1/audio/';
    const out = new FormData();
    out.append('file', file, 'audio.wav');
    out.append('model', isGroq ? 'whisper-large-v3' : 'whisper-1');
    out.append('response_format', 'verbose_json');
    out.append('temperature', '0');
    if (task === 'transcribe') {
      out.append('timestamp_granularities[]', 'segment');
      if (language) out.append('language', language);
    }
    const r = await fetch(base + (task === 'translate' ? 'translations' : 'transcriptions'), { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: out });
    if (!r.ok) {
      const t = await r.text();
      const busy = r.status === 429;
      return json({ error: busy ? 'The AI service is busy right now. Please try again in a minute.' : 'The AI service returned an error.', detail: t.slice(0, 300) }, busy ? 503 : 502, headers);
    }
    const data = await r.json();
    if (key) await env.LIMITS.put(key, String(used + seconds), { expirationTtl: 60 * 60 * 26 });
    const segments = (data.segments || []).map(s => ({ start: s.start, end: s.end, text: s.text, no_speech_prob: s.no_speech_prob }));
    return json({ text: data.text || '', language: data.language || language, segments, used_seconds: used + seconds, limit_seconds: env.LIMITS ? limit : null }, 200, headers);
  }
};
