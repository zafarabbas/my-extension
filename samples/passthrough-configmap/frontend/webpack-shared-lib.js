// Shared singletons the extension remote MUST share with the host (the duplo-ui portal).
//
// CRITICAL for the platform UI library: the lib's components inject Angular-DI services from these peer
// packages (e.g. searchable-datatable injects @ngx-translate/core's TranslateService, which is provided by
// TranslateModule.forRoot() — NOT providedIn:root). If the remote bundles its OWN copy of such a package,
// its service class has a different identity than the host's, the host's forRoot provider doesn't satisfy
// it, and you get `NullInjectorError: No provider`. Sharing them as singletons makes the remote use the
// host's already-configured instances. This list mirrors the host's portal/webpack-shared-lib.js — keep
// it in sync; the remote's package.json versions must be compatible with the host's.
//
// strictVersion:false so a minor patch difference warns instead of hard-failing the remote at runtime.
const S = { singleton: true, strictVersion: false, requiredVersion: 'auto' };
module.exports = {
  // Angular + RxJS framework (must be a single instance across host + remotes)
  "@angular/animations": S,
  "@angular/common": S,
  "@angular/common/http": S,
  "@angular/core": S,
  "@angular/forms": S,
  "@angular/router": S,
  "@angular/cdk": S,
  "@angular/material": S,
  "rxjs": S,
  "rxjs/operators": S,
  // Platform UI library peer packages that provide DI services / module-scoped providers
  "@ngx-translate/core": S,
  "@ng-bootstrap/ng-bootstrap": S,
  "@ng-select/ng-select": S,
  "@swimlane/ngx-datatable": S,
  "ngx-toastr": S,
  "ngx-markdown": S,
  "ngx-monaco-editor-v2": S,
};
