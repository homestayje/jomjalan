// JomJalan TTS — suara klon ElevenLabs.
// Secrets: ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID (Voice ID klon), ELEVENLABS_MODEL (pilihan, lalai eleven_flash_v2_5)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED = ["https://homestayje.github.io", "http://localhost", "http://127.0.0.1"];
const DEVICE_DAILY = 400;
const GLOBAL_DAILY = 10000;

function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (b: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(b), { status, headers: { ...h, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const ok = ALLOWED.some((a) => origin === a || origin.startsWith(a + ":"));
  const h = cors(ok ? origin : ALLOWED[0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (!ok) return json({ error: "origin" }, 403, h);
  if (req.method !== "POST") return json({ error: "method" }, 405, h);

  let body: { text?: string; device?: string };
  try { body = await req.json(); } catch { return json({ error: "json" }, 400, h); }
  const text = String(body.text || "").trim().slice(0, 300);
  const device = String(body.device || "").slice(0, 30);
  if (!text || !device) return json({ error: "input" }, 400, h);

  const key = Deno.env.get("ELEVENLABS_API_KEY"), voice = Deno.env.get("ELEVENLABS_VOICE_ID");
  if (!key || !voice) return json({ error: "nokey" }, 503, h);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: hit, error: hitErr } = await sb.rpc("jomjalan_ai_hit", { p_device: "tts:" + device });
  if (hitErr) return json({ error: "usage" }, 500, h);
  const row = Array.isArray(hit) ? hit[0] : hit;
  if (row?.device_count > DEVICE_DAILY || row?.total_count > GLOBAL_DAILY) return json({ error: "limit" }, 429, h);

  const model = Deno.env.get("ELEVENLABS_MODEL") || "eleven_flash_v2_5";
  const payload: Record<string, unknown> = { text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.85, style: 0.15, use_speaker_boost: true } };
  if (/v2_5|v3/.test(model)) payload.language_code = "ms";
  const call = (p: Record<string, unknown>) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.trim())}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": key.trim(), "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify(p),
  });
  let r = await call(payload);
  if (!r.ok && payload.language_code) { const t0 = await r.text(); console.error("elevenlabs (with language_code)", r.status, t0.slice(0, 300)); delete payload.language_code; r = await call(payload); }
  if (!r.ok) {
    const t = await r.text();
    console.error("elevenlabs error", r.status, t.slice(0, 400));
    let msg = t.slice(0, 200);
    try { const j = JSON.parse(t); msg = j?.detail?.message || j?.detail?.status || msg; } catch { /* keep text */ }
    return json({ error: "tts", status: r.status, detail: String(msg).slice(0, 200) }, 502, h);
  }
  return new Response(r.body, { status: 200, headers: { ...h, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
