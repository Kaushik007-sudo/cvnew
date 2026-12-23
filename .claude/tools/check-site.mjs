#!/usr/bin/env node
// Opens every page in headless Chrome at phone and desktop width, measures it, and saves screenshots.
// Needs only Node 22+ and Google Chrome. Start the site first, then:
//   node .claude/tools/check-site.mjs [http://localhost:5173] [/luxe /edtech ...]
// Screenshots go to a new temporary folder, printed at the end. Nothing is clicked or submitted.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const base = (args.find((a) => a.startsWith('http')) || 'http://localhost:5173').replace(/\/$/, '');
const chosen = args.filter((a) => a.startsWith('/'));
const pages = chosen.length ? chosen : ['/', '/my-projects', '/3d-games', '/edtech', '/luxe'];
const sizes = [[375, 812], [1280, 800]];
const chromePath = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/opt/pw-browsers/chromium']
  .find((p) => p && existsSync(p));
if (!chromePath) throw new Error('Google Chrome was not found. Set CHROME_PATH.');
await fetch(base).catch(() => { throw new Error(`Nothing is running at ${base}. Start the site first.`); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = mkdtempSync(join(tmpdir(), 'site-check-'));
const profile = mkdtempSync(join(tmpdir(), 'site-check-profile-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });

const socketUrl = await new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  chrome.on('exit', () => reject(new Error('Chrome did not start.')));
  setTimeout(() => reject(new Error('Chrome did not start in time.')), 20000).unref();
});
const ws = new WebSocket(socketUrl);
await new Promise((r) => { ws.onopen = r; });
let nextId = 0;
const waiting = new Map();
const listeners = new Map();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); }
  else listeners.get(m.sessionId)?.(m.method, m.params);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++nextId; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId }));
});

