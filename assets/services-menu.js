// The Services dropdown in the top bar. Hover opens it with a mouse (CSS);
// the arrow opens it by click, tap, or keyboard.
document.querySelectorAll(".has-menu").forEach((box) => {
  const arrow = box.querySelector(".menu-arrow");
  const set = (open) => {
    box.classList.toggle("open", open);
    arrow.setAttribute("aria-expanded", open);
  };
  arrow.addEventListener("click", () => set(!box.classList.contains("open")));
  box.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  box.addEventListener("focusout", (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) set(false); });
  document.addEventListener("pointerdown", (e) => { if (!box.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !box.classList.contains("open")) return;
    if (box.contains(document.activeElement)) arrow.focus();
    set(false);
  });
});
