// Bridge The Gap · plain JavaScript, no libraries.

// Set this to the business email once it exists. Until then the form
// validates and thanks the visitor, but nothing is sent.
const CONTACT_EMAIL = "kschindele@bridgethegapweb.com";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

document.documentElement.classList.remove("no-js");

/* ---------- always open at the top ----------
   Browsers restore the last scroll position on reload, and with smooth
   scrolling that looks like the page drives itself to the bottom. Start at
   the top instead, and keep in-page nav clicks out of the address bar so a
   reload doesn't jump. */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
{
  // Drop any #section left in the link (old shares, bookmarks, home-screen icons)
  // and start at the top. Phone browsers jump to the hash and restore old
  // positions late, so repeat the reset on load and pageshow until the
  // visitor scrolls on their own.
  // The exception: links from our own pages, such as /#contact on a service page,
  // go to their section.
  const nav = performance.getEntriesByType("navigation")[0];
  const fromSite = nav && nav.type === "navigate" && document.referrer.startsWith(location.origin + "/");
  const target = fromSite && location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  const html = document.documentElement;
  let userMoved = false;
  const mark = () => { userMoved = true; };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => addEventListener(ev, mark, { once: true, passive: true }));
  const toTop = () => {
    if (userMoved || (!target && scrollY === 0)) return;
    html.style.scrollBehavior = "auto";
    if (target) target.scrollIntoView(); else scrollTo(0, 0);
    requestAnimationFrame(() => { html.style.scrollBehavior = ""; });
  };
  toTop();
  addEventListener("load", () => { toTop(); setTimeout(toTop, 150); });
  addEventListener("pageshow", toTop);
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.classList.contains("skip") || a.getAttribute("href").length < 2) return;
  const id = a.getAttribute("href").slice(1);
  const el = document.getElementById(id);
  if (!el && id !== "top") return;
  e.preventDefault();
  if (el) el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  else scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
});
$("#year").textContent = new Date().getFullYear();

/* ---------- scroll: progress bar, nav border, timeline ---------- */
const bar = $(".progress span");
const nav = $(".nav");
const timeline = $(".timeline");
const steps = $$(".step");
let ticking = false;
let maxScroll = 1;
function measure() { maxScroll = document.documentElement.scrollHeight - innerHeight; }

function onScroll() {
  const max = maxScroll;
  bar.style.setProperty("--p", max > 0 ? scrollY / max : 0);
  nav.classList.toggle("scrolled", scrollY > 8);

  // timeline fills as it passes the middle of the screen
  const r = timeline.getBoundingClientRect();
  const vertical = innerWidth <= 980;
  const start = innerHeight * 0.75, end = innerHeight * 0.35;
  const span = vertical ? r.height : r.height + (start - end);
  const raw = vertical ? (start - r.top) / r.height : (start - r.top) / span;
  const fill = Math.max(0, Math.min(1, raw));
  timeline.style.setProperty("--fill", fill.toFixed(3));
  steps.forEach((s, i) => s.classList.toggle("on", fill >= i / (steps.length - 1) - 0.02));
  ticking = false;
}
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener("resize", () => { measure(); onScroll(); });
addEventListener("load", () => { measure(); onScroll(); });
measure();
onScroll();

