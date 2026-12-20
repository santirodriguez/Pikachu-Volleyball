'use strict';
const { TouchActions } = require('../../../src/resources/js/touch_actions.cjs');
const {
  createFrameInputFromActionSnapshot,
} = require('../../../src/resources/js/input_frame.cjs');

let touch = new TouchActions();
const zones = ['outside', 'pad', 'hit', 'jump'];

// The host polls only while a contact or a pending release needs sampling.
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
