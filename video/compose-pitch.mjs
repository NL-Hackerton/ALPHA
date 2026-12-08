// Builds the pitch video: scene images timed to the synthesized narration,
// the product clip for the closing segment, and the subtitle file (SRT).
// usage: node compose-pitch.mjs [--clip out/demo-raw.webm --clip-start 80] [--out out/pitch-final.mp4]
//        node compose-pitch.mjs --draft
// Run tts.mjs first. Without a clip, a draft leaves the closing segment out.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ensureDir, ffmpeg, FPS, HEIGHT, loadConfig, OUT, parseArgs, probe, WIDTH, WORK } from "./lib/common.mjs";
import { loudness } from "./lib/audio.mjs";
import { renderScenes } from "./pitch/render-scenes.mjs";
import { GAP_SECONDS, segments as script } from "./pitch/script.mjs";

const MIN_SECONDS = 165;
const MAX_SECONDS = 178;
const LEAD_SECONDS = 0.4;
const TAIL_SECONDS = 1.2;
const VOICE_LUFS = -16;

const args = parseArgs();
const draft = args.draft === true;
const config = loadConfig();
const manifest = JSON.parse(readFileSync(join(OUT, "tts", "manifest.json"), "utf8"));
const outFile = resolve(String(args.out ?? join(OUT, draft ? "pitch-draft.mp4" : "pitch-final.mp4")));

// ---- product clip ----
let clip = null;
const timelineFile = join(OUT, "demo-timeline.json");
if (args.clip) {
  clip = { file: resolve(String(args.clip)), start: Number(args["clip-start"] ?? 0) };
} else if (existsSync(timelineFile)) {
  // Default: the verification result of the recorded demo (savings computed on chain).
  const timeline = JSON.parse(readFileSync(timelineFile, "utf8"));
  // The price-spread verification when the recording has one, else the baseline one.
  const verify = timeline.scenes.find((scene) => scene.id === "scrubber-verify") ?? timeline.scenes.find((scene) => scene.id === "verify");
  const tx = verify?.transactions.find((item) => item.instruction.replace(/_/g, "").toLowerCase() === "verifyvoyage");
  const file = join(OUT, timeline.video);
  if (tx && existsSync(file)) clip = { file, start: Number(args["clip-start"] ?? tx.at + 0.4) };
}
if (clip && !existsSync(clip.file)) throw new Error(`clip not found: ${clip.file}`);

if (!draft) {
  const missing = [];
  if (!clip) missing.push("--clip <demo recording>");
  if (!config.liveUrl) missing.push("config.json liveUrl");
  if (!config.repoUrl) missing.push("config.json repoUrl");
  if (missing.length > 0) throw new Error(`final render needs: ${missing.join(", ")}. Use --draft for a test render.`);
}

// ---- timing ----
const { dir: sceneDir } = await renderScenes();
const included = manifest.segments.filter((segment) => {
  const def = script.find((item) => item.id === segment.id);
  const needsClip = def.shots.some((shot) => shot.clip);
  if (needsClip && !clip) console.warn(`segment "${segment.id}" left out: no product clip`);
  return !needsClip || clip;
});

const shots = [];
const cues = [];
const voices = [];
let cursor = LEAD_SECONDS;
included.forEach((segment, position) => {
  const def = script.find((item) => item.id === segment.id);
  const last = position === included.length - 1;
  const segmentEnd = cursor + segment.seconds + (last ? TAIL_SECONDS : GAP_SECONDS);
  const starts = def.shots
    .map((shot) => {
      const sentence = segment.sentences.find((item) => item.index >= shot.from);
      return sentence ? { shot, start: shot === def.shots[0] ? cursor : cursor + sentence.start } : null;
    })
    .filter(Boolean);
  starts.forEach((entry, i) => {
    shots.push({ ...entry.shot, segment: segment.id, start: entry.start, end: i + 1 < starts.length ? starts[i + 1].start : segmentEnd });
  });
  for (const sentence of segment.sentences) {
    cues.push({ start: cursor + sentence.start, end: cursor + sentence.end, text: sentence.text });
  }
  voices.push({ file: join(OUT, segment.file), start: cursor, pad: last ? TAIL_SECONDS : GAP_SECONDS });
  cursor = segmentEnd;
});
shots[0].start = 0;
const total = cursor;

