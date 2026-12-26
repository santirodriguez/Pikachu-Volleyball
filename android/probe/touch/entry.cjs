'use strict';
const { TouchActions } = require('../../../src/resources/js/touch_actions.cjs');
const {
  createFrameInputFromActionSnapshot,
} = require('../../../src/resources/js/input_frame.cjs');

const { Rally } = require('./rally.cjs');
let direction = 4;
const { Match } = require('./match.cjs');
const {
  InputActionState,
} = require('../../../src/resources/js/input_actions.cjs');
const bindings = {
  moveLeft: 'L',
  moveRight: 'R',
  moveUp: ['U', 'J'],
  moveDown: 'D',
  powerHit: 'H',
};
let padUsed = false;
const pad = new InputActionState(bindings);
const other = new InputActionState(bindings);
let otherJump = false;
const second = {
  createSnapshot(inRound) {
    if (!inRound) other.reset();
    const state = other.createSnapshot(inRound);
    if (inRound && otherJump) state.down.moveUp = true;
    otherJump = false;
    return state;
  },
};
const desktop = typeof DESKTOP_ART !== 'undefined' && DESKTOP_ART;
const DesktopMatch = desktop ? require('./desktop.cjs').DesktopMatch : null;
let mode = 0;
let game = desktop ? new DesktopMatch(0) : new Match();
if (desktop) globalThis.frame = () => game.frame();
let jumpPending = false;
const combined = {
  createSnapshot(inRound) {
    if (!inRound) pad.reset();
    // The Android match keeps ticking during Ready. Menus and focus loss
    // instead use the explicit reset path, which drops every contact.
    const snapshot = desktop && !inRound
      ? touch.previewDirection()
      : touch.createSnapshot(inRound);
    if (padUsed) {
      const extra = pad.createSnapshot(inRound);
      for (const action of Object.keys(extra.down)) {
        snapshot.down[action] ||= extra.down[action];
        snapshot.pressed[action] ||= extra.pressed[action];
      }
    }
    if (inRound && jumpPending) snapshot.down.moveUp = true;
    jumpPending = false;
    const frame = createFrameInputFromActionSnapshot(snapshot);
    direction = frame.xDirection + 1 + 3 * (frame.yDirection + 1);
    return snapshot;
  },
};
globalThis.view = () => game.view();
let sensitivity = 0;
let touch = new TouchActions();
const zones = ['outside', 'pad', 'hit', 'jump'];

// The host samples once per active step. Paused time never accumulates.
globalThis.dispatch = (op, id, zone, x, y) => {
  switch (op) {
    case 'A':
    case 'B':
      touch = new TouchActions(op, sensitivity);
      break;
    case 'sensitivity':
      sensitivity = zone;
      touch = new TouchActions(touch.layout, sensitivity);
      break;
    case 'press2':
      if ((id === 'J' || id === 'U') && !other.isActionDown('moveUp'))
        otherJump = true;
      other.handleKeyDown(id);
      break;
    case 'release2':
      other.handleKeyUp(id);
      break;
    case 'press':
      padUsed = true;
      if ((id === 'U' || id === 'J') && !pad.isActionDown('moveUp'))
        jumpPending = true;
      pad.handleKeyDown(id);
      break;
    case 'release':
      pad.handleKeyUp(id);
      break;
    case 'repeat':
      if (mode !== 2) return 0;
      game.serve(false);
    // Fall through to clear held inputs.
    case 'reset':
      if (desktop) game.jump = [{}, {}];
      else for (const p of (game.model || game).players) p.buffer = 0;
      other.reset();
      otherJump = false;
      padUsed = false;
      pad.reset();
      jumpPending = false;
      direction = 4;
      touch.reset();
      break;
    case 'cancelTouch':
      touch.reset();
      if (desktop) game.jump[1] = {};
      direction = 4;
      break;
    case 'start':
      return Number(touch.start(id, zones[zone], x, y));
    case 'move':
      touch.move(id, zones[zone], x, y);
      break;
    case 'end':
      touch.end(id);
      break;
    case 'restart':
      mode = desktop && zone === 3 ? 0 : zone || 0;
      game = desktop
        ? new DesktopMatch(mode, x, y)
        : mode === 1
        ? new Rally()
        : new Match(mode === 2, mode === 3);
      other.reset();
      otherJump = false;
      padUsed = false;
      pad.reset();
      jumpPending = false;
      direction = 4;
      touch.reset();
      break;
    case 'thumb':
      // Four normalized signed components, biased into seven bits each.
      if (touch.pad === null) return 0;
      return (
        (63 + Math.round(touch.centerX * 63)) |
        ((63 + Math.round(touch.centerY * 63)) << 7) |
        ((63 + Math.round(touch.thumbX * 63)) << 14) |
        ((63 + Math.round(touch.thumbY * 63)) << 21)
      );
    case 'direction':
      return direction | (desktop && touch.state.isActionDown('powerHit') ? 16 : 0);
    case 'step': {
      if (desktop) return game.tick(combined);
      if (mode !== 1)
        return game.tick(combined, mode === 3 ? second : undefined);
      const frame = createFrameInputFromActionSnapshot(
        combined.createSnapshot(true)
      );
      direction = frame.xDirection + 1 + 3 * (frame.yDirection + 1);
      return game.step(frame);
    }
    case 'sample': {
      const frame = createFrameInputFromActionSnapshot(
        combined.createSnapshot(true)
      );
      return (
        frame.xDirection + 1 + 3 * (frame.yDirection + 1) + 9 * frame.powerHit
      );
    }
    default:
      throw new Error('Unknown touch operation');
  }
  return 0;
};
