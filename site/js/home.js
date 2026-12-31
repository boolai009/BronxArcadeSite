import { isPlayable, notesHref, parseCatalog, siteHref } from "./filter.js";

const preview = document.querySelector("#preview");
const moreCard = document.querySelector("#more");
const newsList = document.querySelector("#news-list");
const playtests = document.querySelector("#playtests");
const playtestList = document.querySelector("#playtest-home-list");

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

function safeHref(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "";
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
  const stamp = document.createElement("span");
  stamp.className = playtest ? "stamp playtest" : game.playable ? "stamp live" : "stamp";
  stamp.textContent = playtest ? "PLAYTEST" : game.playable ? "LIVE" : "SOON";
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
  heading.append(link);
  const tagline = document.createElement("p");
  tagline.className = "tagline";
  tagline.textContent = game.tagline ?? "";
  const action = document.createElement("span");
  action.className = playtest || game.playable || site ? "play" : "play soon";
  action.textContent = playtest ? "Playtest" : game.playable ? "Play" : site ? "Visit" : "Details";
  body.append(heading, tagline, action);
  article.append(media, body);
  return article;
}

function playtestCard(game) {
  const article = document.createElement("article");
  article.className = "card playtest-card";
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
  const demo = game.label === "demo";
  const stamp = document.createElement("span");
  stamp.className = "stamp playtest";
  stamp.textContent = demo ? "DEMO" : "PLAYTEST";
  media.append(stamp);

  const body = document.createElement("div");
  body.className = "card-body";
  const heading = document.createElement("h3");
  heading.textContent = game.title;
  const tagline = document.createElement("p");
  tagline.className = "tagline";
  tagline.textContent = game.tagline ?? "";
  const actions = document.createElement("div");
  actions.className = "card-actions";
  const play = document.createElement("a");
  play.className = "play";
  play.href = `/play?game=${encodeURIComponent(game.slug)}`;
  play.textContent = demo ? "DEMO" : "Playtest";
  actions.append(play);
  const notes = notesHref(game);
  if (notes) {
    const page = document.createElement("a");
    page.className = "notes-link";
    page.href = notes;
    page.textContent = "Notes";
    actions.append(page);
  }
  body.append(heading, tagline, actions);
  article.append(media, body);
  return article;
}

function newsItem(item) {
  const href = safeHref(item && item.href);
  const title = item && typeof item.title === "string" ? item.title.trim() : "";
  const line = item && typeof item.line === "string" ? item.line.trim() : "";
  if (!href || !title) return null;
  const li = document.createElement("li");
  const link = document.createElement("a");
  link.href = href;
  const strong = document.createElement("strong");
  strong.textContent = title;
  link.append(strong);
  if (line) {
    const note = document.createElement("span");
    note.textContent = line;
    link.append(note);
  }
  li.append(link);
  return li;
}

async function main() {
  const response = await fetch("/games.json");
  if (!response.ok) throw new Error(`catalog ${response.status}`);
  const data = await response.json();
  const list = parseCatalog(data);
  const slugs = Array.isArray(data.home && data.home.preview) ? data.home.preview.slice(0, 5) : [];
  const picked = slugs
    .map((slug) => list.find((game) => game.slug === slug))
    .filter(Boolean);
  const ready = await Promise.all(picked.map((game) => exportReady(game.slug)));
  const cards = picked.map((game, index) => card({ ...game, playable: isPlayable(game, ready[index]) }));
  for (const node of cards) moreCard.before(node);

  const previewSlugs = new Set(slugs);
  const open = list.filter((game) => game.status === "playtest" && !(game.wall === true && previewSlugs.has(game.slug)));
  if (open.length && playtests && playtestList) {
    playtestList.replaceChildren(...open.map(playtestCard));
    playtests.hidden = false;
  }

  const news = Array.isArray(data.home && data.home.news) ? data.home.news : [];
  const items = news.map(newsItem).filter(Boolean);
  if (items.length) newsList.replaceChildren(...items);
}

main().catch(() => {
  preview?.classList.add("is-quiet");
});
