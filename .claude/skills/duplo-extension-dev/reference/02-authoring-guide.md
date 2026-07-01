# Authoring Guide — the common path

How to build a platform extension in practice. This is the 20% you need; the full reference is in
[03-base-classes.md](03-base-classes.md) and [04-hooks.md](04-hooks.md).

## The five classes + one controller

For a top-level resource you write (rename `HelloWorld` to your resource):

| File | Class | Base | You implement |
|---|---|---|---|
| `backend/HelloWorld.cs` | `HelloWorldSpec` | `BaseSpec` | your input fields |
| | `HelloWorldResult` | `BaseResult` | your output fields |
| | `HelloWorld` | `ResourceBase<Spec,Result>` | `[BsonCollection("extension_…")]`, `GetTicketOriginType()`, `GetTicketOriginSubType()` |
| | `HelloWorldHooks` | `DefaultEntityHooks<>` (or `ResourceHooksBase<>`) | nothing, or `GetImmutableSpecFields`/`GetDeletableStatuses` |
| | `HelloWorldService` | `ResourceServiceBase<Entity,Spec,Result>` | usually nothing (ctor only) |
| `backend/HelloWorldController.cs` | `HelloWorldsController` | `ResourcesController<Entity,Spec,Result>` | just the `[Route]` |

