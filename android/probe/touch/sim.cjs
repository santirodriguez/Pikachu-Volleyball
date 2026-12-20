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
