// The "Worlds" menu: opens on click, closes on a click elsewhere, on Escape or when focus leaves it.
(function () {
  const menu = document.querySelector("li.dropdown");
  const button = menu.querySelector("button");
  function set(open) {
    menu.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
  }
  button.addEventListener("click", function (e) {
    e.stopPropagation();
    set(!menu.classList.contains("open"));
  });
  document.addEventListener("click", function () { set(false); });
  menu.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    set(false);
    button.focus();
  });
  menu.addEventListener("focusout", function (e) {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) set(false);
  });
})();