// ---- narration track at the target loudness ----
const work = ensureDir(join(WORK, "pitch"));
const narration = join(work, "narration.wav");
{
  const inputs = voices.flatMap((voice) => ["-i", voice.file]);
  const graph = voices.map(
    (voice, i) =>
      `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,${i === 0 ? `adelay=${Math.round(LEAD_SECONDS * 1000)}:all=1,` : ""}apad=pad_dur=${voice.pad}[a${i}]`,
  );
  graph.push(`${voices.map((_, i) => `[a${i}]`).join("")}concat=n=${voices.length}:v=0:a=1[a]`);
  await ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[a]", narration]);
}
const measured = await loudness(narration);
const gain = VOICE_LUFS - measured.integrated;

// ---- video ----
const inputs = [];
const graph = [];
shots.forEach((shot, i) => {
  const seconds = (shot.end - shot.start).toFixed(3);
  if (shot.clip) {
    inputs.push("-ss", clip.start.toFixed(3), "-t", seconds, "-i", clip.file);
    inputs.push("-loop", "1", "-framerate", String(FPS), "-t", seconds, "-i", join(sceneDir, `${shot.band}.png`));
  } else {
    inputs.push("-loop", "1", "-framerate", String(FPS), "-t", seconds, "-i", join(sceneDir, `${shot.scene}.png`));
  }
});
let index = 0;
shots.forEach((shot, i) => {
  const seconds = (shot.end - shot.start).toFixed(3);
  if (shot.clip) {
    // The recording is the 1920x960 screen area; the band below it carries the limits line.
    graph.push(`[${index}:v]fps=${FPS},scale=${WIDTH}:${HEIGHT - 120}:flags=lanczos,pad=${WIDTH}:${HEIGHT}:0:0:color=0x161616,setsar=1,tpad=stop_mode=clone:stop_duration=30,trim=duration=${seconds},setpts=PTS-STARTPTS[c${i}]`);
    graph.push(`[c${i}][${index + 1}:v]overlay=0:0,format=yuv420p,trim=duration=${seconds},setpts=PTS-STARTPTS[s${i}]`);
    index += 2;
  } else {
    graph.push(`[${index}:v]fps=${FPS},format=yuv420p,setsar=1,trim=duration=${seconds},setpts=PTS-STARTPTS[s${i}]`);
    index += 1;
  }
});
graph.push(`${shots.map((_, i) => `[s${i}]`).join("")}concat=n=${shots.length}:v=1:a=0[v]`);
graph.push(`[${index}:a]volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=disabled[a]`);

await ffmpeg([
  ...inputs, "-i", narration,
  "-filter_complex", graph.join(";"),
  "-map", "[v]", "-map", "[a]", "-t", total.toFixed(3),
  "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS),
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
  "-movflags", "+faststart",
  outFile,
]);

// ---- subtitles ----
const stamp = (t) => {
  const ms = Math.round(t * 1000);
  const pad = (n, width = 2) => String(n).padStart(width, "0");
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};
const srtFile = outFile.replace(/\.mp4$/, ".srt");
writeFileSync(
  srtFile,
  cues.map((cue, i) => `${i + 1}\n${stamp(cue.start)} --> ${stamp(Math.max(cue.start + 0.5, cue.end - 0.05))}\n${cue.text}\n`).join("\n"),
);

const info = await probe(outFile);
const video = info.streams.find((stream) => stream.codec_type === "video");
const audio = info.streams.find((stream) => stream.codec_type === "audio");
const seconds = Number(info.format.duration);
console.log(
  `${outFile}\n  ${seconds.toFixed(2)} s, ${video.codec_name} ${video.width}x${video.height} ${video.r_frame_rate}, ${audio.codec_name} ${audio.sample_rate} Hz\n  narration ${measured.integrated.toFixed(1)} LUFS -> ${VOICE_LUFS} LUFS, voice ${manifest.voice}, model ${manifest.model}\n  subtitles ${srtFile} (${cues.length} cues)`,
);
for (const shot of shots) {
  console.log(`  ${shot.start.toFixed(1).padStart(6)}-${shot.end.toFixed(1).padStart(6)} s  ${shot.segment}  ${shot.clip ? "product clip" : shot.scene}`);
}
if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
  const message = `length ${seconds.toFixed(1)} s is outside ${MIN_SECONDS}-${MAX_SECONDS} s`;
  if (!draft) throw new Error(message);
  console.warn(message);
}
