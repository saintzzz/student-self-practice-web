// CR-143 live-lobby UI verify: sign in, open the live lobby, confirm the
// program picker + create a math-vi room, confirm the "Môn: Toán" label,
// then leave (membership cleanup rides the lobby close path).
// Usage: EA_PIN=... node scripts/_cr143-live-verify.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const BASE = process.env.EA_BASE ?? 'http://localhost:5199/app';
const PIN = process.env.EA_PIN;
if (!PIN) { console.error('EA_PIN required'); process.exit(1); }
const OUT = '_shots/cr143-live';
mkdirSync(OUT, { recursive: true });

let launchOpts = {};
try {
  const cache = join(process.env.HOME, 'Library/Caches/ms-playwright');
  const dir = readdirSync(cache).filter((d) => d.startsWith('chromium-')).sort().pop();
  if (dir) {
    const exe = join(cache, dir, 'chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
    launchOpts = { executablePath: exe };
  }
} catch { /* default registry */ }

const browser = await chromium.launch(launchOpts);
const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByTestId('login-username').fill('demo_hs');
  await page.getByTestId('login-pin').fill(PIN);
  await page.getByTestId('login-submit').click();
  try {
    await page.getByTestId('grade-card-grade-3').click();
    await page.getByTestId('start-batch-button').waitFor({ timeout: 15000 });
  } catch (e) {
    await page.screenshot({ path: `${OUT}/00-post-login-state.png` });
    const err = await page.getByTestId('login-error').textContent().catch(() => null);
    console.log('login-error:', err);
    console.log('testids present:', await page.locator('[data-testid]').evaluateAll((els) => els.map((x) => x.dataset.testid).slice(0, 30)));
    throw e;
  }

  await page.getByTestId('hub-tile-arena').click();
  await page.getByTestId('arena-live-open').click();
  await page.getByTestId('arena-live-lobby').waitFor({ timeout: 8000 });
  await page.screenshot({ path: `${OUT}/10-lobby-menu-picker.png` });

  await page.getByTestId('arena-live-program-math-vi').click();
  await page.getByTestId('arena-live-create').click();
  await page.getByTestId('arena-live-code').waitFor({ timeout: 10000 });
  const label = await page.getByTestId('arena-live-program-label').textContent();
  console.log('program label:', label);
  if (!label?.includes('Toán')) throw new Error('expected Môn: Toán, got ' + label);
  await page.screenshot({ path: `${OUT}/20-lobby-mathvi-room.png` });

  // Host can start immediately (solo start allowed? check button copy)
  const startBtn = page.getByTestId('arena-live-start');
  console.log('start button:', await startBtn.textContent());
} finally {
  await browser.close();
}
console.log('OK');
