# Extension samples adopt the published UI library (`@duplocloud-internal/ng-common-lib`)

Date: 2026-06-16

## Goal
Make the extension dev-kit samples (and the `duplo-extension-dev` skill) **use the published platform UI
library** for listing resources, viewing resources (spec), one **parent/child** sample, and render a
resource **result** via the platform's **declarative view-template** library — reversing the old
"public npm only, no `@common-lib`" guidance now that the lib is a consumable GitHub Packages package.

## What shipped

### Samples (both converted to the lib; build-pending — needs `read:packages` to `npm install`)
- **`extensions/helloworld` + `.claude/skills/duplo-extension-dev/templates/helloworld`** (kept in sync):
  - `.npmrc` (GitHub Packages + `NODE_AUTH_TOKEN`); `package.json` adds `@duplocloud-internal/ng-common-lib`
    + UI peers (`@ng-bootstrap/ng-bootstrap` 13.1.1, `@swimlane/ngx-datatable` 20.1.0, `bootstrap` 4.6.2).
  - `webpack-shared-lib.js`/`webpack.config.js`: share **only** Angular + RxJS; the lib + its UI peers are
    **bundled into the remote** (host loads its own compiled `@common-lib` under a different specifier).
  - List → `<searchable-datatable>`; Add → `SharedFormsModule` + validation directives; View →
    `view-with-sidecards`/`view-header-card`/`sidecard` + `ngbNav`; Result → `<app-resource-template-view>`
    with a card fallback.
  - `hello.service.ts` adds `getViewTemplate()`; ships `resources-frontend-templates/HelloWorld/hello-world.view-template.json`.
- **`extensions/parent-child`** (new): `HelloParent` → `HelloChild`. Two-resource backend (child controller
  `ChildResourceController<…>` at the nested route, stamping `Spec.ParentId`); manifest with two `resources[]`
  + the `parent` link; single-mount frontend (`clouds/hello-parents`) with parent list/add/view and nested
  child add/view; parent view lists children in a `<searchable-datatable>` tab; two provision skills; two
  result view-templates; `REMOTE_NAME = duploExtensionParentChild`.

### Skill docs
- `reference/02-authoring-guide.md` frontend section rewritten (lib usage, `.npmrc`+token, MF sharing, result
  template). New `reference/09-result-templates.md`. `reference/08-parent-child-and-menus.md` → children tab uses
  `searchable-datatable` + points at `extensions/parent-child`. `SKILL.md` frontend line + Phase 4 (token) +
  Phase 5 (ships `resources-frontend-templates/`). Platform-seeded
  `duplo-ai-helpdesk/.../platform-skills/duplo-extension-dev/SKILL.md` frontend line updated to match.

### Backend (done + verified)
- **Serve a hot-loaded extension's view-templates** (`duplo-ai-helpdesk`):
  - `IResourceViewTemplateService.RegisterRoot(dir)`; `ResourceViewTemplateService` searches registered
    extension roots before the host root.
  - `ExtensionStudioLoader.LoadAsync` registers `{ExtensionStudioPath}/{id}/{version}/resources-frontend-templates`
    on load + startup replay.
  - Tests: `ResourceViewTemplateServiceTests` (8/8, incl. extension-root precedence) + `ExtensionStudioHostTests` (6/6).

## Vendored package (temporary, until the lib's GitHub Packages repo is public)
Verified against the actual published package (`@duplocloud-internal/ng-common-lib@0.1.0`, pulled with a
`read:packages` token):
- Confirmed exports used: `SearchableDatatableModule`, `SharedFormsModule`, `CommonLibComponentsModule`
  (view-with-sidecards/header-card/sidecard/status-with-style). `ResourceTemplateViewModule` / `ResourceViewTemplate`
  are **NOT** in the package.
- The package was downloaded with `npm pack` and **vendored into each sample** at `frontend/vendor/*.tgz`
  (1.5 MB), referenced via `"@duplocloud-internal/ng-common-lib": "file:vendor/…tgz"` in `package.json`. So
  the samples install/build **without a token**. `.gitignore` has a `!**/frontend/vendor/*.tgz` exception so
  the tarball commits.
