'use strict';
const { GameCore } = require('../../../src/resources/js/game_core.cjs');
const {
  GAME_STATE_IDS,
} = require('../../../src/resources/js/game_lifecycle.cjs');
const {
  stepWithActionStates,
} = require('../../../src/resources/js/input_frame.cjs');
// The CPU uses its own movement logic and never consumes physical input.
const idle = Object.freeze({});
const cpu = { createSnapshot: () => idle };
const feeds = [108, 48, 168, 78, 138];
const { Rally } = require('./rally.cjs');

// Use the common round lifecycle and scorekeeper with the original robot model.
// The separate Gold exercise remains responsible for its own bonus scoring.
class Match {
  constructor(practice = false, local = false) {
    this.model = new Rally();
    this.practice = practice;
    this.effect = 0;
    this.cpu = cpu;
    this.returns = this.powers = this.chain = this.best = 0;
    const [player1, player2] = this.model.players;
    for (const p of [player1, player2]) {
      p.sound = {};
      p.isComputer = p === player2 && !local;
      // The ball's serve callback resets both robots together.
      p.initializeForNewRound = () => {};
    }
    const physics = {
      player1,
      player2,
      get ball() {
        return this.model.ball;
      },
      model: this.model,
      runEngineForNextFrame: ([frame, opponent]) => {
        if (this.core.roundEnded) return false;
        this.effect = this.model.step(frame, true, local ? opponent : null);
        if (this.practice && (this.effect === 1 || this.effect === 2) &&
            this.model.lastContact === 0) {
          this.returns++;
          if (this.effect === 2) this.powers++;
          this.best = Math.max(this.best, ++this.chain);
        }
        if (this.effect !== 3) return false;
        const ball = this.model.ball;
        ball.punchEffectX = ball.x;
        ball.punchEffectY = ball.y;
        ball.sound.ballTouchesGround = true;
        this.model.last = ball.x < 216 ? -1 : 1;
        this.model.round++;
        if (this.practice) this.serve(false);
        return true;
      },
    };
    this.core = new GameCore({ physics, groundHalfWidth: 216 });
    this.core.winningScore = 5;
    this.core.setPracticeMode(practice);
    this.core.transitionTo(GAME_STATE_IDS.ROUND);
    this.serve(false);
  }

  serve(right) {
    this.model.serve(right ? 1 : 0);
    if (this.practice) {
      this.chain = 0;
      this.model.ball.x = feeds[this.model.round % feeds.length];
    }
    Object.assign(this.model.ball, {
      sound: {},
      punchEffectRadius: 0,
      initializeForNewRound: (side) => this.serve(side),
    });
  }

  tick(state, second = this.cpu) {
    this.effect = 0;
    if (this.core.gameEnded) return 0;
    const result = stepWithActionStates(this.core, [state, second]);
    if (result.effects.some(([name]) => name === 'game.drawScores')) return 3;
    return this.effect;
  }

  view() {
    const v = this.model.view(false);
    if (this.practice) {
      v[10] = this.returns;
      v[11] = this.powers;
      v[13] = this.best;
      v[15] = this.chain;
    }
    v[8] = this.core.scores[0];
    v[9] = this.core.scores[1];
    if (this.core.roundEnded) v[12] = 1;
    if (this.core.gameEnded) v[14] = this.core.isPlayer2Serve ? 2 : 1;
    return v;
  }
}
module.exports = { Match };
