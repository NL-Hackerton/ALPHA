// Recording driver: a visible cursor, eased pointer moves, slow scrolling,
// transaction capture and timeline marks. It only sends real input events;
// page values and state are never written from here.
import { editedTime, removedIntervals } from "./timeline.mjs";

// Injected into the recorded context only. The app's own cursor is not part
// of a Chromium screen recording, so a pointer image follows the mouse.
export const CURSOR_SCRIPT = `
(() => {
  if (window.top !== window) return;
  const make = () => {
    if (document.getElementById("__rec_cursor")) return;
    const el = document.createElement("div");
    el.id = "__rec_cursor";
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);will-change:transform";
    el.innerHTML = '<svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><path d="M5 3l0 19 5-4.6 3.4 7.4 3-1.4-3.4-7.3 6.8-.3z" fill="#161616" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const ring = document.createElement("div");
    ring.style.cssText = "position:absolute;left:-13px;top:-15px;width:36px;height:36px;border:3px solid #0f62fe;border-radius:50%;opacity:0";
    el.appendChild(ring);
    document.documentElement.appendChild(el);
    const place = (x, y) => { el.style.transform = "translate(" + (x - 5) + "px," + (y - 3) + "px)"; };
    const saved = sessionStorage.getItem("__rec_cursor");
    if (saved) { const [x, y] = saved.split(",").map(Number); place(x, y); }
    window.addEventListener("mousemove", (e) => { place(e.clientX, e.clientY); sessionStorage.setItem("__rec_cursor", e.clientX + "," + e.clientY); }, true);
    window.addEventListener("mousedown", () => { ring.style.opacity = "1"; }, true);
    window.addEventListener("mouseup", () => { setTimeout(() => { ring.style.opacity = "0"; }, 220); }, true);
  };
  if (document.documentElement) make();
  document.addEventListener("DOMContentLoaded", make);
})();
`;

// A caption stays at least 4 s after the edit, even at the fastest allowed playback.
const MIN_CAPTION_SECONDS = 4.3;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

// The finished frame is 1920x1080: the top 1920x960 is the screen, the bottom
// 1920x120 is the caption band. The screen is recorded at 150 % display
// scaling, so the page lays out at 1280x640 CSS px.
export const SCALE = 1.5;
export const BAND = 120;
export const SCREEN = { width: 1920, height: 1080 - BAND };
export const VIEW = { width: SCREEN.width / SCALE, height: SCREEN.height / SCALE };
// Readable area in CSS px: below the app header.
export const SAFE_TOP = 56;
export const SAFE_BOTTOM = VIEW.height - 8;

export class Driver {
  constructor(page, { base, cluster, startedAt, holdScale = 1, explorerMode = "auto" }) {
    this.page = page;
    this.base = base;
    this.cluster = cluster;
    this.startedAt = startedAt;
    this.holdScale = holdScale;
    this.explorerMode = explorerMode;
    this.mouse = { x: VIEW.width / 2, y: 300 };
    this.scenes = [];
    this.cuts = [];
    this.waits = [];
    this.scene = null;
    this.fast = false;
    this.results = [];
    this.failure = null;
    page.on("response", (response) => void this.#capture(response));
  }

  now() {
    return (performance.now() - this.startedAt) / 1000;
  }

  /** Seconds of edited video since the given raw time. */
  editedSince(rawStart) {
    const removed = removedIntervals({ cuts: this.cuts, waits: this.waits });
    return editedTime(removed, this.now()) - editedTime(removed, rawStart);
  }

  async #capture(response) {
    const request = response.request();
    if (request.method() !== "POST") return;
    const path = new URL(response.url()).pathname;
    const isAction = /\/api\/send$|\/api\/session$|\/actions\/(?!build-)[a-z-]+$/.test(path);
    if (!isAction) return;
    let body = null;
    try {
      body = await response.json();
    } catch {
      return;
    }
    const list = Array.isArray(body?.setupTransactions) ? body.setupTransactions : body?.signature ? [body] : [];
    const at = this.now();
    for (const tx of list) {
      const record = {
        at: Number(at.toFixed(2)),
        instruction: tx.instruction,
        ok: tx.ok,
        signature: tx.signature,
        error: tx.error ? `${tx.error.name}: ${tx.error.reason}` : null,
        feeLamports: tx.feeLamports,
        computeUnits: tx.computeUnits,
        explorerUrl: tx.explorerUrl,
      };
      this.results.push(record);
      this.scene?.transactions.push(record);
    }
    if (list.length === 0 && body?.error) this.failure = `${path}: ${body.error.reason}`;
  }

