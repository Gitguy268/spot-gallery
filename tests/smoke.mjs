// Smoke test: serves the site over http and opens it from file://, then checks
// the grid, every filter, the lightbox, downloads and every media file.
//
//   node tests/smoke.mjs            (Chromium)
//   BROWSERS=chromium,webkit node tests/smoke.mjs
//
// PLAYWRIGHT=path/to/playwright/index.mjs overrides the local install.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname, extname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pw = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT || join(root, "node_modules/playwright/index.mjs"))).href);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".gif": "image/gif", ".png": "image/png", ".jpg": "image/jpeg", ".glb": "model/gltf-binary" };

globalThis.window = {};
await import(pathToFileURL(join(root, "data.js")).href);
const ITEMS = window.SPOT_MEDIA;
assert.ok(ITEMS.length > 50, "data.js has items");

// every file data.js points at exists
for (const it of ITEMS) {
  for (const f of [`media/img/${it.id}.webp`, `media/thumb/${it.id}.webp`, it.anim, it.model].filter(Boolean)) {
    assert.ok(existsSync(join(root, f)), `missing ${f}`);
  }
}

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = join(root, path === "/" ? "index.html" : path);
  if (!file.startsWith(root) || !existsSync(file)) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", TYPES[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const httpUrl = `http://127.0.0.1:${server.address().port}/`;
const fileUrl = pathToFileURL(join(root, "index.html")).href;

const kinds = (k) => (k === "all" ? ITEMS : ITEMS.filter((i) => i.kind === k)).length;
let failed = 0;

for (const name of (process.env.BROWSERS || "chromium").split(",")) {
  const browser = await pw[name].launch();
  for (const url of [httpUrl, fileUrl]) {
    const tag = `${name} ${url.startsWith("file") ? "file://" : "http"}`;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    try {
      await page.goto(url);
      await page.waitForSelector(".item");
      assert.equal(await page.locator(".item").count(), ITEMS.length, "all cards shown");

      // filters
      for (const b of await page.locator("#filters button").all()) {
        const k = await b.getAttribute("data-k");
        await b.click();
        assert.equal(await page.locator(".item").count(), kinds(k), `filter ${k}`);
        assert.equal(await b.getAttribute("aria-pressed"), "true");
      }
      await page.locator('#filters button[data-k="all"]').click();

      // lightbox: open, step, close
      await page.locator(".item button").first().click();
      await page.waitForSelector("dialog[open]");
      assert.equal(await page.textContent("#lb-title"), ITEMS[0].title);
      assert.match(await page.inputValue("#lb-attr"), /Lucas Van De Weerd.*CC BY-SA 4\.0/);
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.textContent("#lb-title"), ITEMS[1].title);
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      assert.equal(await page.textContent("#lb-title"), ITEMS.at(-1).title, "wraps around");
      assert.equal(await page.locator("#lb-actions a[download]").first().getAttribute("href"), ITEMS.at(-1).model || `media/img/${ITEMS.at(-1).id}.webp`);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("dialog[open]").count(), 0, "Esc closes");

      // an animation plays its own file; the 3D item offers the .glb
      await page.locator('#filters button[data-k="animation"]').click();
      await page.locator(".item button").first().click();
      const anim = ITEMS.find((i) => i.kind === "animation");
      assert.equal(await page.getAttribute("#lb-stage img", "src"), anim.anim);
      await page.keyboard.press("Escape");
      await page.locator('#filters button[data-k="model"]').click();
      await page.locator(".item button").first().click();
      assert.match(await page.getAttribute("#lb-actions a.primary", "href"), /\.glb$/);
      await page.keyboard.press("Escape");

      // deep link
      const deep = ITEMS[5];
      await page.goto(`${url}#${deep.id}`);
      await page.waitForSelector("dialog[open]");
      assert.equal(await page.textContent("#lb-title"), deep.title);

      // every file loads (http only: file:// has no fetch)
      if (url === httpUrl) {
        const bad = await page.evaluate(async (items) => {
          const out = [];
          for (const it of items) {
            for (const f of [`media/img/${it.id}.webp`, `media/thumb/${it.id}.webp`, it.anim, it.model].filter(Boolean)) {
              const r = await fetch(f);
              if (!r.ok) out.push(`${f} ${r.status}`);
              else if (!f.endsWith(".glb")) {
                const bmp = await createImageBitmap(await r.blob()).catch(() => null);
                if (!bmp || !bmp.width) out.push(`${f} does not decode`);
              }
            }
          }
          return out;
        }, ITEMS);
        assert.deepEqual(bad, [], "media decodes");
      }

      // phone layout
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(url);
      await page.waitForSelector(".item");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `no sideways scroll on a phone (${overflow}px)`);

      assert.deepEqual(errors, [], "no console errors");
      console.log(`ok   ${tag}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${tag}: ${e.message}`);
    }
    await page.close();
  }
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