// Runs inside the page.
function measure() {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ''}`;
  const parse = (c) => { const v = (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); return { rgb: v.slice(0, 3), a: v[3] ?? 1 }; };
  const light = (rgb) => { const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = (e) => { for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = parse(s.backgroundColor); if (c.a > 0.95) return c.rgb; if (c.a > 0) return null; } return null; };
  const invisible = new Set(), contrast = new Map(), small = new Map();
  for (const e of document.querySelectorAll('body *')) {
    if (!seen(e) || e.closest('.edtech-rendered-slide') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const s = getComputedStyle(e), size = parseFloat(s.fontSize), color = parse(s.color);
    if (color.a === 0) { if (s.backgroundClip !== 'text' && s.webkitTextFillColor === s.color && ![...function* up(n) { while ((n = n.parentElement)) yield n; }(e)].some((p) => getComputedStyle(p).backgroundClip === 'text')) invisible.add(name(e)); continue; }
    if (size < 11) small.set(name(e), +size.toFixed(1));
    const bg = behind(e);
    if (bg && color.a === 1) { const a = light(color.rgb), b = light(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (ratio < (size >= 24 ? 3 : 4.5)) contrast.set(name(e), +ratio.toFixed(1)); }
  }
  const list = (sel, test) => [...document.querySelectorAll(sel)].filter(test);
  return {
    title: document.title, h1: document.querySelectorAll('h1').length, main: Boolean(document.querySelector('main')),
    sidewaysScroll: Math.max(0, document.documentElement.scrollWidth - innerWidth),
    textTouchesEdge: [...new Set(list('h1,h2,h3,p', (e) => seen(e) && getComputedStyle(e).textAlign !== 'center' && !e.closest('.edtech-rendered-slide') && e.getBoundingClientRect().left < 8 && e.getBoundingClientRect().left >= 0).map(name))],
    stillHiddenAfterScroll: list('.reveal,.lx-reveal', (e) => getComputedStyle(e).opacity < 0.5).length,
    invisibleText: [...invisible], lowContrast: Object.fromEntries([...contrast].slice(0, 12)), textUnder11px: Object.fromEntries([...small].slice(0, 12)),
    imagesWithoutAlt: list('img', (e) => !e.hasAttribute('alt')).length,
    brokenImages: list('img', (e) => e.complete && !e.naturalWidth).map((e) => e.src),
    placeholderLinks: list('a[href="#"]', (e) => !e.classList.contains('logo')).length,
    controlsWithoutName: list('a,button', (e) => seen(e) && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.querySelector('img[alt]:not([alt=""])')).length,
    fieldsWithoutLabel: list('input,textarea,select', (e) => !e.labels?.length && !e.getAttribute('aria-label')).length,
    tapTargetsUnder24px: list('a,button', (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 24; }).length,
  };
}

async function check(path, [width, height]) {
  // A context of its own, so that no page is measured with another page's cache.
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const errors = [], urls = new Map(), files = [];
  let loaded; const load = new Promise((r) => { loaded = r; });
  listeners.set(sessionId, (method, p) => {
    if (method === 'Page.loadEventFired') loaded();
    if (method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description?.split('\n')[0] || p.exceptionDetails.text);
    if (method === 'Runtime.consoleAPICalled' && p.type === 'error') errors.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
    if (method === 'Network.responseReceived') { urls.set(p.requestId, p.response.url); if (p.response.status >= 400) errors.push(`${p.response.status} ${p.response.url}`); }
    if (method === 'Network.loadingFinished' && urls.get(p.requestId)?.startsWith(base)) files.push([p.encodedDataLength, urls.get(p.requestId).slice(base.length)]);
  });
  const call = (m, p) => send(m, p, sessionId);
  await Promise.all([call('Page.enable'), call('Runtime.enable'), call('Network.enable'),
    call('Emulation.setFocusEmulationEnabled', { enabled: true }),
    call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 })]);
  await call('Page.navigate', { url: base + path });
  await Promise.race([load, sleep(15000)]);
  await sleep(1200);
  const firstLoad = files.slice();
  const run = async (expression) => (await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
  const shot = async (kind, clip) => {
    const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: Boolean(clip), clip });
    writeFileSync(join(out, `${width}${path === '/' ? '-home' : path.replaceAll('/', '-')}-${kind}.jpg`), Buffer.from(data, 'base64'));
  };
  await shot('top');
  // Sections fade in when scrolled to. Smooth scrolling must be off, or a script outruns it and they look empty.
  await run(`(async () => { document.documentElement.style.setProperty('scroll-behavior', 'auto', 'important');
    for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
    scrollTo(0, 0); await new Promise((r) => setTimeout(r, 1000)); })()`);
  const result = await run(`(${measure})()`);
  await shot('full', { x: 0, y: 0, width, height: Math.min(await run('document.body.scrollHeight'), 14000), scale: 1 });
  await send('Target.disposeBrowserContext', { browserContextId });
  const kb = (n) => Math.round(n / 1024);
  return { page: path, width, ...result, firstLoadKB: kb(firstLoad.reduce((s, [n]) => s + n, 0)),
    largestFiles: firstLoad.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([n, u]) => `${kb(n)} KB ${u}`), errors: [...new Set(errors)] };
}

try {
  const jobs = pages.flatMap((p) => sizes.map((s) => [p, s]));
  const results = [];
  // Five at a time finishes in well under a minute without overloading a laptop.
  await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = jobs.shift());) results.push(await check(...j)); }));
  results.sort((a, b) => a.page.localeCompare(b.page) || a.width - b.width);
  for (const r of results) {
    const { page, width, title, ...rest } = r;
    console.log(`\n${page} at ${width}px — ${title}`);
    for (const [key, value] of Object.entries(rest)) {
      const empty = value === 0 || (typeof value === 'object' && !Object.keys(value).length);
      const fine = (key === 'h1' && value === 1) || (key === 'main' && value === true);
      if (!empty && !fine) console.log(`  ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`);
    }
  }
  console.log(`\nScreenshots: ${out}\nThese are measurements, not a verdict: look at the screenshots too. Contrast over gradients and photos is not measured.`);
} finally {
  ws.close(); chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
