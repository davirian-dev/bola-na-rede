// QA 390px do boneco 3D integrado: nova carreira, editor (idade/cenas)
// e dashboard. Uso: BASE_URL=http://127.0.0.1:3100 node scripts/qa-chibi3d.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("/home/hatch/workspace/tools/playwright-qa/package.json");
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://127.0.0.1:3100";
const OUT = process.env.OUT || "/tmp";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/home/hatch/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome",
  args: ["--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const requests = [];
page.on("request", (r) => { if (r.url().includes("/chibi3d/")) requests.push(r.url()); });
async function waitChibi() {
  await page.waitForSelector('iframe[src*="/chibi3d/"]', { timeout: 30000 });
  for (let i = 0; i < 60; i++) {
    const frame = page.frames().filter((f) => f.url().includes("/chibi3d/")).pop();
    if (frame) {
      const ready = await frame.evaluate(() => Boolean(window.__glbReady && window.__ready)).catch(() => false);
      if (ready) return frame;
    }
    await page.waitForTimeout(500);
  }
  throw new Error("chibi3d nao ficou pronto");
}
await page.goto(BASE + "/new-career", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
await page.getByText("Modo Jogador").click();
let frame = await waitChibi();
await page.locator('iframe[src*="/chibi3d/"]').first().scrollIntoViewIfNeeded();
await page.waitForTimeout(1200);
await page.screenshot({ path: OUT + "/jogo-nova-carreira-390.png" });
console.log("nova-carreira", await frame.evaluate(() => window.__age));
await page.getByRole("button", { name: /Personalizar Cabelo/ }).click();
frame = await waitChibi();
await page.getByRole("button", { name: "35a" }).click({ force: true });
await page.waitForTimeout(800);
await page.screenshot({ path: OUT + "/jogo-editor-veterano-390.png" });
console.log("editor", await frame.evaluate(() => window.__age));
await page.getByText("Terno VIP", { exact: true }).click({ force: true });
await page.waitForTimeout(800);
await page.screenshot({ path: OUT + "/jogo-editor-terno-390.png" });
await page.goto(BASE + "/jogar", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /Jogar agora/ }).click();
await page.waitForURL(/dashboard/, { timeout: 30000 });
frame = await waitChibi();
await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded" });
frame = await waitChibi();
const pular = page.getByText("Pular", { exact: true });
if (await pular.count()) await pular.first().click({ force: true }).catch(() => {});
await page.locator('iframe[src*="/chibi3d/"]').first().scrollIntoViewIfNeeded();
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT + "/jogo-dashboard-390.png" });
console.log("dashboard", await frame.evaluate(() => window.__age), "requests chibi3d:", requests.length);
const beforeBasico = requests.length;
await page.addInitScript(() => {
  Object.defineProperty(navigator, "deviceMemory", { get: () => 1 });
  Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
});
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
const pular2 = page.getByText("Pular", { exact: true });
if (await pular2.count()) await pular2.first().click({ force: true }).catch(() => {});
const iframesBasico = await page.locator('iframe[src*="/chibi3d/"]').count();
console.log("basico iframes", iframesBasico, "requests novos", requests.length - beforeBasico);
if (iframesBasico !== 0 || requests.length !== beforeBasico) throw new Error("Básico baixou pacote 3D");
await page.screenshot({ path: OUT + "/jogo-dashboard-basico-390.png" });
await browser.close();
console.log("OK qa-chibi3d ->", OUT);
