// Narration synthesis with ElevenLabs.
// The API key is read from the environment only:
//   ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node tts.mjs [--speed 1.0]
//   ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_CANDIDATES=id1,id2 node tts.mjs --compare
// --compare  synthesizes the first segment with every candidate voice and
//            writes samples and metrics to out/voice-samples/.
// default    synthesizes every segment (cached by text, voice, model and
//            settings) and writes out/tts/manifest.json with sentence timings.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { durationOf, ensureDir, loadConfig, OUT, parseArgs, run } from "./lib/common.mjs";
import { loudness } from "./lib/audio.mjs";
import { displaySentences, GAP_SECONDS, segments, spoken } from "./pitch/script.mjs";

const API = "https://api.elevenlabs.io/v1";
// Newest first. The first one the account can use for Korean speech is taken.
const MODEL_PREFERENCE = ["eleven_v4", "eleven_v3", "eleven_multilingual_v2"];
// 178 s for the finished video minus its 0.4 s lead-in and 1.2 s tail.
const MAX_SECONDS = 178 - 1.6;

const args = parseArgs();
const config = loadConfig();
const key = process.env.ELEVENLABS_API_KEY;
if (!key) throw new Error("environment variable ELEVENLABS_API_KEY is not set");

async function api(path, init = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { "xi-api-key": key, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`ElevenLabs ${path.split("?")[0]} answered ${response.status}: ${text.slice(0, 300)}`);
  }
  return response.json();
}

async function pickModel() {
  if (args.model) return String(args.model);
  const models = await api("/models");
  const usable = new Set(
    models
      .filter((m) => m.can_do_text_to_speech && (m.languages ?? []).some((l) => l.language_id === "ko"))
      .map((m) => m.model_id),
  );
  const model = MODEL_PREFERENCE.find((id) => usable.has(id));
  if (!model) throw new Error(`no Korean speech model among ${[...usable].join(", ")}`);
  return model;
}

const settings = {
  stability: Number(args.stability ?? 0.5),
  similarity_boost: Number(args.similarity ?? 0.8),
  style: 0,
  use_speaker_boost: true,
  speed: Number(args.speed ?? config.voiceSpeed ?? 1),
};

/** One request; returns the audio file and the per-character timing. */
async function synthesize({ text, voice, model, file }) {
  const hash = createHash("sha256").update(JSON.stringify({ text, voice, model, settings })).digest("hex").slice(0, 12);
  const meta = file.replace(/\.mp3$/, ".json");
  if (existsSync(file) && existsSync(meta)) {
    const cached = JSON.parse(readFileSync(meta, "utf8"));
    if (cached.hash === hash) return cached;
  }
  const body = { text, model_id: model, language_code: "ko", voice_settings: settings };
  const data = await api(`/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_192`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  writeFileSync(file, Buffer.from(data.audio_base64, "base64"));
  const alignment = data.alignment ?? data.normalized_alignment;
  const result = {
    hash,
    voice,
    model,
    settings,
    text,
    characters: alignment.characters,
    starts: alignment.character_start_times_seconds,
    ends: alignment.character_end_times_seconds,
    seconds: await durationOf(file),
  };
  writeFileSync(meta, `${JSON.stringify(result)}\n`);
  return result;
}

const hangul = (text) => (text.match(/[가-힣]/g) ?? []).length;

async function silences(file, noiseDb = -40) {
  const { stderr } = await run("ffmpeg", [
    "-hide_banner", "-nostats", "-i", file, "-af", `silencedetect=noise=${noiseDb}dB:d=0.12`, "-f", "null", "-",
  ]);
  const starts = [...stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  return starts.map((from, i) => ({ from, to: ends[i] ?? null })).filter((s) => s.to !== null);
}

/** RMS level of the pauses: the noise the voice leaves when nobody speaks. */
async function pauseNoise(file, spans) {
  const usable = spans.map((s) => ({ from: s.from + 0.03, to: s.to - 0.03 })).filter((s) => s.to - s.from > 0.05);
  if (usable.length === 0) return null;
  const select = usable.map((s) => `between(t,${s.from.toFixed(3)},${s.to.toFixed(3)})`).join("+");
  const { stderr } = await run("ffmpeg", [
    "-hide_banner", "-nostats", "-i", file, "-af", `aselect='${select}',astats=measure_perchannel=none:measure_overall=RMS_level+Peak_level`, "-f", "null", "-",
  ]);
  const rms = stderr.match(/RMS level dB: (-?[\d.]+|-inf)/);
  const peak = stderr.match(/Peak level dB: (-?[\d.]+|-inf)/);
  return { rmsDb: rms ? Number(rms[1]) : null, peakDb: peak ? Number(peak[1]) : null, seconds: usable.reduce((n, s) => n + s.to - s.from, 0) };
}

async function metrics(file, text) {
  const seconds = await durationOf(file);
  const spans = await silences(file);
  const silent = spans.reduce((sum, s) => sum + (s.to - s.from), 0);
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "astats=measure_perchannel=none", "-f", "null", "-"]);
  const floor = stderr.match(/Noise floor dB: (-?[\d.]+|-inf)/);
  const loud = await loudness(file);
  const pause = await pauseNoise(file, spans);
  return {
    seconds: Number(seconds.toFixed(2)),
    silentSeconds: Number(silent.toFixed(2)),
    pauses: spans.length,
    pauseNoiseRmsDb: pause?.rmsDb ?? null,
    pauseNoisePeakDb: pause?.peakDb ?? null,
    // Pause noise relative to the speech level, so voices of different loudness compare fairly.
    pauseNoiseBelowSpeechDb: pause?.rmsDb == null ? null : Number((pause.rmsDb - loud.integrated).toFixed(1)),
    astatsNoiseFloorDb: floor ? Number(floor[1]) : null,
    integratedLufs: loud.integrated,
    loudnessRangeLu: loud.range,
    truePeakDb: loud.truePeak,
    syllablesPerSecond: Number((hangul(text) / seconds).toFixed(2)),
    syllablesPerSpeakingSecond: Number((hangul(text) / (seconds - silent)).toFixed(2)),
  };
}

