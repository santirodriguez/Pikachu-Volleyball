/**
 * This module takes charge of the user input via keyboard
 */
'use strict';
import { PikaUserInput } from './physics.js';
import inputActionsModule from './input_actions.cjs';
import inputFrameModule from './input_frame.cjs';

const {
  INPUT_ACTIONS,
  PLAYER_ONE_PRIMARY_POWER_HIT_KEY,
  PLAYER_ONE_ALTERNATE_POWER_HIT_KEY,
  PLAYER_TWO_PRIMARY_POWER_HIT_KEY,
  PLAYER_TWO_ALTERNATE_POWER_HIT_KEY,
  InputActionState,
  getPowerHitKeyCodes,
} = inputActionsModule;
const { createFrameInputFromActionSnapshot } = inputFrameModule;

export {
  INPUT_ACTIONS,
  PLAYER_ONE_PRIMARY_POWER_HIT_KEY,
  PLAYER_ONE_ALTERNATE_POWER_HIT_KEY,
  PLAYER_TWO_PRIMARY_POWER_HIT_KEY,
  PLAYER_TWO_ALTERNATE_POWER_HIT_KEY,
};

/**
 * Class representing a keyboard used to control a player
 */
export class PikaKeyboard extends PikaUserInput {
  /**
   * Create a keyboard used for game controller.
   * Each argument accepts a KeyboardEvent.code string. Power Hit also accepts
   * an array of codes. Scalar default bindings retain their approved alternate
   * keys, while explicit arrays are applied exactly as supplied.
   * @param {string} left KeyboardEvent.code value for moving left
   * @param {string} right KeyboardEvent.code value for moving right
   * @param {string} up KeyboardEvent.code value for moving up
   * @param {string} down KeyboardEvent.code value for moving down
   * @param {string|string[]} powerHit KeyboardEvent.code value or values for Power Hit
   * @param {string|null} downRight optional Player 1 down-right shortcut
   */
  constructor(left, right, up, down, powerHit, downRight = null) {
    super();

    this.actionSnapshot = { down: {}, pressed: {} };
    this.isSubscribed = false;
    this.downListener = this.downHandler.bind(this);
    this.upListener = this.upHandler.bind(this);
    this.blurListener = this.reset.bind(this);
    this.visibilityChangeListener = this.onVisibilityChange.bind(this);

    this.confirm = 0;
    this.back = 0;
    this.pause = 0;
    this.practiceReset = 0;

    this.setBindings({ left, right, up, down, powerHit, downRight });
    this.subscribe();
  }

  /**
   * Replace semantic bindings without replacing global listeners.
   * @param {{left:string,right:string,up:string,down:string,powerHit:string|string[],downRight?:string|null}} bindings
   */
  setBindings(bindings) {
    const powerHitKeyCodes = getPowerHitKeyCodes(bindings.powerHit);
    const isPlayerOne = bindings.downRight !== null && bindings.downRight !== undefined;

    this.actionState = new InputActionState({
      [INPUT_ACTIONS.MOVE_LEFT]: bindings.left,
      [INPUT_ACTIONS.MOVE_RIGHT]: bindings.right,
      [INPUT_ACTIONS.MOVE_UP]: bindings.up,
      [INPUT_ACTIONS.MOVE_DOWN]: bindings.down,
      [INPUT_ACTIONS.MOVE_DOWN_RIGHT]: bindings.downRight || null,
      [INPUT_ACTIONS.POWER_HIT]: powerHitKeyCodes,
      [INPUT_ACTIONS.CONFIRM]: powerHitKeyCodes,
      [INPUT_ACTIONS.BACK]: 'Escape',
      [INPUT_ACTIONS.PAUSE]: null,
      [INPUT_ACTIONS.PRACTICE_RESET]: isPlayerOne ? 'KeyB' : null,
    });
    this.reset();
  }

  /**
   * Get a frozen input snapshot for one game frame.
   */
  getInput(inRound = false) {
    this.actionSnapshot = this.actionState.createSnapshot(inRound);
    const frameInput = createFrameInputFromActionSnapshot(this.actionSnapshot);
    this.xDirection = frameInput.xDirection;
    this.yDirection = frameInput.yDirection;
    this.powerHit = frameInput.powerHit;
    this.confirm = frameInput.confirm;
    this.back = frameInput.back;
    this.pause = frameInput.pause;
    this.practiceReset = frameInput.practiceReset;
  }

  /**
   * @param {KeyboardEvent} event
   */
  downHandler(event) {
    if (this.actionState.handleKeyDown(event.code, event.repeat)) {
      event.preventDefault();
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  upHandler(event) {
    if (this.actionState.handleKeyUp(event.code)) {
      event.preventDefault();
    }
  }

  onVisibilityChange() {
    if (document.visibilityState !== 'visible') {
      this.reset();
    }
  }

  /**
   * Clear all input state after focus loss or listener removal.
   */
  reset() {
    this.actionState.reset();
    this.actionSnapshot = { down: {}, pressed: {} };
    this.xDirection = 0;
    this.yDirection = 0;
    this.powerHit = 0;
    this.confirm = 0;
    this.back = 0;
    this.pause = 0;
    this.practiceReset = 0;
  }

  /**
   * @param {string} action semantic input action
   * @returns {boolean}
   */
  isActionDown(action) {
    return this.actionState.isActionDown(action);
  }

  /**
   * @param {string} action semantic input action
   * @returns {boolean}
   */
  wasActionPressed(action) {
    return Boolean(this.actionSnapshot.pressed[action]);
  }

  /**
   * Subscribe keyboard and focus-loss listeners.
   */
  subscribe() {
    if (this.isSubscribed) {
      return;
    }
    window.addEventListener('keyup', this.upListener);
    window.addEventListener('keydown', this.downListener);
    window.addEventListener('blur', this.blurListener);
    document.addEventListener(
      'visibilitychange',
      this.visibilityChangeListener
    );
    this.isSubscribed = true;
  }

  /**
   * Unsubscribe keyboard and focus-loss listeners.
   */
  unsubscribe() {
    if (!this.isSubscribed) {
      return;
    }
    window.removeEventListener('keydown', this.downListener);
    window.removeEventListener('keyup', this.upListener);
    window.removeEventListener('blur', this.blurListener);
    document.removeEventListener(
      'visibilitychange',
      this.visibilityChangeListener
    );
    this.isSubscribed = false;
    this.reset();
  }
}
