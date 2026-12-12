const header = document.querySelector<HTMLElement>(".site-header")!;
const menu = header.querySelector<HTMLButtonElement>(".nav-toggle")!;
const navigation = header.querySelector<HTMLElement>("nav")!;
const narrow = matchMedia("(max-width: 1000px)");

/**
 * setMenu
 * ----------------
 * Keeps the mobile menu and keyboard focus in sync with the menu button.
 *
 * December 11, 2026: Created by Forrest Zhang for Shifa V2
 */
function setMenu(open: boolean)
{
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  navigation.classList.toggle("is-open", open);
  if (open) navigation.querySelector("a")?.focus();
}
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && navigation.classList.contains("is-open")) {
    setMenu(false);
    menu.focus();
  }
});
for (const event of ["click", "focusin"]) {
  document.addEventListener(event, e => {
    const target = e.target as Node;
    if (!navigation.contains(target) && !menu.contains(target)) setMenu(false);
  });
}
narrow.addEventListener("change", () => setMenu(false));
