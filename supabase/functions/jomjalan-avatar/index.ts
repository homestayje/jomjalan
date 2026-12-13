// JomJalan Avatar — gambar kereta pengguna -> model 3D low-poly (Tripo).
// Secrets: TRIPO_API_KEY (wajib), TRIPO_BASE (pilihan, lalai https://openapi.tripo3d.ai/v3),
//          TRIPO_MODEL (pilihan, lalai P1-20260311), AVATAR_MONTHLY (pilihan, lalai 3), AVATAR_DAILY_GLOBAL (pilihan, lalai 30)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED = ["https://homestayje.github.io", "http://localhost", "http://127.0.0.1"];
const SRC = "jomjalan-avatar-src", PUB = "jomjalan-avatars";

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
async function sha256hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const ok = ALLOWED.some((a) => origin === a || origin.startsWith(a + ":"));
  const h = cors(ok ? origin : ALLOWED[0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (!ok) return json({ error: "origin" }, 403, h);
  if (req.method !== "POST") return json({ error: "method" }, 405, h);

  let body: { action?: string; secret?: string; image?: string; id?: string };
  try { body = await req.json(); } catch { return json({ error: "json" }, 400, h); }
  const secret = String(body.secret || "");
  if (secret.length < 24 || secret.length > 64) return json({ error: "secret" }, 400, h);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const pid = (await sha256hex("jj:" + secret)).slice(0, 16), hash = await sha256hex(secret);
  const { data: prof } = await sb.from("jomjalan_profiles").select("pid").eq("pid", pid).eq("secret_hash", hash).maybeSingle();
  if (!prof) return json({ error: "profil" }, 403, h);

  const key = Deno.env.get("TRIPO_API_KEY")?.trim();
  const base = (Deno.env.get("TRIPO_BASE") || "https://openapi.tripo3d.ai/v3").replace(/\/$/, "");
  const tripo = (path: string, init: RequestInit = {}) =>
    fetch(base + path, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) } });

  // ---- Cipta avatar baru ----
  if (body.action === "create") {
    if (!key) return json({ error: "nokey", detail: "TRIPO_API_KEY belum dipasang dalam Supabase" }, 503, h);
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ""));
    if (!m) return json({ error: "image" }, 400, h);
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    if (bytes.length > 3_500_000 || bytes.length < 8_000) return json({ error: "size" }, 400, h);

    const monthly = +(Deno.env.get("AVATAR_MONTHLY") || 3), daily = +(Deno.env.get("AVATAR_DAILY_GLOBAL") || 30);
    const since30 = new Date(Date.now() - 30 * 864e5).toISOString(), since1 = new Date(Date.now() - 864e5).toISOString();
    const [{ count: mine }, { count: all }, { count: running }] = await Promise.all([
      sb.from("jomjalan_avatars").select("id", { count: "exact", head: true }).eq("pid", pid).gte("created_at", since30).neq("status", "failed"),
      sb.from("jomjalan_avatars").select("id", { count: "exact", head: true }).gte("created_at", since1),
      sb.from("jomjalan_avatars").select("id", { count: "exact", head: true }).eq("pid", pid).in("status", ["queued", "running"]),
    ]);
    if ((running || 0) > 0) return json({ error: "running", detail: "Avatar sebelum ini masih diproses" }, 429, h);
    if ((mine || 0) >= monthly) return json({ error: "quota", detail: `Had ${monthly} avatar sebulan dicapai` }, 429, h);
    if ((all || 0) >= daily) return json({ error: "busy", detail: "Had harian sistem dicapai, cuba esok" }, 429, h);

    const ext = m[1] === "jpeg" ? "jpg" : m[1], path = `${pid}/${Date.now()}.${ext}`;
    const up = await sb.storage.from(SRC).upload(path, bytes, { contentType: `image/${m[1]}`, upsert: false });
    if (up.error) { console.error("upload", up.error); return json({ error: "store" }, 500, h); }
    const signed = await sb.storage.from(SRC).createSignedUrl(path, 3600);
    if (signed.error || !signed.data?.signedUrl) return json({ error: "sign" }, 500, h);

    const r = await tripo("/generation/image-to-model", { method: "POST", body: JSON.stringify({
      input: signed.data.signedUrl, model: Deno.env.get("TRIPO_MODEL") || "P1-20260311",
      face_limit: 4000, texture: true, pbr: false, texture_quality: "standard", enable_image_autofix: true,
    }) });
    const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch { /* */ }
    if (!r.ok || j?.code !== 0 || !j?.data?.task_id) {
      console.error("tripo create", r.status, t.slice(0, 400));
      return json({ error: "tripo", status: r.status, detail: String(j?.message || t).slice(0, 200) }, 502, h);
    }
    const { data: row, error } = await sb.from("jomjalan_avatars").insert({ pid, status: "running", task_id: j.data.task_id, photo_path: path }).select("id").single();
    if (error) return json({ error: "db" }, 500, h);
    return json({ id: row.id, status: "running", progress: 0 }, 200, h);
  }

  // ---- Semak status ----
  if (body.action === "status") {
    const { data: row } = await sb.from("jomjalan_avatars").select("*").eq("id", String(body.id || "")).eq("pid", pid).maybeSingle();
    if (!row) return json({ error: "notfound" }, 404, h);
    if (row.status === "done" || row.status === "failed") return json({ id: row.id, status: row.status, progress: row.progress, model_url: row.model_url, preview_url: row.preview_url, error: row.error }, 200, h);
    if (!key) return json({ error: "nokey" }, 503, h);
    const r = await tripo(`/tasks/${encodeURIComponent(row.task_id)}`);
    const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch { /* */ }
    const d = j?.data;
    if (!r.ok || !d) { console.error("tripo status", r.status, t.slice(0, 300)); return json({ id: row.id, status: "running", progress: row.progress }, 200, h); }
    if (d.status === "success" && d.output?.model_url) {
      const g = await fetch(d.output.model_url);
      if (!g.ok) return json({ id: row.id, status: "running", progress: 99 }, 200, h);
      const glb = new Uint8Array(await g.arrayBuffer());
      const mp = `models/${pid}/${row.id}.glb`;
      const up = await sb.storage.from(PUB).upload(mp, glb, { contentType: "model/gltf-binary", upsert: true });
      if (up.error) { console.error("glb upload", up.error); return json({ error: "store" }, 500, h); }
      let preview: string | null = null;
      if (d.output.rendered_image_url) {
        try { const p = await fetch(d.output.rendered_image_url); if (p.ok) { const pp = `previews/${pid}/${row.id}.png`;
          const u2 = await sb.storage.from(PUB).upload(pp, new Uint8Array(await p.arrayBuffer()), { contentType: p.headers.get("content-type") || "image/png", upsert: true });
          if (!u2.error) preview = sb.storage.from(PUB).getPublicUrl(pp).data.publicUrl; } } catch { /* pilihan */ }
      }
      const url = sb.storage.from(PUB).getPublicUrl(mp).data.publicUrl;
      await sb.from("jomjalan_avatars").update({ status: "done", progress: 100, model_url: url, preview_url: preview, credits: d.credits_consumed ?? null, updated_at: new Date().toISOString() }).eq("id", row.id);
      await sb.from("jomjalan_profiles").update({ car_glb: url, car_glb_rot: 0 }).eq("pid", pid);
      return json({ id: row.id, status: "done", progress: 100, model_url: url, preview_url: preview }, 200, h);
    }
    if (["failed", "cancelled", "banned", "expired", "unknown"].includes(d.status)) {
      const msg = String(d.error_msg || d.message || d.status).slice(0, 200);
      await sb.from("jomjalan_avatars").update({ status: "failed", error: msg, updated_at: new Date().toISOString() }).eq("id", row.id);
      return json({ id: row.id, status: "failed", error: msg }, 200, h);
    }
    const prog = Math.max(row.progress || 0, Math.min(98, +d.progress || 0));
    if (prog !== row.progress) await sb.from("jomjalan_avatars").update({ progress: prog, updated_at: new Date().toISOString() }).eq("id", row.id);
    return json({ id: row.id, status: "running", progress: prog }, 200, h);
  }

  // ---- Senarai avatar saya ----
  if (body.action === "list") {
    const { data } = await sb.from("jomjalan_avatars").select("id,status,progress,model_url,preview_url,error,created_at").eq("pid", pid).order("created_at", { ascending: false }).limit(10);
    return json({ items: data || [] }, 200, h);
  }
  return json({ error: "action" }, 400, h);
});
