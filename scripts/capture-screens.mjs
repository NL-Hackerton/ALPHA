#!/usr/bin/env node
// Captures the README and deck screenshots from a running Tidemark web app.
//
//   node scripts/capture-screens.mjs <base-url>
//   node scripts/capture-screens.mjs http://localhost:3100
//   node scripts/capture-screens.mjs https://alpha.example.vercel.app
//   node scripts/capture-screens.mjs <base-url> scrubber
//     only the scrubber reference pool: reads, no session, no transactions
//
// The script starts a new demo session on the given site and walks it far
// enough for every screen to show the state right after its action:
// subscription, activation, three voyage reports, three verifications, two
// settlements and one reconciliation. Each run therefore sends real
// transactions on the site's cluster.
//
// Output
//   deck/assets/screens/{overview,invest,report,verify,settle,registry}.png
//     1920x1080: a 1280x720 CSS viewport at a device scale factor of 1.5
//   deck/assets/screens/{scrubber-overview,scrubber-voyage,scrubber-failure}.png
//     the scrubber reference pool: overview, a paid voyage, the voyage that
//     pays nothing; same size
//   docs/images/{overview,verify}.png
//     1280 CSS pixels wide at scale 1, the top of the page
//
// Requires the ego-browser CLI on PATH; the capture runs inside it.
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const base = (process.argv[2] ?? "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("usage: node scripts/capture-screens.mjs <base-url>");
  process.exit(2);
}
const only = process.argv[3] ?? null;
if (only !== null && only !== "scrubber") {
  console.error("usage: node scripts/capture-screens.mjs <base-url> [scrubber]");
  process.exit(2);
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Runs inside ego-browser: `taskSpace` is its global, and nothing from the
// outer module is in scope.
async function capture({ base, root, only }) {
  const fs = await import("node:fs/promises");
  const task = await taskSpace("alpha screen capture");
  const page = await task.newPage();
  const deck = `${root}/deck/assets/screens`;
  const docs = `${root}/docs/images`;
  await fs.mkdir(deck, { recursive: true });
  await fs.mkdir(docs, { recursive: true });

  const metrics = (deviceScaleFactor) =>
    page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor, mobile: false });
  const settle = async () => {
    await page
      .waitForFunction(() => !document.querySelector(".cds--skeleton, .cds--skeleton__text, .cds--skeleton__placeholder"), undefined, { timeout: 30000 })
      .catch(() => {});
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(900);
  };
  const open = async (path) => {
    await page.goto(base + path);
    await settle();
  };
  const save = async (file, clip) => {
    const { data } = await page.cdp("Page.captureScreenshot", { format: "png", ...(clip ? { captureBeyondViewport: true, clip } : {}) });
    await fs.writeFile(file, Buffer.from(data, "base64"));
    console.log("saved", file);
  };
  // Viewport frame for the deck: 1280x720 CSS pixels rendered at 1920x1080.
  const frame = async (name) => {
    await page.evaluate(() => scrollTo(0, 0));
    // The pointer rests outside the content so no row is drawn hovered.
    await page.mouse.move(1270, 4);
    await page.waitForTimeout(200);
    await save(`${deck}/${name}.png`);
  };
  // Top of the page for the README: 1280 CSS pixels wide at scale 1.
  const top = async (name, height) => {
    await metrics(1);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    await save(`${docs}/${name}.png`, { x: 0, y: 0, width: 1280, height, scale: 1 });
    await metrics(1.5);
  };
  const act = async (label, confirm = false) => {
    await page.click(`loc=role:button[name='${label}']`);
    if (confirm) {
      const primary = ".cds--modal.is-visible .cds--modal-footer .cds--btn--primary";
      await page.waitForSelector(primary, { state: "visible" });
      await page.click(primary);
    }
    await page.waitForTimeout(150);
    await page.waitForFunction(
      () => !document.querySelector(".cds--inline-loading__animation .cds--loading") && document.querySelector("main .cds--actionable-notification"),
      undefined,
      { timeout: 90000 },
    );
    const text = await page.evaluate(() => document.querySelector("main .cds--actionable-notification").innerText.replace(/\s+/g, " "));
    if (!text.includes("확정")) throw new Error(`${label}: ${text}`);
    await page.waitForTimeout(800);
  };
  // Steps that are not photographed go straight to the app's own API, with
  // the session cookie of this page.
  const send = async (poolId, action, body) => {
    const result = await page.evaluate(
      async ({ url, body }) => {
        const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        return { status: response.status, body: await response.json() };
      },
      { url: `/api/pools/${poolId}/actions/${action}`, body },
    );
    if (result.status !== 200 || result.body.ok !== true) throw new Error(`${action}: ${JSON.stringify(result.body)}`);
  };

  await metrics(1.5);
  // Overlay scrollbars would otherwise be caught while they fade out.
  await page.cdp("Emulation.setScrollbarsHidden", { hidden: true });
  if (only !== "scrubber") {
    await open("/");
    await page.click("loc=role:button[name='새 데모 시작']");
    await page.waitForFunction(
      () => [...document.querySelectorAll(".cds--modal.is-visible .cds--inline-loading__text")].some((e) => e.textContent === "확정"),
      undefined,
      { timeout: 240000 },
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    const { poolId } = await page.evaluate(() => JSON.parse(localStorage.getItem("alpha.session")));
    const pool = await page.evaluate((id) => fetch(`/api/pools/${id}`).then((r) => r.json()), poolId);
    const [first, second, third] = pool.voyages.map((v) => ({ imo: v.imo, voyageNo: v.voyageNo }));

    await open("/invest");
    await act("청약 반영");
    await frame("invest");

    await send(poolId, "activate", {});
    await open("/report");
    await act("운항보고 제출");
    await frame("report");
    await send(poolId, "submit", second);
    await send(poolId, "submit", third);

    await open("/verify");
    await act("검증 승인", true);
    await frame("verify");
    await top("verify", 1180);
    await send(poolId, "verify", { ...second, approve: true });
    await send(poolId, "verify", { ...third, approve: true });

    await open("/settle");
    await act("지급액 입금", true);
    await frame("settle");
    await send(poolId, "settle", third);

    await open("/registry");
    await act("대사 실행");
    await frame("registry");

    await open("/");
    await frame("overview");
    await top("overview", 1180);
  }

  // The scrubber reference pool is read-only: its screens need no session.
  await open("/");
  if (only === "scrubber") {
    // A session left in this browser by an earlier run would add its own
    // tags and buttons to the pool bar.
    await page.evaluate(() => localStorage.removeItem("alpha.session"));
  }
  const status = await page.evaluate(() => fetch("/api/status").then((r) => r.json()));
  const scrubberPool = status.referencePools.find((p) => p.method === "priceSpread");
  if (scrubberPool) {
    const pool = await page.evaluate((id) => fetch(`/api/pools/${id}`).then((r) => r.json()), scrubberPool.id);
    const paid = pool.voyages.find((v) => v.priceSpread && v.priceSpread.payableKrw > 0);
    const unpaid = pool.voyages.find((v) => v.priceSpread && v.priceSpread.payableKrw === 0);
    // The address names the reference pool to show.
    await open(`/?pool=${scrubberPool.id}`);
    await frame("scrubber-overview");
    if (paid) {
      await open(`/voyages/${paid.imo}/${paid.voyageNo}`);
      await frame("scrubber-voyage");
    }
    if (unpaid) {
      await open(`/voyages/${unpaid.imo}/${unpaid.voyageNo}`);
      await frame("scrubber-failure");
    }
    // Leave the browser on the session pool when there is one.
    await page.evaluate(() => {
      if (localStorage.getItem("alpha.session")) localStorage.setItem("alpha.view", "mine");
    });
  } else {
    console.log("no scrubber reference pool on this site");
  }

  await task.finish({ keep: [] });
  console.log("done");
}

const script = `const capture = ${capture.toString()};\nawait capture(${JSON.stringify({ base, root, only })});\n`;
const run = spawnSync("ego-browser", ["nodejs"], { input: script, stdio: ["pipe", "inherit", "inherit"] });
process.exit(run.status ?? 1);
