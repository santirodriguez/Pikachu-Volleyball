'use strict';

// Original drill for evaluating controls. Screen coordinates, 25 steps/s.
// A moving landing beacon doubles the point value. No production rules here.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const bot = () => ({ x: 0, y: 0, vy: 0, swing: 0, ready: true, buffer: 0 });
class Rally {
  constructor() {
    this.players = [bot(), bot()];
    this.score = [0, 0];
    this.time = 0;
    this.round = 0;
    this.winner = 0;
    this.serve(0);
  }
  serve(side) {
    this.players.forEach((p, i) =>
      Object.assign(p, bot(), { x: i ? 324 : 108, y: 234 })
    );
    this.ball = { x: this.players[side].x, y: 92, vx: 0, vy: 0 };
    this.wait = 24;
    this.block = 0;
    this.streak = 0;
    this.last = 0;
  }
  move(p, i, x, jump, hit) {
    p.x = clamp(p.x + x * 6, 20 + i * 216, 196 + i * 216);
    // Keep a fresh human press for up to two steps before landing.
    if (jump && p.ready) p.buffer = 3;
    if (p.buffer && p.y === 234) {
      p.vy = -13;
      p.buffer = 0;
    }
    if (p.buffer) p.buffer--;
    p.ready = !jump;
    p.y = Math.min(234, p.y + p.vy);
    p.vy = p.y === 234 ? 0 : p.vy + 0.82;
    p.swing = hit ? 7 : Math.max(0, p.swing - 1);
  }
  step(frame, managed = false, opponent = null) {
    if (this.winner) return 0;
    const b = this.ball,
      [a, c] = this.players;
    this.time++;
    this.move(a, 0, frame.xDirection, frame.yDirection < 0, frame.powerHit);
    if (opponent) {
      this.move(
        c,
        1,
        opponent.xDirection,
        opponent.yDirection < 0,
        opponent.powerHit
      );
    } else {
      const target = b.x > 248 ? clamp(b.x + 4 * b.vx, 238, 406) : 320;
      const dx = target - c.x;
      const near = Math.abs(c.x - b.x) < 42 && b.vy > 0;
      this.move(
        c,
        1,
        Math.abs(dx) > 5 ? Math.sign(dx) * 0.57 : 0,
        near && b.y > 125 && b.y < 155 && this.streak % 3 === 1,
        near && b.y > 175 && this.streak % 4 === 3
      );
    }
    if (!opponent) c.buffer = 0;
    if (this.wait) {
      this.wait--;
      return 0;
    }
    b.x += b.vx;
    b.y += b.vy;
    b.vy += 0.48;
    if (b.x < 10 || b.x > 422) {
      b.x = clamp(b.x, 10, 422);
      b.vx *= -0.85;
    }
    if (b.y < 34) {
      b.y = 34;
      b.vy = Math.abs(b.vy) * 0.55;
    }
    if (this.block) this.block--;
    for (let i = 0; i < 2; i++) {
      const p = this.players[i];
      const reach = p.swing ? 51 : 34;
      if (
        this.block ||
        b.vy < 0 ||
        b.y > p.y + 12 ||
        Math.hypot(b.x - p.x, b.y - p.y) > reach
      )
        continue;
      this.lastContact = i;
      this.streak++;
      this.block = 6;
      const aim =
        i && opponent
          ? opponent.xDirection < 0
            ? 32
            : opponent.xDirection > 0
            ? 187
            : p.swing
            ? a.x > 113
              ? 34
              : 185
            : 104
          : i
          ? 42 + ((this.round * 29 + this.streak * 37) % 139)
          : frame.xDirection < 0
          ? 245
          : frame.xDirection > 0
          ? 400
          : p.swing
          ? c.x > 319
            ? 247
            : 398
          : 328;
      const flight = p.swing ? 21 : 39;
      b.y = Math.max(44, Math.min(b.y, p.y - 24));
      b.vx = (aim - b.x) / flight;
      b.vy = (209 - b.y) / flight - 0.24 * (flight - 1);
      return p.swing ? 2 : 1;
    }
    if (b.y >= 246) {
      if (managed) return 3;
      const side = b.x < 216 ? 1 : 0;
      const bonus = Math.abs(b.x - this.beacon(side)) < 26;
      this.score[side] += bonus ? 2 : 1;
      this.round++;
      this.serve(side);
      this.last = (side ? -1 : 1) * (bonus ? 2 : 1);
      if (this.score[side] >= 5) this.winner = side + 1;
      return 3;
    }
    return 0;
  }
  beacon(side) {
    return (side ? 108 : 324) + 62 * Math.sin(this.time * 0.045);
  }
  view(gold = true) {
    const [a, b] = this.players;
    return [
      a.x,
      a.y,
      a.swing,
      b.x,
      b.y,
      b.swing,
      this.ball.x,
      this.ball.y,
      ...this.score,
      gold ? this.beacon(1) : 0,
      gold ? this.beacon(0) : 0,
      this.wait,
      this.last,
      this.winner,
      this.streak,
    ];
  }
}
module.exports = { Rally };
