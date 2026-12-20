'use strict';
const webpack = require('webpack');
const path = require('node:path');
webpack(
  {
    mode: 'production',
    target: 'web',
    entry: path.join(__dirname, 'entry.cjs'),
    output: {
      path: path.resolve(__dirname, '../build/touchAssets'),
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
