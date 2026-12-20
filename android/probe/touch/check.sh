#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node touch/sim.cjs
node touch/bundle.cjs
tmp=$(mktemp -d)
trap 'rm -f "$tmp/run.js" "$tmp/node" "$tmp/qjs"; rmdir "$tmp"' EXIT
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
for (const layout of ['A', 'B']) {
  send(layout);
  send('restart');
  for (let tick = 0; tick < 1000 && !globalThis.view()[14]; tick++) {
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
