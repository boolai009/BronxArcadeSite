const list = document.querySelector("#upcoming-list");
const empty = document.querySelector("#upcoming-empty");

function validSlug(value) {
  return typeof value === "string" && /^[a-z0-9-]+$/.test(value);
}

function cleanTitle(value) {
  return typeof value === "string" ? value.trim() : "";
}

function accentOf(value, fallback) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function lineOf(game, fallback) {
  const raw = game.line || game.tagline || game.description || fallback || "";
  return typeof raw === "string" ? raw.trim() : "";
}

async function readJson(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return { games: [] };
    return await response.json();
  } catch {
    return { games: [] };
  }
}

function listedGames(catalog, notebook) {
  const bySlug = new Map();
  const catalogGames = catalog && Array.isArray(catalog.games) ? catalog.games : [];
  for (const game of catalogGames) {
    if (!game || game.status !== "coming-soon" || !validSlug(game.slug)) continue;
    const title = cleanTitle(game.title);
    if (!title) continue;
    bySlug.set(game.slug, {
      slug: game.slug,
      title,
      line: lineOf(game),
      accent: accentOf(game.accent, "#ff3d8a")
    });
  }
  const extras = notebook && Array.isArray(notebook.games) ? notebook.games : [];
  for (const game of extras) {
    if (!game || !validSlug(game.slug)) continue;
    const title = cleanTitle(game.title);
    if (!title) continue;
    const prev = bySlug.get(game.slug);
    bySlug.set(game.slug, {
      slug: game.slug,
      title,
      line: lineOf(game, prev && prev.line),
      accent: accentOf(game.accent, (prev && prev.accent) || "#ff3d8a")
    });
  }
  return [...bySlug.values()];
}

function card(game) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.className = "retro-card";
  link.href = `/upcoming/${game.slug}`;
  link.style.setProperty("--accent", game.accent);
  const body = document.createElement("span");
  body.className = "retro-body";
  const kicker = document.createElement("span");
  kicker.className = "retro-kicker";
  kicker.textContent = "Not on the wall";
  const title = document.createElement("span");
  title.className = "retro-title";
  title.textContent = game.title;
  body.append(kicker, title);
  if (game.line) {
    const line = document.createElement("span");
    line.className = "retro-line";
    line.textContent = game.line;
    body.append(line);
  }
  link.append(body);
  item.append(link);
  return item;
}

if (list && empty) {
  const [catalog, notebook] = await Promise.all([
    readJson("/games.json"),
    readJson("/upcoming.json")
  ]);
  const games = listedGames(catalog, notebook);
  if (games.length) {
    const noun = games.length === 1 ? "One game is waiting" : `${games.length} games are waiting`;
    empty.textContent = `${noun}, and each one opens onto its own page.`;
    list.replaceChildren(...games.map(card));
  }
}