  // ---- timeline marks ----

  beginScene(def, index) {
    this.scene = {
      id: def.id,
      index: index + 1,
      title: def.title,
      start: Number(this.now().toFixed(2)),
      end: null,
      captions: [{ text: def.captions[0], start: Number(this.now().toFixed(2)) }],
      transactions: [],
      explorer: [],
    };
    this.captionTexts = def.captions;
    this.scenes.push(this.scene);
  }

  endScene() {
    this.scene.end = Number(this.now().toFixed(2));
    const captions = this.scene.captions;
    captions.forEach((caption, i) => {
      caption.end = i + 1 < captions.length ? captions[i + 1].start : this.scene.end;
    });
    this.scene = null;
  }

  /** Waits until the caption on screen has been up long enough to read. */
  async settleCaption() {
    const shown = this.editedSince(this.scene.captions.at(-1).start);
    if (shown < MIN_CAPTION_SECONDS) await sleep((MIN_CAPTION_SECONDS - shown) * 1000);
  }

  /** Switches the caption band to the scene's nth caption from now on. */
  async caption(index) {
    const text = this.captionTexts[index];
    if (text === undefined) throw new Error(`scene ${this.scene.id}: caption ${index} missing`);
    await this.settleCaption();
    this.scene.captions.push({ text, start: Number(this.now().toFixed(2)) });
  }

  /** Runs preparation steps that the edit removes from the video. */
  async cut(reason, steps) {
    const from = this.now();
    this.fast = true;
    try {
      await steps();
    } finally {
      this.fast = false;
    }
    this.cuts.push({ from: Number(from.toFixed(2)), to: Number(this.now().toFixed(2)), reason });
  }

  // ---- pointer ----

  async hold(seconds) {
    await sleep(seconds * 1000 * (this.fast ? 0.15 : this.holdScale));
  }

  async moveToPoint(x, y) {
    const from = { ...this.mouse };
    const distance = Math.hypot(x - from.x, y - from.y);
    const duration = this.fast ? 60 : Math.min(850, 260 + distance * 0.7);
    const steps = Math.max(2, Math.round(duration / 16));
    for (let i = 1; i <= steps; i += 1) {
      const p = ease(i / steps);
      await this.page.mouse.move(from.x + (x - from.x) * p, from.y + (y - from.y) * p);
      await sleep(duration / steps);
    }
    this.mouse = { x, y };
  }