The skeleton is in [03-base-classes.md](03-base-classes.md#minimal-typed-resource-what-a-extension-ships)
and shipped as the hello-world template. That alone is a complete first-class resource — CRUD,
`status`/`results`, deprovision, view-template, and the provisioning lifecycle, with no boilerplate.

## Choose how it provisions

- **Agent-based (recommended, default for extensions):** map a skill to `originType/subType` in the
  manifest's `skillMappings`. On create, the platform opens a ticket; your skill reads
  `shared/<subtype>.json`, does the work, and writes back via `POST {id}/results` + `{id}/status`. Override
  nothing in the service. (See the hello-world `skills/provision-helloworld/SKILL.md`.)
- **Synchronous (passthrough):** no skill — override `ProvisionDirectAsync`/`UpdateDirectAsync`/
  `DeprovisionDirectAsync`, set `Status=Complete` and populate `Result` inline.
- **Background (worker):** return `Worker` from `NoSkillsFallbackMode` for continuous reconcile + drift.

## Which hooks you'll actually override

Most extensions override none. When you do, the usual ones:

- `ValidateSpecAsync` — validate your spec fields.
- `ValidateAsync` — entity/name rules (call `base` first).
- `EnrichResultAsync` — show live cloud state on view (see [05-custom-actions.md](05-custom-actions.md)).
- `OnAfterStatusUpdateAsync` / `OnAfterResultUpdateAsync` — react to lifecycle transitions.
- `GetImmutableSpecFields` / `GetDeletableStatuses` (in `ResourceHooksBase`) — freeze fields / gate delete.

Decision table: [04-hooks.md](04-hooks.md#which-to-override--quick-guide).

## Resource-group-scoped (env-child) resources

If your resource lives **under a Resource Group** (like a Kubernetes `Namespace`), use the DevOps
variants instead: entity `: ResourceGroupRef<Spec,Result>`, spec `: ResourceGroupSpecRef`
(adds `EnvironmentId`+`ResourceGroupId`), service `: ResourceGroupChildServiceBase<,,>`, controller
`: ResourceGroupControllerRef<,,>`. The service auto-derives `ScopeIds` from the parent RG and enriches
the agent spec with `ResourceGroupContext`. (First-party reference: the in-repo
`env-child-resource-provisioning` skill.)

## The manifest (`manifest.json`)

Ties the bundle together. For a typed extension (see the hello-world manifest):

```jsonc
{
  "manifestVersion": "1.0",
  "id": "duplo.examples.helloworld", "name": "Hello World", "version": "0.1.0",
  "sdkVersion": "<from GET …/admin/extensions/sdk-version>",
  "backend": { "assemblyDir": "duplo.examples.helloworld/0.1.0/backend",
               "entryAssembly": "Duplo.Extension.HelloWorld.dll" },
  "resources": [{
    "ticketOriginType": "HelloWorld", "restSegment": "extensions/helloworlds", "subType": "hello-world",
    "archetype": "typed", "registrar": "DevOpsResource",
    "entityType": "Duplo.Extension.HelloWorld.HelloWorld",
    "specType":   "Duplo.Extension.HelloWorld.HelloWorldSpec",
    "resultType": "Duplo.Extension.HelloWorld.HelloWorldResult",
    "hooksType":  "Duplo.Extension.HelloWorld.HelloWorldHooks",
    "serviceType":"Duplo.Extension.HelloWorld.HelloWorldService"
  }],
  "skills": [{ "folder": "duplo.examples.helloworld/0.1.0/skills/provision-helloworld", "isBuiltIn": true }],
  "skillMappings": [{ "originType": "HelloWorld", "subType": "hello-world",
                      "skillNames": ["provision-helloworld"], "timeout": { "provision": 300, "deprovision": 120 } }],
  "frontend": { "remote": { … }, "menus": [ … ], "routes": [ … ] }
}
```
Critical: `archetype` must be `"typed"` (not `"skill-based"`) so the loader takes the DLL path; the five
`*Type` names must be the fully-qualified type names in your DLL; `backend.assemblyDir` is
`<id>/<version>/backend`.

### Naming convention — never collide with the platform or other extensions

> **Canonical rule lives in [00-naming](00-naming.md) — that file is authoritative; the build gate enforces it.**
> The summary below must stay consistent with it.

An extension's resources share the platform's runtime (routes, Mongo db, ticket origin types). Pick names that
are **collision-free by construction** — the platform does NOT auto-namespace them for you:

- **Mongo collection** (`[BsonCollection("…")]`): prefix with `extension_` → `extension_<entity>` (lowercase),
  e.g. `extension_tfstate`. Never reuse a built-in collection name.
- **REST segment / API path** (`restSegment` + your controller `[Route]`): namespace the API under
  `extensions/` and use a descriptive name → `…/environment/extensions/<feature>-<resource>` (e.g.
  `…/environment/extensions/terraform-states`), never the built-in's flat segment (`tfstates`). The controller
  `[Route]` must match this path exactly. (`…/environment/extensions/…` is reserved for customer extensions; the
  platform's own Extension-Studio authoring resource lives at `…/environment/extension-studio`, so it won't
  shadow your `extensions/<…>/{id}` routes.)
- **Frontend route + menu** (`frontend.routes[].path`, `frontend.menus[].relativeUrl`): namespace under
  `extensions/` → `extensions/<feature>-<resource>` (mounts at `/ai/suite/{tenant}/extensions/…`). Do NOT reuse
  the built-in `clouds/…` route paths — the host registers built-in routes first, so a duplicate `clouds/…`
  path silently resolves to the built-in module (your pages show the wrong/old data).
- **Ticket origin type** (`ticketOriginType` + the entity's `GetTicketOriginType()`): a descriptive PascalCase
  string distinct from any built-in — e.g. `TerraformState`, not `TfState`. `subType` can be feature-specific.
- **C# namespace**: `Duplo.Extensions.<Feature>` (class names can stay conventional; the namespace disambiguates).
- **Skill callbacks** must POST to the extension's `extensions/<…>` API path (keep them in sync with the
  controller `[Route]` / manifest `restSegment`).
- **Skill callbacks**: any `…/environment/<segment>/{id}/results|status|…` URL the skill's scripts/phase-docs
  POST to MUST use the extension's `restSegment` (not a built-in's) — otherwise status/result callbacks hit the
  wrong controller. Keep the skill's hardcoded segments in sync with the manifest.

(While a built-in feature with the same purpose still ships, this is also how you avoid an ASP.NET
`AmbiguousMatchException` on duplicate routes and duplicate origin-type/skill mappings.)

### `frontend.menus[]` — where the extension appears in the left-nav

`menus` is an **array of menu trees**; each node is `{ id, title, type, matIcon|icon, relativeUrl?, order?, children?[] }`.
The portal find-or-creates each node in the nav **by title** (case-insensitive), recursing into `children`. Placement
is chosen explicitly per extension (the `duplo-extension-dev` skill asks the user — there is no silent default):
- **A new top-level group** — a tree whose root title doesn't exist yet (e.g. `Jenkins`, `GCP`); use
  `type: "collapsible-section"` with `item` children.
- **Nest under an existing section** — make that section's **title** the tree root (e.g. `DevOps`,
  `Infrastructure`); the existing item is reused and your children appended. Title is the only key — never a
  `parentGroupId`/id.
