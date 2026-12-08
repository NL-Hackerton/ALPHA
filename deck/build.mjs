// calc → HTML → PDF.
//   node build.mjs                 12 pages. devnet run → ../submission/ALPHA-deck.pdf, any other cluster → out/ALPHA-deck-draft.pdf
//                                  (fails when page 6·7 inputs are missing)
//   node build.mjs --public        the same deck without name, affiliation and contact → ../docs/ALPHA-deck.pdf
//   node build.mjs --skip-product  10 pages → out/ALPHA-deck-draft.pdf (pages 6·7 left out)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import QRCode from "qrcode";
import { g10, g100 } from "@carbon/themes";
import { styles as type } from "@carbon/type";
import { spacing } from "@carbon/layout";
import { loadProductInputs } from "./src/inputs.mjs";
import { renderSlides } from "./src/slides.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const skipProduct = process.argv.includes("--skip-product");
const isPublic = process.argv.includes("--public");
const unknown = process.argv.slice(2).filter((a) => a !== "--skip-product" && a !== "--public");
if (unknown.length) {
  console.error(`알 수 없는 옵션: ${unknown.join(" ")} (쓸 수 있는 옵션: --skip-product, --public)`);
  process.exit(2);
}

// 1. inputs for pages 6 and 7
let product = null;
if (!skipProduct) {
  const res = loadProductInputs(here);
  if (res.errors.length) {
    console.error("6쪽(제품 화면)·7쪽(실제 구동)의 입력이 없거나 규격에 맞지 않아 빌드를 멈춘다.");
    for (const e of res.errors) console.error(`  - ${e}`);
    console.error("입력 규격: deck/README.md. 6·7쪽 없이 검수용 PDF만 만들려면 --skip-product를 붙인다.");
    process.exit(1);
  }
  product = res.product;
}

// 2. figures
execFileSync(process.execPath, [join(here, "calc.mjs")], { stdio: "inherit" });
const figures = JSON.parse(readFileSync(join(here, "data/figures.json"), "utf8"));
// --public: no name, affiliation or contact. Reads the committed team.public.json, never team.json.
const teamPath = join(here, isPublic ? "data/team.public.json" : "data/team.json");
if (!existsSync(teamPath)) {
  console.error(`없는 파일: deck/data/${isPublic ? "team.public.json" : "team.json"}${isPublic ? "" : " (개인 정보가 없는 공개판은 --public으로 만든다)"}`);
  process.exit(1);
}
const team = JSON.parse(readFileSync(teamPath, "utf8"));

// 3. tokens.css from the Carbon packages
const px = (rem) => `${parseFloat(rem) * 16}px`;
const themeKeys = [
  "background", "layer01", "layerAccent01", "textPrimary", "textSecondary", "textOnColor",
  "borderSubtle01", "borderStrong01", "interactive", "linkPrimary",
  "supportSuccess", "supportError", "supportWarning", "supportInfo",
];
const kebab = (k) => k.replace(/([a-z])([A-Z0-9])/g, "$1-$2").replace(/([A-Za-z])(\d)/g, "$1-$2").toLowerCase().replace(/--/g, "-");
const themeVars = (t) => themeKeys.map((k) => `  --cds-${kebab(k)}: ${t[k]};`).join("\n");
// A slide is one fixed 1920px canvas, wider than Carbon's widest breakpoint.
// Fluid styles are pinned to the named breakpoint step.
const order = ["md", "lg", "xlg", "max"];
const at = (style, bp) => {
  let out = { ...style };
  if (bp) for (const k of order.slice(0, order.indexOf(bp) + 1)) out = { ...out, ...(style.breakpoints[k] ?? {}) };
  return out;
};
const roles = {
  display: at(type.fluidDisplay01, "max"), // 76px Light, cover statement
  title: at(type.fluidHeading05, "xlg"), // 48px Light, slide claim
  kpi: at(type.fluidHeading05, "max"), // 60px Light, headline figures
  lead: at(type.fluidParagraph01, "max"), // 32px Light
  bodyl: at(type.fluidHeading03, "max"), // 24px
  body: at(type.fluidHeading03), // 20px
  small: type.body02, // 16px
  label: type.heading02, // 16px Semibold
  note: type.bodyCompact02, // 16px, tighter line height
  mono: type.code02, // 14px IBM Plex Mono
};
const roleVars = Object.entries(roles)
  .map(([k, s]) => {
    const size = parseFloat(s.fontSize) * 16;
    const lh = Math.round((size * s.lineHeight) / 4) * 4; // snap to the 4px half mini unit
    return `  --t-${k}-size: ${size}px;\n  --t-${k}-lh: ${lh}px;\n  --t-${k}-weight: ${s.fontWeight};\n  --t-${k}-ls: ${s.letterSpacing || 0};`;
  })
  .join("\n");
const spacingVars = spacing.map((v, i) => `  --spacing-${String(i + 1).padStart(2, "0")}: ${px(v)};`).join("\n");

const fontDir = (pkg) => join(dirname(require.resolve(`${pkg}/package.json`)), "fonts/complete/woff2");
const face = (family, file, weight) =>
  `@font-face { font-family: "${family}"; font-style: normal; font-weight: ${weight}; src: url("${pathToFileURL(file).href}") format("woff2"); }`;
const kr = join(fontDir("@ibm/plex-sans-kr"), "hinted");
const mono = fontDir("@ibm/plex-mono");
const fonts = [
  face("IBM Plex Sans KR", join(kr, "IBMPlexSansKR-Light.woff2"), 300),
  face("IBM Plex Sans KR", join(kr, "IBMPlexSansKR-Regular.woff2"), 400),
  face("IBM Plex Sans KR", join(kr, "IBMPlexSansKR-SemiBold.woff2"), 600),
  face("IBM Plex Mono", join(mono, "IBMPlexMono-Regular.woff2"), 400),
].join("\n");
for (const f of fonts.matchAll(/url\("file:\/\/([^"]+)"\)/g)) {
  if (!existsSync(decodeURIComponent(f[1]))) throw new Error(`글꼴 파일이 없다: ${f[1]} (pnpm --dir deck install)`);
}

