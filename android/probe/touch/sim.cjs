'use strict';
const { Rally } = require('./rally.cjs');
const assert = (ok) => {
  if (!ok) throw new Error('Rally check failed');
};
for (const strategy of [0, 1, 2]) {
  const g = new Rally();
  let max = 0;
  for (let i = 0; i < 5000 && !g.winner; i++) {
    const x = g.ball.x - g.players[0].x;
    g.step({
      xDirection: strategy && Math.abs(x) > 5 ? Math.sign(x) : 0,
      yDirection: 0,
      powerHit: strategy === 2 && g.ball.y > 160,
    });
    max = Math.max(max, g.streak);
    assert(g.view().every(Number.isFinite));
    assert(g.players[0].x <= 196 && g.players[1].x >= 236);
  }
  assert(g.winner === (strategy ? 1 : 2));
  const end = JSON.stringify(g.view());
  g.step({ xDirection: 1, yDirection: -1, powerHit: 1 });
  assert(JSON.stringify(g.view()) === end);
  console.log(g.time, g.score.join(':'), max);
}
const game = new Rally();
game.wait = 0;
game.ball = { x: game.beacon(0), y: 246, vx: 0, vy: 1 };
game.block = 3;
assert(game.step({ xDirection: 0, yDirection: 0, powerHit: 0 }) === 3);
assert(game.score[0] === 2 && game.last === 2);
require('./entry.cjs');
const send = globalThis.dispatch;
send('B');
send('start', 'right', 3, 0, 0);
send('move', 'right', 2, 0, 0);
send('step');
assert(globalThis.view()[1] < 234 && globalThis.view()[2] > 0);
send('reset');
send('restart');
assert(globalThis.view()[1] === 234 && globalThis.view()[2] === 0);

const { Match } = require('./match.cjs');
const { TouchActions } = require('../../../src/resources/js/touch_actions.cjs');
for (const side of [0, 1]) {
  const m = new Match();
  const t = new TouchActions();
  m.model.ball.x = side === 0 ? 340 : 90;
  m.model.ball.y = 246;
  m.model.block = 3;
  m.model.wait = 0;
  assert(m.tick(t) === 3);
  assert(m.core.scores[side] === 1 && m.core.slowMotionFramesLeft === 6);
  for (let i = 0; i < 29; i++) assert(m.tick(t) === 0);
  assert(m.core.scores[side] === 1);
  for (let i = 0; i < 90 && m.core.roundEnded; i++) m.tick(t);
  assert(!m.core.roundEnded && m.model.ball.x === (side === 0 ? 108 : 324));
  m.core.scores[side] = 4;
  m.model.ball.x = side === 0 ? 340 : 90;
  m.model.ball.y = 246;
  m.model.block = 3;
  m.model.wait = 0;
  assert(m.tick(t) === 3 && m.view()[14] === side + 1);
  assert(m.tick(t) === 0 && m.core.scores[side] === 5);
}

// Two players must be able to jump and hit independently on one accepted tick.
send('restart', '', 3);
send('A');
send('start', 'touch', 1, -1, -1);
send('press2', 'R');
send('press2', 'H');
send('release2', 'H');
send('step');
let v = globalThis.view();
assert(
  v[0] === 102 &&
    v[1] < 234 &&
    !v[2] &&
    v[3] === 330 &&
    v[4] === 234 &&
    v[5] > 0
);
send('reset');
send('step');
v = globalThis.view();
assert(v[0] === 102 && v[3] === 330);
send('restart', '', 3);
for (let i = 0; i < 45; i++) send('step');
assert(globalThis.view()[3] === 324);
