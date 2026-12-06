#!/usr/bin/env node
/**
 * Google Flow (flow.google.com) image-generation driver.
 *
 *   node scripts/artgen/run-flow.mjs [--manifest=manifest-cr148.mjs]
 *
 * Attaches to the user's REAL signed-in Chrome over CDP (port 9222 - launch
 * Chrome with --remote-debugging-port=9222 and log into Flow once by hand).
 * For each manifest asset missing artgen-out/{id}.png: type the prompt into
 * the project session composer, submit, wait for new flow.google.com/asb/
 * images, download the first one as PNG. Resume-safe via the PNG marker.
 */
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const manifestArg = process.argv.find((a) => a.startsWith('--manifest='));
const manifestFile = manifestArg ? manifestArg.split('=')[1] : 'manifest-cr148.mjs';
/* Optional project UUID (prefix ok) - pins the lane to that project tab.
   Without it ANY flow.google.com/project tab matches, which once almost
   sent image prompts into the video project after its tab was closed. */
const projectArg = process.argv.find((a) => a.startsWith('--project='));
const projectId = projectArg ? projectArg.split('=')[1] : null;
const { ASSETS } = await import(`./${manifestFile}`);
const OUT = join(HERE, '..', '..', 'artgen-out');
mkdirSync(OUT, { recursive: true });

const CDP = process.env.CDP || 'http://localhost:9222';
const GEN_WAIT_MS = 180_000;
const BETWEEN_MS = 12_000;
/* Flow shows "Bạn đang hỏi quá nhanh" when the account is rate-limited -
   a burst cap, NOT the daily quota wall. Backing off clears it; burning
   the asset would just waste a prompt slot. */
const RATELIMIT_RE = /hỏi quá nhanh|quá nhanh|too fast|rate.?limit|slow down/i;
const RATELIMIT_MAX_RETRY = 4;
/* Long-run guards: hundreds of x2 generations bloat the session DOM, so
   reload the project page periodically; a run of consecutive failures
   means the session/auth is dead - stop early instead of burning hours. */
const RELOAD_EVERY = 40;
const FAIL_BREAKER = 8;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function asbSrcs(page) {
  return page.evaluate(
    () => [...document.querySelectorAll('img')]
      .map((i) => i.src)
      .filter((s) => s.includes('/asb/'))
  );
}

async function submit(page, prompt) {
  const box = page.locator('.ProseMirror').last();
  await box.click();
  await sleep(400);
  await page.keyboard.type(prompt, { delay: 3 });
  await sleep(300);
  await page.locator('[aria-label="Bắt đầu tạo"], [aria-label="Start creating"], [aria-label*="tạo"]').last().click();
}