- **No menu** — omit `menus`. The extension loads and its routes are live, but nothing renders in the nav.

The author supplies titles only; **you (the agent) fill** each node's `id` (`<manifest.id>-<slug>`), each leaf's
`relativeUrl`, and the matching `frontend.routes[]` entry — every `relativeUrl`/`path` namespaced under
`extensions/` ([00-naming](00-naming.md)). One extension may contribute several top-level groups.

> Legacy `frontend.menu = { parentGroupId, node }` (single, id-matched) still loads for back-compat but is
> **deprecated** — new extensions MUST use `menus[]`.

## Build, package, load

The `duplo-extension-dev` skill (`../SKILL.md`) does this — both inside a Extension provisioning ticket and on
your local machine:

1. `GET …/admin/extensions/sdk-version` → pin; `GET …/admin/extensions/sdk-bundle` → unzip to `backend/sdk-packages`.
2. `dotnet publish backend -c Release -o dist/backend -p:DuploSdkVersion=<ver>` (SDK is compile-only).
3. `(cd frontend && npm ci && npm run build)`.
4. Zip `{manifest.json, backend/, fe/, skills/}`.
5. **Load:** in-platform → `POST …/extensions/{id}/load-bundle` (scoped token); local → `POST …/admin/extensions/load-bundle` (admin token).

Then the new resource's route is live: `GET …/environment/<restSegment>` → 200, and it appears in the menu.

## Frontend (optional but recommended)

Ship an Angular Module-Federation remote (list/add/view) and **use the platform UI library
`@duplocloud-internal/ng-common-lib`** so your pages match the rest of the suite — don't hand-roll tables,
forms, or view layouts. Reach host services via the string DI tokens `REMOTE_DuploHttpClient` and
`REMOTE_UserSession` (`workspaceId = session.tenant.TenantId`), call your own route
`…/environment/<restSegment>`, and expose the NgModule as `./Extension`.

> ⚠️ **The FE `REST_SEGMENT` MUST be the FULL namespaced segment — `extensions/<feature>-<resource>` — and equal
> the manifest `resources[].restSegment` and the controller `[Route]`.** It is NOT a bare leaf. The service builds
> `…/environment/${REST_SEGMENT}`, so a bare leaf 404s every list/get/create/view-template call. `build-extension.sh`
> fails the build if they don't match. (`origin-context`/`ticketName` use a different `/tickets/…` path — unaffected.)
> ```ts
> const REST_SEGMENT = 'extensions/widgets';   // == manifest restSegment == controller [Route]
> private base() { return `/v1/aiservicedesk/user/data/workspaces/${this.workspaceId()}/environment/${REST_SEGMENT}`; }
> ```

> **Rename the FE off the template, exactly as you rename the backend.** When you change the resource name you MUST
> also rename every frontend `Hello`/`hw` identifier (the build fails otherwise):
> | Template | Rename to |
> |---|---|
> | `hello.service.ts` | `<resource>.service.ts` |
> | class `HelloService` | `<Name>Service` |
> | interface `HelloWorld` | `<Name>` |
> | `add-/list-/view-hello.component.ts` + classes `Add/List/ViewHelloComponent` | `…<resource>.component.ts` + `Add/List/View<Name>Component` |
> | selectors `hw-add`/`hw-list`/`hw-view`/`hw-root` | `<slug>-add`/`<slug>-list`/`<slug>-view`/`<slug>-root` |
> | `webpack.config.js` `REMOTE_NAME` | unique `duploExtension<Name>` |
> Update the imports/declarations/routes in `extension.module.ts` to the renamed classes.

