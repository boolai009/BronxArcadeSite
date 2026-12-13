const ID_PATTERN = /^[A-Za-z0-9_-]{4,80}$/;
const KEY_PATTERN = /^[A-Za-z0-9-]{8,80}$/;
const APPLIXIR_SDK = "https://cdn.applixir.com/applixir.app.v6.1.0.js";

let playgamaOn = false;
let applixirOn = false;
let applixirKey = "";
let boot = Promise.resolve();
let frameEl = null;
let rewardedOpen = false;

function loadScript(src, marker) {
  const existing = document.querySelector(`script[data-net="${marker}"]`);
  if (existing) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.dataset.net = marker;
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(marker));
    document.head.append(script);
  });
}

function whenPlaygamaReady() {
  if (window.pgAds) return Promise.resolve();
  return new Promise((resolve) => {
    window.pgAdsCallbacks = window.pgAdsCallbacks || [];
    window.pgAdsCallbacks.push(() => resolve());
  });
}

function coverGame(on) {
  if (!frameEl) return;
  frameEl.style.visibility = on ? "hidden" : "";
}

function finishReward(callback, earned, settled) {
  if (settled.done) return;
  settled.done = true;
  rewardedOpen = false;
  coverGame(false);
  if (typeof callback === "function") callback(Boolean(earned));
}

async function showInterstitial() {
  await boot;
  if (!playgamaOn || !window.pgAds) return;
  try {
    const ad = await window.pgAds.requestOutOfPageAd("interstitial");
    const show = () => {
      coverGame(true);
      ad.show();
    };
    if (ad.state === "ready") show();
    else ad.addEventListener("ready", show);
    const uncover = () => coverGame(false);
    ad.addEventListener("closed", uncover);
    ad.addEventListener("empty", uncover);
  } catch {
    coverGame(false);
  }
}

async function showPlaygamaRewarded(callback) {
  const settled = { done: false };
  const done = (earned) => finishReward(callback, earned, settled);
  try {
    const ad = await window.pgAds.requestOutOfPageAd("rewarded");
    let earned = false;
    const show = () => {
      coverGame(true);
      ad.show();
    };
    ad.addEventListener("rewarded", () => {
      earned = true;
    });
    ad.addEventListener("closed", () => done(earned));
    ad.addEventListener("empty", () => done(false));
    if (ad.state === "ready") show();
    else if (ad.state === "empty") done(false);
    else ad.addEventListener("ready", show);
    window.setTimeout(() => done(false), 120000);
  } catch {
    done(false);
  }
}

function clearApplixir() {
  document.getElementById("applixir-player")?.replaceChildren();
  coverGame(false);
}

function showApplixir(callback) {
  const settled = { done: false };
  const done = (earned) => {
    clearApplixir();
    finishReward(callback, earned, settled);
  };
  if (typeof window.initializeAndOpenPlayer !== "function") {
    done(false);
    return;
  }
  let earned = false;
  let started = false;
  try {
    window.initializeAndOpenPlayer({
      apiKey: applixirKey,
      injectionElementId: "applixir-player",
      adStatusCallbackFn: (status) => {
        const type = typeof status === "string" ? status : status?.type;
        if (type === "loaded" || type === "start") {
          started = true;
          coverGame(true);
          return;
        }
        if (type === "complete") {
          earned = true;
          done(true);
        } else if (type === "adSkippedNoReward" || type === "thankYouModalClosed" || type === "manuallyEnded" || type === "consentDeclined" || type === "consentUnavailable") {
          done(false);
        } else if (type === "allAdsCompleted") {
          window.setTimeout(() => done(earned), 0);
        }
      },
      adErrorCallbackFn: () => done(false),
    });
    window.setTimeout(() => {
      if (!started) done(false);
    }, 20000);
  } catch {
    done(false);
  }
}

function showRewarded(callback) {
  if (rewardedOpen) return;
  rewardedOpen = true;
  boot.then(() => {
    if (applixirOn) {
      showApplixir(callback);
      return;
    }
    if (playgamaOn) {
      showPlaygamaRewarded(callback);
      return;
    }
    rewardedOpen = false;
    if (typeof callback === "function") callback(false);
  });
}

window.BronxArcade = {
  showInterstitial,
  showRewarded,
};

window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return;
  const data = event.data;
  if (!data || data.type !== "watch-ad") return;
  if (data.source !== "chrono-spire" && data.source !== "last-train") return;
  if (event.source && typeof event.source.postMessage === "function") {
    event.source.postMessage({ source: "bronxarcade", type: "watch-ad-ack" }, event.origin);
  }
  showRewarded(() => {});
});

async function bootNetworks(gameId) {
  let config = null;
  try {
    const response = await fetch("monetization.json");
    if (response.ok) config = await response.json();
  } catch {
    config = null;
  }
  const playgama = config?.playgama && typeof config.playgama === "object" ? config.playgama : {};
  const applixir = config?.applixir && typeof config.applixir === "object" ? config.applixir : {};
  const clid = typeof playgama.clid === "string" ? playgama.clid.trim() : "";
  const configId = typeof playgama.configId === "string" ? playgama.configId.trim() : "";
  const bannerType = typeof playgama.bannerType === "string" ? playgama.bannerType.trim() : "";
  const apiKey = typeof applixir.apiKey === "string" ? applixir.apiKey.trim() : "";

  if (KEY_PATTERN.test(apiKey)) {
    try {
      await loadScript(APPLIXIR_SDK, "applixir");
      applixirOn = typeof window.initializeAndOpenPlayer === "function";
      applixirKey = apiKey;
    } catch {
      applixirOn = false;
    }
  }

  if (!ID_PATTERN.test(clid)) return;
  const params = new URLSearchParams({ clid });
  if (ID_PATTERN.test(configId)) params.set("config_id", configId);
  try {
    await loadScript(`https://playgama.com/ads/v0.3.js?${params}`, "playgama");
    await whenPlaygamaReady();
    await window.pgAds.init({ gameId });
    playgamaOn = true;
  } catch {
    playgamaOn = false;
    return;
  }
  if (!ID_PATTERN.test(bannerType)) return;
  const host = document.querySelector("#playgama-banner");
  if (!host) return;
  host.hidden = false;
  try {
    const banner = await window.pgAds.requestPageAd({
      el: "playgama-banner",
      type: bannerType,
      sizes: [[300, 250], [320, 50], "fluid"],
    });
    banner.addEventListener("empty", () => {
      host.hidden = true;
    });
  } catch {
    host.hidden = true;
  }
}

export function startMonetization(gameId, frame) {
  frameEl = frame;
  boot = bootNetworks(gameId);
}
