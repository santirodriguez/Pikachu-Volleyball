'use strict';
const { TouchActions } = require('../../../src/resources/js/touch_actions.cjs');
const {
  createFrameInputFromActionSnapshot,
} = require('../../../src/resources/js/input_frame.cjs');

const { Rally } = require('./rally.cjs');
let direction = 4;
let game = new Rally();
globalThis.view = () => game.view();
let touch = new TouchActions();
const zones = ['outside', 'pad', 'hit', 'jump'];

// The host samples once per active step. Paused time never accumulates.
globalThis.dispatch = (op, id, zone, x, y) => {
  switch (op) {
    case 'A':
    case 'B':
      touch = new TouchActions(op);
      break;
    case 'reset':
      touch.reset();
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
      game = new Rally();
      touch.reset();
      break;
    case 'direction':
      return direction;
    case 'step': {
      const frame = createFrameInputFromActionSnapshot(
        touch.createSnapshot(true)
      );
      direction = frame.xDirection + 1 + 3 * (frame.yDirection + 1);
      return game.step(frame);
    }
    case 'sample': {
      const frame = createFrameInputFromActionSnapshot(
        touch.createSnapshot(true)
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
