// The development build of the app, behind a password. The repository only holds it encrypted (tools/lock.js),
// and neither the password nor anything derived from it is in the code.
import crypto from "crypto";
import express, { Request, Response, Router } from "express";
import fs from "fs";
import path from "path";

const FILE = path.join(__dirname, "..", "locked", "dev.enc");
const NAME = "Spellblade-1.6-test3-dev.apk";
const HEAD = 16 + 12 + 32;
const TAG = 16;

// A guesser gets a handful of tries per address, and the server as a whole a limited number.
const WINDOW = 10 * 60 * 1000;
const tries = new Map<string, number>();
let total = 0;
let busy = false;
setInterval(() => { tries.clear(); total = 0; }, WINDOW).unref();

// A right password gives a ticket for ten minutes, so that the phone's download manager can fetch a normal link.
const tickets = new Map<string, { key: Buffer; until: number }>();

function read(start: number, length: number): Buffer {
  const fd = fs.openSync(FILE, "r");
  const b = Buffer.alloc(length);
  fs.readSync(fd, b, 0, length, start);
  fs.closeSync(fd);
  return b;
}

const page = (res: Response, status: number, message: string) =>
  res.status(status).set("Cache-Control", "no-store").render("dev", {
    title: "Development build",
    currentPage: "",
    description: "The development build of the Spellblade app, for testers.",
    message,
  });

export const dev = Router();

dev.get("/dev", (req: Request, res: Response) => { page(res, 200, ""); });

dev.post("/dev", express.urlencoded({ extended: false, limit: "1kb" }), (req: Request, res: Response) => {
  const who = String(req.headers["x-real-ip"] || req.socket.remoteAddress);
  const count = tries.get(who) || 0;
  if (count >= 8 || total >= 100) return page(res, 429, "Too many tries. Wait ten minutes.");
  if (busy) return page(res, 429, "Busy. Try again in a moment.");
  const password = typeof req.body?.password === "string" ? req.body.password.slice(0, 100) : "";
  tries.set(who, count + 1);
  total++;
  busy = true;
  const head = read(0, HEAD);
  crypto.scrypt(password, head.subarray(0, 16), 64, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (err, bytes) => {
    busy = false;
    if (err) { console.error(err); return page(res, 500, "Something went wrong."); }
    if (!crypto.timingSafeEqual(bytes.subarray(32), head.subarray(28, HEAD))) return page(res, 403, "Wrong password.");
    for (const [t, v] of tickets) if (v.until < Date.now()) tickets.delete(t);
    const ticket = crypto.randomBytes(24).toString("hex");
    tickets.set(ticket, { key: Buffer.from(bytes.subarray(0, 32)), until: Date.now() + WINDOW });
    res.redirect(303, "/dev/" + ticket + "/" + NAME);
  });
});

dev.get("/dev/:ticket/" + NAME, (req: Request, res: Response) => {
  const t = tickets.get(req.params.ticket);
  if (!t || t.until < Date.now()) return res.redirect(303, "/dev");
  const size = fs.statSync(FILE).size;
  const decipher = crypto.createDecipheriv("aes-256-gcm", t.key, read(16, 12));
  decipher.setAuthTag(read(size - TAG, TAG));
  res.set({
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Length": String(size - HEAD - TAG),
    "Content-Disposition": 'attachment; filename="' + NAME + '"',
    "Cache-Control": "no-store",
  });
  const from = fs.createReadStream(FILE, { start: HEAD, end: size - TAG - 1 });
  // A damaged file fails here: the connection is cut, so the download does not look complete.
  from.pipe(decipher).on("error", (e) => { console.error(e); res.destroy(); }).pipe(res);
  res.on("close", () => from.destroy());
});
