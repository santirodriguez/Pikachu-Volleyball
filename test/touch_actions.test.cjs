'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { TouchActions } = require('../src/resources/js/touch_actions.cjs');
const {
  createFrameInputFromActionSnapshot,
  stepWithActionStates,
} = require('../src/resources/js/input_frame.cjs');
const { GAME_STATE_IDS } = require('../src/resources/js/game_lifecycle.cjs');

function sample(touch, inRound = true) {
  const { xDirection, yDirection, powerHit } =
    createFrameInputFromActionSnapshot(touch.createSnapshot(inRound));
  return [xDirection, yDirection, powerHit];
}

test('short jump survives release once and held directions remain live', () => {
  const t = new TouchActions();
  t.start(0, 'pad', 0, -1);
  t.end(0);
  assert.deepEqual(sample(t), [0, -1, 0]);
  assert.deepEqual(sample(t), [0, 0, 0]);
  t.start(1, 'pad', 1, -1);
  t.start(2, 'hit');
  assert.deepEqual(sample(t), [1, -1, 1]);
  assert.deepEqual(sample(t), [1, -1, 0]);
  t.end(2);
  t.move(1, 'hit', -1, 1);
  assert.deepEqual(sample(t), [-1, 1, 0]);
});

test('capture rejects duplicates and filters dead zone jitter', () => {
  const t = new TouchActions();
  assert.equal(t.start(0, 'pad', 0.4, 0), true);
  assert.equal(t.start(0, 'hit'), false);
  assert.equal(t.start(1, 'pad', -1, 0), false);
  t.end(1);
  t.move(0, 'pad', 0.3, 0);
  assert.deepEqual(sample(t), [1, 0, 0]);
  for (const x of [0.2, 0.3]) {
    t.move(0, 'pad', x, 0);
    assert.deepEqual(sample(t), [0, 0, 0]);
  }
});

test('B transfers jump to hit across a gap without repeating hit', () => {
  const t = new TouchActions('B');
  t.start(1, 'pad', -1, -1);
  assert.deepEqual(sample(t), [-1, 0, 0]);
  t.start(2, 'jump');
  t.move(2, null);
  t.move(2, 'hit');
  t.move(2, 'hit');
  assert.deepEqual(sample(t), [-1, -1, 1]);
  assert.deepEqual(sample(t), [-1, 0, 0]);
  t.end(1);
  t.end(2);
  assert.deepEqual(sample(t), [0, 0, 0]);
});

test('fresh down overrides a stale jump and menu transitions discard contacts', () => {
  const t = new TouchActions();
  t.start(1, 'pad', 0, -1);
  t.move(1, 'pad', 0, 1);
  assert.deepEqual(sample(t), [0, 1, 0]);
  t.start(2, 'hit');
  assert.deepEqual(sample(t, false), [0, 0, 0]);
  t.move(1, 'pad', 1, 1);
  assert.deepEqual(sample(t), [0, 0, 0]);
});

for (const fps of [20, 25, 30]) {
  test(
    'touch chord survives skipped ticks and cancellation is player-local at ' +
      fps +
      ' Hz',
    async () => {
      const { createGameCore } = await import(
        '../src/resources/js/shared_core.js'
      );
      const core = createGameCore({
        isPlayer1Computer: false,
        isPlayer2Computer: false,
      });
      core.normalFPS = fps;
      core.transitionTo(GAME_STATE_IDS.ROUND);
      core.slowMotionFramesLeft = 1;
      const players = [new TouchActions(), new TouchActions()];
      const tick = () =>
        stepWithActionStates(core, players).snapshot.lastFrameInputs;
      const idle = { xDirection: 0, yDirection: 0, powerHit: 0 };
      for (const t of players) {
        t.start('pad', 'pad', 1, -1);
        t.start('hit', 'hit');
        t.end('pad');
        t.end('hit');
      }
      players[1].reset();
      for (let i = 1; i < fps / 5; i++) assert.deepEqual(tick(), [idle, idle]);
      assert.deepEqual(tick(), [
        { xDirection: 1, yDirection: -1, powerHit: 1 },
        idle,
      ]);
      assert.deepEqual(tick(), [idle, idle]);
    }
  );
}

test('all four diagonals respond at half travel and survive a slide beyond the rim', () => {
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const t = new TouchActions();
      t.start(1, 'pad', x * 0.35, y * 0.35);
      assert.deepEqual(sample(t), [x, y, 0]);
      t.move(1, null, 2 * x, 2 * y);
      assert.deepEqual(sample(t), [x, y, 0]);
      t.move(1, null, 2 * x, 0.45 * y);
      assert.deepEqual(sample(t), [x, 0, 0]);
      t.end(1);
      assert.deepEqual(sample(t), [0, 0, 0]);
    }
  }
});

test('a circular slide crosses eight sectors without losing contact', () => {
  for (const profile of [0, 1, 2]) {
    const t = new TouchActions('A', profile);
    t.start(1, 'pad');
    for (const [x, y] of [
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      t.move(1, 'pad', x * 0.41, y * 0.41);
      assert.deepEqual(sample(t), [x, y, 0]);
    }
  }
});

test('sensitivity affects short travel without losing center stability', () => {
  for (const profile of [0, 1, 2]) {
    const t = new TouchActions('A', profile);
    t.start('pad', 'pad', 0.18, 0.18);
    assert.deepEqual(sample(t), profile === 1 ? [1, 1, 0] : [0, 0, 0]);
    t.move('pad', 'pad', 0.24, 0.24);
    assert.deepEqual(sample(t), profile === 2 ? [0, 0, 0] : [1, 1, 0]);
    t.move('pad', 'pad', 0.06, 0.06);
    assert.deepEqual(sample(t), [0, 0, 0]);
  }
});

test('a short diagonal jump keeps its direction for exactly one accepted frame', () => {
  for (const x of [-1, 1]) {
    const t = new TouchActions();
    t.start(1, 'pad', x * 0.33, -0.33);
    t.end(1);
    assert.deepEqual(sample(t), [x, -1, 0]);
    assert.deepEqual(sample(t), [0, 0, 0]);
    t.start(1, 'pad', x * 0.33, -0.33);
    t.reset();
    assert.deepEqual(sample(t), [0, 0, 0]);
  }
});