/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { rootMargin: "0px 0px -8% 0px" });
$$(".reveal").forEach((el) => {
  // stagger siblings in the same grid
  const sibs = $$(":scope > .reveal", el.parentElement);
  el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 4) * 70}ms`);
  io.observe(el);
});

/* ---------- active nav link ---------- */
const links = $$(".nav-links a[href^='#']:not(.btn)");
const navIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.hash === "#" + e.target.id));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
links.forEach((a) => { const s = $(a.hash); if (s) navIO.observe(s); });

/* ---------- mobile menu ---------- */
const toggle = $(".nav-toggle");
const menu = $("#nav-links");
function setMenu(open) {
  toggle.setAttribute("aria-expanded", open);
  menu.classList.toggle("open", open);
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

/* ---------- hero bridge: a car drives the deck and follows the pointer ---------- */
const bridge = $(".bridge");
const car = $(".car");
const flip = $(".car-flip");
const wheels = $$(".wheel", car);
const MIN = 170, MAX = 1030; // ends of the road, in bridge units

let cx = MIN, dir = 1, spin = 0, aim = null, aimUntil = 0, running = false;
const oneWay = matchMedia("(max-width: 720px)");
// The part of the 1200-unit-wide bridge that is on screen (phones crop the sides).
// Measured once and on resize, not every frame.
let range = [MIN, MAX];
function measureBridge() {
  const r = bridge.getBoundingClientRect();
  const scale = Math.max(r.width / 1200, r.height / 240) || 1;
  const half = r.width / scale / 2;
  range = [600 - half, 600 + half];
}
const visibleRange = () => range;
measureBridge();
addEventListener("resize", measureBridge);
function draw(dx) {
  if (dx) dir = Math.sign(dx);
  spin += dx * 14; // wheel turn per unit travelled
  car.setAttribute("transform", `translate(${cx.toFixed(1)} 146)`);
  flip.setAttribute("transform", dir < 0 ? "scale(-1.35 1.35)" : "scale(1.35)");
  wheels.forEach((w, i) => w.setAttribute("transform", `translate(${i ? 11 : -10} -3) rotate(${(spin % 360).toFixed(0)})`));
}
function drive() {
  if (!running) return;
  let dx;
  if (aim !== null && performance.now() < aimUntil) {
    dx = (aim - cx) * 0.08;
    if (Math.abs(dx) < 0.05) dx = 0;
  } else if (oneWay.matches) {
    // Phones: the car only drives forward. It leaves the right edge of the
    // screen and comes back in from the left, so it reads as progress.
    aim = null;
    const [left, right] = visibleRange();
    if (cx > right + 40) { cx = left - 40; spin = 0; }
    else if (cx < left - 40) cx = left - 40;
    dx = 1.6;
    cx += dx;
    draw(dx);
    return requestAnimationFrame(drive);
  } else {
    aim = null;
    if (cx >= MAX) dir = -1; else if (cx <= MIN) dir = 1;
    dx = dir * 1.6;
  }
  cx = Math.max(MIN, Math.min(MAX, cx + dx));
  draw(dx);
  requestAnimationFrame(drive);
}
function setRunning(on) {
  if (on && !running) { running = true; requestAnimationFrame(drive); }
  else if (!on) running = false;
}

if (!reduced) {
  draw(0);
  setTimeout(() => {
    bridge.classList.add("walking");
    const carIO = new IntersectionObserver(([e]) => setRunning(e.isIntersecting));
    carIO.observe(bridge);
  }, 1900);
  $(".hero").addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !bridge.classList.contains("walking")) return;
    const r = bridge.getBoundingClientRect();
    // screen x to bridge units, allowing for the phone crop
    const scale = Math.max(r.width / 1200, r.height / 240);
    const x = 600 + (e.clientX - (r.left + r.width / 2)) / scale;
    aim = Math.max(MIN, Math.min(MAX, x));
    aimUntil = performance.now() + 2500;
  });
} else {
  cx = 600; draw(0);
  bridge.classList.add("walking");
}

/* ---------- service cards: glow follows the pointer ---------- */
$$(".service").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
});

/* ---------- pricing: monthly vs pay once (cards flip over) ---------- */
const billing = $(".billing");
$$("button", billing).forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
  btn.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      const next = btn.dataset.mode === "plan" ? "full" : "plan";
      setMode(next);
      $(`[data-mode="${next}"]`, billing).focus();
    }
  });
});
function swapText(card, mode) {
  $$("[data-plan]", card).forEach((el) => { el.textContent = el.dataset[mode]; });
}
let flipRun = 0;
function setMode(mode) {
  if (billing.dataset.mode === mode) return;
  const first = !billing.dataset.mode;
  billing.dataset.mode = mode;
  $$("button", billing).forEach((b) => {
    const on = b.dataset.mode === mode;
    b.setAttribute("aria-checked", on);
    b.tabIndex = on ? 0 : -1;
  });
  const fine = $("#pay-terms");
  const cards = $$(".tier");
  if (first || reduced || !Element.prototype.animate) {
    cards.forEach((c) => swapText(c, mode));
    return swapText(fine, mode);
  }
  const run = ++flipRun;
  // Each card turns edge-on (ease-in), swaps its text out of sight, then turns back (ease-out).
  cards.forEach((card, i) => {
    card.getAnimations().forEach((a) => a.cancel());
    const half = { duration: 260, delay: i * 70, fill: "forwards" };
    card.animate(
      [{ transform: "perspective(1400px) rotateY(0deg)" }, { transform: "perspective(1400px) rotateY(90deg)" }],
      { ...half, easing: "cubic-bezier(.55, 0, .9, .45)" }
    ).finished.then(() => {
      if (run !== flipRun) return;
      swapText(card, billing.dataset.mode);
      card.animate(
        [{ transform: "perspective(1400px) rotateY(-90deg)" }, { transform: "perspective(1400px) rotateY(0deg)" }],
        { duration: 340, easing: "cubic-bezier(.15, .6, .3, 1)" }
      ).finished.then(() => card.getAnimations().forEach((a) => a.cancel())).catch(() => {});
    }).catch(() => {});
  });
  fine.getAnimations().forEach((a) => a.cancel());
  fine.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished.then((fade) => {
    if (run !== flipRun) return;
    swapText(fine, billing.dataset.mode);
    fade.cancel();
    fine.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  }).catch(() => {});
}
setMode("plan");

/* ---------- package buttons preselect the form ---------- */
$$("[data-pkg]").forEach((a) => a.addEventListener("click", () => {
  const radio = $(`.chips input[value="${a.dataset.pkg}"]`);
  if (radio) radio.checked = true;
  setTimeout(() => $("#f-name").focus({ preventScroll: true }), reduced ? 0 : 600);
}));

/* ---------- contact form ---------- */
const form = $("#contact-form");
const status = $(".form-status");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  let firstBad = null;
  $$("input[required], textarea[required]", form).forEach((f) => {
    const bad = !f.value.trim() || (f.type === "email" && !/^\S+@\S+\.\S+$/.test(f.value));
    f.parentElement.classList.toggle("bad", bad);
    if (bad && !firstBad) firstBad = f;
  });
  if (firstBad) {
    status.className = "form-status err";
    status.textContent = firstBad.type === "email" ? "That email doesn't look quite right." : "Please fill in the highlighted fields.";
    firstBad.focus();
    return;
  }
  const d = new FormData(form);
  if (CONTACT_EMAIL) {
    const subject = `New project: ${d.get("need")}`;
    const body = `${d.get("message")}\n\n${d.get("name")}\n${d.get("email")}`;
    location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.className = "form-status ok";
    status.textContent = `Your email app should open with the message ready to send. If it doesn't, email ${CONTACT_EMAIL} directly.`;
  } else {
    status.className = "form-status ok";
    status.textContent = `Thanks, ${d.get("name").split(" ")[0]}! This is a preview, so nothing was sent yet.`;
  }
});
form.addEventListener("input", (e) => e.target.parentElement.classList.remove("bad"));
