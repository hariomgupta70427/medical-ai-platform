const { chromium } = require("playwright-core");
const path = require("path");
const fs = require("fs");

const CHROMIUM = "C:/Users/Hariom/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true });
  const outDir = path.join(__dirname, "screenshots");
  fs.mkdirSync(outDir, { recursive: true });

  const shots = [
    { name: "home-desktop-light", w: 1440, h: 900, dark: false },
    { name: "home-desktop-dark", w: 1440, h: 900, dark: true },
    { name: "home-mobile-light", w: 390, h: 844, dark: false },
  ];

  for (const s of shots) {
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, colorScheme: s.dark ? "dark" : "light" });
    await page.goto("http://localhost:3200/", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, s.name + ".png"), fullPage: false });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto("http://localhost:3200/");
  const iconUrl = await page.evaluate(() => {
    const link = document.querySelector('link[rel="icon"]');
    return link ? link.getAttribute("href") : null;
  });
  console.log("FAVICON_HREF:", iconUrl);

  const resp = await page.request.get("http://localhost:3200/icon.svg");
  const svgText = await resp.text();
  console.log("ICON_SVG_STATUS:", resp.status(), "LEN:", svgText.length);

  await browser.close();
  console.log("DONE");
})().catch((e) => {
  console.error("ERR", e.message);
  process.exit(1);
});
