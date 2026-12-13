'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { registerOffline } = require('../src/resources/js/offline.cjs');

function browser() {
  const box = { classList: new Set(['hidden']) };
  box.classList.remove = box.classList.delete;
  const buttons = {
    'update-notification-message-box': box,
    'update-now': new EventTarget(),
    later: new EventTarget(),
  };
  const events = [];
  const registration = new EventTarget();
  const workers = new EventTarget();
  workers.register = async (url) => {
    events.push(url);
    return registration;
  };
  const window = Object.assign(new EventTarget(), {
    location: {
      protocol: 'https:',
      search: '',
      reload: () => events.push('reload'),
    },
    navigator: { serviceWorker: workers },
    document: { getElementById: (id) => buttons[id] },
  });
  const worker = Object.assign(new EventTarget(), {
    postMessage: (message) => events.push(message.type),
  });
  return {
    window,
    workers,
    worker,
    registration,
    events,
    hidden: () => box.classList.has('hidden'),
    click: (id) => buttons[id].dispatchEvent(new Event('click')),
    control() {
      workers.controller = worker;
      workers.dispatchEvent(new Event('controllerchange'));
    },
  };
}

test('offline registration skips desktop, file and unsupported contexts', async () => {
  const { window, events } = browser();
  window.location.search = '?desktop=1';
  await registerOffline(window);
  window.location.search = '';
  window.location.protocol = 'file:';
  await registerOffline(window);
  window.location.protocol = 'https:';
  delete window.navigator.serviceWorker;
  await registerOffline(window);
  assert.deepEqual(events, []);
});

test('first installation never offers an update or reloads the game', async () => {
  const b = browser();
  await registerOffline(b.window);
  b.registration.installing = b.worker;
  b.registration.dispatchEvent(new Event('updatefound'));
  b.registration.waiting = b.worker;
  b.worker.dispatchEvent(new Event('statechange'));
  b.control();
  assert.ok(b.hidden());
  assert.deepEqual(b.events, ['../sw.js']);
});

test('later survives repeated events and activation in another tab', async () => {
  const b = browser();
  b.registration.active = {};
  b.registration.installing = b.worker;
  await registerOffline(b.window);
  b.registration.waiting = b.worker;
  b.worker.state = 'installed';
  b.worker.dispatchEvent(new Event('statechange'));
  assert.ok(!b.hidden());
  b.click('later');
  b.worker.dispatchEvent(new Event('statechange'));
  b.control();
  assert.ok(b.hidden());
  assert.deepEqual(b.events, ['../sw.js']);
});

test('only the accepted waiting worker reloads once', async () => {
  const b = browser();
  b.registration.active = {};
  b.registration.waiting = b.worker;
  await registerOffline(b.window);
  assert.ok(!b.hidden());
  b.click('update-now');
  b.click('update-now');
  b.workers.controller = {};
  b.workers.dispatchEvent(new Event('controllerchange'));
  assert.deepEqual(b.events, ['../sw.js', 'SKIP_WAITING']);
  b.control();
  b.control();
  assert.deepEqual(b.events, ['../sw.js', 'SKIP_WAITING', 'reload']);
});

test('a registration failure retries once when connectivity returns', async (t) => {
  const b = browser();
  const register = b.workers.register;
  t.mock.method(console, 'warn', () => {});
  b.workers.register = async () => {
    throw new Error('offline');
  };
  await registerOffline(b.window);
  b.workers.register = register;
  b.window.dispatchEvent(new Event('online'));
  b.window.dispatchEvent(new Event('online'));
  assert.deepEqual(b.events, ['../sw.js']);
});
