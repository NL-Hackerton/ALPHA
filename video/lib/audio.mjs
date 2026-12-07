// Loudness measurement and the music bed shared by both compositions.
import { existsSync } from "node:fs";
import { durationOf, ffmpeg, run } from "./common.mjs";

/** EBU R128 figures of a file (or of a filtered version of it). */
export async function loudness(file, filter = "anull") {
  const { stderr } = await run("ffmpeg", [
    "-hide_banner", "-nostats", "-i", file,
    "-af", `${filter},loudnorm=print_format=json`, "-f", "null", "-",
  ]);
  const json = stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1);
  const data = JSON.parse(json);
  return {
    integrated: Number(data.input_i),
    truePeak: Number(data.input_tp),
    range: Number(data.input_lra),
    threshold: Number(data.input_thresh),
  };
}

// Seconds by which the end of the track overlaps its start at each seam.
export const SEAM_SECONDS = 4;

/**
 * ffmpeg input arguments and filter for the music bed, built as one file at
 * the video length: a track shorter than the video is repeated with its last
 * 4 s cross-faded into its first 4 s, then the bed is faded in and out and
 * gained to the target integrated loudness.
 * Without a file the bed is silence (draft renders only).
 */
export async function musicBed({ file, seconds, targetLufs, workFile, fadeIn = 1.5, fadeOut = 3 }) {
  if (!file) {
    return {
      inputs: ["-f", "lavfi", "-t", String(seconds), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"],
      filter: "anull",
      note: "silent bed (no music file)",
    };
  }
  if (!existsSync(file)) throw new Error(`music file not found: ${file}`);
  const length = await durationOf(file);
  if (length <= SEAM_SECONDS * 2) throw new Error(`music file is too short to loop: ${length.toFixed(1)} s`);
  // n copies joined by n - 1 seams last n * length - (n - 1) * seam seconds.
  const copies = Math.max(1, Math.ceil((seconds - SEAM_SECONDS) / (length - SEAM_SECONDS)));
  const inputs = Array.from({ length: copies }, () => ["-i", file]).flat();
  const graph = Array.from({ length: copies }, (_, i) => `[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[m${i}]`);
  let last = "m0";
  for (let i = 1; i < copies; i += 1) {
    graph.push(`[${last}][m${i}]acrossfade=d=${SEAM_SECONDS}:c1=tri:c2=tri[x${i}]`);
    last = `x${i}`;
  }
  graph.push(
    `[${last}]atrim=0:${seconds.toFixed(3)},afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${(seconds - fadeOut).toFixed(3)}:d=${fadeOut}[bed]`,
  );
  await ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[bed]", "-c:a", "pcm_s16le", workFile]);
  const measured = await loudness(workFile);
  const gain = targetLufs - measured.integrated;
  return {
    inputs: ["-i", workFile],
    filter: `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=disabled`,
    note: `music ${length.toFixed(1)} s x ${copies}${copies > 1 ? ` (${copies - 1} cross-faded seam${copies > 2 ? "s" : ""} of ${SEAM_SECONDS} s)` : ""}, ${measured.integrated.toFixed(1)} LUFS -> ${targetLufs} LUFS (gain ${gain.toFixed(1)} dB)`,
  };
}
