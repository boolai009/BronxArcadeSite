import { mountAds } from "./ads.js";
import { isPlayable, notesHref, parseCatalog } from "./filter.js";
import { startMonetization } from "./monetization.js";

const params = new URLSearchParams(location.search);
const slug = params.get("game") ?? "";
const titleEl = document.querySelector("#title");
const stage = document.querySelector("#stage");
const fullBtn = document.querySelector("#full");

function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function syncFullButton() {
  const on = fullscreenElement() != null;
  fullBtn.textContent = on ? "Window" : "Full screen";
  fullBtn.setAttribute("aria-pressed", on ? "true" : "false");
  document.querySelector(".screen")?.classList.toggle("is-fullscreen", on);
}

let fullPaint = 0;
function scheduleFullButton() {
  const paint = ++fullPaint;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (paint !== fullPaint) return;
      syncFullButton();
    });
  });
}

function requestFullscreen(target) {
  const req = target.requestFullscreen || target.webkitRequestFullscreen;
  if (!req) return Promise.reject(new Error("fullscreen"));
  return Promise.resolve(req.call(target));
}

function exitFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (!exit) return Promise.resolve();
  return Promise.resolve(exit.call(document));
}

function safeCover(path) {
  return typeof path === "string" && /^assets\/covers\/[a-z0-9-]+\.(jpg|png|webp)$/.test(path)
    ? path
    : "";
}

function promoUrl(value) {
  if (typeof value !== "string" || !value) return "";
  let url;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (url.protocol !== "https:") return "";
  const host = url.hostname.replace(/^www\./, "");
  if (host !== "youtu.be" && host !== "youtube.com" && host !== "youtube-nocookie.com") return "";
  return url.href;
}

function youtubeId(value) {
  const href = promoUrl(value);
  if (!href) return "";
  const url = new URL(href);
  const host = url.hostname.replace(/^www\./, "");
  let id = "";
  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  else if (url.pathname === "/watch") id = url.searchParams.get("v") || "";
  else {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "embed" || parts[0] === "shorts") id = parts[1] || "";
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
}

function mountStory(game) {
  const sections = Array.isArray(game.story) ? game.story : [];
  if (!sections.length) return;
  const wrap = document.querySelector(".page-play .wrap");
  if (!wrap || wrap.querySelector(".play-story")) return;
  const storyAccents = {
    "#c6ff4a": "accent-lime",
    "#ff3d8a": "accent-pink",
    "#2de2e6": "accent-cyan",
    "#ffe14a": "accent-yellow",
    "#3ec5ff": "accent-sky"
  };
  const accentName = storyAccents[String(game.accent || "").toLowerCase()] || "accent-lime";
  const article = document.createElement("article");
  article.className = `paper ${accentName} play-story`;
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = typeof game.eyebrow === "string" && game.eyebrow ? game.eyebrow : "One tower";
  article.append(eyebrow);
  if (game.tagline) addText(article, "lead", game.tagline);
  const promo = promoUrl(game.promo);
  if (promo) {
    const line = document.createElement("p");
    line.className = "promo";
    const link = document.createElement("a");
    link.href = promo;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Watch the promo";
    line.append(link);
    article.append(line);
    const id = youtubeId(promo);
    if (id) {
      const frame = document.createElement("div");
      frame.className = "promo-frame";
      const player = document.createElement("iframe");
      player.src = `https://www.youtube-nocookie.com/embed/${id}`;
      player.title = `${game.title} promo`;
      player.loading = "lazy";
      player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      player.allowFullscreen = true;
      player.referrerPolicy = "strict-origin-when-cross-origin";
      frame.append(player);
      article.append(frame);
    }
  }
  for (const section of sections) {
    if (!section || typeof section !== "object") continue;
    if (typeof section.heading === "string" && section.heading) {
      const heading = document.createElement("h2");
      heading.textContent = section.heading;
      article.append(heading);
    }
    const paragraphs = Array.isArray(section.paragraphs) ? section.paragraphs : [];
    for (const text of paragraphs) addText(article, "", text);
  }
  if (typeof game.controls === "string" && game.controls) {
    const heading = document.createElement("h2");
    heading.textContent = "Controls";
    article.append(heading);
    addText(article, "", game.controls);
  }
  wrap.prepend(article);
}

function storageGet(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private browsing can block storage. The board still works. */
  }
}

function likeLabel(count) {
  const likes = Number(count) || 0;
  return likes === 1 ? "1 like" : `${likes} likes`;
}