const tokensCss = `/* generated by build.mjs from @carbon/themes, @carbon/type, @carbon/layout */
${fonts}
:root {
${spacingVars}
${roleVars}
}
.g10 {
${themeVars(g10)}
}
.g100 {
${themeVars(g100)}
}
`;

// 4. HTML
const total = 12;
const liveQr = team.live_url ? await QRCode.toString(team.live_url, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : null;
const slides = renderSlides({ f: figures, team, product, total, liveQr });
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>Tidemark 프로젝트 소개서</title>
<style>
${tokensCss}
${readFileSync(join(here, "src/styles.css"), "utf8")}
</style>
</head>
<body>
${slides.map((s) => s.html).join("\n")}
</body>
</html>
`;
mkdirSync(join(here, "out"), { recursive: true });
const htmlPath = join(here, "out", `deck${isPublic ? "-public" : ""}${skipProduct ? "-draft" : ""}.html`);
writeFileSync(htmlPath, html);

// 5. PDF
const chrome =
  process.env.CHROME_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => existsSync(p));
if (!chrome) throw new Error("Chrome 또는 Chromium을 찾지 못했다. CHROME_PATH로 실행 파일 경로를 준다.");
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
let problems = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  // layout check: nothing may leave its slide, run into the footnotes, or be clipped
  problems = await page.evaluate(() => {
    const out = [];
    const families = new Set();
    for (const slide of document.querySelectorAll(".slide")) {
      const id = slide.dataset.page;
      const box = slide.getBoundingClientRect();
      const foot = slide.querySelector(".foot").getBoundingClientRect();
      const body = slide.querySelector(".body");
      const pad = 64;
      if (body && body.scrollHeight > body.clientHeight + 1) out.push(`${id}쪽: 본문이 ${body.scrollHeight - body.clientHeight}px 넘친다`);
      for (const el of slide.querySelectorAll("*")) {
        if (el.closest("svg") && el.tagName !== "svg" && el.tagName !== "text") continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || el.classList.contains("tag") || (el.tagName === "IMG" && el.closest(".crop"))) continue;
        const name = `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} "${(el.textContent || "").trim().slice(0, 24)}"`;
        if (r.left < box.left + pad - 1 || r.right > box.right - pad + 1) out.push(`${id}쪽: 좌우 여백을 벗어남 ${name}`);
        if (!el.closest(".foot") && r.bottom > foot.top + 1) out.push(`${id}쪽: 쪽 바닥글과 겹침 ${name}`);
        if ((el.tagName === "TD" || el.tagName === "TH") && el.scrollWidth > el.clientWidth + 1) out.push(`${id}쪽: 표 칸 넘침 ${name}`);
        if (el.tagName === "text") {
          const svg = el.ownerSVGElement.getBoundingClientRect();
          if (r.left < svg.left - 1 || r.right > svg.right + 1 || r.top < svg.top - 1 || r.bottom > svg.bottom + 1) out.push(`${id}쪽: 도표 밖으로 나간 글자 ${name}`);
        }
      }
      // overlapping svg labels
      for (const svg of slide.querySelectorAll("svg")) {
        const texts = [...svg.querySelectorAll("text")].map((t) => ({ t, r: t.getBoundingClientRect() }));
        for (let i = 0; i < texts.length; i++)
          for (let j = i + 1; j < texts.length; j++) {
            const a = texts[i].r, b = texts[j].r;
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3)
              out.push(`${id}쪽: 도표 글자 겹침 "${texts[i].t.textContent}" / "${texts[j].t.textContent}"`);
          }
      }
    }
    for (const el of document.querySelectorAll(".slide *")) families.add(getComputedStyle(el).fontFamily.split(",")[0].replace(/"/g, "").trim());
    for (const fam of families) if (!["IBM Plex Sans KR", "IBM Plex Mono"].includes(fam)) out.push(`허용하지 않은 글꼴: ${fam}`);
    for (const face of document.fonts) if (face.status === "error") out.push(`글꼴을 읽지 못함: ${face.family} ${face.weight}`);
    return out;
  });

  // The submission file is written only for a full deck measured on devnet.
  const final = !skipProduct && product.onchain.cluster === "devnet";
  if (!skipProduct && !final) console.log(`onchain.json의 클러스터가 ${product.onchain.cluster}라서 제출본을 만들지 않고 검수용으로만 낸다.`);
  const outPath = final
    ? join(here, isPublic ? "../docs/ALPHA-deck.pdf" : "../submission/ALPHA-deck.pdf")
    : join(here, `out/ALPHA-deck${isPublic ? "-public" : ""}-draft.pdf`);
  mkdirSync(dirname(outPath), { recursive: true });
  // A failed layout check never overwrites the submission file; the pages go to the draft path for inspection.
  const writePath = problems.length && final ? join(here, `out/ALPHA-deck${isPublic ? "-public" : ""}-draft.pdf`) : outPath;
  {
    await page.pdf({ path: writePath, width: "1920px", height: "1080px", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log(`${slides.length}쪽 → ${writePath}`);
  }
} finally {
  await browser.close();
}
if (problems.length) {
  console.error("레이아웃 점검에서 문제가 나왔다.");
  for (const p of [...new Set(problems)]) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("레이아웃 점검 통과: 넘침·겹침·대체 글꼴 없음");
