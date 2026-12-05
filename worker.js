const BDG_API = "https://aponteplace.io";
const BDG_APP_ID = "app_bb2809c200cd692a";
const HOUR_MS = 60 * 60 * 1000;
const COMMENT_LIMIT = 500;
const NAME_LIMIT = 24;

let catalogSlugs = null;
let catalogAt = 0;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function boardJson(body, status = 200) {
  return json(body, status, { "Cache-Control": "no-store" });
}

async function handleBdgToken(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  if (request.method !== "POST") {
    return json({ error: "POST only" }, 405, corsHeaders());
  }
  const appId = env.BDG_APP_ID || BDG_APP_ID;
  const secret = env.BDG_SECRET || "";
  if (!appId || !secret) {
    return json({ error: "Two-player lobby is not configured on this site yet." }, 503, corsHeaders());
  }
  let display = "Player";
  try {
    const body = await request.json();
    if (body && typeof body.display_name === "string") {
      display = body.display_name.replace(/[^\w -]/g, "").trim().slice(0, 16) || "Player";
    }
  } catch {
    display = "Player";
  }
  const upstream = await fetch(`${BDG_API}/apps/${encodeURIComponent(appId)}/player-tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ display_name: display })
  });
  const text = await upstream.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ error: "BDG token service returned an unreadable response." }, 502, corsHeaders());
  }
  if (!upstream.ok) {
    return json({ error: payload.error || "Could not mint a player token." }, upstream.status, corsHeaders());
  }
  return json({
    token: payload.token,
    app_id: appId,
    display_name: display
  }, 200, corsHeaders());
}

function cleanName(value) {
  const name = String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_LIMIT);
  return name || "Player";
}

function cleanBody(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

async function clientKey(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`bronxarcade-feedback:${ip}`)
  );
  return [...new Uint8Array(digest)].slice(0, 8).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const PAGE_SLUGS = new Set(["xenophobe", "yars-revenge", "zaxxon", "indy-500", "air-sea-battle", "combat", "battlestar-galactica", "mattel-auto-race", "colossal-cave-adventure", "heavyweight-champ", "night-driver", "death-race", "amazing-maze", "280-zzzap", "breakout", "gun-fight", "dnd", "speed-race", "gran-trak-10", "tank", "mouse-in-the-maze", "tennis-for-two", "atlantis", "missile-command", "spacewar", "cathode-ray-tube", "bertie-the-brain", "oxo", "computer-space", "oregon-trail", "pong", "star-trek", "draughts", "michigan-pool", "dev", "building-your-gaming-factory", "working-with-the-factory", "building-and-planning-the-game-design-document"]);

async function knownSlug(request, env, slug) {
  if (!/^[a-z0-9-]+$/.test(slug)) return false;
  if (PAGE_SLUGS.has(slug)) return true;
  const now = Date.now();
  if (!catalogSlugs || now - catalogAt > 60_000) {
    const assetUrl = new URL(request.url);
    assetUrl.pathname = "/games.json";
    assetUrl.search = "";
    const response = await env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
    if (!response.ok) return false;
    const data = await response.json();
    const games = data && Array.isArray(data.games) ? data.games : [];
    catalogSlugs = new Set(
      games
        .filter((game) => game && game.status !== "hidden" && typeof game.slug === "string")
        .map((game) => game.slug)
    );
    catalogAt = now;
  }
  return catalogSlugs.has(slug);
}

async function allow(env, bucket, limit, now) {
  const row = await env.FEEDBACK.prepare(
    "SELECT count, window_start FROM rate_limits WHERE bucket = ?"
  ).bind(bucket).first();
  if (row && now - Number(row.window_start) < HOUR_MS && Number(row.count) >= limit) return false;
  if (!row) {
    await env.FEEDBACK.prepare(
      "INSERT INTO rate_limits (bucket, count, window_start) VALUES (?, 1, ?)"
    ).bind(bucket, now).run();
  } else if (now - Number(row.window_start) >= HOUR_MS) {
    await env.FEEDBACK.prepare(
      "UPDATE rate_limits SET count = 1, window_start = ? WHERE bucket = ?"
    ).bind(now, bucket).run();
  } else {
    await env.FEEDBACK.prepare(
      "UPDATE rate_limits SET count = count + 1 WHERE bucket = ?"
    ).bind(bucket).run();
  }
  return true;
}

async function boardFor(env, slug) {
  const likeRow = await env.FEEDBACK.prepare(
    "SELECT count FROM likes WHERE slug = ?"
  ).bind(slug).first();
  const comments = await env.FEEDBACK.prepare(
    "SELECT name, body, created_at FROM comments WHERE slug = ? ORDER BY created_at DESC LIMIT 40"
  ).bind(slug).all();
  return {
    likes: likeRow ? Number(likeRow.count) : 0,
    comments: (comments.results || []).map((row) => ({
      name: row.name,
      body: row.body,
      created_at: Number(row.created_at)
    }))
  };
}

function sameSite(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function handleFeedback(request, env, url) {
  const slug = url.searchParams.get("game") || "";
  if (!(await knownSlug(request, env, slug))) {
    return boardJson({ error: "That game isn't on the wall." }, 404);
  }
  try {
    if (url.pathname === "/api/feedback" && request.method === "GET") {
      return boardJson(await boardFor(env, slug));
    }
    if (request.method !== "POST" || !sameSite(request)) {
      return boardJson({ error: "Post it from the arcade." }, request.method === "POST" ? 403 : 405);
    }
    const now = Date.now();
    const who = await clientKey(request);
    if (url.pathname === "/api/feedback/like") {
      if (!(await allow(env, `like:${slug}:${who}`, 5, now))) {
        return boardJson({ error: "Slow down a minute and try again." }, 429);
      }
      const row = await env.FEEDBACK.prepare(
        "INSERT INTO likes (slug, count) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET count = count + 1 RETURNING count"
      ).bind(slug).first();
      return boardJson({ likes: row ? Number(row.count) : 1 });
    }
    if (url.pathname === "/api/feedback/comment") {
      let payload = {};
      try {
        payload = await request.json();
      } catch {
        payload = {};
      }
      const body = cleanBody(payload.body);
      if (!body) return boardJson({ error: "Write a note first." }, 400);
      if (body.length > COMMENT_LIMIT) return boardJson({ error: "Keep it under 500 characters." }, 400);
      if (!(await allow(env, `note:${who}`, 12, now))) {
        return boardJson({ error: "Slow down a minute and try again." }, 429);
      }
      if (!(await allow(env, `note:${slug}:${who}`, 5, now))) {
        return boardJson({ error: "Slow down a minute and try again." }, 429);
      }
      await env.FEEDBACK.prepare(
        "INSERT INTO comments (slug, name, body, created_at) VALUES (?, ?, ?, ?)"
      ).bind(slug, cleanName(payload.name), body, now).run();
      return boardJson(await boardFor(env, slug));
    }
    return boardJson({ error: "That method isn't open." }, 405);
  } catch {
    return boardJson({ error: "The board didn't load." }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/bdg-token") {
      return handleBdgToken(request, env);
    }
    if (
      url.pathname === "/api/feedback" ||
      url.pathname === "/api/feedback/like" ||
      url.pathname === "/api/feedback/comment"
    ) {
      return handleFeedback(request, env, url);
    }
    const packed = url.pathname.match(/^\/games\/([a-z0-9-]+)\/index\.(wasm|pck)$/);
    if (!packed || (request.method !== "GET" && request.method !== "HEAD")) {
      return env.ASSETS.fetch(request);
    }
    const slug = packed[1];
    const ext = packed[2];
    if (ext === "pck" && slug !== "turf-block-war") {
      return env.ASSETS.fetch(request);
    }
    const key = `${slug}/index.${ext}`;
    const object = request.method === "HEAD" ? await env.GAME_WASM.head(key) : await env.GAME_WASM.get(key);
    if (!object) {
      return new Response("Game build is missing.", { status: 404 });
    }
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("Content-Type", ext === "wasm" ? "application/wasm" : "application/octet-stream");
    headers.set("Cache-Control", "public, max-age=3600");
    if (object.httpEtag) headers.set("ETag", object.httpEtag);
    return new Response(request.method === "HEAD" ? null : object.body, { headers });
  }
};
