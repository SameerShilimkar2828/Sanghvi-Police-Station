// Regenerates PWA icons from public/img/maharashtra-police-logo.svg (or a PNG you drop in). Requires Playwright (npx playwright install chromium if missing).
// Usage: node scripts/make-icons.js [path-to-logo.svg|png]
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
(async () => {
  const src = path.resolve(process.argv[2] || path.join(__dirname, '..', 'public/img/maharashtra-police-logo.svg'));
  const mime = src.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
  const uri = `data:${mime};base64,${fs.readFileSync(src).toString('base64')}`;
  const out = path.join(__dirname, '..', 'public/img');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const make = async (name, size, pad, bg) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0;background:${bg};display:flex;align-items:center;justify-content:center;height:100vh"><img src="${uri}" style="width:${100 - pad * 2}%;height:${100 - pad * 2}%;object-fit:contain"></body>`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(out, name) });
  };
  await make('icon-192.png', 192, 4, '#14284b');
  await make('icon-512.png', 512, 4, '#14284b');
  await make('icon-maskable-512.png', 512, 16, '#14284b');
  await make('apple-touch-icon.png', 180, 6, '#14284b');
  await browser.close();
  console.log('icons written to', out);
})();
