import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
// Platform UI library (@duplocloud-internal/ng-common-lib) — list, forms, and the view shell.
import {
  SearchableDatatableModule,
  SharedFormsModule,
  CommonLibComponentsModule,
} from '@duplocloud-internal/ng-common-lib';
// VENDORED result renderer (<app-resource-template-view>) — the lib doesn't export it yet (Part 3a).
// Once it does, drop this import + the result-template/ folder and import ResourceTemplateViewModule from the lib.
import { ResultTemplateModule } from './result-template/result-template.module';
// Self-contained status pill — the lib does NOT export <status-with-style>, so we ship our own.
import { StatusBadgeComponent } from './shared/status-badge.component';
import { ListParentsComponent } from './parents/list-parents.component';
import { AddParentComponent } from './parents/add-parent.component';
import { ViewParentComponent } from './parents/view-parent.component';
import { AddChildComponent } from './children/add-child.component';
import { ViewChildComponent } from './children/view-child.component';

// The module the host lazy-loads (manifest frontend.remote.exposedModule = './Extension').
// EXPORTED CLASS MUST be named `Extension`. A single mount (`extensions/hello-parents`) handles parent
// list/add/view plus nested child add/view (Pattern B from reference/08).
@NgModule({
  declarations: [
    ListParentsComponent,
    AddParentComponent,
    ViewParentComponent,
    AddChildComponent,
    ViewChildComponent,
    StatusBadgeComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    NgbNavModule,
    SearchableDatatableModule,
    SharedFormsModule,
    CommonLibComponentsModule,
    ResultTemplateModule,
    RouterModule.forChild([
      { path: '', component: ListParentsComponent },
      { path: 'add', component: AddParentComponent },
      { path: 'view/:parentId', component: ViewParentComponent },
      { path: 'view/:parentId/children/add', component: AddChildComponent },
      { path: 'view/:parentId/children/:childId', component: ViewChildComponent },
    ]),
  ],
})
export class Extension {}
