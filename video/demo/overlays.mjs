// HTML for the demo video's cards and caption band (IBM Carbon tokens only).
import { escapeHtml as esc, HEIGHT, WIDTH } from "../lib/common.mjs";
import { BAND } from "../lib/driver.mjs";

export const DEMO_CSS = `
.card { width: ${WIDTH}px; height: ${HEIGHT}px; padding: 96px 128px; display: flex; flex-direction: column;
  background: var(--background); color: var(--text-primary); }
.card .event { font-size: 20px; line-height: 28px; }
.card .name { margin-top: auto; font-size: 76px; line-height: 84px; font-weight: 300; }
.card .definition { margin-top: 16px; font-size: 32px; line-height: 40px; font-weight: 300; max-width: 1500px; }
.card dl { margin: 64px 0 0; display: grid; grid-template-columns: 200px 1fr; row-gap: 16px;
  border-top: 1px solid var(--border-subtle); padding-top: 32px; }
.card dt { font-size: 20px; line-height: 28px; font-weight: 600; }
.card dd { margin: 0; font-size: 20px; line-height: 28px; }
.card dd.mono { font-size: 20px; }
.band { position: absolute; left: 0; bottom: 0; width: ${WIDTH}px; height: ${BAND}px; display: flex;
  background: var(--background); color: var(--text-primary); }
.steps { position: absolute; left: 0; top: 0; width: 100%; height: 4px; display: flex; gap: 4px; }
.steps i { flex: 1; background: var(--border-subtle); }
.steps i.on { background: var(--blue-60); }
.where { width: 520px; padding: 24px 32px 0 64px; border-right: 1px solid var(--border-subtle); }
.where .step { font-size: 20px; line-height: 28px; }
.where .title { margin-top: 4px; font-size: 24px; line-height: 32px; font-weight: 600; height: 32px; overflow: hidden; white-space: nowrap; }
.caption { flex: 1; padding: 20px 64px 0 32px; font-size: 28px; line-height: 38px; height: 96px; overflow: hidden; }
.caption b { font-weight: 600; }
`;

function facts(rows) {
  return `<dl>${rows.map(([k, v, mono]) => `<dt>${esc(k)}</dt><dd${mono ? ' class="mono"' : ""}>${esc(v)}</dd>`).join("")}</dl>`;
}

export function introCard({ config, programId, cluster }) {
  return `<div class="card g100">
  <div class="event">${esc(config.event)} · 데모</div>
  <div class="name">${esc(config.product)}</div>
  <div class="definition" data-fit>${esc(config.definition)}</div>
  ${facts([
    ["프로그램 ID", programId, true],
    ["클러스터", `Solana ${cluster}`, true],
    ["구성", "Anchor 1.1.2 · Token-2022(기본 동결, 영구 위임) · 명령 12개 · 산정 방식 2종(기준선, 가격차)"],
    ["이 영상", "실제 트랜잭션으로 녹화. 운항 데이터는 모의"],
  ])}
</div>`;
}

export function outroCard({ config, programId, cluster }) {
  return `<div class="card g100">
  <div class="event">${esc(config.event)}</div>
  <div class="name">${esc(config.product)}</div>
  <div class="definition" data-fit>${esc(config.definition)}</div>
  ${facts([
    ["라이브", config.liveUrl || "제출 전 입력", true],
    ["저장소", config.repoUrl || "제출 전 입력", true],
    ["프로그램 ID", `${programId} · ${cluster}`, true],
  ])}
</div>`;
}

/** Bottom band: step n / total, scene title and one caption of at most two lines. */
export function captionBand({ index, total, title, text }) {
  const cut = text.indexOf(" · ");
  const caption = cut > 0 ? `<b>${esc(text.slice(0, cut))}</b> · ${esc(text.slice(cut + 3))}` : esc(text);
  const steps = Array.from({ length: total }, (_, i) => `<i${i < index ? ' class="on"' : ""}></i>`).join("");
  return `<div class="band g100">
  <div class="steps">${steps}</div>
  <div class="where"><div class="step mono">${index} / ${total}</div><div class="title" data-fit>${esc(title)}</div></div>
  <div class="caption" data-fit>${caption}</div>
</div>`;
}
