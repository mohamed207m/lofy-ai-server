# Lofy Video Player — Cloud AI server

Small Node server (no dependencies) that receives a downscaled video frame
from the app, asks Gemini Vision what is on screen, and returns enhancement
parameters + an Arabic reason. The app falls back to on-device AI if this
server is unreachable.

## What you need
1. A free Gemini API key from Google AI Studio (aistudio.google.com → Get API key).
2. A free Render account (render.com).

**The key goes ONLY in Render's environment variables. Never put it in the
app, in chat, or in a GitHub repo.**

## Deploy on Render (Free)
1. Put this `ai-server` folder in a GitHub repo (it contains no secrets).
2. Render → New → Web Service → connect the repo.
   - Root directory: `ai-server` (if the repo root is the video-player folder)
   - Build command: *(leave empty)*
   - Start command: `node server.js`
   - Instance type: Free
3. Environment → Add environment variable:
   - `GEMINI_API_KEY` = your key from AI Studio
   - (optional) `GEMINI_MODEL` = `gemini-2.0-flash`
4. Deploy. Check `https://<your-service>.onrender.com/healthz`
   → should show `{"ok":true,"keyConfigured":true,...}`.
5. In the app: Muse AI engines panel → Cloud AI → paste the service URL
   `https://<your-service>.onrender.com` and turn the toggle on.

## Notes
- Render Free sleeps after inactivity; the first frame after sleep can take
  ~30-60s. The app keeps using on-device AI meanwhile.
- Privacy: while Cloud AI is on, a small JPEG frame is sent to your server
  (and onward to Google Gemini) every ~6 seconds. Turn it off and nothing
  leaves the phone.
- Endpoint: `POST /analyze-frame` with `{"image":"<base64 jpeg>"}` →
  `{"understanding":"...","reason":"...","params":{...}}`.
