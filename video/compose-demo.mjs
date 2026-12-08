// Builds the demo video from the raw recording and its timeline: removes the
// marked waits, adds the intro and outro cards, the caption band and the music bed.
// usage: node compose-demo.mjs --music music/bed.mp3 [--out out/demo-final.mp4]
//        node compose-demo.mjs --no-music         (final checks, silent track, out/demo-final-nobgm.mp4)
//        node compose-demo.mjs --draft            (silent track, placeholders allowed)
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ensureDir, ffmpeg, FPS, HEIGHT, loadConfig, OUT, parseArgs, probe, renderPngs, WIDTH, WORK } from "./lib/common.mjs";
import { musicBed } from "./lib/audio.mjs";
import { BAND, SCREEN } from "./lib/driver.mjs";
import { editedTime, keptIntervals, removedIntervals } from "./lib/timeline.mjs";
import { captionBand, DEMO_CSS, introCard, outroCard } from "./demo/overlays.mjs";
import { intro, outro, scenes as sceneDefs } from "./demo/scenes.mjs";

const MIN_SECONDS = 170;
const MAX_SECONDS = 178;
const TARGET_SECONDS = 175;
const MUSIC_LUFS = -20;

const args = parseArgs();
const draft = args.draft === true;
const config = loadConfig();
const timeline = JSON.parse(readFileSync(resolve(String(args.timeline ?? join(OUT, "demo-timeline.json"))), "utf8"));
const raw = join(OUT, timeline.video);
const noMusic = args["no-music"] === true;
const outFile = resolve(String(args.out ?? join(OUT, draft ? "demo-draft.mp4" : noMusic ? "demo-final-nobgm.mp4" : "demo-final.mp4")));

if (!draft) {
  const missing = [];
  if (!args.music && !noMusic) missing.push("--music <file> (or --no-music)");
  if (!config.liveUrl) missing.push("config.json liveUrl");
  if (!config.repoUrl) missing.push("config.json repoUrl");
  if (!timeline.complete) missing.push("a complete recording (timeline.complete is false)");
  if (timeline.cluster !== "devnet") missing.push(`a devnet recording (this one is ${timeline.cluster})`);
  if (missing.length > 0) throw new Error(`final render needs: ${missing.join(", ")}. Use --draft for a test render.`);
}

// ---- timing ----
const removed = removedIntervals(timeline);
const bodyStart = timeline.scenes[0].start;
const bodyEnd = timeline.scenes.at(-1).end;
const kept = keptIntervals(removed, bodyStart, bodyEnd);
const bodySeconds = kept.reduce((sum, [from, to]) => sum + (to - from), 0);
let speed = 1;
const natural = intro.seconds + bodySeconds + outro.seconds;
if (natural < MIN_SECONDS || natural > MAX_SECONDS) {
  speed = (TARGET_SECONDS - intro.seconds - outro.seconds) / bodySeconds;
  const allowed = speed >= 0.93 && speed <= 1.07;
  const message = `edited length ${natural.toFixed(1)} s is outside ${MIN_SECONDS}-${MAX_SECONDS} s; playback factor ${speed.toFixed(3)}`;
  if (!allowed && !draft) throw new Error(`${message} exceeds 7 %. Change scene budgets and record again.`);
  if (!allowed) {
    console.warn(`${message} exceeds 7 %; draft keeps natural speed`);
    speed = 1;
  } else console.log(message);
}
const total = intro.seconds + bodySeconds * speed + outro.seconds;
// Raw recording time -> time in the finished video.
const at = (t) => intro.seconds + (editedTime(removed, t) - editedTime(removed, bodyStart)) * speed;

// "{cu}" -> measured compute units of the transaction the caption names.
function withMeasured(text, scene) {
  if (!text.includes("{cu}")) return text;
  const tx = scene.transactions.find((item) => item.ok && text.includes(item.instruction.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)));
  return text.replace("{cu}", tx?.computeUnits ? ` ${tx.computeUnits.toLocaleString("en-US")} CU` : "");
}