- Install requires **`npm install --legacy-peer-deps`** (Angular-15 peers, same as the host portal). Full lib
  peerDependencies added to each sample's `package.json` (`@angular/cdk`+`@angular/material` pinned to the
  existing **15.2.9**, plus `@ng-select/ng-select`, `@ngbracket/ngx-layout`, `@ngx-translate/core`,
  `ngx-echarts`, `ngx-markdown`, `ngx-monaco-editor-v2`, `ngx-toastr`, `angularx-flatpickr`).
- **Swap-back when public:** change the `file:` dep → the registry version range, and install via the
  `.npmrc` (`@duplocloud-internal:registry=https://npm.pkg.github.com`) + `NODE_AUTH_TOKEN`. Then the vendored
  tarball + the gitignore exception can be removed.

## Result renderer — VENDORED locally (the lib doesn't export it)
Since `ResourceTemplateViewModule` isn't in the package, the renderer is **copied into each sample** at
`frontend/src/app/result-template/` (resource-template-view + field-renderer + resource-detail-modal +
path-resolver, a local `result-view-template.model.ts` for the interfaces, and a `result-template.module.ts`
that swaps the host's `AISharedComponentModule` import for `CommonModule` + `NgbModule`). The renderer is
self-contained (templates use only structural directives + ng-bootstrap), so this is a clean ~8-file copy.
`extension.module.ts` imports the local `ResultTemplateModule`; `<app-resource-template-view>` usage is
unchanged. Marked `VENDORED` in-code.

### Part 3a (optional cleanup, lib-owner pipeline) — make the lib export the renderer
So samples can delete the local copy and import from the lib:
1. Move the `ResourceViewTemplate*` interfaces into `common-lib` and re-export from `network-baselines.model.ts`.
2. Move `resource-template-view/` into `common-lib/components/`; replace its `AISharedComponentModule` import
   with the specific common-lib modules it uses (it only needs CommonModule + ng-bootstrap, per the vendored copy).
3. Add `ResourceTemplateViewModule` to common-lib's public-api barrel; republish.
4. In the samples: delete `result-template/`, import `ResourceTemplateViewModule` from the lib.

## Verification status
- ✅ **Install:** `npm install --legacy-peer-deps` in a sample resolves the lib from the vendored tarball with
  **no token** (1086 packages). Export names confirmed against the real package
  (`SearchableDatatableModule`, `SharedFormsModule`, `CommonLibComponentsModule`).
- ⛔ **Build (`npm run build`): BLOCKED — by the published package, not the samples.** A consumer-side
  workaround (tsconfig `paths` + adding the bare-import deps) took the build from **107 → 2** errors, proving the
  sample wiring is otherwise sound. The blockers are publishing defects in `ng-common-lib@0.1.0` (below). The
  workaround was reverted to keep the committed samples clean; the proper fix is a republish.

## BLOCKER — `@duplocloud-internal/ng-common-lib@0.1.0` is not externally consumable
Published with internal-monorepo artifacts. Hand-off for whoever owns the lib build (republish via ng-packagr):

| # | Defect in the published package | Fix on republish |
|---|---|---|
| 1 | `.d.ts` files import the internal `@common-lib/*` path alias (107 errors) | ng-packagr should emit relative paths / a single flattened entry (don't ship the source alias) |
| 2 | `public-api.d.ts` has `/// <reference types="@common-lib/globals" />` | drop the internal ambient-types reference |
| 3 | undeclared bare imports: `echarts`, `marked`, `flatpickr`, `@popperjs/core`, `monaco-editor`, `ng-block-ui` | declare them as `dependencies` (or wire `ng-block-ui` as a proper sub-entry) |
| 4 | component SCSS uses host theme vars (`$white`, …) not bundled | bundle component styles (ng-packagr resolves SCSS), or ship the theme vars |

Once republished cleanly: bump the samples' dep from the `file:` tarball back to the registry version,
remove the vendored `*.tgz` + the `.gitignore` exception, and they build with **zero** workarounds.

## Note — backend Part 3b reverted
The earlier backend change (`IResourceViewTemplateService.RegisterRoot` + multi-root `ResourceViewTemplateService`
+ `ExtensionStudioLoader` registering an extension's `resources-frontend-templates/`) was reverted in
`duplo-ai-helpdesk` (intentional, owner-side). So serving a hot-loaded extension's `view-template.json` is **not**
wired right now; the samples ship the JSON + render via the (locally-vendored) renderer with a card fallback, but
the backend won't serve per-extension templates until that wiring is restored.
