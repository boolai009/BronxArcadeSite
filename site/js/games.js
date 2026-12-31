import { collectTags, filterGames, isPlayable, normalize, parseCatalog, siteHref } from "./filter.js";

const grid = document.querySelector("#grid");
const count = document.querySelector("#count");
const empty = document.querySelector("#empty");
const tagsEl = document.querySelector("#tags");
const search = document.querySelector("#search");
const clearBtn = document.querySelector("#clear");

let games = [];
let activeTag = "";

function readUrl() {
  const params = new URLSearchParams(location.search);
  return {
    query: params.get("q") ?? "",
    tag: normalize(params.get("tag") ?? ""),
  };
}

function writeUrl(query, tag) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (tag) params.set("tag", tag);
  const next = params.toString();
  const url = next ? `${location.pathname}?${next}` : location.pathname;
  history.replaceState(null, "", url);
}

async function exportReady(slug) {
  try {
    const res = await fetch(`/games/${slug}/index.html`, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

function safeCover(path) {
  return typeof path === "string" && /^assets\/covers\/[a-z0-9-]+\.(jpg|png|webp)$/.test(path)
    ? `/${path}`
    : "";
}

function accentOf(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#ff3d8a";
}

function tilt(slug) {
  let hash = 0;
  for (const char of slug) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return ((hash % 21) - 10) / 10;
}

function playersLabel(value) {
  if (value == null || value === "") return "";
  const text = String(value);
  return text === "1" ? "1 player" : `${text} players`;
}

function card(game) {
  const article = document.createElement("article");
  article.className = "card";
  article.style.setProperty("--tilt", `${tilt(game.slug)}deg`);
  article.style.setProperty("--accent", accentOf(game.accent));

  const media = document.createElement("div");
  media.className = "card-media";
  const cover = safeCover(game.cover);
  if (cover) {
    const img = document.createElement("img");
    img.src = cover;
    img.alt = "";
    img.width = 1248;
    img.height = 832;
    media.append(img);
  }
  const playtest = game.status === "playtest";
  const demo = playtest && game.label === "demo";
  const stamp = document.createElement("span");
  stamp.className = playtest ? "stamp playtest" : game.playable ? "stamp live" : "stamp";
  stamp.textContent = demo ? "DEMO" : playtest ? "PLAYTEST" : game.playable ? "LIVE" : "SOON";
  media.append(stamp);

  const body = document.createElement("div");
  body.className = "card-body";

  const heading = document.createElement("h3");
  const link = document.createElement("a");
  const site = siteHref(game);
  link.href = site || (game.status === "coming-soon"
    ? `/upcoming/${encodeURIComponent(game.slug)}`
    : `/play?game=${encodeURIComponent(game.slug)}`);
  link.textContent = game.title;
  const state = document.createElement("span");
  state.className = "vh";
  state.textContent = demo ? ", demo" : playtest ? ", playtest" : game.playable ? ", playable" : ", coming soon";
  link.append(state);
  heading.append(link);

  const tagline = document.createElement("p");
  tagline.className = "tagline";
  tagline.textContent = game.tagline ?? "";

  const desc = document.createElement("p");
  desc.className = "desc";
  desc.textContent = game.description ?? "";

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = [game.engine, playersLabel(game.players)].filter(Boolean).join(" · ");

  const tagRow = document.createElement("ul");
  tagRow.className = "card-tags";
  for (const tag of game.tags ?? []) {
    const item = document.createElement("li");
    item.textContent = tag;
    tagRow.append(item);
  }

  const action = document.createElement("span");
  action.className = playtest || game.playable || site ? "play" : "play soon";
  action.textContent = demo ? "Demo" : playtest ? "Playtest" : game.playable ? "Play" : site ? "Visit" : "Details";

  body.append(heading, tagline, action, desc, meta, tagRow);
  article.append(media, body);
  return article;
}

function renderTags() {
  tagsEl.replaceChildren();
  const all = document.createElement("button");
  all.type = "button";
  all.dataset.tag = "";
  all.textContent = "All";
  tagsEl.append(all);
  for (const tag of collectTags(games)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tag = tag.key;
    button.textContent = tag.label;
    tagsEl.append(button);
  }
}

function render() {
  const query = search.value;
  const shown = filterGames(games, { query, tag: activeTag });
  writeUrl(query.trim(), activeTag);
  clearBtn.hidden = query.length === 0;
  grid.classList.toggle("solo", shown.length === 1);
  grid.replaceChildren(...shown.map(card));
  empty.hidden = shown.length !== 0;

  const noun = shown.length === 1 ? "game" : "games";
  const bits = [`${shown.length} ${noun}`];
  if (activeTag) bits.push(`tagged ${activeTag}`);
  if (query.trim()) bits.push(`for “${query.trim()}”`);
  count.textContent = bits.join(" ");

  for (const button of tagsEl.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.tag === activeTag ? "true" : "false");
  }
}

tagsEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-tag]");
  if (!button) return;
  activeTag = button.dataset.tag;
  render();
});

search.addEventListener("input", () => render());

clearBtn.addEventListener("click", () => {
  search.value = "";
  render();
  search.focus();
});

window.addEventListener("keydown", (event) => {
  const typing = document.activeElement === search || document.activeElement?.isContentEditable;
  if (event.key === "/" && !typing) {
    event.preventDefault();
    search.focus();
    search.select();
  }
  if (event.key === "Escape" && document.activeElement === search && search.value) {
    search.value = "";
    render();
  }
});

async function main() {
  const response = await fetch("/games.json");
  if (!response.ok) throw new Error(`catalog ${response.status}`);
  const list = parseCatalog(await response.json());
  const ready = await Promise.all(list.map((game) => exportReady(game.slug)));
  games = list.map((game, index) => ({ ...game, playable: isPlayable(game, ready[index]) }));

  const initial = readUrl();
  search.value = initial.query;
  activeTag = initial.tag;
  renderTags();
  render();
}

main().catch(() => {
  count.textContent = "The wall didn't load. Refresh and try again.";
  document.querySelector(".lineup")?.classList.add("is-quiet");
});
