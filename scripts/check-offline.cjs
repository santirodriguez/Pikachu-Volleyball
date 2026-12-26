'use strict';

// Check the emitted assets, including lazy chunks and audio, before serving them.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { existsSync, mkdtempSync, readFileSync, readdirSync } = require('node:fs');
const { rm } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { extname, join } = require('node:path');

const sw = readFileSync('dist/sw.js', 'utf8');
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(5).replaceAll('\\', '/'));
for (const file of files) {
  if (/^(sw|workbox-[\w-]+)\.js$/.test(file) || file.endsWith('.txt')) continue;
  assert.ok(sw.includes(file), 'Missing from precache: ' + file);
}
for (const file of ['images/menu-sunset.png', 'images/language-flags.png', 'sounds/bgm.mp3']) {
  assert.ok(files.includes('resources/assets/' + file), 'Missing asset: ' + file);
}
const notices = readFileSync('dist/third-party-notices.txt', 'utf8');
for (const name of ['@pixi/core', 'earcut', 'eventemitter3', 'workbox-core']) {
  const license = readFileSync('node_modules/' + name + '/LICENSE', 'utf8');
  assert.ok(notices.includes(license.replace(/\r\n/g, '\n').trim()), name);
}
assert.ok(sw.includes('third-party-notices.txt'), 'Notices missing from precache');
console.log('Production precache inventory passed.');

const chrome = process.env.PV_CHROME_PATH || '/usr/bin/google-chrome';
if (!existsSync(chrome)) {
  assert.ok(!process.env.PV_CHROME_PATH, 'Browser not found at PV_CHROME_PATH: ' + chrome);
  console.log('Browser smoke skipped. Google Chrome for Linux is unavailable.');
  return;
}

// Keep the test page outside the worker scope so it can cut off the origin.
async function exercise() {
  let frame = document.createElement('iframe');
  document.body.appendChild(frame);
  const wait = async (condition, label, timeout = 10000) => {
    const deadline = performance.now() + timeout;
    while (performance.now() < deadline) {
      if (condition()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(label);
  };
  const find = (selector) => frame.contentDocument.querySelector(selector);
  const load = async (locale) => {
    await new Promise((resolve) => {
      frame.onload = resolve;
      frame.src = '/game/' + locale + '/';
    });
    await wait(() => find('#pv-menu-trigger'), 'Game startup: ' + locale);
  };
  await load('en');
  await frame.contentWindow.navigator.serviceWorker.ready;
  await fetch('/offline');
  for (const locale of ['es-ar', 'ko', 'ja', 'zh', 'ca', 'en']) {
    await load(locale);
    if (!frame.contentWindow.navigator.serviceWorker.controller) throw new Error(locale);
    const history = await frame.contentWindow.fetch('update-history/index.html');
    const page = new DOMParser().parseFromString(await history.text(), 'text/html');
    const link = page.querySelector('a[href="../../third-party-notices.txt"]');
    if (!history.ok || !link?.textContent.trim()) throw new Error('Notice link: ' + locale);
    const notices = await frame.contentWindow.fetch(
      new URL(link.getAttribute('href'), history.url)
    );
    if (!notices.ok || !(await notices.text()).includes('workbox-core@')) {
      throw new Error('Offline notices: ' + locale);
    }
    find('#pv-menu-trigger').click();
    await wait(() => find('#pv-menu-overlay:not([hidden])'), 'Menu: ' + locale);
    for (const file of ['images/menu-sunset.png', 'images/language-flags.png', 'sounds/bgm.mp3']) {
      const response = await frame.contentWindow.fetch('../resources/assets/' + file);
      if (!response.ok || !(await response.arrayBuffer()).byteLength) throw new Error(file);
    }
  }
  await fetch('/upgrade');
  const registration = await frame.contentWindow.navigator.serviceWorker.ready;
  await registration.update();
  const prompt = '#update-notification-message-box:not(.hidden)';
  await wait(() => find(prompt), 'New worker');
  find('#later').click();
  if (find(prompt) || !registration.waiting) throw new Error('Later');
  const deferred = frame;
  const match = deferred.contentDocument;
  frame = document.createElement('iframe');
  document.body.appendChild(frame);
  await load('ca');
  await wait(() => find(prompt), 'Waiting worker');
  const previous = frame.contentDocument;
  // Observe activation from the page that survives the reload.
  const pending = registration.waiting;
  if (!pending) throw new Error('Missing pending worker');
  find('#update-now').click();
  if (find(prompt)) throw new Error('Update click ignored');
  try {
    await wait(() => pending.state === 'activated', 'Worker activation', 35000);
  } catch (error) {
    throw new Error(error.message + JSON.stringify({
      state: pending.state,
      active: registration.active === pending,
      waiting: registration.waiting === pending,
      reloaded: previous !== frame.contentDocument,
      controlled: deferred.contentWindow.navigator.serviceWorker.controller === pending,
    }));
  }
  await wait(() => previous !== frame.contentDocument, 'Accepted page reload');
  await wait(() => find('#pv-menu-trigger'), 'Updated game startup');
  if (deferred.contentDocument !== match || !match.querySelector('#pv-menu-overlay:not([hidden])')) {
    throw new Error('Deferred match interrupted');
  }
  const current = await frame.contentWindow.navigator.serviceWorker.ready;
  if (current.waiting || find(prompt)) throw new Error('Update not applied');
}

const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
let mode = 'online';
let passed = false;
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html');
    return res.end('<!doctype html><body><script>(' + exercise.toString() +
      ')().then(() => fetch("/pass"), error => fetch("/fail", {method:"POST",body:String(error)}))</script>');
  }
  if (req.url === '/offline' || req.url === '/upgrade') {
    mode = req.url.slice(1);
    return res.end();
  }
  if (req.url === '/pass') {
    passed = true;
    console.log('Offline launch, menu, audio and worker upgrade passed.');
    res.end();
    return browser.kill();
  }
  if (req.url === '/fail') {
    req.on('data', (chunk) => console.error(chunk.toString()));
    req.on('end', () => browser.kill());
    process.exitCode = 1;
    return res.end();
  }
  const file = req.url.slice('/game/'.length).replace(/\/$/, '/index.html');
  if (!req.url.startsWith('/game/') || !files.includes(file) || mode === 'offline') {
    return res.writeHead(503).end();
  }
  res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
  if (mode === 'upgrade' && file === 'sw.js') return res.end(sw + '\n// update');
  res.end(readFileSync(join('dist', file)));
});

let browser;
server.listen(0, '127.0.0.1', () => {
  const profile = mkdtempSync(join(tmpdir(), 'volleyball-'));
  browser = spawn(chrome, [
    '--headless', '--no-first-run', '--mute-audio', '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--user-data-dir=' + profile, 'http://127.0.0.1:' + server.address().port,
  ], { stdio: 'inherit', timeout: 75000 });
  browser.on('close', async () => {
    if (!passed) {
      console.error('Browser smoke failed in ' + mode + ' mode.');
      process.exitCode = 1;
    }
    server.close();
    server.closeAllConnections();
    // Chrome helpers can finish writing after the main process exits.
    await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  });
});
