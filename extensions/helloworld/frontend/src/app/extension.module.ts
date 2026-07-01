import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
// Platform UI library (@duplocloud-internal/ng-common-lib) — list, forms, and the view shell.
import {
  SearchableDatatableModule,     // <searchable-datatable> + ngx-datatable columns
  SharedFormsModule,             // form-field + validation directives (validation-state, form-group-errors, [notExists])
  CommonLibComponentsModule,     // view-with-sidecards, view-header-card, sidecard, flat-status-filter
} from '@duplocloud-internal/ng-common-lib';
// VENDORED result renderer (<app-resource-template-view>) — the lib doesn't export it yet (Part 3a).
// Once it does, drop this import + the result-template/ folder and import ResourceTemplateViewModule from the lib.
import { ResultTemplateModule } from './result-template/result-template.module';
// Self-contained status pill — the lib does NOT export <status-with-style>, so we ship our own.
import { StatusBadgeComponent } from './shared/status-badge.component';
import { ListHelloComponent } from './list/list-hello.component';
import { AddHelloComponent } from './add/add-hello.component';
import { ViewHelloComponent } from './view/view-hello.component';

// The module the host lazy-loads (manifest frontend.remote.exposedModule = './Extension').
// The extension-route-registrar resolves `m.Extension`, so the EXPORTED CLASS MUST be named `Extension`.
@NgModule({
  declarations: [ListHelloComponent, AddHelloComponent, ViewHelloComponent, StatusBadgeComponent],
  imports: [
    CommonModule,
    FormsModule,
    NgbNavModule,
    SearchableDatatableModule,
    SharedFormsModule,
    CommonLibComponentsModule,
    ResultTemplateModule,
    RouterModule.forChild([
      { path: '', component: ListHelloComponent },
      { path: 'add', component: AddHelloComponent },
      { path: 'view/:id', component: ViewHelloComponent },
    ]),
  ],
})
export class Extension {}
