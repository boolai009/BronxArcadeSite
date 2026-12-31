export function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function haystack(game) {
  const tags = Array.isArray(game.tags) ? game.tags : [];
  return normalize(
    [game.title, game.tagline, game.description, game.engine, game.slug, ...tags]
      .filter(Boolean)
      .join(" ")
  );
}

export function matchesQuery(game, query) {
  const q = normalize(query);
  if (!q) return true;
  const hay = haystack(game);
  return q.split(" ").every((token) => hay.includes(token));
}

export function parseCatalog(data) {
  const games = data && Array.isArray(data.games) ? data.games : [];
  return games.filter((game) => {
    if (!game || typeof game !== "object") return false;
    if (typeof game.slug !== "string" || !/^[a-z0-9-]+$/.test(game.slug)) return false;
    if (typeof game.title !== "string" || game.title.trim() === "") return false;
    return game.status !== "hidden";
  });
}

export function filterGames(games, { query = "", tag = "" } = {}) {
  const wanted = normalize(tag);
  return games.filter((game) => {
    if (!game || game.status === "hidden") return false;
    if (game.status === "playtest" && game.wall !== true) return false;
    if (typeof game.slug !== "string" || typeof game.title !== "string") return false;
    if (wanted && !(game.tags ?? []).some((item) => normalize(item) === wanted)) return false;
    return matchesQuery(game, query);
  });
}

export function collectTags(games) {
  const seen = new Map();
  for (const game of games) {
    if (!game || game.status === "hidden") continue;
    if (game.status === "playtest" && game.wall !== true) continue;
    const tags = Array.isArray(game.tags) ? game.tags : [];
    for (const tag of tags) {
      const key = normalize(tag);
      if (key && !seen.has(key)) seen.set(key, String(tag));
    }
  }
  return [...seen.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: "base" }))
    .map(([key, label]) => ({ key, label }));
}

export function notesHref(game) {
  if (!game || typeof game.slug !== "string" || !/^[a-z0-9-]+$/.test(game.slug)) return "";
  const href = `/upcoming/${game.slug}`;
  return game.notes === href ? href : "";
}

/** A game with its own website opens there instead of on this site. */
export function siteHref(game) {
  return typeof game?.site === "string" && /^https:\/\/[a-z0-9.-]+\/$/.test(game.site) ? game.site : "";
}

export function isPlayable(game, exportReady) {
  if (!game || game.status === "hidden" || game.status === "coming-soon") return false;
  if (game.status === "playable") return true;
  return Boolean(exportReady);
}
