#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node touch/sim.cjs
node touch/bundle.cjs
tmp=$(mktemp -d)
trap 'rm -f "$tmp/run.js" "$tmp/node" "$tmp/qjs" "$tmp/ownership"; rmdir "$tmp"' EXIT
"${CC:-cc}" -std=c11 -Wall -Wextra -Werror touch/ownership_test.c -o "$tmp/ownership"
"$tmp/ownership"
cat build/touchAssets/touch.js > "$tmp/run.js"
cat >> "$tmp/run.js" <<'JS'
;
const send = globalThis.dispatch;
function expect(value) {
  const frame = send('sample');
  if (value !== frame) throw new Error('Unexpected frame ' + frame);
  console.log(frame);
}
send('A');
send('start', '0', 1, 1, -1);
send('start', '1', 2);
send('end', '0');
send('end', '1');
expect(11);
expect(4);
send('B');
send('start', '0', 3);
send('move', '0', 2);
expect(10);
expect(4);
send('start', '1', 1, -1, 0);
send('reset');
expect(4);
send('press','J');
send('release','J');
send('press','H');
send('release','H');
expect(10);
expect(4);
send('press','L');
send('press','H');
send('reset');
expect(4);
send('restart','',2);
let landings = 0;
for (let i=0;i<2000;i++) {
  if (send('step')===3) landings++;
  const v=globalThis.view();
  if (v[8] || v[9] || v[14]) throw new Error('Scoring during practice');
}
if(!landings) throw new Error('No practice reset');
send('restart','',1);
for(let i=0;i<2000 && !globalThis.view()[14];i++) send('step');
if(globalThis.view()[9] !== 6) throw new Error('Gold bonus missing');
send('restart','',3);
send('A');
send('start','p1',1,-1,-1);
send('press2','R');
send('press2','H');
send('release2','H');
send('step');
const [x1,y1,hit1,x2,y2,hit2] = globalThis.view();
if (x1!==102 || y1>=234 || hit1 || x2!==330 || y2!==234 || !hit2)
  throw new Error('Local input crossed players');
send('reset');
send('step');
if (globalThis.view()[0]!==102 || globalThis.view()[3]!==330)
  throw new Error('Disconnect reset left movement active');
send('restart','',3);
send('press2','J');
send('release2','J');
send('step');
if (globalThis.view()[4]>=234 || globalThis.view()[1]!==234)
  throw new Error('Lost player two jump');
for (const layout of ['A', 'B']) {
  send(layout);
  send('restart');
  for (let tick = 0; tick < 3000 && !globalThis.view()[14]; tick++) {
    send('step');
    const state = globalThis.view();
    if (!state.every(Number.isFinite)) throw new Error('Invalid view');
    if (tick % 25 === 0) console.log(layout, tick, state.slice(6, 10).map(Math.round).join(','));
  }
  if (globalThis.view()[14] !== 2) throw new Error('Expected CPU win');
  send('restart');
  if (globalThis.view()[14] || globalThis.view()[9]) throw new Error('Stale score');
}
JS
node "$tmp/run.js" > "$tmp/node"
"${QJS:-qjs}" "$tmp/run.js" > "$tmp/qjs"
cmp "$tmp/node" "$tmp/qjs"
tail -1 "$tmp/node"
