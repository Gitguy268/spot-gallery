// Checks that no file in media/ carries metadata beyond the author and licence:
// no EXIF, GPS, IPTC, ICC, C2PA or maker notes. Every picture and animation must
// carry the CC BY-SA 4.0 licence in XMP. Needs exiftool.
//
//   node tests/metadata.mjs
import { execFileSync } from "node:child_process";

const ALLOWED = new Set(["XMP-x", "XMP-dc", "XMP-cc", "XMP-xmpRights", "XMP-iptcExt"]);
const IGNORE = new Set(["ExifTool", "System", "File", "Composite", "RIFF", "GIF", "PNG", "JPEG", "WebP"]);
const CC = "https://creativecommons.org/licenses/by-sa/4.0/";

const json = execFileSync("exiftool", ["-j", "-G1", "-a", "-r", "-ext", "webp", "-ext", "gif", "-ext", "png", "-ext", "jpg", "media"],
  { encoding: "utf8", maxBuffer: 256 << 20 });
const problems = [];
let n = 0;
for (const f of JSON.parse(json)) {
  n++;
  for (const key of Object.keys(f)) {
    if (key === "SourceFile") continue;
    const group = key.split(":")[0];
    if (IGNORE.has(group) || ALLOWED.has(group)) continue;
    problems.push(`${f.SourceFile}: ${key}`);
  }
  if (f["XMP-cc:License"] !== CC) problems.push(`${f.SourceFile}: no CC BY-SA 4.0 licence in XMP`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`ok   ${n} files: only author and licence metadata`);
