import express, { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";

const app = express();
const PORT = process.env.PORT || 3001;
const root = path.join(__dirname, "..");

// The settlement atlas and the waterways, taken from the world documents.
const atlas = JSON.parse(fs.readFileSync(path.join(root, "src/data/atlas.json"), "utf8"));

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.set("views", path.join(root, "views"));

// Everything comes from this site itself: no scripts, styles or fonts from elsewhere.
app.use((req: Request, res: Response, next: NextFunction) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  next();
});

// One address: the short one forwards to www.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.hostname !== "spellblade-rpg.com") return next();
  res.redirect(301, "https://www.spellblade-rpg.com" + req.originalUrl);
});

app.use(express.static(path.join(root, "public")));

// The map library and the fonts are served from the site itself, not from a CDN.
app.use("/vendor/leaflet", express.static(path.join(root, "node_modules/leaflet/dist")));
app.use("/vendor/cinzel", express.static(path.join(root, "node_modules/@fontsource/cinzel")));
app.use("/vendor/eb-garamond", express.static(path.join(root, "node_modules/@fontsource/eb-garamond")));

app.get("/", (req: Request, res: Response) => {
  res.render("index", {
    title: "Home",
    currentPage: "home",
    description: "Spellblade is a classless tabletop roleplaying game with deadly, detailed combat, layered armour and modular magic. Free public playtest.",
  });
});

// The Western Provinces were removed; old links go to Iomhrathill.
app.get("/world/western-provinces", (req: Request, res: Response) => {
  res.redirect(301, "/world/iomhrathill");
});

app.get("/world/iomhrathill", (req: Request, res: Response) => {
  res.render("iomhrathill", {
    title: "Iomhrathill",
    currentPage: "world",
    description: "Iomhrathill, a world of Spellblade, with a zoomable map of the Norik Confederacy.",
    extraCss: "world.css",
    extraHead: `<link rel="stylesheet" href="/vendor/leaflet/leaflet.css" />`,
  });
});

const atlasPage = { currentPage: "world", extraCss: "atlas.css", extraHead: "" };

app.get("/world/iomhrathill/atlas", (req: Request, res: Response) => {
  res.render("atlas", {
    ...atlasPage,
    title: "Atlas of the Norik Confederacy",
    description: "The five princedoms and 315 settlements of the Norik Confederacy.",
    princedoms: atlas.princedoms,
  });
});

app.get("/world/iomhrathill/atlas/:princedom", (req: Request, res: Response, next: NextFunction) => {
  const princedom = atlas.princedoms.find((p: { id: string }) => p.id === req.params.princedom);
  if (!princedom) return next();
  res.render("princedom", {
    ...atlasPage,
    title: princedom.name,
    description: `The settlements of ${princedom.name}, a princedom of the Norik Confederacy.`,
    princedom,
    princedoms: atlas.princedoms,
  });
});

app.get("/world/iomhrathill/waterways", (req: Request, res: Response) => {
  res.render("waterways", {
    ...atlasPage,
    title: "Waterways",
    description: "The rivers, lakes and sea lanes of the Norik Confederacy.",
    systems: atlas.waterways,
    coast: atlas.coast,
  });
});

const notFound = { title: "Page not found", currentPage: "", description: "Page not found." };

app.use((req: Request, res: Response) => {
  res.status(404).render("404", notFound);
});

// Errors are logged on the server; visitors never see the details.
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(500).send("Something went wrong.");
});

app.listen(PORT, () => {
  console.log(`Spellblade running on http://localhost:${PORT}`);
});
