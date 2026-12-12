import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const baseUrl = process.env.TERRAIN_STAGE_2_URL || "http://127.0.0.1:4173/prototypes/terrain-stage-2/index.html";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--enable-webgl", "--use-gl=swiftshader"]
});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}, deviceScaleFactor:1});
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto(baseUrl, {waitUntil:"domcontentloaded", timeout:30000});
  await page.waitForFunction(() => {
    const status = document.querySelector("#status")?.textContent || "";
    return status.startsWith("Loaded ") || status.startsWith("Terrain did not load:");
  }, null, {timeout:90000});
  const status = await page.locator("#status").textContent();
  const detail = await page.locator("#detail").textContent();
  const grades = await page.locator("#grades").textContent();
  const indicators = await page.locator("#indicator-status").textContent();
  if (!status.startsWith("Loaded ")) throw new Error(status + " | " + detail);
  // Route diagnostics are intentionally rendered in #grades, separately from DEM metadata in #detail.
  for (const label of ["Accra–Labadi", "Lapaz–Madina"]) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = grades.match(new RegExp(escaped + ": (\\d+) sampled segments"));
    if (!match || Number(match[1]) === 0) {
      throw new Error(label + " route slope diagnostics were not reported: " + grades);
    }
  }
  if (!/Visible overlays: [1-9][\d,]* contour segments · [1-9][\d,]* directional route arrows/.test(indicators)) throw new Error("Terrain overlays are missing: " + indicators);
  if (pageErrors.length) throw new Error("Browser page errors: " + pageErrors.join(" | "));
  await mkdir("artifacts", {recursive:true});
  await page.screenshot({path:"artifacts/terrain-stage-2-real-dem.png",fullPage:true});
  console.log(JSON.stringify({status,detail,grades,screenshot:"artifacts/terrain-stage-2-real-dem.png"}));
} finally {
  await browser.close();
}
