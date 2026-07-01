import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import {
  SearchableDatatableModule,
  SharedFormsModule,
  CommonLibComponentsModule,
} from '@duplocloud-internal/ng-common-lib';
import { ResultTemplateModule } from './result-template/result-template.module';
import { StatusBadgeComponent } from './shared/status-badge.component';
import { ListRiPlannerComponent } from './list/list-ri-planner.component';
import { AddRiPlannerComponent } from './add/add-ri-planner.component';
import { ViewRiPlannerComponent } from './view/view-ri-planner.component';

@NgModule({
  declarations: [ListRiPlannerComponent, AddRiPlannerComponent, ViewRiPlannerComponent, StatusBadgeComponent],
  imports: [
    CommonModule,
    FormsModule,
    NgbNavModule,
    SearchableDatatableModule,
    SharedFormsModule,
    CommonLibComponentsModule,
    ResultTemplateModule,
    RouterModule.forChild([
      { path: '', component: ListRiPlannerComponent },
      { path: 'add', component: AddRiPlannerComponent },
      { path: 'view/:id', component: ViewRiPlannerComponent },
    ]),
  ],
})
export class Extension {}