async function waitNewImage(page, preSrcs) {
  const deadline = Date.now() + GEN_WAIT_MS;
  let lastPick = '';
  while (Date.now() < deadline) {
    const pick = await page.evaluate((pre) => {
      const fresh = [...document.querySelectorAll('img')].filter(
        (i) => i.src.includes('/asb/') && !pre.includes(i.src) && i.complete && i.naturalWidth >= 128);
      const best = fresh[0];
      if (!best) {
        const stopped = !document.querySelector('[aria-label="Dừng"], [aria-label="Stop"]');
        const tail = (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(-400);
        return stopped ? { err: tail } : null;
      }
      return { src: best.src, w: best.naturalWidth, h: best.naturalHeight };
    }, preSrcs);
    if (pick?.src) {
      if (pick.src === lastPick) {
        // x2 outputs: the second variant can land late - if it arrives
        // after the next asset's pre-snapshot it gets misattributed to
        // that asset. Require generation COMPLETE (Stop button gone) +
        // buffer; a settle timeout ABORTS the run (r246/r247) - the
        // asset keeps no marker and a rerun resumes cleanly, while a
        // "skip and continue" would still let the late output poison
        // the NEXT asset's candidate set.
        const settleEnd = Date.now() + 120_000;
        let generating = true;
        while (Date.now() < settleEnd) {
          generating = await page.evaluate(
            () => !!document.querySelector('[aria-label="Dừng"], [aria-label="Stop"]'));
          if (!generating) break;
          await sleep(1500);
        }
        if (generating) {
          const e = new Error('settle timeout - generation still active, run aborted');
          e.fatal = true;
          throw e;
        }
        await sleep(4000);
        return pick;
      }
      lastPick = pick.src;
    }
    if (pick?.err && Date.now() > deadline - GEN_WAIT_MS + 60_000) {
      // Generation finished with no image - capture the agent's answer.
      return RATELIMIT_RE.test(pick.err)
        ? { ratelimit: true, err: pick.err }
        : { err: pick.err };
    }
    await sleep(2500);
  }
  // Initial timeout: only recoverable when generation has STOPPED (the
  // agent answered without an image). If it is still running, late
  // outputs would land after the next asset's snapshot - same poison
  // path as the settle timeout, so abort the run (r248).
  const stillGenerating = await page.evaluate(
    () => !!document.querySelector('[aria-label="Dừng"], [aria-label="Stop"]'));
  if (stillGenerating) {
    const e = new Error('generation timeout - still active, run aborted');
    e.fatal = true;
    throw e;
  }
  const tail = await page.evaluate(() => (document.body?.innerText ?? '').slice(-500));
  return { err: `timeout. tail=${JSON.stringify(tail)}` };
}

async function download(page, src, file) {
  const b64 = await page.evaluate(async (u) => {
    const r = await fetch(u, { credentials: 'include' });
    if (!r.ok) throw new Error(`fetch ${r.status}`);
    const buf = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    return btoa(bin);
  }, src);
  writeFileSync(file, Buffer.from(b64, 'base64'));
}

const PROJECT_URL = `https://flow.google.com/project/${projectId ?? ''}`;

/* The shared Chrome gets repurposed for manual browsing - its Flow tab
   has been navigated away mid-run twice. Own a tab instead: find ours
   by URL, else open a fresh one. Returns null when Flow won't load. */
async function acquirePage(ctx) {
  let page = ctx.pages().find((p) => p.url().includes(PROJECT_URL));
  if (!page) {
    try {
      page = await ctx.newPage();
      await page.goto(PROJECT_URL, { waitUntil: 'domcontentloaded' });
    } catch { return null; }
  }
  try {
    await page.locator('.ProseMirror').first().waitFor({ timeout: 20000 });
    return page;
  } catch { return null; }
}

async function main() {
  const browser = await chromium.connectOverCDP(CDP);
  const ctx = browser.contexts()[0];
  let page = await acquirePage(ctx);
  if (!page) {
    console.log('[flow] project page unreachable - check login, rerun');
    return;
  }
  // Reload so any open sub-panel (agent settings etc.) resets to the
  // session view with a live composer.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.ProseMirror').first().waitFor({ timeout: 20000 });
  await sleep(1500);

  let doneSinceReload = 0;
  let consecFails = 0;
  let rlRetries = 0;
  for (let pass = 0; pass < 4; pass++) {
    const missing = ASSETS.filter((a) => !existsSync(join(OUT, `${a.id}.png`)));
    if (!missing.length) break;
    console.log(`[flow] pass ${pass + 1}: ${missing.length} missing`);
    for (let ai = 0; ai < missing.length; ai++) {
      const a = missing[ai];
      /* Self-heal: if our tab was navigated away or closed since the
         last asset, acquire a fresh one before submitting - count a
         failed acquire like a failed asset so the breaker still works. */
      let pageUrl = '';
      try { pageUrl = page.url(); } catch { /* closed tab */ }
      if (!pageUrl.includes('flow.google.com/project')) {
        page = (await acquirePage(ctx)) ?? page;
      }
      const file = join(OUT, `${a.id}.png`);
      /* Hard watchdog: playwright evaluate/click calls have NO default
         timeout - a wedged CDP eval hung the run 37min once. Bound the
         whole per-asset block; on timeout reload the page to unwedge. */
      try {
        await Promise.race([
          (async () => {
        const pre = await asbSrcs(page);
        await submit(page, a.prompt);
        const got = await waitNewImage(page, pre);
        // r250: failures must still flow through the breaker + pacing
        // below - a bare `continue` skipped both and let a dead session
        // burn 40+ consecutive prompts before aborting.
        if (got.ratelimit && rlRetries < RATELIMIT_MAX_RETRY) {
          rlRetries++;
          const backoff = Math.min(60_000 * rlRetries, 120_000);
          console.log(`[flow] ${a.id}: rate-limited - backoff ${backoff / 1000}s (retry ${rlRetries}/${RATELIMIT_MAX_RETRY})`);
          await sleep(backoff);
          ai--; // retry the same asset next iteration
        } else if (!got.src) {
          consecFails++;
          console.log(`[flow] ${a.id}: ${got.err}`);
        } else {
          await download(page, got.src, file);
          consecFails = 0;
          rlRetries = 0;
          console.log(`[flow] ${a.id}: ${got.w}x${got.h} saved (${++doneSinceReload} this pass)`);
        }
          })(),
          sleep(300_000).then(() => {
            const e = new Error('watchdog 300s - per-asset block hung');
            e.watchdog = true;
            throw e;
          }),
        ]);
      } catch (e) {
        if (e.watchdog) {
          console.log(`[flow] ${a.id}: WATCHDOG hung - reloading page`);
          try { await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }); } catch { /* page may be dead too */ }
          consecFails++;
        } else {
          if (e.fatal) throw e; // propagate past the per-asset catch (r247)
          consecFails++;
          console.log(`[flow] ${a.id}: FAIL ${e.message?.slice(0, 160)}`);
        }
      }
      if (consecFails >= FAIL_BREAKER) {
        console.log(`[flow] ${consecFails} consecutive failures - session likely dead, aborting`);
        return;
      }
      if (doneSinceReload >= RELOAD_EVERY) {
        // Housekeeping reload is outside the per-asset try - a dead page
        // here used to kill the whole lane mid-queue. Count it as a fail
        // and let the breaker decide if the session is really gone.
        try {
          await page.reload({ waitUntil: 'domcontentloaded' });
          await page.locator('.ProseMirror').first().waitFor({ timeout: 20000 });
          doneSinceReload = 0;
          await sleep(2000);
        } catch (e) {
          consecFails++;
          console.log(`[flow] reload failed (${e.message?.slice(0, 80)}) - treating as fail`);
          if (consecFails >= FAIL_BREAKER) {
            console.log(`[flow] ${consecFails} consecutive failures - session likely dead, aborting`);
            return;
          }
        }
      }
      await sleep(BETWEEN_MS);
    }
  }
  const left = ASSETS.filter((a) => !existsSync(join(OUT, `${a.id}.png`)));
  console.log(`[flow] done. ${ASSETS.length - left.length}/${ASSETS.length} on disk, ${left.length} left: ${left.map((a) => a.id).join(', ')}`);
}

/* The CDP connection's websocket keeps the event loop alive after main()
   returns, which used to stall queued runs behind this process. */
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
