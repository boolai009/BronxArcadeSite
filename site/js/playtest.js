import { notesHref } from "./filter.js";

const list = document.querySelector("#playtest-list");
const empty = document.querySelector("#playtest-empty");

function validSlug(value) {
  return typeof value === "string" && /^[a-z0-9-]+$/.test(value);
}

function accentOf(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#ff3d8a";
}

function coverOf(path) {
  return typeof path === "string" && /^assets\/covers\/[a-z0-9-]+\.(jpg|png|webp)$/.test(path)
    ? `/${path}`
    : "";
}

function devPages(game) {
  const pages = Array.isArray(game.dev) ? game.dev : [];
  return pages.flatMap((page) => {
    const title = page && typeof page.title === "string" ? page.title.trim() : "";
    const href = page && typeof page.href === "string" ? page.href : "";
    if (!title || !/^\/dev(?:\/[a-z0-9-]+)?$/.test(href)) return [];
    return [{ title, href }];
  });
}

function card(game) {
  const item = document.createElement("li");
  const panel = document.createElement("article");
  panel.className = "retro-card";
  panel.style.setProperty("--accent", accentOf(game.accent));

  const cover = coverOf(game.cover);
  if (cover) {
    const media = document.createElement("span");
    media.className = "retro-media";
    const img = document.createElement("img");
    img.src = cover;
    img.alt = "";
    img.width = 1248;
    img.height = 832;
    media.append(img);
    panel.append(media);
  }

  const body = document.createElement("span");
  body.className = "retro-body";
  const kicker = document.createElement("span");
  kicker.className = "retro-kicker";
  kicker.textContent = "In development";
  const title = document.createElement("span");
  title.className = "retro-title";
  title.textContent = game.title;
  body.append(kicker, title);
  if (game.tagline) {
    const line = document.createElement("span");
    line.className = "retro-line";
    line.textContent = game.tagline;
    body.append(line);
  }
  if (game.slug === "spill-the-tea") {
    const phone = document.createElement("span");
    phone.className = "retro-line";
    const link = document.createElement("a");
    link.href = "https://play.google.com/apps/internaltest/4700299871362071715";
    link.textContent = "this link";
    phone.append("Want to play on your phone? Go to ", link, ".");
    body.append(phone);
  }

  const actions = document.createElement("span");
  actions.className = "playtest-actions";
  const play = document.createElement("a");
  play.className = "play";
  play.href = `/play?game=${encodeURIComponent(game.slug)}`;
  play.textContent = game.label === "demo" ? "DEMO" : "Playtest";
  actions.append(play);
  const notes = notesHref(game);
  if (notes) {
    const page = document.createElement("a");
    page.href = notes;
    page.textContent = "Notes";
    actions.append(page);
  }
  for (const page of devPages(game)) {
    const notes = document.createElement("a");
    notes.href = page.href;
    notes.textContent = page.title;
    actions.append(notes);
  }
  body.append(actions);
  panel.append(body);
  item.append(panel);
  return item;
}

if (list && empty) {
  try {
    const response = await fetch("/games.json");
    const data = response.ok ? await response.json() : { games: [] };
    const games = (Array.isArray(data.games) ? data.games : []).filter((game) => {
      return game && game.status === "playtest" && validSlug(game.slug) && typeof game.title === "string" && game.title.trim();
    });
    if (games.length) {
      const noun = games.length === 1 ? "One build is open" : `${games.length} builds are open`;
      empty.textContent = `${noun}.`;
      list.replaceChildren(...games.map(card));
    }
  } catch {
    empty.textContent = "The playtest list didn't load. Refresh and try again.";
  }
}
