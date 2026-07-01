const { withModuleFederationPlugin, share } = require('@angular-architects/module-federation/webpack');
const shared = require('./webpack-shared-lib');

// Standalone Module-Federation REMOTE. Exposes a single NgModule ('./Extension') the host lazy-loads
// at runtime (see ../../../duplo-ui/portal/ai-studio/src/app/extension-route-registrar.ts). Emits an
// ESM remoteEntry.js so it shares the host's Angular/RxJS singletons via webpack-shared-lib.js.
//
// UI library: this remote uses the platform component library `@duplocloud-internal/ng-common-lib`
// (list/forms/view + result-template renderer). Only Angular + RxJS are SHARED singletons (see
// webpack-shared-lib.js); the lib itself — and its UI peers @ng-bootstrap/ng-bootstrap and
// @swimlane/ngx-datatable — is BUNDLED into this remote (the host loads its own compiled copy under a
// different specifier, so they are not shareable). Bootstrap 4 + the Vuexy theme are served globally by
// the host, so the remote ships no CSS. Host services are reached via the 'REMOTE_DuploHttpClient' /
// 'REMOTE_UserSession' string DI tokens (see src/app/hello.service.ts), which the host provides.
//
// IMPORTANT: REMOTE_NAME must be UNIQUE across all installed extensions. It is used for BOTH the
// federation container `name` AND webpack `output.uniqueName`. Two extensions that share a uniqueName
// (e.g. both left at this template's default) collide in webpack's federation runtime — the second
// remote aliases to the first, so the wrong extension's UI/list loads (first-loaded wins). Rename this
// one constant per extension (e.g. 'duploExtensionWidgets').
const REMOTE_NAME = 'duploExtensionParentChild';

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
