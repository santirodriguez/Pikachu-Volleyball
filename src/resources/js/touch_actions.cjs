'use strict';

const { InputActionState, INPUT_ACTIONS } = require('./input_actions.cjs');
const { MOVE_LEFT, MOVE_RIGHT, MOVE_UP, MOVE_DOWN, POWER_HIT } = INPUT_ACTIONS;
const actions = [MOVE_LEFT, MOVE_RIGHT, MOVE_UP, MOVE_DOWN, POWER_HIT];
const bindings = Object.fromEntries(actions.map((action) => [action, action]));

// Host coordinates are relative to the captured pad centre, in pad radii.
// Separate enter and leave thresholds suppress jitter near the dead zone.
function axis(value, previous) {
  if (Math.abs(value) >= 0.36) return Math.sign(value);
  return value * previous > 0.24 ? previous : 0;
}

class TouchActions {
  constructor(layout = 'A') {
    if (layout !== 'A' && layout !== 'B')
      throw new RangeError('Unknown layout');
    this.layout = layout;
    this.state = new InputActionState(bindings);
    this.reset();
  }

  reset() {
    this.state.reset();
    this.pad = null;
    this.button = null;
    this.x = this.y = 0;
    this.jump = false;
  }

  // IDs are opaque. Keep SDL's full-width device/finger pair as a string.
  start(id, zone, x = 0, y = 0) {
    if (
      id === null ||
      id === undefined ||
      id === this.pad ||
      id === this.button
    )
      return false;
    if (zone === 'pad' && this.pad === null) {
      this.pad = id;
    } else if (this.button === null && this.isButton(zone)) {
      this.button = id;
    } else return false;
    this.move(id, zone, x, y);
    return true;
  }

  isButton(zone) {
    return zone === 'hit' || (zone === 'jump' && this.layout === 'B');
  }

  move(id, zone, x, y) {
    if (id === null || id === undefined) return;
    if (id === this.pad && Number.isFinite(x) && Number.isFinite(y)) {
      this.x = axis(x, this.x);
      this.y = axis(this.layout === 'A' ? y : Math.max(0, y), this.y);
      this.set(MOVE_LEFT, this.x < 0);
      this.set(MOVE_RIGHT, this.x > 0);
      this.set(MOVE_DOWN, this.y > 0);
      if (this.layout === 'A') this.set(MOVE_UP, this.y < 0);
    } else if (id === this.button && this.isButton(zone)) {
      // Keep capture through the gap. Transfer only on entering the next button.
      if (this.layout === 'B') this.set(MOVE_UP, zone === 'jump');
      this.set(POWER_HIT, zone === 'hit');
    }
  }

  end(id) {
    if (id === null || id === undefined) return;
    if (id === this.pad) {
      this.move(id, 'pad', 0, 0);
      this.pad = null;
    } else if (id === this.button) {
      this.set(POWER_HIT, false);
      if (this.layout === 'B') this.set(MOVE_UP, false);
      this.button = null;
    }
  }

  set(action, down) {
    if (down === this.state.isActionDown(action)) return;
    if (down && action === MOVE_UP) this.jump = true;
    if (down) this.state.handleKeyDown(action);
    else this.state.handleKeyUp(action);
  }

  // stepWithActionStates calls this only after the simulation accepts a tick.
  createSnapshot(inRound = false) {
    if (!inRound) this.reset();
    const snapshot = this.state.createSnapshot(inRound);
    if (this.jump && !snapshot.down[MOVE_DOWN]) {
      snapshot.down[MOVE_UP] = true;
      snapshot.pressed[MOVE_UP] = true;
    }
    this.jump = false;
    return snapshot;
  }
}

module.exports = { TouchActions };
