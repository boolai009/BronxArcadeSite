const canvas = document.querySelector("#view");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const kicker = document.querySelector("#kicker");
const headline = document.querySelector("#headline");
const sub = document.querySelector("#sub");
const bestEl = document.querySelector("#best");
const continueBtn = document.querySelector("#continue");
const note = document.querySelector("#note");

const BEST_KEY = "bronxarcade-bounce-ball-best";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let width = 1;
let height = 1;
let dpr = 1;
let state = "ready";
let elapsed = 0;
let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY)) || 0;
} catch {
  best = 0;
}
let continueUsed = false;
let adBusy = false;
let grace = 0;
let ball = { y: 0, vy: 0 };
let trail = [];
let specks = [];
let paint = [];
let audioCtx = null;

function arcade() {
  try {
    if (!window.parent || window.parent === window) return null;
    return window.parent.BronxArcade || null;
  } catch {
    return null;
  }
}

function unit() {
  return height;
}

function radius() {
  return Math.min(width, height) * 0.048;
}

function curb() {
  return Math.min(width, height) * 0.04;
}

function gravity() {
  const ramp = Math.min(1, Math.max(0, (elapsed - 12) / 40));
  return unit() * (1.55 + ramp * 0.85);
}

function impulse() {
  return unit() * 0.78;
}

function groundY() {
  return height - curb();
}

function score() {
  return Math.floor(elapsed * 12);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.max(1, Math.floor(width * dpr));
  canvas.height = Math.max(1, Math.floor(height * dpr));
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state === "ready") ball.y = height * 0.36;
  seedPaint();
}

function seedPaint() {
  paint = [];
  let seed = 77;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const colors = ["#ff3d8a", "#2de2e6", "#ffe14a", "#c6ff4a", "#ff6a1a"];
  for (let i = 0; i < 7; i += 1) {
    paint.push({
      x: next() * width,
      y: next() * height * 0.8,
      r: 18 + next() * 70,
      color: colors[i % colors.length],
    });
  }
}

function blip(freq, dur) {
  if (reducedMotion) return;
  const context = audioCtx || (audioCtx = new AudioContext());
  if (context.state === "suspended") context.resume();
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.05, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + dur);
}

function showBest() {
  bestEl.textContent = best > 0 ? `Best ${best}` : "";
}

function showReady() {
  state = "ready";
  elapsed = 0;
  continueUsed = false;
  grace = 0;
  ball.y = height * 0.36;
  ball.vy = 0;
  trail = [];
  kicker.textContent = "Bounce Ball";
  headline.textContent = "Tap to bounce";
  sub.textContent = "Keep the ball off the ground.";
  note.textContent = "";
  continueBtn.hidden = true;
  overlay.hidden = false;
  showBest();
}

function showOver() {
  state = "over";
  const value = score();
  if (value > best) {
    best = value;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      best = value;
    }
  }
  kicker.textContent = "Down";
  headline.textContent = String(value);
  sub.textContent = "Tap to bounce again.";
  note.textContent = "";
  continueBtn.hidden = continueUsed || !arcade();
  continueBtn.disabled = false;
  continueBtn.textContent = "Watch ad to continue";
  overlay.hidden = false;
  showBest();
  blip(90, 0.18);
  const bridge = arcade();
  if (bridge) bridge.showInterstitial();
}

function boost() {
  ball.vy = -impulse();
  blip(520 + Math.min(elapsed, 20) * 8, 0.05);
  specks.push({
    x: width / 2,
    y: ball.y,
    vx: (Math.random() - 0.5) * 80,
    vy: 40 + Math.random() * 80,
    life: 0.35,
  });
}

function startRun() {
  state = "play";
  elapsed = 0;
  continueUsed = false;
  grace = 0;
  ball.y = height * 0.36;
  overlay.hidden = true;
  boost();
}

function revive() {
  state = "play";
  grace = 0.75;
  ball.y = height * 0.38;
  ball.vy = 0;
  trail = [];
  overlay.hidden = true;
}

function endRun() {
  if (state !== "play") return;
  showOver();
}

