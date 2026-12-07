// Contact sheets for review: one frame every N seconds, four frames per sheet.
// usage: node frames.mjs out/demo-draft.mp4 [--every 5] [--out out/frames/demo]
import { readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { durationOf, ensureDir, ffmpeg, OUT, parseArgs } from "./lib/common.mjs";

const file = process.argv[2];
if (!file || file.startsWith("--")) throw new Error("usage: node frames.mjs <video> [--every 5] [--out dir]");
const args = parseArgs(process.argv.slice(3));
const every = Number(args.every ?? 5);
const dir = String(args.out ?? join(OUT, "frames", basename(file).replace(/\.[^.]+$/, "")));
rmSync(dir, { recursive: true, force: true });
ensureDir(dir);
await ffmpeg([
  "-i", file,
  // The last frame is repeated so the final, partly filled sheet is written too.
  "-vf", `fps=1/${every}:round=down,scale=960:540,tpad=stop_mode=clone:stop=3,tile=2x2:padding=8:margin=8:color=0x8d8d8d`,
  "-fps_mode", "passthrough",
  join(dir, "sheet-%02d.png"),
]);
const seconds = await durationOf(file);
console.log(`${dir}: ${readdirSync(dir).length} sheets for ${seconds.toFixed(1)} s, each covers ${every * 4} s (left to right, top to bottom)`);
