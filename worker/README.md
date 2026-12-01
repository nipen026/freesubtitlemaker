# Speech-to-text backend (Cloudflare Worker)

The site sends only the audio (WAV, up to 10 minutes per request) to this Worker.
The Worker forwards it to Groq's Whisper large-v3 API and returns timed segments. Nothing is stored.

## Deploy (dashboard, no command line)
1. Get a Groq API key: https://console.groq.com/keys
2. Cloudflare dashboard → Workers & Pages → Create → Create Worker → name it `freesubtitlemaker-api` → Deploy.
3. Edit code → replace everything with `worker.js` → Deploy.
4. Settings → Variables and Secrets → add Secret `GROQ_API_KEY` = your key.
5. (Daily limit) Storage → KV → create namespace `fsm-limits`; Worker → Settings → Bindings → KV namespace, variable name `LIMITS`.
6. Copy the Worker URL (https://freesubtitlemaker-api.<you>.workers.dev) and set `CLOUD_API` in index.html.

Check: open `<worker URL>/health`, it should show {"ok":true}.

## Settings
PROVIDER (groq|openai), ALLOWED_ORIGINS, DAILY_MINUTES (default 120), GROQ_API_KEY / OPENAI_API_KEY.
