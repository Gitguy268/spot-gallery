// Renders a poster (PNG) of a GLB with three.js in headless Chromium.
//
//   node scripts/render-glb.mjs in.glb out.png [size]
//
// Needs Playwright with Chromium (PLAYWRIGHT=path/to/playwright/index.mjs) and
// three (THREE_DIR=path/to/node_modules/three, default ./node_modules/three).
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";

const [, , input, output, sizeArg = "1200"] = process.argv;
if (!input || !output) throw new Error("usage: render-glb.mjs in.glb out.png [size]");
const size = Number(sizeArg);
const threeDir = resolve(process.env.THREE_DIR || "node_modules/three");
const { chromium } = await import(pathToFileURL(resolve(process.env.PLAYWRIGHT || "node_modules/playwright/index.mjs")).href);

const page = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const S = ${size};
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(S, S);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 4); scene.add(key);
const draco = new DRACOLoader().setDecoderPath("/three/examples/jsm/libs/draco/gltf/");
const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/model.glb");
const root = gltf.scene; scene.add(root);
const box = new THREE.Box3().setFromObject(root);
const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
root.position.sub(c);
const r = Math.max(s.x, s.y, s.z);
const cam = new THREE.PerspectiveCamera(30, 1, r / 100, r * 100);
cam.position.set(r * 0.9, r * 0.45, r * 1.9); cam.lookAt(0, 0, 0);
renderer.render(scene, cam);
window.done = true;
</script>`;

const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  try {
    if (url === "/") return res.end(page);
    if (url === "/model.glb") return res.end(readFileSync(resolve(input)));
    if (url.startsWith("/three/")) {
      const type = { ".js": "text/javascript", ".wasm": "application/wasm" }[extname(url)] || "application/octet-stream";
      res.setHeader("content-type", type);
      return res.end(readFileSync(resolve(threeDir, url.slice(7))));
    }
  } catch {}
  res.statusCode = 404; res.end();
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const tab = await browser.newPage({ viewport: { width: size, height: size } });
tab.on("pageerror", (e) => { console.error(e.message); process.exit(1); });
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.waitForFunction(() => window.done, null, { timeout: 60000 });
writeFileSync(output, await tab.locator("canvas").screenshot({ omitBackground: true }));
await browser.close();
server.close();
console.log(`${output} ${size}x${size}`);
