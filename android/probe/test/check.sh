#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/run.js" "$tmp/node.json" "$tmp/quickjs.json"; rmdir "$tmp"' EXIT
{
    echo 'const contact ='
    cat src/main/assets/pulse.js
    echo ';'
    cat test/contacts.js
} > "$tmp/run.js"
node "$tmp/run.js" > "$tmp/node.json"
"${QJS:-qjs}" "$tmp/run.js" > "$tmp/quickjs.json"
cmp "$tmp/node.json" "$tmp/quickjs.json"
cat "$tmp/node.json"