**Match the platform resource pattern** (network-baselines / TFDeployment) so an extension's pages are
indistinguishable from a first-party resource. The worked reference is
`duplo-ui/portal/ai-studio/src/app/environment/network-baselines/`.

Use these library pieces (import from `@duplocloud-internal/ng-common-lib`):
- **List** → `SearchableDatatableModule` (`<searchable-datatable [rows]="rows" (add)="…" (filter)="…">` with
  projected `<ngx-datatable-column>` cells, an actions `ngbDropdown`, and `StatusWithStyleComponent` for the
  status badge).
- **Add / Edit** → the **`panel-form-accordion`** 3-column layout (title+description | inputs | per-field help).
  ⚠️ The column widths are a host **SCSS mixin** that each host component `@include`s — they are **NOT** global
  CSS, and the published lib ships compiled CSS only. So the remote must carry the column rules in its own
  component `styles` (Bootstrap utilities like `d-flex`/`justify-content-between` ARE global, but
  `.panel-content-title`/`.panel-content-form`/`.panel-content-sidenav` are not):
  ```scss
  .panel-content-title { width: 265px; min-width: 265px; }
  .panel-content-form  { max-width: 768px; flex: 1 1 auto; margin: 0 1rem; padding: 0 1rem; }
  .panel-content-sidenav { width: 265px; min-width: 265px; margin-left: 2rem; }
  ```
  Markup (all three columns — omitting the sidenav makes the title balloon):
  ```html
  <div class="card panel-form-accordion"><div class="d-flex justify-content-between">
    <div class="panel-content-title"><h4 class="font-weight-bolder">Create X</h4>
      <p class="panel-content-title-sub-text">…</p></div>
    <div class="panel-content-form">
      <form #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
        <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
          <form-field><label class="element-label">Name *</label>
            <input class="form-control" name="name" [(ngModel)]="name" required validation-state validation-errors></form-field>
          …
        </div></form>
    </div>
    <div class="panel-content-sidenav">   <!-- 3rd column: per-field help -->
      <div class="help-item"><p class="help-item-title">Name</p><small class="text-muted">…</small></div>
    </div>
  </div></div>
  ```
  `form-field` + `validation-state`/`validation-errors`/`form-group-errors` are from `SharedFormsModule`.
  **Template-driven only** (`ngForm` + `ngModel`) — no Reactive Forms.
- **Detail view** → `ViewWithSidecardsComponent` + `ViewHeaderCardComponent` + `SidecardComponent`, with a
  **Spec/Result toggle** (NOT top-level `ngbNav` tabs). Header `#title` is an avatar-badge + name in an `<h3>`;
  `#actions` are `ngbDropdownItem` links; `#headerFilter` is `<app-flat-status-filter>` toggling
  `activePanel: 'spec'|'result'`. The body is `[ngSwitch]="activePanel"` (spec cards | the result renderer), and a
  **footer** shows `subStatus` + (agent mode only — see below) a "Track Provisioning Status" button:

  > **The "Track Provisioning Status" button + "View Provisioning Ticket" action are AGENT-mode only.** They open
  > the provisioning ticket's chat — which exists only when a skill is mapped. **Worker / Passthrough / No-provision
  > modes create no ticket**, so `ticketName()` returns null and the button is dead UI. For those modes, OMIT the
  > footer button, the `#actions` "View Provisioning Ticket" link, the list-row "Track Provisioning" item, AND the
  > `track()`/`ticketName()` methods (and label the add button **"Create"**, not "Provision"). Keep them only for
  > Agent mode.
  ```html
  <view-header-card [compactActions]="true">
    <ng-template #title><h3 class="text-uppercase mr-auto">
      <span class="badge avatar-badge">{{ item.name?.[0] }}</span><span class="name-badge">{{ item.name }}</span></h3></ng-template>
    <ng-template #actions><a ngbDropdownItem (click)="track()">View Provisioning Ticket</a></ng-template>
    <ng-template #headerFilter><app-flat-status-filter [filters]="panelFilters" [activeStatus]="activePanel"
      [showCount]="false" (changed)="activePanel = $event"></app-flat-status-filter></ng-template>
  </view-header-card>
  <sidecard featherIcon="activity"><h6 class="card-subtitle text-muted">Status</h6>
    <h4 class="card-title"><app-status-badge [status]="item.status"></app-status-badge></h4></sidecard>
  <section class="card px-2 py-1">
    <ng-container [ngSwitch]="activePanel">
      <div *ngSwitchCase="'spec'">…spec cards…</div>
      <ng-container *ngSwitchCase="'result'"><app-resource-template-view [template]="viewTemplate" [data]="item"></app-resource-template-view></ng-container>
    </ng-container>
    <div class="d-flex justify-content-end align-items-center px-1 pb-1 pt-50">
      <span *ngIf="item.subStatus" class="font-small-3 text-muted mr-75 text-truncate" [title]="item.subStatus">{{ item.subStatus }}</span>
      <button class="btn btn-primary btn-sm" (click)="track()">Track Provisioning Status</button>
    </div>
  </section>
  ```
  `panelFilters = [new FlatStatusFilter({name:'spec',label:'Spec'}), new FlatStatusFilter({name:'result',label:'Result'})]`.
