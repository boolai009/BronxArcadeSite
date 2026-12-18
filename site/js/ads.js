import "./visits.js";
import "./share.js";

const CLIENT_PATTERN = /^ca-pub-\d{10,20}$/;
const SLOT_PATTERN = /^\d{6,12}$/;

function configuredSlots(root, config) {
  const client = typeof config.client === "string" ? config.client.trim() : "";
  if (!CLIENT_PATTERN.test(client)) return [];
  const slots = config.slots && typeof config.slots === "object" ? config.slots : {};
  return [...root.querySelectorAll("[data-ad-slot]")].flatMap((element) => {
    const slot = String(slots[element.dataset.adSlot] ?? "").trim();
    return SLOT_PATTERN.test(slot) ? [{ element, slot }] : [];
  }).map((entry) => ({ ...entry, client }));
}

function loadScript(client) {
  const existing = document.querySelector("script[src*='adsbygoogle.js']");
  if (existing) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.dataset.adsense = "true";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("adsense"));
    document.head.append(script);
  });
}

function clientFrom(config) {
  const client = typeof config?.client === "string" ? config.client.trim() : "";
  return CLIENT_PATTERN.test(client) ? client : "";
}

export async function mountAds(root = document) {
  let config;
  try {
    const response = await fetch("/adsense.json");
    if (!response.ok) return;
    config = await response.json();
  } catch {
    return;
  }
  const client = clientFrom(config);
  if (!client) return;
  const units = configuredSlots(root, config);
  try {
    await loadScript(client);
  } catch {
    return;
  }
  for (const unit of units) {
    const frame = unit.element.querySelector(".ad-unit");
    if (!frame) continue;
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.dataset.adClient = unit.client;
    ins.dataset.adSlot = unit.slot;
    ins.dataset.adFormat = "auto";
    ins.dataset.fullWidthResponsive = "true";
    frame.replaceChildren(ins);
    unit.element.hidden = false;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }
}

if (document.body?.dataset.ads === "auto") mountAds();
