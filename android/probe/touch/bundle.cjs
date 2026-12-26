'use strict';
const webpack = require('webpack');
const path = require('node:path');
const desktop = process.argv.includes('--desktop');
if (desktop) require('./opening.cjs');
webpack(
  {
    mode: 'production',
    target: 'web',
    plugins: [
      new webpack.DefinePlugin({ DESKTOP_ART: JSON.stringify(desktop) }),
    ],
    entry: path.join(__dirname, 'entry.cjs'),
    output: {
      path: path.resolve(
        __dirname,
        desktop ? '../build/desktopAssets' : '../build/touchAssets'
      ),
      filename: 'touch.js',
    },
  },
  (error, stats) => {
    if (error || stats.hasErrors()) {
      console.error(error || stats.toString());
      process.exitCode = 1;
    }
  }
);