- **View (result)** → the declarative result-template renderer (`<app-resource-template-view>`) — see below.

> **Host-only components you must VENDOR** (not in the published lib): the result renderer
> `app-resource-template-view` (copy `ai-studio/src/app/shared/resource-template-view/` into the remote, decoupled
> to need only CommonModule + ng-bootstrap — see the sample's `result-template/`). The platform's
> `app-sub-status-display` injects a host-only `SUCCESS_REPORTER` token that can't resolve in a remote — **inline a
> simple `<span [title]="item.subStatus">` instead** (as the samples do). The status pill `status-with-style` is
> **NOT exported** by the lib's `CommonLibComponentsModule` either — using `<status-with-style>` renders a blank
> unknown element. Ship the tiny `app-status-badge` instead (copy `shared/status-badge.component.ts` from the
> sample and declare it in your module). Everything else above is importable from the lib.

### Install + auth (private package)
`@duplocloud-internal/ng-common-lib` is on GitHub Packages. Add an `.npmrc` next to the remote's
`package.json`:
```
@duplocloud-internal:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```
and `export NODE_AUTH_TOKEN=<GitHub PAT with read:packages>` before building. Add the lib + its UI peers to
`dependencies`: `@duplocloud-internal/ng-common-lib`, `@ng-bootstrap/ng-bootstrap` (13.1.1),
`@swimlane/ngx-datatable` (20.1.0), `bootstrap` (4.6.2).

### Module Federation sharing — share the lib's DI peer packages (avoids `NullInjectorError`)
Do **not** share `@duplocloud-internal/ng-common-lib` itself (the host bundles its own copy under a different
specifier, so it's bundled into your remote). **But you MUST share the lib's DI-providing peer packages as
singletons**, or the lib's components fail at runtime with `NullInjectorError: No provider for …` — because a
peer service provided by the host's `forRoot()` (e.g. `@ngx-translate/core`'s `TranslateService`) has a
different class identity than your remote's bundled copy. Sharing makes the remote use the host's instances.
The remote's `webpack-shared-lib.js` shares (mirroring the host's `portal/webpack-shared-lib.js`):
```js
const S = { singleton: true, strictVersion: false, requiredVersion: 'auto' };
module.exports = {
  '@angular/animations': S, '@angular/common': S, '@angular/common/http': S, '@angular/core': S,
  '@angular/forms': S, '@angular/router': S, '@angular/cdk': S, '@angular/material': S, 'rxjs': S, 'rxjs/operators': S,
  '@ngx-translate/core': S, '@ng-bootstrap/ng-bootstrap': S, '@ng-select/ng-select': S,
  '@swimlane/ngx-datatable': S, 'ngx-toastr': S, 'ngx-markdown': S, 'ngx-monaco-editor-v2': S,
};
```
Bootstrap 4 + the Vuexy theme are served globally by the host, so the remote ships no CSS. Build with
`npm install --legacy-peer-deps` (Angular-15 peer set).

