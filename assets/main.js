// Bridge The Gap · plain JavaScript, no libraries.

// Set this to the business email once it exists. Until then the form
// validates and thanks the visitor, but nothing is sent.
const CONTACT_EMAIL = "";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

document.documentElement.classList.remove("no-js");
$("#year").textContent = new Date().getFullYear();

/* ---------- scroll: progress bar, nav border, timeline ---------- */
const bar = $(".progress span");
const nav = $(".nav");
const timeline = $(".timeline");
const steps = $$(".step");
let ticking = false;

function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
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
addEventListener("resize", onScroll);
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

/* ---------- hero bridge: a dot crosses, then follows the pointer ---------- */
const bridge = $(".bridge");
const walker = $(".b-walker");
$$(".b-hangers path").forEach((p, i) => p.style.setProperty("--i", i < 5 ? 4 - i : i - 5));

let wx = 0, target = 0, raf = 0;
function step() {
  wx += (target - wx) * 0.12;
  walker.setAttribute("cx", wx.toFixed(1));
  // little bounce while moving
  const v = Math.min(Math.abs(target - wx), 30);
  walker.setAttribute("cy", (84 - Math.sin(wx / 9) * v * 0.08).toFixed(1));
  raf = Math.abs(target - wx) > 0.3 ? requestAnimationFrame(step) : 0;
}
function walkTo(x) { target = Math.max(0, Math.min(600, x)); if (!raf) raf = requestAnimationFrame(step); }

if (!reduced) {
  setTimeout(() => { bridge.classList.add("walking"); walkTo(600); }, 1500);
  $(".hero").addEventListener("pointermove", (e) => {
    if (!bridge.classList.contains("walking")) return;
    const r = bridge.getBoundingClientRect();
    walkTo(((e.clientX - r.left) / r.width) * 600);
  });
} else {
  bridge.classList.add("walking");
  walker.setAttribute("cx", 600);
}

/* ---------- service cards: glow follows the pointer ---------- */
$$(".service").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
});

/* ---------- pricing: plan vs pay-in-full ---------- */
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
function setMode(mode) {
  billing.dataset.mode = mode;
  $$("button", billing).forEach((b) => {
    const on = b.dataset.mode === mode;
    b.setAttribute("aria-checked", on);
    b.tabIndex = on ? 0 : -1;
  });
  $$("#pricing [data-plan]").forEach((el) => {
    const text = el.dataset[mode];
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
  });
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
    status.textContent = "Your email app should open with the message ready to send.";
  } else {
    status.className = "form-status ok";
    status.textContent = `Thanks, ${d.get("name").split(" ")[0]}! This is a preview, so nothing was sent yet.`;
  }
});
form.addEventListener("input", (e) => e.target.parentElement.classList.remove("bad"));
