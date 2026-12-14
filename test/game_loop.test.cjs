'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { startGameLoop } = require('../src/resources/js/game_loop.cjs');

function fixture(visibility = 'visible') {
  const page = new EventTarget();
  const doc = new EventTarget();
  doc.visibilityState = visibility;
  const log = [];
  let paused = false;
  const game = {
    normalFPS: 25,
    isPaused: () => paused,
    gameLoop: () => log.push('step'),
    audio: {
      muteAll: () => log.push('mute'),
      unmuteAll: () => log.push('unmute'),
    },
  };
  const ticker = {
    started: false,
    add(callback) {
      assert.equal(this.tick, undefined);
      this.tick = callback;
    },
    start() {
      assert.equal(this.started, false);
      this.started = true;
    },
    stop() {
      assert.equal(this.started, true);
      this.started = false;
    },
  };
  startGameLoop(
    game,
    ticker,
    () => log.push('draw'),
    () => log.push('ready'),
    page,
    doc
  );
  return {
    ticker,
    log,
    pause(value) {
      paused = value;
      page.dispatchEvent(new Event('pv-pause-changed'));
    },
    visibility(value) {
      doc.visibilityState = value;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
    pageEvent: (type) => page.dispatchEvent(new Event(type)),
  };
}

test('100 menu cycles stop drawing, preserve speed and mark readiness once', () => {
  const { ticker, log, pause } = fixture();
  assert.equal(ticker.maxFPS, 25);
  ticker.tick();
  assert.deepEqual(log, ['step', 'draw', 'ready']);
  for (let i = 0; i < 100; i++) {
    log.length = 0;
    pause(true);
    pause(true); // Launcher followed by the loaded menu.
    assert.equal(ticker.started, false);
    ticker.tick(); // A callback already in flight must not redraw.
    assert.deepEqual(log, []);
    ticker.maxFPS = 30;
    pause(false);
    assert.equal(ticker.started, true);
    assert.equal(ticker.maxFPS, 30);
    ticker.tick();
    assert.deepEqual(log, ['step', 'draw']);
  }
});

test('a hidden start and a failed menu load wait for visibility', () => {
  const { ticker, log, pause, visibility } = fixture('hidden');
  assert.equal(ticker.started, false);
  pause(true);
  pause(false);
  ticker.tick();
  assert.deepEqual(log, ['mute']);
  visibility('visible');
  assert.equal(ticker.started, true);
  ticker.tick();
  assert.deepEqual(log, ['mute', 'unmute', 'step', 'draw', 'ready']);
});

test('page restoration respects explicit pause in either event order', () => {
  const { ticker, pause, visibility, pageEvent } = fixture();
  pause(true);
  visibility('hidden');
  pageEvent('pagehide');
  visibility('visible');
  pageEvent('pageshow');
  assert.equal(ticker.started, false);
  pause(false);
  assert.equal(ticker.started, true);
  pageEvent('pagehide');
  visibility('hidden');
  pageEvent('pageshow');
  assert.equal(ticker.started, false);
  visibility('visible');
  assert.equal(ticker.started, true);
});