### Viewing the result — the declarative view-template
Render a resource's **result** with the platform's declarative template instead of bespoke HTML:
1. Ship `resources-frontend-templates/<Type>/<subType>.view-template.json` in your bundle (at the bundle root,
   next to `manifest.json`). The studio loader registers that directory, and your inherited
   `GET …/environment/<restSegment>/view-template?type=<Type>&subType=<subType>` endpoint serves it.
2. In your view component, fetch it and render via the lib's `ResourceTemplateViewModule`:
   ```html
   <app-resource-template-view *ngIf="viewTemplate" [template]="viewTemplate" [data]="item">
   </app-resource-template-view>
   ```
The template is groups → typed fields (`single`/`multi`/`table`/`raw`) addressing your result blob by dot-path
(`result.fullName`, …), with `hideWhen` and drill-down `details`. Full shape + a worked example:
[09-result-templates.md](09-result-templates.md). Always keep a small fallback (e.g. lib view-cards) for when
no template is served.

For action buttons (logs, etc.) see [05-custom-actions.md](05-custom-actions.md).

### Canvas renderers & ticket wrappers — render your own agent artifacts + add ticket actions
When your skill writes a canvas document (an artifact under `./canvas-documents/`), the platform opens it in the
chat canvas panel. To render it with **your own component** (instead of falling back to a plain file view), and
to add deployment-level action buttons, wrap the platform ticket and register a canvas renderer — **no host
change required**.

1. **Wrap the ticket.** Point your resource's `:id/ticket/:ticketId` route at your own wrapper component that
   composes the platform `<app-resource-ticket>` shell. Project action buttons into its `[ticket-actions]` slot:
   ```html
   <app-resource-ticket [ticket]="ticket" [resource]="resource">
     <button ticket-actions class="btn btn-sm btn-outline-primary" (click)="plan()">Plan</button>
   </app-resource-ticket>
   ```
   (Import `ResourceTicketModule` from the lib; read `ticket`/`resource` from `route.snapshot.data`.)

2. **Register a renderer** from the wrapper's `ngOnInit`. Inject the registry via the **`REMOTE_CanvasRendererRegistry`
   token** (the host owns the one instance; your remote bundles its own copy of the lib, so inject the token, not
   the class). Unregister on destroy so it only applies inside your ticket:
   ```ts
   import { Inject } from '@angular/core';
   import { CanvasRendererRegistry, REMOTE_CanvasRendererRegistry } from '@duplocloud-internal/ng-common-lib';
   // …
   constructor(@Inject(REMOTE_CanvasRendererRegistry) private registry: CanvasRendererRegistry) {}
   ngOnInit() {
     this.registry.register({
       id: 'myext:my-doc',                 // unique; re-register replaces
       title: 'My Preview',
       priority: 10,                       // >0 wins over platform built-ins
       match: a => !!a.id?.endsWith('my-doc.yaml'),
       component: MyPreviewComponent,      // your component (declared in MyPreviewModule)
       ngModule:  MyPreviewModule,         // module providing the component's deps (required for remotes)
     });
   }
   ngOnDestroy() { this.registry.unregister('myext:my-doc'); }
   ```

3. **Author the renderer component.** It receives the doc id + a content stream via the injected `CANVAS_DOC`
   token (not an `@Input` — the host mounts it through `ngComponentOutlet`):
   ```ts
   import { CANVAS_DOC, CanvasDoc } from '@duplocloud-internal/ng-common-lib';
   constructor(@Inject(CANVAS_DOC) private doc: CanvasDoc) {}
   ngOnInit() { this.doc.content$.subscribe(text => /* parse + render */); }
   ```

**Namespace your canvas filename** (`<feature>-<doc>.yaml`) so it can't collide with another extension; `priority`
is the explicit override knob if you intentionally replace a built-in renderer. Worked reference: the Terraform
extension's `tf-deployment-ticket` wrapper (registers `tf:extracted-environments` → its own
`ExtractedEnvironmentsPreviewComponent`).

Next: [05-custom-actions.md](05-custom-actions.md) · [09-result-templates.md](09-result-templates.md) ·
[06-registration.md](06-registration.md).
