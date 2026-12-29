// Lofy Video Player — Cloud AI frame analysis server.
// GEMINI_API_KEY comes from the server environment ONLY (Render env vars).
// Never put the key in the app, in chat, or in a public repo.
const http = require('http');

const PORT = process.env.PORT || 3000;
const KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

const PROMPT = `You are the vision brain of a video player enhancement engine.
Look at this video frame and reply with ONLY valid JSON, no markdown:
{"understanding":"<short Arabic description of what is on screen>",
 "reason":"<short Arabic: why you chose these adjustments>",
 "params":{"saturation":1.0,"contrast":1.0,"detail":0.5,"denoise":0.2,
           "highlight":0.5,"skinProtection":0.5}}
Rules: saturation 0.8-1.6 (keep near 1.0 if colours already strong or it is a
screen/graphic/animation; higher only if dull). contrast 0.85-1.3.
detail/denoise/highlight/skinProtection 0-1. Protect skin tones and bright
highlights; screen/graphic content gets detail, not colour.`;

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/healthz')
    return send(res, 200, { ok: true, keyConfigured: !!KEY, model: MODEL });
  if (req.method !== 'POST' || req.url !== '/analyze-frame')
    return send(res, 404, { error: 'not found' });
  if (!KEY) return send(res, 500, { error: 'GEMINI_API_KEY not set on server' });
  let data = '';
  req.on('data', c => { data += c; if (data.length > 3_000_000) req.destroy(); });
  req.on('end', async () => {
    try {
      const { image } = JSON.parse(data || '{}');
      if (!image) return send(res, 400, { error: 'image (base64 jpeg) required' });
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [
            { text: PROMPT },
            { inline_data: { mime_type: 'image/jpeg', data: image } },
          ] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
      });
      const j = await r.json();
      if (!r.ok) return send(res, 502, { error: 'gemini error', detail: j?.error?.message || r.status });
      const text = j?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
      const p = parsed.params || {};
      const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number.isFinite(+v) ? +v : d));
      send(res, 200, {
        understanding: String(parsed.understanding || ''),
        reason: String(parsed.reason || ''),
        params: {
          saturation: clamp(p.saturation, 0.8, 1.6, 1),
          contrast: clamp(p.contrast, 0.85, 1.3, 1),
          detail: clamp(p.detail, 0, 1, 0.5),
          denoise: clamp(p.denoise, 0, 1, 0.2),
          highlight: clamp(p.highlight, 0, 1, 0.5),
          skinProtection: clamp(p.skinProtection, 0, 1, 0.5),
        },
      });
    } catch (e) {
      send(res, 500, { error: String(e && e.message || e) });
    }
  });
});
server.listen(PORT, () => console.log('ai-server listening on', PORT));
