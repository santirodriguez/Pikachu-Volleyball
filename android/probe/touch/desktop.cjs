'use strict';
const { createGameCore } = require('../../../src/resources/js/shared_core.js');
const {
  createNativeRenderState,
} = require('../../../src/resources/js/native_render_state.js');
const {
  GAME_STATE_IDS,
} = require('../../../src/resources/js/game_lifecycle.cjs');
const {
  stepWithActionStates,
} = require('../../../src/resources/js/input_frame.cjs');

const sounds = ['pipikachu','pika','chu','pi','pikachu','powerHit','ballTouchesGround'];
const idle = { createSnapshot: () => ({ down: {}, pressed: {} }) };
const feeds = [56, 108, 164, 84, 140];

class DesktopMatch {
  constructor(mode, points = 15, fps = 25) {
    this.mode = mode;
    this.render = createNativeRenderState('sharp');
    this.core = createGameCore({
      isPlayer1Computer: mode !== 3,
      isPlayer2Computer: mode === 4,
    });
    this.core.winningScore = [5, 10, 15].includes(points) ? points : 15;
    this.core.normalFPS = [20, 25, 30].includes(fps) ? fps : 25;
    this.primary = mode === 3 ? 0 : 1;
    this.core.setPracticeMode(mode === 2);
    this.render.applyEffects(this.core.finish().effects);
    this.core.transitionTo(GAME_STATE_IDS.START_OF_NEW_GAME);
    this.time =
      this.feed =
      this.returns =
      this.best =
      this.chain =
      this.powers =
        0;
    this.markers = [108, 324];
    this.jump = [{}, {}];
    this.players = [this.core.physics.player1, this.core.physics.player2];
    this.inputs = this.players.map((player, index) => ({
      createSnapshot: (active) => {
        const input = this.sources[index].createSnapshot(active);
        if (player.isComputer || !active) {
          this.jump[index] = {};
          return input;
        }
        const pending = this.jump[index];
        const up = input.down.moveUp;
        if (up && !pending.held) pending.steps = 3;
        pending.held = up;
        if (pending.steps > 0) {
          if (player.y === 244 && player.state < 3) {
            input.down.moveUp = true;
            pending.steps = 0;
          } else pending.steps--;
        } else if (up && player.y === 244) input.down.moveUp = false;
        return input;
      },
    }));
    // Apply the optional Gold bonus before the shared score and win checks.
    if (mode === 1) {
      const physics = this.core.physics;
      const advance = physics.runEngineForNextFrame.bind(physics);
      physics.runEngineForNextFrame = (inputs) => {
        const landed = advance(inputs);
        if (landed && !this.core.roundEnded && !this.core.gameEnded) {
          const x = physics.ball.punchEffectX;
          const half = x < 216 ? 0 : 1;
          // Leave the last point to GameCore so the score fits the HUD.
          if (Math.abs(x - this.markers[half]) < 26 &&
              this.core.scores[1 - half] < this.core.winningScore - 1)
            this.core.scores[1 - half]++;
        }
        return landed;
      };
    }
  }

  serve() {
    this.chain = 0;
    const physics = this.core.physics;
    physics.ball.initializeForNewRound(true);
    physics.ball.x = 2 * this.core.groundHalfWidth - feeds[this.feed];
    this.core.effects.length = 0;
    this.core.emitPlayersAndBall();
    this.render.applyEffects(this.core.finish().effects);
  }

  tick(first, second = idle) {
    const core = this.core;
    const { player2, ball } = core.physics;
    const contact = player2.isCollisionWithBallHappened;
    this.time++;
    if (this.mode === 1) {
      const offset = Math.round(62 * Math.sin(this.time * 0.045));
      this.markers = [108 + offset, 324 + offset];
    }
    this.sources = this.primary === 0 ? [first, second] : [idle, first];
    const result = stepWithActionStates(
      core,
      core.gameEnded ? [idle, idle] : this.inputs
    );
    this.render.applyEffects(result.effects);
    if (this.mode === 2 && this.time === 1) this.serve();
    let cue = 0;
    let landed = false;
    for (const [type, name, side] of result.effects) {
      if (type !== 'audio.play') continue;
      const index = sounds.indexOf(name);
      if (index < 0) continue;
      const bank = side === -1 ? 1 : side === 1 ? 2 : 0;
      cue |= 1 << (7 * bank + index);
      if (name === 'ballTouchesGround') landed = true;
    }
    if (this.mode === 2) {
      if (!contact && player2.isCollisionWithBallHappened) {
        this.returns++;
        this.best = Math.max(this.best, ++this.chain);
        if (ball.isPowerHit) this.powers++;
      }
      if (landed) {
        this.feed = (this.feed + 1) % feeds.length;
        this.serve();
      }
    }
    return cue;
  }

  view() {
    const { player1: a, player2: b, ball } = this.core.physics;
    const winner =
      this.core.gameEnded && this.core.frameCounter >= 70
        ? a.isWinner
          ? 1
          : 2
        : 0;
    return [
      a.x,
      a.y,
      Number(a.state === 2),
      b.x,
      b.y,
      Number(b.state === 2),
      ball.x,
      ball.y,
      ...this.core.scores,
      ...(this.mode === 2 ? [this.returns, this.powers] : this.markers),
      0,
      this.best,
      winner,
      this.chain,
    ];
  }

  frame() {
    const commands = this.render.getRenderFrame().commands;
    const data = new Float32Array(commands.length * 10);
    let i = 0;
    for (const c of commands) {
      data[i++] = c.sx;
      data[i++] = c.sy;
      data[i++] = c.sw;
      data[i++] = c.sh;
      data[i++] = c.x - c.anchorX * c.width;
      data[i++] = c.y - c.anchorY * c.height;
      data[i++] = c.width;
      data[i++] = c.height;
      data[i++] = c.alpha;
      data[i++] = Number(c.flipX);
    }
    return data.buffer;
  }
}
module.exports = { DesktopMatch };