function formatWhen(ms) {
  const when = new Date(ms);
  if (Number.isNaN(when.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(when);
}

function mountFeedback(game) {
  const wrap = document.querySelector(".page-play .wrap");
  if (!wrap || wrap.querySelector(".play-feedback")) return;

  const section = document.createElement("section");
  section.className = "paper accent-yellow play-feedback";
  section.setAttribute("aria-labelledby", "feedback-title");

  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "The board";
  const title = document.createElement("h2");
  title.id = "feedback-title";
  title.textContent = "Like it, or leave a note";

  const likeRow = document.createElement("div");
  likeRow.className = "like-row";
  const likeBtn = document.createElement("button");
  likeBtn.type = "button";
  likeBtn.className = "like";
  const count = document.createElement("p");
  count.className = "like-count";
  count.textContent = "…";
  likeRow.append(likeBtn, count);

  const form = document.createElement("form");
  form.className = "note-form";
  const name = document.createElement("input");
  name.name = "name";
  name.maxLength = 24;
  name.autocomplete = "nickname";
  name.placeholder = "Name";
  name.setAttribute("aria-label", "Name");
  name.value = storageGet("bronxarcade:note-name");
  const body = document.createElement("textarea");
  body.name = "body";
  body.required = true;
  body.maxLength = 500;
  body.rows = 3;
  body.placeholder = "How did the run go?";
  body.setAttribute("aria-label", "Comment");
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Post";
  const status = document.createElement("p");
  status.className = "feedback-status";
  status.setAttribute("role", "status");
  form.append(name, body, submit, status);

  const list = document.createElement("ol");
  list.className = "notes";
  section.append(eyebrow, title, likeRow, form, list);
  wrap.append(section);

  const likeKey = `bronxarcade:like:${game.slug}`;

  function setLiked(on) {
    likeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    likeBtn.textContent = on ? "Liked" : "Like";
  }
  setLiked(storageGet(likeKey) === "1");

  function paint(data) {
    count.textContent = likeLabel(data.likes);
    list.replaceChildren();
    const comments = Array.isArray(data.comments) ? data.comments : [];
    if (!comments.length) {
      const empty = document.createElement("li");
      empty.className = "empty-note";
      empty.textContent = "No notes yet.";
      list.append(empty);
      return;
    }
    for (const comment of comments) {
      const item = document.createElement("li");
      const who = document.createElement("p");
      who.className = "who";
      const stamp = document.createElement("time");
      if (comment.created_at) stamp.dateTime = new Date(comment.created_at).toISOString();
      stamp.textContent = formatWhen(comment.created_at);
      who.append(comment.name || "Player");
      if (stamp.textContent) who.append(" · ", stamp);
      const text = document.createElement("p");
      text.textContent = comment.body || "";
      item.append(who, text);
      list.append(item);
    }
  }

  async function load() {
    const res = await fetch(`/api/feedback?game=${encodeURIComponent(game.slug)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "The board didn't load.");
    paint(data);
  }

  likeBtn.addEventListener("click", async () => {
    if (storageGet(likeKey) === "1") return;
    likeBtn.disabled = true;
    status.textContent = "";
    try {
      const res = await fetch(`/api/feedback/like?game=${encodeURIComponent(game.slug)}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The like didn't land.");
      storageSet(likeKey, "1");
      setLiked(true);
      count.textContent = likeLabel(data.likes);
    } catch (err) {
      status.textContent = err.message || "The like didn't land.";
    } finally {
      likeBtn.disabled = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    submit.disabled = true;
    try {
      const res = await fetch(`/api/feedback/comment?game=${encodeURIComponent(game.slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.value, body: body.value })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The note didn't post.");
      if (name.value.trim()) storageSet("bronxarcade:note-name", name.value.trim().slice(0, 24));
      body.value = "";
      paint(data);
      status.textContent = "Posted.";
    } catch (err) {
      status.textContent = err.message || "The note didn't post.";
    } finally {
      submit.disabled = false;
    }
  });

  load().catch((err) => {
    count.textContent = "Likes didn't load.";
    status.textContent = err.message || "The board didn't load.";
  });
}

function mountNotesLink(game) {
  const href = notesHref(game);
  if (!href || document.querySelector("#game-notes")) return;
  const link = document.createElement("a");
  link.id = "game-notes";
  link.className = "back";
  link.href = href;
  link.textContent = "Notes";
  fullBtn.before(link);
}

function mountPlaytestDisclaimer(game) {
  if (game.status !== "playtest" || document.querySelector(".playtest-disclaimer")) return;
  const note = document.createElement("p");
  note.className = "playtest-disclaimer";
  if (game.label === "demo") {
    note.textContent = "Free demo: Stone, Copper and Bronze Ages, 24 waves, then Endless.";
  } else {
    const lead = document.createElement("strong");
    lead.textContent = "Playtest only.";
    note.append(
      lead,
      " This build is ready to try, and it is not the finished game. Anything about it can change or be taken down later, including the rules, the art, the sound, the story, scores, saves, and the playtest itself. A save from this build may not open in a later one."
    );
  }
  stage.before(note);
  mountPhonePlaytest(game);
}

function mountPhonePlaytest(game) {
  if (game.slug !== "spill-the-tea") return;
  const note = document.createElement("p");
  note.className = "playtest-disclaimer";
  const link = document.createElement("a");
  link.href = "https://play.google.com/apps/internaltest/4700299871362071715";
  link.textContent = "this link";
  note.append("Want to play on your phone? Go to ", link, ".");
  document.querySelector(".playtest-disclaimer").after(note);
}

function mountNote(game) {
  document.querySelector(".play-note")?.remove();
  const note = document.createElement("p");
  note.className = "play-note";
  const link = document.createElement("a");
  link.href = `mailto:hello@bronxarcade.com?subject=${encodeURIComponent(`Played: ${game.title}`)}`;
  link.textContent = "send a note";
  note.append("Played it? ", link, ".");
  const wrap = document.querySelector(".page-play .wrap");
  if (wrap) wrap.prepend(note);
  else document.querySelector("footer.colophon")?.before(note);
}

function addText(parent, className, text) {
  if (!text) return;
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  parent.append(p);
}

function poster(game, message, action) {
  stage.classList.add("soon");
  const article = document.createElement("article");
  article.className = "poster";

  const cover = safeCover(game?.cover);
  if (cover) {
    const img = document.createElement("img");
    img.src = cover;
    img.alt = "";
    img.width = 1248;
    img.height = 832;
    article.append(img);
  }

  const copy = document.createElement("div");
  copy.className = "poster-copy";
  if (game?.tagline) addText(copy, "tagline", game.tagline);
  if (game?.description) addText(copy, "desc", game.description);
  if (game?.controls) addText(copy, "controls", game.controls);
  const players = game?.players == null || game.players === ""
    ? ""
    : String(game.players) === "1"
      ? "1 player"
      : `${game.players} players`;
  const metaBits = [game?.engine, players].filter(Boolean);
  if (metaBits.length) addText(copy, "meta", metaBits.join(" · "));
  if (Array.isArray(game?.tags) && game.tags.length) {
    const list = document.createElement("ul");
    list.className = "card-tags";
    for (const tag of game.tags) {
      const item = document.createElement("li");
      item.textContent = tag;
      list.append(item);
    }
    copy.append(list);
  }
  if (action) copy.append(action);
  addText(copy, "dry", message);
  article.append(copy);
  stage.append(article);
}

function embedGame(game) {
  stage.classList.add("live");
  document.querySelector("[data-ad-slot]")?.remove();
  const screen = document.createElement("div");
  screen.className = game.aspect === "9:16" ? "screen portrait" : "screen";
  const frame = document.createElement("iframe");
  frame.title = game.title;
  frame.src = `games/${game.slug}/`;
  frame.allow = "autoplay; fullscreen; gamepad";
  frame.allowFullscreen = true;
  const exitBtn = document.createElement("button");
  exitBtn.type = "button";
  exitBtn.className = "screen-exit";
  exitBtn.textContent = "Window";
  exitBtn.addEventListener("click", () => {
    exitFullscreen().catch(() => {});
  });
  screen.append(frame, exitBtn);
  stage.append(screen);
  frame.addEventListener("load", () => frame.focus());
  fullBtn.hidden = false;
  fullBtn.addEventListener("click", () => {
    const action = fullscreenElement() ? exitFullscreen() : requestFullscreen(screen);
    action.catch(() => {});
  });
  document.addEventListener("fullscreenchange", scheduleFullButton);
  document.addEventListener("webkitfullscreenchange", scheduleFullButton);
  startMonetization(game.slug, frame);
}

async function exportReady(slugValue) {
  try {
    const res = await fetch(`games/${slugValue}/`, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  if (!/^[a-z0-9-]+$/.test(slug)) {
    titleEl.textContent = "Not on the wall";
    document.title = "Not on the wall · Bronx Arcade";
    poster(null, "That address doesn't match a game. Head back and pick one off the wall.");
    return;
  }

  const response = await fetch("games.json");
  if (!response.ok) throw new Error(`catalog ${response.status}`);
  const game = parseCatalog(await response.json()).find((entry) => entry.slug === slug);
  if (!game) {
    titleEl.textContent = "Not on the wall";
    document.title = "Not on the wall · Bronx Arcade";
    poster(null, "That game isn't pasted up. Head back and pick one off the wall.");
    return;
  }

  titleEl.textContent = game.title;
  document.title = `${game.title} · Bronx Arcade`;
  mountNotesLink(game);
  mountPlaytestDisclaimer(game);
  mountNote(game);
  mountStory(game);
  mountFeedback(game);
  const ready = await exportReady(game.slug);
  if (!isPlayable(game, ready)) {
    poster(game, "The browser build is still drying. It shows up here once the Godot web export is on the wall.");
    mountAds();
    return;
  }
  if (!ready) {
    poster(game, "This one is marked playable, but the web export isn't in its folder yet.");
    mountAds();
    return;
  }
  embedGame(game);
}

main().catch(() => {
  titleEl.textContent = "Wall's down";
  document.title = "Bronx Arcade";
  poster(null, "The lineup didn't load. Refresh and try again.");
});
