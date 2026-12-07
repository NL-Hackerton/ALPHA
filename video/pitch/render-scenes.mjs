// Renders every pitch scene to out/pitch-scenes/<id>.png.
import { join } from "node:path";
import { ensureDir, loadConfig, OUT, renderPngs } from "../lib/common.mjs";
import { buildScenes, PITCH_CSS, TRANSPARENT } from "./scenes.mjs";

export async function renderScenes() {
  const dir = ensureDir(join(OUT, "pitch-scenes"));
  const scenes = buildScenes(loadConfig());
  await renderPngs(
    Object.entries(scenes).map(([id, body]) => ({
      file: join(dir, `${id}.png`),
      body,
      css: PITCH_CSS,
      transparent: TRANSPARENT.has(id),
    })),
  );
  return { dir, ids: Object.keys(scenes) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { dir, ids } = await renderScenes();
  console.log(`${ids.length} scenes -> ${dir}`);
}
