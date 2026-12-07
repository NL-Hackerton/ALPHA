// Shared paths, config, process helpers and the HTML-to-PNG renderer.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = join(ROOT, "out");
export const WORK = join(ROOT, ".work");
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 30;

export function ensureDir(dir) {
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** `--name value` and `--flag` arguments as an object. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) args[item.slice(2)] = true;
    else {
      args[item.slice(2)] = next;
      i += 1;
    }
  }
  return args;
}

/** video/config.json, with the deck's team file as fallback for the two addresses. */
export function loadConfig() {
  const config = JSON.parse(readFileSync(join(ROOT, "config.json"), "utf8"));
  const team = join(ROOT, "..", "deck", "data", "team.json");
  if (existsSync(team)) {
    const data = JSON.parse(readFileSync(team, "utf8"));
    config.liveUrl ||= data.live_url ?? "";
    config.repoUrl ||= data.repo_url ?? "";
  }
  return config;
}

export function run(command, args, { quiet = true, env } = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { env: env ?? process.env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      if (!quiet) process.stderr.write(chunk);
    });
    child.on("error", fail);
    child.on("close", (code) => {
      if (code === 0) done({ stdout, stderr });
      else fail(new Error(`${command} exited with ${code}\n${stderr.slice(-3000)}`));
    });
  });
}

export const ffmpeg = (args, options) =>
  run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], options);

export async function probe(file) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-print_format", "json", "-show_format", "-show_streams", file,
  ]);
  return JSON.parse(stdout);
}

export async function durationOf(file) {
  return Number((await probe(file)).format.duration);
}

const font = (pkg, file) =>
  pathToFileURL(join(ROOT, "node_modules", "@ibm", pkg, "fonts", "complete", "woff2", file)).href;

// IBM Carbon tokens (Gray 100 and Gray 10 themes) and the two typefaces.
export const BASE_CSS = `
@font-face { font-family: "IBM Plex Sans KR"; font-weight: 300; src: url("${font("plex-sans-kr", "hinted/IBMPlexSansKR-Light.woff2")}") format("woff2"); }
@font-face { font-family: "IBM Plex Sans KR"; font-weight: 400; src: url("${font("plex-sans-kr", "hinted/IBMPlexSansKR-Regular.woff2")}") format("woff2"); }
@font-face { font-family: "IBM Plex Sans KR"; font-weight: 600; src: url("${font("plex-sans-kr", "hinted/IBMPlexSansKR-SemiBold.woff2")}") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 400; src: url("${font("plex-mono", "IBMPlexMono-Regular.woff2")}") format("woff2"); }
:root {
  --blue-60: #0f62fe;
  --support-error: #da1e28;
  --support-success: #24a148;
}
.g100 {
  --background: #161616; --layer: #262626; --layer-accent: #393939;
  --text-primary: #f4f4f4; --text-secondary: #c6c6c6;
  --border-subtle: #525252; --border-strong: #8d8d8d;
}
.g10 {
  --background: #f4f4f4; --layer: #ffffff; --layer-accent: #e0e0e0;
  --text-primary: #161616; --text-secondary: #525252;
  --border-subtle: #e0e0e0; --border-strong: #8d8d8d;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: transparent; }
body {
  width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden;
  font-family: "IBM Plex Sans KR", sans-serif; font-synthesis: none;
  font-weight: 400; word-break: keep-all; overflow-wrap: break-word;
  font-variant-numeric: tabular-nums;
}
.mono { font-family: "IBM Plex Mono", monospace; }
`;

export function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

/**
 * Renders HTML bodies to 1920x1080 PNG files with one headless Chromium.
 * items: [{ file, body, css?, transparent?, clip? }]. Throws when text overflows
 * an element marked data-fit.
 */
export async function renderPngs(items) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    for (const item of items) {
      // A file URL (not setContent) so the local font files may load.
      const html = `${item.file}.html`;
      writeFileSync(
        html,
        `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${BASE_CSS}${item.css ?? ""}</style></head><body>${item.body}</body></html>`,
      );
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll("[data-fit]")) {
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 10) {
            out.push(`overflow: ${el.textContent.trim().slice(0, 60)}`);
          }
        }
        for (const face of document.fonts) if (face.status === "error") out.push(`font: ${face.family}`);
        if (![...document.fonts].some((face) => face.status === "loaded")) out.push("no web font loaded");
        return out;
      });
      if (problems.length > 0) throw new Error(`${item.file}: ${problems.join("; ")}`);
      await page.screenshot({ path: item.file, omitBackground: item.transparent === true, clip: item.clip });
      rmSync(html);
    }
  } finally {
    await browser.close();
  }
}
