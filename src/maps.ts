// The page with ready-made battle maps. A new map needs no code: put the .sbmap file and a picture of it in
// public/maps, and add it to data/maps.json.
import { Request, Response, Router } from "express";
import fs from "fs";
import path from "path";

interface MapEntry {
  name: string;
  /** The map file and its picture, both in public/maps. */
  file: string;
  picture: string;
  /** How wide the map is on the table, in cm. */
  width: number;
  text: string;
}

const root = path.join(__dirname, "..");
const size = (file: string) => (fs.statSync(path.join(root, "public", "maps", file)).size / 1e6).toFixed(1) + " MB";

// Read once, when the site starts.
const list = (JSON.parse(fs.readFileSync(path.join(root, "data", "maps.json"), "utf8")) as MapEntry[])
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((map) => ({ ...map, size: size(map.file) }));

export const maps = Router();

maps.get("/maps", (req: Request, res: Response) => {
  res.render("maps", {
    title: "Maps",
    currentPage: "maps",
    description: "Ready-made battle maps for the Spellblade app, free to download.",
    maps: list,
  });
});
