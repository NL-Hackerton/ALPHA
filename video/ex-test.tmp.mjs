import { chromium } from "playwright";
const urls = ["https://explorer.solana.com/tx/4rGGmpuEmqNjQzkK4jaeBDrvWBwg7mQ7EwxuHyKomtmSMX7iiyfUAR7LWRAo3abJWf6qC6emNshiLaCEJuGs3wPc?cluster=devnet","https://explorer.solana.com/tx/4NBwPXrzVr5CqDxmfyBBTMtncn12fhE55Jbjh7dqd7CFADBCzV1oY6C3QPcUbJcumnoyf2zZZrfSBHjeMnetPdzE?cluster=devnet"];
const browser = await chromium.launch({ args: ["--force-device-scale-factor=1.5", "--window-size=1280,640"] });
const ctx = await browser.newContext({ viewport: null, locale: "ko-KR" });
const page = await ctx.newPage();
for (const [i, url] of urls.entries()) {
  const t = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByText(/^(Success|Error)$/).first().waitFor({ state: "visible", timeout: 45000 }).catch((e) => console.log("status miss"));
  console.log("status after", Date.now() - t);
  const log = page.getByText(/Program (Instruction )?Logs/i).first();
  await log.waitFor({ state: "visible", timeout: 30000 }).catch(() => console.log("log miss"));
  console.log("logs after", Date.now() - t, await log.textContent().catch(() => null));
  const boxes = {};
  for (const name of ["Result", "Signature", "Compute Units Consumed", "Fee (SOL)"]) boxes[name] = await page.getByText(name, { exact: true }).first().boundingBox().catch(() => null);
  boxes.logs = await log.boundingBox().catch(() => null);
  boxes.h = await page.evaluate(() => document.documentElement.scrollHeight);
  console.log(JSON.stringify(boxes));
  await page.screenshot({ path: `.work/ex-${i}.png` });
  await log.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: `.work/ex-${i}-log.png` });
}
await browser.close();
