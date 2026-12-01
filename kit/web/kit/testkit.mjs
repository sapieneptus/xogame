#!/usr/bin/env node
// Game Maker web kit: automatic checks.
// Run from the game folder:  node kit/testkit.mjs [name-filter]
// Runs every tests/test_*.mjs against a fresh copy of the game in headless Chromium,
// saves screenshots to .test-output/, and fails on any failed check or script error.
//
// A test file exports a default async function receiving `t`:
//   t.tap({x,y}) t.press("a") t.drag(from,to) t.mash(n) t.wait(s)
//   t.shot("label")  t.grab()  t.difference(a, b, t.around(p))
//   t.game("expression")  -> evaluates window.game.<expression> in the page
//   t.check(ok, "what should happen")  t.checkEq(actual, expected, "...")
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
async function loadPlaywright() {
  try { return require("playwright"); } catch {}
  try { return await import("playwright"); } catch {}
  console.log("PROBLEM: Playwright is not installed (npm install playwright && npx playwright install chromium).");
  process.exit(2);
}

const gameDir = process.cwd();
const outDir = path.join(gameDir, ".test-output");
const filter = process.argv[2] || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".json": "application/json", ".txt": "text/plain" };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const file = path.join(gameDir, rel === "/" ? "index.html" : rel);
      if (!file.startsWith(gameDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function makeT(page, name) {
  const t = {
    name, checks: 0, failures: [], shots: [],
    check(ok, what) { t.checks++; if (!ok) { t.failures.push(what); console.log(`  FAIL: ${what}`); } return ok; },
    checkEq(actual, expected, what) { return t.check(actual === expected, `${what} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`); },
    wait: (s) => page.waitForTimeout(s * 1000),
    game: (expr) => page.evaluate(`window.game.${expr}`),
    kit: (expr) => page.evaluate(`window.Kit.${expr}`),
    size: () => page.evaluate(() => ({ w: Kit.width, h: Kit.height })),
    center: () => ({ x: 640, y: 360 }),
    around: (p, half = 50) => ({ x: p.x - half, y: p.y - half, w: half * 2, h: half * 2 }),
    async toScreen(p) { const s = await page.evaluate(() => innerWidth / Kit.width); return { x: p.x * s, y: p.y * s }; },
    async tap(p, hold = 0.05) { const s = await t.toScreen(p); await page.mouse.move(s.x, s.y); await page.mouse.down(); await t.wait(hold); await page.mouse.up(); await t.wait(0.03); },
    async drag(from, to, seconds = 0.4) {
      const a = await t.toScreen(from), b = await t.toScreen(to), steps = Math.max(4, Math.round(seconds * 30));
      await page.mouse.move(a.x, a.y); await page.mouse.down();
      for (let i = 1; i <= steps; i++) { await page.mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps); await t.wait(1 / 30); }
      await page.mouse.up();
    },
    async press(key, hold = 0.05) { await page.keyboard.down(key); await t.wait(hold); await page.keyboard.up(key); await t.wait(0.03); },
    async mash(count = 20) { const keys = ["a", "s", "d", "f", "j", "k", " ", "Enter", "1", "Escape", "Tab"]; for (let i = 0; i < count; i++) await t.press(keys[i % keys.length], 0.02); },
    async shot(label) { const f = path.join(outDir, `${name}_${String(t.shots.length + 1).padStart(2, "0")}_${label}.png`); await page.screenshot({ path: f }); t.shots.push(f); return f; },
    grab: () => page.evaluate(() => Kit.snapshot()),
    difference: (a, b, area) => page.evaluate(([a, b, area]) => Kit.difference(a, b, area), [a, b, area]),
  };
  return t;
}

const { chromium } = await loadPlaywright();
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const testDir = path.join(gameDir, "tests");
const tests = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter((f) => /^test_.*\.mjs$/.test(f) && f.includes(filter)).sort() : [];
const server = await serve();
const url = `http://127.0.0.1:${server.address().port}/index.html?test=1&seed=42`;
const browser = await chromium.launch();
let failed = 0;
const allShots = [];
console.log(`\n=== Game checks (${tests.length} test files) ===`);
for (const file of tests) {
  const name = file.replace(/^test_/, "").replace(/\.mjs$/, "");
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") pageErrors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.Kit && window.game, null, { timeout: 5000 }).catch(() => pageErrors.push("The game did not start (window.game missing)."));
  await page.waitForTimeout(300);
  console.log(`- ${name}`);
  const t = makeT(page, name);
  try {
    const mod = await import(path.join(testDir, file) + `?v=${Date.now()}`);
    await mod.default(t);
  } catch (e) {
    t.failures.push(`The test itself crashed: ${e.message}`);
    console.log(`  FAIL: the test crashed: ${e.message}`);
  }
  const kitErrors = await page.evaluate(() => (window.Kit ? Kit.errors : [])).catch(() => []);
  for (const err of [...pageErrors, ...kitErrors]) { t.failures.push(`Script error: ${err}`); console.log(`  SCRIPT ERROR: ${err.split("\n")[0]}`); }
  if (t.failures.length) { failed++; console.log(`  FAILED ${t.failures.length} of ${t.checks} checks`); }
  else console.log(`  PASS (${t.checks} checks)`);
  allShots.push(...t.shots);
  await page.close();
}
await browser.close();
server.close();
console.log("\nScreenshots:");
for (const s of allShots) console.log(`  ${path.relative(gameDir, s)}`);
const ok = failed === 0 && tests.length > 0;
console.log(`\nRESULT: ${ok ? "PASS" : "FAIL"}`);
process.exit(ok ? 0 : 1);
