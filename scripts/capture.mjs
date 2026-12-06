// Takes the README and social pictures into docs/.
//   node scripts/capture.mjs
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT || join(root, "node_modules/playwright/index.mjs"))).href);
const url = pathToFileURL(join(root, "index.html")).href;
const browser = await chromium.launch();
const shot = async (name, opts, fn) => {
  const page = await browser.newPage(opts);
  await page.goto(fn?.hash ? `${url}#${fn.hash}` : url);
  await page.waitForSelector(".item img");
  await page.waitForFunction(() => [...document.images].slice(0, 8).every((i) => i.complete));
  if (fn?.run) await fn.run(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(root, "docs", name), type: "jpeg", quality: 82 });
  await page.close();
};
await shot("screenshot.jpg", { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await shot("og.jpg", { viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await shot("lightbox.jpg", { viewport: { width: 1440, height: 900 } }, { hash: "frosty-garden" });
await shot("phone.jpg", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
await browser.close();
console.log("docs/ updated");
