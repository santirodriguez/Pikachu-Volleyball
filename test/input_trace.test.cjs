'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { InputActionState } = require('../src/resources/js/input_actions.cjs');
const { stepWithActionStates } = require('../src/resources/js/input_frame.cjs');
const { GAME_STATE_IDS } = require('../src/resources/js/game_lifecycle.cjs');

const idle = { xDirection: 0, yDirection: 0, powerHit: 0 };
const jumpHit = { ...idle, yDirection: -1, powerHit: 1 };
const rightHit = { ...idle, xDirection: 1, powerHit: 1 };

async function round(fps) {
  const { createGameCore } = await import('../src/resources/js/shared_core.js');
  const core = createGameCore({
    isPlayer1Computer: false,
    isPlayer2Computer: false,
  });
  core.normalFPS = fps;
  core.transitionTo(GAME_STATE_IDS.ROUND);
  const players = [1, 2].map(
    () => new InputActionState({ moveUp: 'U', moveRight: 'R', powerHit: 'H' })
  );
  return { core, players, tick: () => stepWithActionStates(core, players) };
}

// Every press and release here occurs between two simulation samples.
function tap(player, ...codes) {
  for (const code of codes) player.handleKeyDown(code);
  for (const code of codes) player.handleKeyUp(code);
}

test('released directions are sampled only when they overlapped a hit', async () => {
  const {
    players: [one, two],
    tick,
  } = await round(25);
  tap(one, 'U');
  tap(two, 'U');
  tap(two, 'H');
  assert.deepEqual(tick().snapshot.lastFrameInputs, [
    idle,
    { ...idle, powerHit: 1 },
  ]);
  tap(one, 'U', 'H');
  tap(two, 'H', 'R');
  assert.deepEqual(tick().snapshot.lastFrameInputs, [jumpHit, rightHit]);
  assert.deepEqual(tick().snapshot.lastFrameInputs, [idle, idle]);
});

for (const [fps, interval] of [
  [20, 4],
  [25, 5],
  [30, 6],
]) {
  test(
    'input survives skipped ticks and resets independently at ' + fps + ' Hz',
    async () => {
      const {
        core,
        players: [one, two],
        tick,
      } = await round(fps);
      core.slowMotionFramesLeft = 1;
      tap(one, 'U', 'H');
      tap(two, 'R', 'H');
      for (let i = 1; i < interval; i++) {
        const { snapshot, effects } = tick();
        assert.deepEqual(snapshot.lastFrameInputs, [idle, idle]);
        assert.deepEqual(effects, []);
        assert.equal(snapshot.slowMotionNumOfSkippedFrames, i);
      }
      one.reset();
      assert.deepEqual(tick().snapshot.lastFrameInputs, [idle, rightHit]);
      assert.deepEqual(tick().snapshot.lastFrameInputs, [idle, idle]);
    }
  );
}

test('pause freezes the sampling clock and a host reset drops stale chords', async () => {
  const { core, players, tick } = await round(25);
  core.slowMotionFramesLeft = 1;
  tick();
  tap(players[0], 'H', 'U');
  players[1].handleKeyDown('R');
  core.setPaused(true);
  const frozen = core.getSnapshot();
  for (let i = 0; i < 6; i++) {
    assert.deepEqual(tick(), { snapshot: frozen, effects: [] });
  }
  for (const player of players) player.reset();
  core.setPaused(false);
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(tick().snapshot.lastFrameInputs, [idle, idle]);
  }
  assert.equal(core.slowMotionFramesLeft, 0);
  tap(players[0], 'U', 'H');
  assert.deepEqual(tick().snapshot.lastFrameInputs, [jumpHit, idle]);
});