  async #box(locator) {
    await locator.waitFor({ state: "visible", timeout: 30_000 });
    const box = await locator.boundingBox();
    if (!box) throw new Error("element has no box");
    return box;
  }

  /** Brings the element into the readable area with a slow wheel scroll. */
  async reveal(locator, { top = null, slow = false } = {}) {
    let box = await this.#box(locator);
    const fits = box.y >= SAFE_TOP && box.y + Math.min(box.height, 400) <= SAFE_BOTTOM;
    if (fits && top === null) return box;
    const target = top ?? Math.max(SAFE_TOP + 24, (SAFE_TOP + SAFE_BOTTOM) / 2 - box.height / 2);
    await this.scrollBy(box.y - target, { slow });
    return this.#box(locator);
  }

  async scrollBy(delta, { slow = false } = {}) {
    if (Math.abs(delta) < 4) return;
    const pace = slow ? 6 : 2;
    const duration = this.fast ? 80 : Math.min(slow ? 4500 : 2200, Math.max(600, Math.abs(delta) * pace));
    const steps = Math.max(2, Math.round(duration / 16));
    let done = 0;
    for (let i = 1; i <= steps; i += 1) {
      const next = delta * ease(i / steps);
      await this.page.mouse.wheel(0, next - done);
      done = next;
      await sleep(duration / steps);
    }
    await sleep(this.fast ? 50 : 200);
  }

  async scrollTop() {
    const y = await this.page.evaluate(() => window.scrollY);
    await this.scrollBy(-y);
  }

  async moveTo(locator, options) {
    const box = await this.reveal(locator, options);
    await this.moveToPoint(box.x + Math.min(box.width / 2, 220), box.y + box.height / 2);
  }

  async click(locator, { settle = 0.5 } = {}) {
    await this.moveTo(locator);
    await sleep(this.fast ? 30 : 130);
    await this.page.mouse.down();
    await sleep(70);
    await this.page.mouse.up();
    await this.hold(settle);
  }

  /** Replaces the value of a text or number field by typing. */
  async type(locator, text) {
    await this.click(locator, { settle: 0.2 });
    await this.page.keyboard.press("ControlOrMeta+A");
    await this.page.keyboard.type(String(text), { delay: this.fast ? 10 : 90 });
    await this.hold(0.4);
  }

  // ---- app-level steps ----

  /** Resolves once no loading skeleton has been on the page for half a second (it may show up late). */
  async loaded() {
    const skeleton = this.page.locator(".cds--skeleton, .cds--skeleton__text");
    const deadline = Date.now() + 60_000;
    let clearSince = null;
    while (Date.now() < deadline) {
      if ((await skeleton.count()) > 0) clearSince = null;
      else clearSince ??= Date.now();
      if (clearSince !== null && Date.now() - clearSince >= 500) return;
      await sleep(80);
    }
  }

  /** Clicks a button that sends a transaction and waits for its result on screen. */
  async tx(locator, { confirm = null, result } = {}) {
    const before = this.results.length;
    await this.click(locator, { settle: confirm ? 0.9 : 0 });
    if (confirm) await this.click(confirm, { settle: 0 });
    const from = this.now();
    const deadline = Date.now() + 90_000;
    while (this.results.length === before) {
      if (this.failure) throw new Error(`request failed: ${this.failure}`);
      if (Date.now() > deadline) throw new Error("no transaction result within 90 s");
      await sleep(50);
    }
    if (result) await result.waitFor({ state: "visible", timeout: 30_000 });
    await this.loaded();
    this.waits.push({ from: Number(from.toFixed(2)), to: Number(this.now().toFixed(2)) });
    return this.results.at(-1);
  }

  /**
   * Holds on the result, and on devnet also shows the transaction on
   * explorer.solana.com in the same tab: the summary (status, signature,
   * compute units), then the program logs. The scene stays on the explorer;
   * returnToApp() loads the app again before the next step.
   * A local validator has no public explorer page.
   */
  async holdOrExplorer(record, seconds, explorerSeconds = [2.4, 3]) {
    const wanted = this.explorerMode === "always" || (this.explorerMode === "auto" && this.cluster === "devnet");
    if (this.explorerMode === "never" || !wanted || !record?.explorerUrl) {
      await this.hold(seconds);
      return;
    }
    await this.hold(Math.min(seconds, 1.6));
    this.away = this.page.url();
    // Page loads are waits: the edit trims them like transaction confirmations.
    const from = this.now();
    await this.page.goto(record.explorerUrl, { waitUntil: "domcontentloaded" });
    await this.page.mouse.move(this.mouse.x, this.mouse.y);
    await this.page
      .getByText(/^(Success|Error)$/)
      .first()
      .waitFor({ state: "visible", timeout: 60_000 });
    const logs = this.page.getByRole("heading", { name: "Logs", exact: true });
    await logs.waitFor({ state: "visible", timeout: 60_000 });
    await sleep(600);
    this.waits.push({ from, to: this.now(), head: 0.15 });
    this.scene?.explorer.push({ signature: record.signature, at: Number(this.now().toFixed(2)) });
    await this.hold(explorerSeconds[0]);
    // The logs close the page. One wheel event jumps there; a gradual scroll that far would blur.
    await this.page.mouse.wheel(0, 20_000);
    await sleep(500);
    await this.hold(explorerSeconds[1]);
  }

  /** Loads the app again after an explorer visit; the edit removes the load. */
  async returnToApp() {
    if (!this.away) return;
    const from = this.now();
    await this.page.goto(this.away, { waitUntil: "domcontentloaded" });
    this.away = null;
    await this.page.mouse.move(this.mouse.x, this.mouse.y);
    await this.page.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
    await this.loaded();
    await sleep(300);
    this.waits.push({ from, to: this.now(), head: 0.05 });
  }
}
