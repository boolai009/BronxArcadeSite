const STORAGE_KEY = "bronxarcade:visits";
const SITE_KEY = "__site__";

function currentPath() {
  let path = location.pathname || "/";
  try {
    path = decodeURIComponent(path);
  } catch {
    path = location.pathname || "/";
  }
  path = path.split("?")[0].split("#")[0].replace(/\/+/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  path = path.toLowerCase();
  if (path.endsWith(".html")) path = path.slice(0, -5);
  if (path === "/index" || path === "") path = "/";
  // One /play screen loads every game. Count the game, not the shared screen.
  if (path === "/play") {
    const game = (new URLSearchParams(location.search).get("game") || "").trim().toLowerCase();
    if (/^[a-z0-9-]{1,80}$/.test(game)) return `/play/${game}`;
  }
  return path;
}

function remembered() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

function remember(seen) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
  } catch {
    /* Private browsing can block storage. The number still shows. */
  }
}

function formatCount(value) {
  return new Intl.NumberFormat().format(Number(value) || 0);
}

function paint(counts, home) {
  if (document.querySelector(".visit-count")) return;
  const box = document.createElement("aside");
  box.className = "visit-count";
  box.setAttribute("aria-label", "Visit counts");
  if (home) {
    const site = document.createElement("p");
    site.textContent = `Visitors ${formatCount(counts.site)}`;
    box.append(site);
  }
  const page = document.createElement("p");
  page.textContent = `This page ${formatCount(counts.page)}`;
  box.append(page);
  document.body.append(box);
}

async function readCounts(path) {
  const response = await fetch(`/api/visits?path=${encodeURIComponent(path)}`, { cache: "no-store" });
  if (!response.ok) throw new Error("count");
  return response.json();
}

async function addCounts(path, page, site) {
  const response = await fetch("/api/visits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, page, site })
  });
  if (!response.ok) throw new Error("count");
  return response.json();
}

function automatedBrowser() {
  const ua = navigator.userAgent || "";
  return navigator.webdriver === true || /bot|crawler|spider|slurp|facebookexternalhit|semrush|ahrefs|headless|curl|wget/i.test(ua);
}

async function start() {
  const path = currentPath();
  const home = path === "/";
  const seen = remembered();
  const countPage = !automatedBrowser() && !seen[path];
  const countSite = !automatedBrowser() && !seen[SITE_KEY];
  try {
    const counts = countPage || countSite
      ? await addCounts(path, countPage, countSite)
      : await readCounts(path);
    if (countPage) seen[path] = 1;
    if (countSite) seen[SITE_KEY] = 1;
    if (countPage || countSite) remember(seen);
    paint(counts, home);
  } catch {
    /* The page stays up when the counter is quiet. */
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => { start(); }, { once: true });
} else {
  start();
}
