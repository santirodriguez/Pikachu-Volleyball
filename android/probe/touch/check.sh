#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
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
JS
node "$tmp/run.js" > "$tmp/node"
"${QJS:-qjs}" "$tmp/run.js" > "$tmp/qjs"
cmp "$tmp/node" "$tmp/qjs"
cat "$tmp/node"