const model = await pickModel();
const presenter = String(args.presenter ?? config.presenter ?? "");

function speechOf(segment) {
  const sentences = displaySentences(segment, presenter);
  return { sentences, text: sentences.map((s) => spoken(s.text)).join(" ") };
}

if (args.compare) {
  const dir = ensureDir(join(OUT, "voice-samples"));
  const { text } = speechOf(segments[0]);
  const report = { model, text, settings, voices: {} };
  const candidates = String(process.env.ELEVENLABS_VOICE_CANDIDATES ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  if (candidates.length < 2) throw new Error("set ELEVENLABS_VOICE_CANDIDATES to two or more voice IDs separated by commas");
  for (const voice of candidates) {
    const file = join(dir, `${voice}.mp3`);
    await synthesize({ text, voice, model, file });
    report.voices[voice] = await metrics(file, text);
  }
  writeFileSync(join(dir, "metrics.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const voice = process.env.ELEVENLABS_VOICE_ID;
if (!voice) throw new Error("environment variable ELEVENLABS_VOICE_ID is not set");

const dir = ensureDir(join(OUT, "tts"));
const manifest = { model, voice, settings, gapSeconds: GAP_SECONDS, segments: [] };
let cursor = 0;
for (const segment of segments) {
  const { sentences, text } = speechOf(segment);
  const file = join(dir, `${segment.id}.mp3`);
  const result = await synthesize({ text, voice, model, file });
  // Sentence ends in the spoken text map one-to-one to the narration sentences.
  const ends = [];
  result.characters.forEach((char, i) => {
    const next = result.characters[i + 1];
    if (/[.?!]/.test(char) && (next === undefined || /\s/.test(next))) ends.push(result.ends[i]);
  });
  if (ends.length !== sentences.length) {
    throw new Error(`${segment.id}: ${ends.length} spoken sentence ends for ${sentences.length} sentences`);
  }
  ends[ends.length - 1] = result.seconds;
  const timed = sentences.map((sentence, i) => ({
    index: sentence.index,
    text: sentence.text,
    start: Number((i === 0 ? 0 : ends[i - 1]).toFixed(3)),
    end: Number(ends[i].toFixed(3)),
  }));
  manifest.segments.push({
    id: segment.id,
    file: `tts/${segment.id}.mp3`,
    start: Number(cursor.toFixed(3)),
    seconds: Number(result.seconds.toFixed(3)),
    plan: segment.plan,
    syllablesPerSecond: Number((hangul(text) / result.seconds).toFixed(2)),
    sentences: timed,
  });
  cursor += result.seconds + GAP_SECONDS;
}
manifest.totalSeconds = Number((cursor - GAP_SECONDS).toFixed(3));
writeFileSync(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

for (const s of manifest.segments) {
  console.log(`${s.id.padEnd(8)} ${s.start.toFixed(1).padStart(6)} s  ${s.seconds.toFixed(1).padStart(5)} s  (plan ${s.plan[1] - s.plan[0]} s)  ${s.syllablesPerSecond} syll/s`);
}
console.log(`total ${manifest.totalSeconds.toFixed(1)} s with ${GAP_SECONDS} s gaps, model ${model}, voice ${voice}`);
if (manifest.totalSeconds > MAX_SECONDS) {
  console.error(`over ${MAX_SECONDS} s: shorten pitch/script.mjs and run again`);
  process.exit(2);
}
