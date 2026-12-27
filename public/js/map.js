// The zoomable map of the Norik Confederacy.
const W = 4096;
const H = 2816;
const BOUNDS = [[0, 0], [H, W]];

// Positions as fractions of the picture: across from the left, down from the top.
const CAPITALS = [
  ["Burghstadt", 0.1666, 0.5090],
  ["Skarnvik", 0.2825, 0.1585],
  ["Mira", 0.4620, 0.3215],
  ["Falkstadt", 0.4100, 0.5690],
  ["Olporth", 0.8200, 0.4060],
];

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

for (const [name, x, y] of CAPITALS) {
  L.circleMarker([H * (1 - y), W * x], { radius: 3, weight: 1, color: "#e8c96a", fillOpacity: 1 })
    .bindTooltip(name, { permanent: true, direction: "right", className: "capital" })
    .addTo(map);
}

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

// The buttons under each princedom zoom the map to its capital.
for (const button of document.querySelectorAll(".show-on-map")) {
  button.addEventListener("click", () => {
    const [, x, y] = CAPITALS.find(([name]) => name === button.dataset.capital);
    map.setView([H * (1 - y), W * x], Math.min(map.getMinZoom() + 2, map.getMaxZoom()));
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
