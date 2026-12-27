// Encrypts the development build for the /dev page: LOCK_PASSWORD=… node tools/lock.js path/to/dev.apk
// Layout: salt (16), iv (12), check (32), ciphertext, tag (16). The password is stored nowhere.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const password = process.env.LOCK_PASSWORD;
const file = process.argv[2];
if (!password || !file) throw new Error("Set LOCK_PASSWORD and give the file.");

const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const bytes = crypto.scryptSync(password, salt, 64, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
const cipher = crypto.createCipheriv("aes-256-gcm", bytes.subarray(0, 32), iv);
const body = Buffer.concat([cipher.update(fs.readFileSync(file)), cipher.final()]);
const out = path.join(__dirname, "..", "locked", "dev.enc");
fs.writeFileSync(out, Buffer.concat([salt, iv, bytes.subarray(32), body, cipher.getAuthTag()]));
console.log(path.basename(file) + " locked into " + out);
