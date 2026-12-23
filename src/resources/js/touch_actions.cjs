'use strict';

const { InputActionState, INPUT_ACTIONS } = require('./input_actions.cjs');
const { MOVE_LEFT, MOVE_RIGHT, MOVE_UP, MOVE_DOWN, POWER_HIT } = INPUT_ACTIONS;
const actions = [MOVE_LEFT, MOVE_RIGHT, MOVE_UP, MOVE_DOWN, POWER_HIT];
const bindings = Object.fromEntries(actions.map((action) => [action, action]));

// Radii for entering and leaving the pad, followed by the angular
// thresholds (sines) for adding and releasing a component of a diagonal.
const profiles = [
  [0.12, 0.075, 0.39, 0.32],
  [0.085, 0.055, 0.35, 0.29],
  [0.2, 0.13, 0.43, 0.35],
];

function axis(value, previous, enter, leave) {
  if (Math.abs(value) >= enter) return Math.sign(value);
  return value * previous > leave ? previous : 0;
}

class TouchActions {
  constructor(layout = 'A', sensitivity = 0) {
    if (layout !== 'A' && layout !== 'B')
      throw new RangeError('Unknown layout');
    this.profile = profiles[sensitivity] || profiles[0];
    this.layout = layout;
    this.state = new InputActionState(bindings);
    this.reset();
  }

  reset() {
    this.state.reset();
    this.pad = null;
    this.centerX = this.centerY = this.thumbX = this.thumbY = 0;
    this.jumpX = 0;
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
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      this.pad = id;
      // Only the inner hub floats. Direct taps on arrows still act immediately.
      const hub = Math.hypot(x, y) <= 0.32;
      this.centerX = hub ? x : 0;
      this.centerY = hub ? y : 0;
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
      // Follow overtravel, but keep the pivot within the original hub.
      // Project from the pivot, never from the previous motion event.
      const dx = x - this.centerX;
      const dy = y - this.centerY;
      const distance = Math.hypot(dx, dy);
      if (distance > 1) {
        const cx = x - dx / distance;
        const cy = y - dy / distance;
        const scale = 0.32 / Math.max(0.32, Math.hypot(cx, cy));
        this.centerX = cx * scale;
        this.centerY = cy * scale;
      }
      x -= this.centerX;
      y -= this.centerY;
      // Layout B reserves up for the separate jump button.
      const vertical = this.layout === 'A' ? y : Math.max(0, y);
      const radius = Math.hypot(x, vertical);
      this.thumbX = x / Math.max(1, radius);
      this.thumbY = vertical / Math.max(1, radius);
      const [start, stop, enter, leave] = this.profile;
      if (radius < (this.x || this.y ? stop : start)) {
        this.x = this.y = 0;
      } else {
        this.x = axis(x / radius, this.x, enter, leave);
        this.y = axis(vertical / radius, this.y, enter, leave);
      }
      if (this.layout === 'A' && this.y < 0) this.jumpX = this.x;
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
      this.centerX = this.centerY = 0;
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

  // Between serves, keep the live contacts but consume any one-shot edges.
  // A released jump or Power tap must never fire when play resumes.
  previewDirection() {
    this.jump = false;
    const { down } = this.state.createSnapshot(false);
    return { down, pressed: {} };
  }

  // stepWithActionStates calls this only after the simulation accepts a tick.
  createSnapshot(inRound = false) {
    if (!inRound) this.reset();
    const snapshot = this.state.createSnapshot(inRound);
    if (this.jump && !snapshot.down[MOVE_DOWN]) {
      snapshot.down[MOVE_UP] = true;
      snapshot.pressed[MOVE_UP] = true;
      // A diagonal flick may end between two accepted simulation frames.
      if (this.pad === null && this.jumpX && this.layout === 'A') {
        snapshot.down[this.jumpX < 0 ? MOVE_LEFT : MOVE_RIGHT] = true;
      }
    }
    this.jump = false;
    return snapshot;
  }
}

module.exports = { TouchActions };
