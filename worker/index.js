const BDG_API = "https://aponteplace.io";
const BDG_APP_ID = "app_bb2809c200cd692a";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

// The play page embeds each game in an iframe. DENY makes Chrome show
// "bronxarcade.com refused to connect" inside that frame.
function allowSameOriginFrame(response) {
  const headers = new Headers(response.headers);
  headers.delete("X-Frame-Options");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

// Mints a short-lived player token. BDG_SECRET stays in the worker env.
async function handleBdgToken(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  if (request.method !== "POST") {
    return json({ error: "POST only" }, 405);
  }
  const appId = env.BDG_APP_ID || BDG_APP_ID;
  const secret = env.BDG_SECRET || "";
  if (!appId || !secret) {
    return json({ error: "Two-player lobby is not configured on this site yet." }, 503);
  }
  let display = "Player";
  try {
    const body = await request.json();
    if (body && typeof body.display_name === "string") {
      display = body.display_name.replace(/[^\w -]/g, "").trim().slice(0, 16) || "Player";
    }
  } catch (_err) {
    display = "Player";
  }
  const upstream = await fetch(`${BDG_API}/apps/${encodeURIComponent(appId)}/player-tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ display_name: display }),
  });
  const text = await upstream.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch (_err) {
    return json({ error: "BDG token service returned an unreadable response." }, 502);
  }
  if (!upstream.ok) {
    return json({ error: payload.error || "Could not mint a player token." }, upstream.status);
  }
  return json({
    token: payload.token,
    app_id: appId,
    display_name: display,
  }, 200);
}

function fromArcade(request, url) {
  return request.headers.get("Origin") === url.origin;
}

function visitPath(value) {
  if (typeof value !== "string") return "";
  let raw = value.split("#")[0];
  let game = "";
  const queryAt = raw.indexOf("?");
  if (queryAt !== -1) {
    game = new URLSearchParams(raw.slice(queryAt + 1)).get("game") || "";
    raw = raw.slice(0, queryAt);
  }
  let path = raw.replace(/\/+/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  path = path.toLowerCase();
  if (path.endsWith(".html")) path = path.slice(0, -5);
  if (path === "/index" || path === "") path = "/";
  if (!path.startsWith("/") || path.length > 200 || path.includes("..") || path.includes("\\")) return "";
  // One /play screen loads every game. Count the game, not the shared screen.
  game = game.trim().toLowerCase();
  if (path === "/play" && /^[a-z0-9-]{1,80}$/.test(game)) path = `/play/${game}`;
  return path;
}

let boardSlugs;

async function loadBoardSlugs(request, env) {
  if (boardSlugs) return boardSlugs;
  const response = await env.ASSETS.fetch(new Request(new URL("/board-slugs.json", request.url)));
  const list = response.ok ? await response.json() : [];
  boardSlugs = new Set(Array.isArray(list) ? list.filter((item) => typeof item === "string") : []);
  return boardSlugs;
}

async function visitCounts(env, path) {
  const pageRow = await env.FEEDBACK.prepare("SELECT count FROM visits WHERE path = ?").bind(path).first();
  const siteRow = await env.FEEDBACK.prepare("SELECT count FROM visits WHERE path = ?").bind("__site__").first();
  return {
    page: Number(pageRow?.count) || 0,
    site: Number(siteRow?.count) || 0,
  };
}

async function bumpVisit(env, path) {
  await env.FEEDBACK.prepare(
    "INSERT INTO visits (path, count) VALUES (?, 1) ON CONFLICT(path) DO UPDATE SET count = count + 1"
  ).bind(path).run();
}

// The house connection and known crawlers still load the page. They do not
// move the counter. The client cannot see its own public address.
function quietVisitor(request, env) {
  const quiet = String(env.QUIET_IPS || "").split(",").map((item) => item.trim()).filter(Boolean);
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (ip && quiet.includes(ip)) return true;
  const ua = request.headers.get("User-Agent") || "";
  return /bot|crawler|spider|slurp|facebookexternalhit|semrush|ahrefs|petalbot|bytespider|headless|curl\/|wget|python-requests/i.test(ua);
}

async function handleVisits(request, env, url) {
  if (!env.FEEDBACK) return json({ error: "The counter is quiet." }, 503);
  if (request.method === "GET") {
    const path = visitPath(url.searchParams.get("path") || "");
    if (!path) return json({ error: "That page has no counter." }, 400);
    return json(await visitCounts(env, path), 200);
  }
  if (request.method !== "POST") return json({ error: "That page has no counter." }, 400);
  if (!fromArcade(request, url)) return json({ error: "Count it from the arcade." }, 403);
  let body = {};
  try {
    body = await request.json();
  } catch (_err) {
    return json({ error: "That page has no counter." }, 400);
  }
  const path = visitPath(body && body.path);
  if (!path) return json({ error: "That page has no counter." }, 400);
  if (!quietVisitor(request, env)) {
    if (body.page === true) await bumpVisit(env, path);
    if (body.site === true) await bumpVisit(env, "__site__");
  }
  return json(await visitCounts(env, path), 200);
}

async function boardPayload(env, slug) {
  const likeRow = await env.FEEDBACK.prepare("SELECT count FROM likes WHERE slug = ?").bind(slug).first();
  const comments = await env.FEEDBACK.prepare(
    "SELECT name, body, created_at FROM comments WHERE slug = ? ORDER BY created_at ASC, id ASC LIMIT 100"
  ).bind(slug).all();
  return {
    likes: Number(likeRow?.count) || 0,
    comments: comments.results || [],
  };
}

async function handleFeedback(request, env, url) {
  if (!env.FEEDBACK) return json({ error: "The board didn't load." }, 503);
  const slug = url.searchParams.get("game") || "";
  const slugs = await loadBoardSlugs(request, env);
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !slugs.has(slug)) {
    return json({ error: "That game isn't on the wall." }, 404);
  }
  if (url.pathname === "/api/feedback" && request.method === "GET") {
    return json(await boardPayload(env, slug), 200);
  }
  if (request.method !== "POST") return json({ error: "That game isn't on the wall." }, 404);
  if (!fromArcade(request, url)) return json({ error: "Post it from the arcade." }, 403);

  if (url.pathname === "/api/feedback/like") {
    await env.FEEDBACK.prepare(
      "INSERT INTO likes (slug, count) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET count = count + 1"
    ).bind(slug).run();
    const row = await env.FEEDBACK.prepare("SELECT count FROM likes WHERE slug = ?").bind(slug).first();
    return json({ likes: Number(row?.count) || 0 }, 200);
  }

  let body = {};
  try {
    body = await request.json();
  } catch (_err) {
    return json({ error: "Write a note first." }, 400);
  }
  const note = body && typeof body.body === "string" ? body.body.trim().slice(0, 500) : "";
  if (!note) return json({ error: "Write a note first." }, 400);
  const name = body && typeof body.name === "string" && body.name.trim()
    ? body.name.trim().slice(0, 24)
    : "Player";
  await env.FEEDBACK.prepare(
    "INSERT INTO comments (slug, name, body, created_at) VALUES (?, ?, ?, ?)"
  ).bind(slug, name, note, Date.now()).run();
  return json(await boardPayload(env, slug), 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.bronxarcade.com") {
      url.hostname = "bronxarcade.com";
      return Response.redirect(url, 301);
    }
    // The demo lives at /iron-requiem/. There is no build under /games/.
    if (url.pathname === "/games/iron-requiem" || url.pathname === "/games/iron-requiem/" || url.pathname === "/games/iron-requiem/index.html") {
      return Response.redirect(new URL("/iron-requiem/", url), 301);
    }
    // Search Console fetches this exact name. auto-trailing-slash would
    // 307 /file.html to /file, and that redirect fails the check.
    if (url.pathname === "/googlef574d6c23ac2dbc9.html" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(
        request.method === "HEAD" ? null : "google-site-verification: googlef574d6c23ac2dbc9.html",
        {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    }
    // A folder index.html is served at /name/. The bare path 404s.
    if (url.pathname === "/iron-requiem" || url.pathname === "/spill-the-tea") {
      return Response.redirect(new URL(`${url.pathname}/`, url), 307);
    }
    if (url.pathname === "/api/bdg-token") {
      return handleBdgToken(request, env);
    }
    if (url.pathname === "/api/visits") {
      return handleVisits(request, env, url);
    }
    if (url.pathname === "/api/feedback" || url.pathname === "/api/feedback/like" || url.pathname === "/api/feedback/comment") {
      return handleFeedback(request, env, url);
    }
    const packed = url.pathname.match(/^\/games\/([a-z0-9-]+)\/index\.(wasm|pck)$/);
    if (!packed || (request.method !== "GET" && request.method !== "HEAD")) {
      return allowSameOriginFrame(await env.ASSETS.fetch(request));
    }
    const slug = packed[1];
    const ext = packed[2];
    // Packs over the 25 MiB static-asset limit come from R2. Turf Block War's
    // card art and the Jackpot Jamboree playtest pack are the ones that do.
    if (ext === "pck" && slug !== "turf-block-war" && slug !== "chrono-spire-jackpot-jamboree") {
      return allowSameOriginFrame(await env.ASSETS.fetch(request));
    }

    const key = `${slug}/index.${ext}`;
    const object = request.method === "HEAD"
      ? await env.GAME_WASM.head(key)
      : await env.GAME_WASM.get(key);
    if (!object) {
      return new Response("Game build is missing.", { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("Content-Type", ext === "wasm" ? "application/wasm" : "application/octet-stream");
    headers.set("Cache-Control", "public, max-age=3600");
    if (object.httpEtag) headers.set("ETag", object.httpEtag);
    return new Response(request.method === "HEAD" ? null : object.body, { headers });
  },
};
