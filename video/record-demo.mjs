// Records the demo by driving the live app with real transactions.
// usage: node record-demo.mjs --base http://localhost:3200 [--only id,id] [--headed]
//        [--explorer auto|always|never] [--hold-scale 1]
import { copyFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { ensureDir, OUT, parseArgs, WORK } from "./lib/common.mjs";
import { CURSOR_SCRIPT, Driver, SCALE, SCREEN, VIEW } from "./lib/driver.mjs";
import { scenes } from "./demo/scenes.mjs";

const args = parseArgs();
const base = String(args.base ?? process.env.ALPHA_BASE_URL ?? "http://localhost:3200").replace(/\/$/, "");
const only = args.only ? String(args.only).split(",") : null;

const statusResponse = await fetch(`${base}/api/status`);
if (!statusResponse.ok) throw new Error(`${base}/api/status answered ${statusResponse.status}`);
const status = await statusResponse.json();
if (!status.sessionsOpen) throw new Error("the app reports sessions closed (relayer balance)");
if (!status.referencePoolId) throw new Error("the app has no reference pool; scene 1 needs it");

ensureDir(OUT);
const rawDir = join(WORK, "raw");
rmSync(rawDir, { recursive: true, force: true });
ensureDir(rawDir);

// The screen area of the frame (1920x960) at 150 % display scaling: Chromium
// renders 1280x640 CSS px and the recorder captures the device pixels.
const browser = await chromium.launch({
  headless: !args.headed,
  args: [`--force-device-scale-factor=${SCALE}`, `--window-size=${VIEW.width},${VIEW.height}`],
});
const context = await browser.newContext({
  viewport: null,
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  reducedMotion: "no-preference",
  recordVideo: { dir: rawDir, size: { width: SCREEN.width, height: SCREEN.height } },
});
await context.addInitScript(CURSOR_SCRIPT);

const startedAt = performance.now();
const page = await context.newPage();
const driver = new Driver(page, {
  base,
  cluster: status.cluster,
  startedAt,
  holdScale: Number(args["hold-scale"] ?? 1),
  explorerMode: String(args.explorer ?? "auto"),
});

let failed = null;
try {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.mouse.move(driver.mouse.x, driver.mouse.y);
  await page.getByRole("heading", { level: 1, name: "개요" }).waitFor({ state: "visible" });
  await page.getByRole("heading", { name: "총량 대사" }).waitFor({ state: "visible", timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  const view = await page.evaluate(() => [window.innerWidth, window.innerHeight, window.devicePixelRatio]);
  if (view[0] !== VIEW.width || view[1] !== VIEW.height || view[2] !== SCALE) throw new Error(`unexpected viewport ${view.join(" x ")}`);
  await page.waitForTimeout(800);

  for (const [index, scene] of scenes.entries()) {
    if (only && !only.includes(scene.id)) continue;
    driver.beginScene(scene, index);
    const sceneStart = driver.scene.start;
    await scene.run(driver);
    await driver.settleCaption();
    const used = driver.editedSince(sceneStart);
    // With --hold-scale below 1 the budget shrinks by the time the holds gave up.
    const budget = scene.budget - (1 - driver.holdScale) * driver.scene.heldSeconds;
    if (used < budget) await page.waitForTimeout((budget - used) * 1000);
    driver.endScene();
    console.log(
      `${index + 1} ${scene.id}: edited ${Math.max(used, budget).toFixed(1)} s (actions ${used.toFixed(1)} s, budget ${budget.toFixed(1)} s)${used > budget + 0.5 ? "  OVER" : ""}`,
    );
  }
  await page.waitForTimeout(400);
} catch (error) {
  failed = error;
  await page.screenshot({ path: join(OUT, "record-failure.png") }).catch(() => {});
}

const video = page.video();
await context.close();
await browser.close();

const rawFile = join(OUT, "demo-raw.webm");
copyFileSync(await video.path(), rawFile);

const timeline = {
  base,
  cluster: status.cluster,
  programId: status.programId,
  recordedAt: new Date().toISOString(),
  video: "demo-raw.webm",
  complete: failed === null && only === null,
  scenes: driver.scenes,
  cuts: driver.cuts,
  waits: driver.waits.map((wait) => ({ from: Number(wait.from.toFixed(2)), to: Number(wait.to.toFixed(2)) })),
  transactions: driver.results,
};
writeFileSync(join(OUT, "demo-timeline.json"), `${JSON.stringify(timeline, null, 2)}\n`);

const sent = driver.results.length;
const rejected = driver.results.filter((tx) => !tx.ok).length;
console.log(`transactions: ${sent} (confirmed ${sent - rejected}, rejected ${rejected})`);
console.log(`raw video: ${rawFile}`);
if (failed) {
  console.error(`recording stopped: ${failed.message}\nscreenshot: ${join(OUT, "record-failure.png")}`);
  process.exit(1);
}