function step(dt) {
  if (state === "ready") {
    ball.y = height * 0.36 + Math.sin(performance.now() / 280) * radius() * 0.35;
    ball.vy = 0;
    return;
  }
  if (state !== "play") return;
  if (grace > 0) {
    grace -= dt;
    ball.vy = 0;
    return;
  }
  elapsed += dt;
  ball.vy += gravity() * dt;
  ball.y += ball.vy * dt;
  const top = radius() + 8;
  if (ball.y < top) {
    ball.y = top;
    if (ball.vy < 0) ball.vy = 0;
  }
  trail.push({ y: ball.y, life: 0.25 });
  if (trail.length > 10) trail.shift();
  if (ball.y + radius() >= groundY()) endRun();
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#120c0f";
  ctx.fillRect(0, 0, width, height);
  for (const blot of paint) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = blot.color;
    ctx.beginPath();
    ctx.arc(blot.x, blot.y, blot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const ground = groundY();
  ctx.fillStyle = "#ff3d8a";
  ctx.fillRect(0, ground, width, height - ground);
  ctx.fillStyle = "#ffe14a";
  ctx.fillRect(0, ground, width, Math.max(4, curb() * 0.28));

  const r = radius();
  const x = width / 2;
  for (let i = 0; i < trail.length; i += 1) {
    ctx.globalAlpha = (i + 1) / trail.length * 0.35;
    ctx.fillStyle = "#2de2e6";
    ctx.beginPath();
    ctx.arc(x, trail[i].y, r * (0.4 + i / trail.length * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const speck of specks) {
    ctx.globalAlpha = Math.max(0, speck.life / 0.35);
    ctx.fillStyle = "#c6ff4a";
    ctx.fillRect(speck.x, speck.y, 6, 6);
  }
  ctx.globalAlpha = 1;

  const gradient = ctx.createRadialGradient(x - r * 0.35, ball.y - r * 0.4, r * 0.1, x, ball.y, r);
  gradient.addColorStop(0, "#fff6ea");
  gradient.addColorStop(0.45, "#ffe14a");
  gradient.addColorStop(1, "#ff3d8a");
  ctx.beginPath();
  ctx.arc(x, ball.y, r, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.lineWidth = Math.max(3, r * 0.14);
  ctx.strokeStyle = "#1a1014";
  ctx.stroke();

  if (state === "play") {
    ctx.fillStyle = "#fff6ea";
    ctx.font = `${Math.round(height * 0.12)}px Poster, "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(String(score()), width / 2, height * 0.06);
    if (grace > 0) {
      ctx.font = `${Math.round(height * 0.07)}px Poster, "Trebuchet MS", sans-serif`;
      ctx.fillStyle = "#ffe14a";
      ctx.fillText("Tap", width / 2, height * 0.2);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - frame.last) / 1000 || 0);
  frame.last = now;
  if (state === "play") {
    for (let i = specks.length - 1; i >= 0; i -= 1) {
      const speck = specks[i];
      speck.life -= dt;
      speck.x += speck.vx * dt;
      speck.y += speck.vy * dt;
      if (speck.life <= 0) specks.splice(i, 1);
    }
    for (const mark of trail) mark.life -= dt;
    trail = trail.filter((mark) => mark.life > 0);
  }
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
frame.last = performance.now();

function onPress(event) {
  if (event.target.closest("button")) return;
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  if (state === "play") {
    if (grace > 0) grace = 0;
    boost();
    return;
  }
  if (state === "ready" || state === "over") startRun();
}

continueBtn.addEventListener("click", () => {
  const bridge = arcade();
  if (!bridge || continueUsed || adBusy || state !== "over") return;
  adBusy = true;
  continueBtn.disabled = true;
  note.textContent = "Playing the ad…";
  const finish = (earned) => {
    if (!adBusy) return;
    adBusy = false;
    continueBtn.disabled = false;
    if (earned) {
      continueUsed = true;
      note.textContent = "";
      revive();
      return;
    }
    note.textContent = "No ad this time. Tap to bounce again.";
  };
  try {
    bridge.showRewarded(finish);
  } catch {
    finish(false);
  }
});

window.addEventListener("pointerdown", onPress);
window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.code !== "Space" && event.code !== "ArrowUp") return;
  if (event.target.closest("button")) return;
  event.preventDefault();
  onPress(event);
});
window.addEventListener("resize", resize);
resize();
showReady();
requestAnimationFrame(frame);
