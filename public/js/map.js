// The zoomable map of the Norik Confederacy.
const W = 4096;
const H = 2816;
const BOUNDS = [[0, 0], [H, W]];

const box = document.querySelector("#map-box");
const el = document.querySelector("#map");
const map = L.map(el, {
  crs: L.CRS.Simple,
  zoomSnap: 0.1,
  zoomDelta: 0.5,
  maxBounds: BOUNDS,
  maxBoundsViscosity: 1,
  attributionControl: false,
});

L.imageOverlay(el.dataset.image, BOUNDS).addTo(map);

// Fit the whole map in the box, and allow zooming in from there.
function fit() {
  map.invalidateSize();
  map.setMinZoom(-10);
  const whole = map.getBoundsZoom(BOUNDS);
  map.setMinZoom(whole);
  map.setMaxZoom(1);
  map.setView([H / 2, W / 2], whole);
}
map.setView([H / 2, W / 2], -3);
fit();

function fullScreen(on) {
  box.classList.toggle("fullscreen", on);
  setTimeout(fit, 100);
}
document.querySelector("#fs-btn").addEventListener("click", () => fullScreen(!box.classList.contains("fullscreen")));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && box.classList.contains("fullscreen")) fullScreen(false);
});
window.addEventListener("resize", fit);

// Every settlement is a dot; names appear as you zoom in, the larger places first.
// A name that would cover another one stays hidden until there is room for it.
const places = [];
const byName = new Map();

function node(tag, text, className) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (className) n.className = className;
  return n;
}

function details(p) {
  const div = node("div");
  div.append(node("h4", p.name), node("p", [p.type, p.duchy, p.princedom].filter(Boolean).join(" · "), "where"));
  for (const [label, value] of [["Ruler", p.ruler], ["Population", p.pop], ["Harbour", p.harbour]]) {
    if (!value) continue;
    const line = node("p");
    line.append(node("b", label + " "), value);
    div.append(line);
  }
  const more = node("a", "Read more in the atlas");
  more.href = "/world/iomhrathill/atlas/" + p.princedom.toLowerCase() + "#" + p.id;
  div.append(more);
  return div;
}

const latLng = (p) => [H * (1 - p.y), W * p.x];

function declutter() {
  const zoom = map.getZoom();
  const step = zoom - map.getMinZoom();
  const taken = [];
  el.classList.toggle("far", step < 0.7);
  for (const place of places) {
    const { p, label } = place;
    const point = map.project(latLng(p), zoom);
    const big = p.rank < 2;
    const width = p.name.length * (big ? 8 : 6.2) + 6;
    const rect = [point.x - width / 2, point.y + 3, point.x + width / 2, point.y + (big ? 20 : 17)];
    const due = step >= [0, 0.7, 1.4, 2.1][p.rank] || zoom >= map.getMaxZoom() - 0.05;
    const free = !taken.some((t) => rect[0] < t[2] && rect[2] > t[0] && rect[1] < t[3] && rect[3] > t[1]);
    const show = due && (free || zoom >= map.getMaxZoom() - 0.05);
    if (show) taken.push(rect);
    if (label) label.hidden = !show;
  }
}

async function loadPlaces() {
  const list = await (await fetch("/data/places.json")).json();
  list.sort((a, b) => a.rank - b.rank);
  const names = document.querySelector("#place-names");
  for (const p of list) {
    const icon = node("div");
    const label = node("span", p.name);
    icon.append(node("i"), label);
    const marker = L.marker(latLng(p), {
      icon: L.divIcon({ html: icon, className: "place rank" + p.rank, iconSize: [0, 0] }),
      keyboard: p.rank < 2,
      title: p.name,
    })
      .on("click", () => open(place))
      .addTo(map);
    const place = { p, marker, label };
    places.push(place);
    byName.set(p.name.toLowerCase(), place);
    const option = node("option");
    option.value = p.name;
    names.append(option);
  }
  declutter();
}

// On a large screen the details float over the map; a phone shows them under it,
// because a popup would be taller than the map itself.
const info = document.querySelector("#info");
function open({ p }) {
  const small = box.clientWidth < 500 && !box.classList.contains("fullscreen");
  info.hidden = !small;
  if (small) return info.replaceChildren(details(p));
  L.popup({ maxWidth: 260, maxHeight: Math.max(120, el.clientHeight - 80), offset: [0, -4] })
    .setLatLng(latLng(p))
    .setContent(details(p))
    .openOn(map);
}

function show(name) {
  const typed = name.trim().toLowerCase();
  if (!typed) return;
  const place = byName.get(typed) || places.find((x) => x.p.name.toLowerCase().startsWith(typed));
  if (!place) return;
  map.setView(latLng(place.p), map.getMaxZoom() - 0.5, { animate: false });
  declutter();
  place.label.hidden = false;
  open(place);
  box.scrollIntoView({ behavior: "smooth", block: "center" });
}

map.on("zoomend", declutter);
loadPlaces().then(() => {
  if (location.hash.startsWith("#place=")) show(decodeURIComponent(location.hash.slice(7)));
});

document.querySelector("#find").addEventListener("submit", (e) => {
  e.preventDefault();
  show(document.querySelector("#find-name").value);
});

// The buttons under each princedom zoom the map to its capital.
for (const button of document.querySelectorAll(".show-on-map")) {
  button.addEventListener("click", () => show(button.dataset.capital));
}
