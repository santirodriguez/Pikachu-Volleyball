// Generate draw commands, never a second copy of the artwork or game rules.
const path = require('node:path');
const fs = require('node:fs');
const webpack = require('webpack');
const build = path.join(__dirname, '../build');
webpack({
  target: 'node',
  mode: 'production',
  entry: path.join(__dirname, 'opening-source.cjs'),
  output: { path: build, filename: 'opening-source.cjs', library: { type: 'commonjs2' } },
}, (error, stats) => {
  if (error || stats.hasErrors()) throw error || Error(stats.toString());
  const data = require(path.join(build, 'opening-source.cjs'));
  const dir = path.join(build, 'desktopAssets');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'opening.bin'), data);
});