// ---- overlays ----
const dir = ensureDir(join(WORK, "demo-overlays"));
const facts = { config, programId: timeline.programId, cluster: timeline.cluster };
const items = [
  { file: join(dir, "intro.png"), body: introCard(facts), css: DEMO_CSS },
  { file: join(dir, "outro.png"), body: outroCard(facts), css: DEMO_CSS },
];
const bands = [];
const short = [];
for (const scene of timeline.scenes) {
  scene.captions.forEach((caption, i) => {
    const file = join(dir, `${scene.id}-${i}.png`);
    items.push({
      file,
      css: DEMO_CSS,
      clip: { x: 0, y: HEIGHT - BAND, width: WIDTH, height: BAND },
      body: captionBand({ index: scene.index, total: sceneDefs.length, title: scene.title, text: withMeasured(caption.text, scene) }),
    });
    bands.push({ file, from: at(caption.start), to: at(caption.end) });
    if (at(caption.end) - at(caption.start) < 4) short.push(`${scene.id} "${caption.text.slice(0, 20)}" ${(at(caption.end) - at(caption.start)).toFixed(1)} s`);
  });
}
if (short.length > 0) {
  const message = `captions shown for less than 4 s: ${short.join("; ")}`;
  if (!draft) throw new Error(`${message}. Record again with the current scenes.`);
  console.warn(message);
}
await renderPngs(items);

// The band captions as a subtitle file, for the YouTube caption track.
{
  const stamp = (t) => {
    const ms = Math.round(t * 1000);
    const pad = (n, width = 2) => String(n).padStart(width, "0");
    return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
  };
  const cues = timeline.scenes.flatMap((scene) =>
    scene.captions.map((caption) => ({ from: at(caption.start), to: at(caption.end), text: withMeasured(caption.text, scene) })),
  );
  writeFileSync(
    outFile.replace(/\.mp4$/, ".srt"),
    cues.map((cue, i) => `${i + 1}\n${stamp(cue.from)} --> ${stamp(cue.to - 0.05)}\n${cue.text}\n`).join("\n"),
  );
}

// ---- filter graph ----
const music = await musicBed({
  file: args.music ? resolve(String(args.music)) : null,
  seconds: total,
  targetLufs: MUSIC_LUFS,
  workFile: join(dir, "bed.wav"),
});
console.log(music.note);

const inputs = ["-i", raw, "-loop", "1", "-framerate", String(FPS), "-t", String(intro.seconds), "-i", items[0].file,
  "-loop", "1", "-framerate", String(FPS), "-t", String(outro.seconds), "-i", items[1].file];
for (const band of bands) inputs.push("-i", band.file);
const musicIndex = 3 + bands.length;
inputs.push(...music.inputs);

const select = kept.map(([from, to]) => `between(t,${from.toFixed(3)},${to.toFixed(3)})`).join("+");
const graph = [
  // Screen on top, caption band below: the band never covers the product screen.
  `[0:v]fps=${FPS},select='${select}',setpts=N/(${FPS}*TB),setpts=${speed.toFixed(5)}*PTS,fps=${FPS},scale=${SCREEN.width}:${SCREEN.height}:flags=lanczos,pad=${WIDTH}:${HEIGHT}:0:0:color=0x161616,setsar=1,format=yuv420p[b0]`,
];
bands.forEach((band, i) => {
  const from = (band.from - intro.seconds).toFixed(3);
  const to = (band.to - intro.seconds).toFixed(3);
  graph.push(`[b${i}][${3 + i}:v]overlay=0:${HEIGHT - BAND}:enable='gte(t,${from})*lt(t,${to})'[b${i + 1}]`);
});
graph.push(
  `[1:v]format=yuv420p,setsar=1[intro]`,
  `[2:v]format=yuv420p,setsar=1[outro]`,
  `[intro][b${bands.length}][outro]concat=n=3:v=1:a=0[v]`,
);
graph.push(`[${musicIndex}:a]${music.filter}[a]`);

await ffmpeg([
  ...inputs,
  "-filter_complex", graph.join(";"),
  "-map", "[v]", "-map", "[a]",
  "-t", total.toFixed(3),
  "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS),
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
  "-movflags", "+faststart",
  outFile,
]);

const info = await probe(outFile);
const video = info.streams.find((stream) => stream.codec_type === "video");
const audio = info.streams.find((stream) => stream.codec_type === "audio");
console.log(
  `${outFile}\n  ${Number(info.format.duration).toFixed(2)} s, ${video.codec_name} ${video.width}x${video.height} ${video.r_frame_rate}, ${audio.codec_name} ${audio.sample_rate} Hz`,
);
for (const scene of timeline.scenes) {
  console.log(`  ${scene.index} ${scene.id}: ${at(scene.start).toFixed(1)}-${at(scene.end).toFixed(1)} s, captions ${scene.captions.map((c) => (at(c.end) - at(c.start)).toFixed(1)).join(" / ")} s`);
}
const seconds = Number(info.format.duration);
if (!draft && (seconds < MIN_SECONDS || seconds > MAX_SECONDS)) throw new Error(`length ${seconds.toFixed(1)} s is outside ${MIN_SECONDS}-${MAX_SECONDS} s`);
