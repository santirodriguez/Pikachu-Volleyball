'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const inputActionsModule = require('../src/resources/js/input_actions.cjs');
const inputFrameModule = require('../src/resources/js/input_frame.cjs');

const { INPUT_ACTIONS, InputActionState } = inputActionsModule;
const { createFrameInputFromActionSnapshot } = inputFrameModule;

function createState() {
  return new InputActionState({
    [INPUT_ACTIONS.MOVE_LEFT]: 'KeyA',
    [INPUT_ACTIONS.MOVE_RIGHT]: 'KeyD',
    [INPUT_ACTIONS.MOVE_UP]: 'KeyW',
    [INPUT_ACTIONS.MOVE_DOWN]: 'KeyS',
    [INPUT_ACTIONS.MOVE_DOWN_RIGHT]: 'KeyX',
    [INPUT_ACTIONS.POWER_HIT]: ['KeyZ', 'ShiftLeft'],
    [INPUT_ACTIONS.CONFIRM]: ['KeyZ', 'ShiftLeft'],
    [INPUT_ACTIONS.BACK]: 'Escape',
    [INPUT_ACTIONS.PAUSE]: null,
    [INPUT_ACTIONS.PRACTICE_RESET]: 'KeyB',
  });
}

test('shared frame input preserves movement precedence and down-right shortcut', () => {
  const state = createState();
  state.handleKeyDown('KeyA');
  state.handleKeyDown('KeyD');
  state.handleKeyDown('KeyX');
  assert.deepEqual(createFrameInputFromActionSnapshot(state.createSnapshot()), {
    xDirection: -1,
    yDirection: 1,
    powerHit: 0,
    confirm: 0,
    back: 0,
    pause: 0,
    practiceReset: 0,
  });
});

test('shared frame input preserves Power Hit edge semantics', () => {
  const state = createState();
  state.handleKeyDown('KeyZ');
  const first = createFrameInputFromActionSnapshot(state.createSnapshot());
  const held = createFrameInputFromActionSnapshot(state.createSnapshot());
  state.handleKeyDown('ShiftLeft');
  const alternateWhileHeld = createFrameInputFromActionSnapshot(
    state.createSnapshot()
  );
  state.handleKeyUp('KeyZ');
  state.handleKeyUp('ShiftLeft');
  createFrameInputFromActionSnapshot(state.createSnapshot());
  state.handleKeyDown('ShiftLeft');
  const alternateEdge = createFrameInputFromActionSnapshot(
    state.createSnapshot()
  );

  assert.equal(first.powerHit, 1);
  assert.equal(first.confirm, 1);
  assert.equal(held.powerHit, 0);
  assert.equal(alternateWhileHeld.powerHit, 0);
  assert.equal(alternateEdge.powerHit, 1);
  assert.equal(alternateEdge.confirm, 1);
});

test('shared frame input exposes fixed semantic recovery edges', () => {
  const state = createState();
  state.handleKeyDown('Escape');
  state.handleKeyDown('KeyB');
  const frame = createFrameInputFromActionSnapshot(state.createSnapshot());
  assert.equal(frame.back, 1);
  assert.equal(frame.practiceReset, 1);
});

test('short hits, confirmations and practice reset survive exactly one sample', () => {
  const state = createState();
  const sample = () =>
    createFrameInputFromActionSnapshot(state.createSnapshot());
  for (const code of ['KeyZ', 'ShiftLeft', 'KeyB', 'KeyA', 'KeyW']) {
    state.handleKeyDown(code);
    state.handleKeyUp(code);
  }
  assert.deepEqual(sample(), {
    xDirection: 0,
    yDirection: 0,
    powerHit: 1,
    confirm: 1,
    back: 0,
    pause: 0,
    practiceReset: 1,
  });
  assert.deepEqual(sample(), createFrameInputFromActionSnapshot());
});

test('a complete release rearms a hit even between consecutive samples', () => {
  const state = createState();
  const hit = () =>
    createFrameInputFromActionSnapshot(state.createSnapshot()).powerHit;
  state.handleKeyDown('KeyZ');
  assert.equal(hit(), 1);
  state.handleKeyDown('ShiftLeft');
  state.handleKeyUp('KeyZ');
  assert.equal(hit(), 0);
  state.handleKeyUp('ShiftLeft');
  state.handleKeyDown('KeyZ');
  assert.equal(hit(), 1);
  state.handleKeyDown('KeyZ', true);
  assert.equal(hit(), 0);
});

test('reset discards pending taps and ignores repeat until a fresh press', () => {
  const state = createState();
  state.handleKeyDown('KeyZ');
  state.handleKeyUp('KeyZ');
  state.handleKeyDown('KeyB');
  state.reset();
  state.handleKeyDown('KeyZ', true);
  state.handleKeyDown('KeyB', true);
  assert.deepEqual(
    createFrameInputFromActionSnapshot(state.createSnapshot()),
    createFrameInputFromActionSnapshot()
  );
});

test('Enter selects the right player and short chords reach the actual spike and dive states', async () => {
  const { createGameCore } = await import('../src/resources/js/shared_core.js');
  const { getPlayerKeyboardConfig } = require('../src/resources/js/control_bindings.cjs');
  const config = getPlayerKeyboardConfig({}, 2);
  for (const code of ['Enter', 'NumpadEnter']) {
    for (const [arrow, expected] of [['ArrowUp', 2], ['ArrowLeft', 3]]) {
      const core = createGameCore();
      const p2 = new InputActionState({
        moveUp: config.up,
        moveLeft: config.left,
        powerHit: config.powerHit,
      });
      const states = [new InputActionState({}), p2];
      const tick = () => inputFrameModule.stepWithActionStates(core, states);
      for (let i = 0; i < 200 && core.getCurrentStateId() !== 'round'; i++) {
        if (i % 25 === 0) {
          p2.handleKeyDown(code);
          p2.handleKeyUp(code);
        }
        tick();
      }
      assert.equal(core.getCurrentStateId(), 'round');
      assert.equal(core.physics.player2.isComputer, false);
      assert.equal(core.physics.player1.isComputer, true);
      p2.handleKeyDown(arrow);
      p2.handleKeyDown(code);
      p2.handleKeyUp(arrow);
      p2.handleKeyUp(code);
      tick();
      assert.equal(core.physics.player2.state, expected);
      assert.deepEqual(createFrameInputFromActionSnapshot(p2.createSnapshot(true)),
        createFrameInputFromActionSnapshot());
    }
  }
});

test('short hit combinations respect focus, menu boundaries and newer movement', () => {
  const state = createState();
  const chord = () => {
    state.handleKeyDown('KeyZ');
    state.handleKeyDown('KeyA');
    state.handleKeyUp('KeyZ');
    state.handleKeyUp('KeyA');
  };
  chord();
  assert.equal(state.createSnapshot().down.moveLeft, false);
  chord();
  state.reset();
  assert.equal(state.createSnapshot(true).down.moveLeft, false);
  chord();
  state.handleKeyDown('KeyD');
  assert.equal(createFrameInputFromActionSnapshot(state.createSnapshot(true)).xDirection, 1);
});
