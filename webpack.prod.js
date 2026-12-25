const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');

module.exports = merge(common, {
  mode: 'production',
  // HtmlWebpackPlugin handles HTML. Preserve copied stylesheets and the redirect page.
  optimization: { minimize: { css: false, html: false } },
  devtool: false,
});
