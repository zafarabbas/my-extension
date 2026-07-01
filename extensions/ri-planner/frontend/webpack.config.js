const { withModuleFederationPlugin, share } = require('@angular-architects/module-federation/webpack');
const shared = require('./webpack-shared-lib');

const REMOTE_NAME = 'duploExtensionRiPlanner';

const mf = withModuleFederationPlugin({
  name: REMOTE_NAME,
  filename: 'remoteEntry.js',
  exposes: {
    './Extension': './src/app/extension.module.ts',
  },
  shared: share({ ...shared }),
});

module.exports = {
  ...mf,
  output: { ...(mf.output || {}), uniqueName: REMOTE_NAME },
};
