import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FlatStatusFilter } from '@duplocloud-internal/ng-common-lib';
import { ParentChildService, HelloChild } from '../parentchild.service';

// Child detail view — mirrors the platform resource pattern: header (avatar-badge) + Spec/Result toggle
// (app-flat-status-filter) + template-driven Result + footer (subStatus + Track button).
@Component({
  selector: 'pc-view-child',
  template: `
    <view-with-sidecards *ngIf="child; else loadingTpl">
      <view-header-card [compactActions]="true">
        <ng-template #title>
          <h3 class="text-uppercase mr-auto">
            <span class="badge avatar-badge">{{ child.name?.[0] }}</span>
            <span class="name-badge">{{ child.name }}</span>
          </h3>
        </ng-template>
        <ng-template #actions>
          <a ngbDropdownItem (click)="back()"><i data-feather="arrow-left"></i> Back to Parent</a>
          <a ngbDropdownItem (click)="track()"><i data-feather="terminal"></i> View Provisioning Ticket</a>
        </ng-template>
        <ng-template #headerFilter>
          <app-flat-status-filter [filters]="panelFilters" [activeStatus]="activePanel" [showCount]="false"
                                  (changed)="activePanel = $event"></app-flat-status-filter>
        </ng-template>
      </view-header-card>

      <sidecard featherIcon="activity">
        <h6 class="card-subtitle text-muted">Status</h6>
        <h4 class="card-title"><app-status-badge [status]="child.status"></app-status-badge></h4>
      </sidecard>

      <section class="card px-2 py-1">
        <ng-container [ngSwitch]="activePanel">
          <div *ngSwitchCase="'spec'" class="p-1"><strong>Note:</strong> {{ child.spec?.note || '—' }}</div>
          <ng-container *ngSwitchCase="'result'">
            <app-resource-template-view [template]="viewTemplate || CHILD_TEMPLATE" [data]="child">
            </app-resource-template-view>
          </ng-container>
        </ng-container>
        <div class="d-flex justify-content-end align-items-center px-1 pb-1 pt-50">
          <span *ngIf="child.subStatus" class="font-small-3 text-muted mr-75 text-truncate" style="max-width:60%"
                [title]="child.subStatus">{{ child.subStatus }}</span>
          <button class="btn btn-primary btn-sm" (click)="track()" [disabled]="tracking">
            <i data-feather="zap" class="mr-50"></i> Track Provisioning Status
          </button>
        </div>
      </section>
    </view-with-sidecards>
    <ng-template #loadingTpl><div class="text-muted p-2">Loading…</div></ng-template>
  `,
})
export class ViewChildComponent implements OnInit {
  child?: HelloChild;
  viewTemplate: any = null;
  activePanel: 'spec' | 'result' = 'spec';
  panelFilters = [
    new FlatStatusFilter({ name: 'spec', label: 'Spec' }),
    new FlatStatusFilter({ name: 'result', label: 'Result' }),
  ];
  tracking = false;
  private parentId = '';

  readonly CHILD_TEMPLATE: any = {
    resourceType: 'HelloChild', subType: 'hello-child', label: 'Child', idField: 'id',
    groups: [{ name: 'Result', fields: [
      { type: 'single', key: 'message', label: 'Message', value: 'result.message', hideWhenEmpty: true },
      { type: 'single', key: 'note', label: 'Note', value: 'spec.note', mono: false },
    ] }],
  };

  constructor(private svc: ParentChildService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.parentId = this.route.snapshot.params['parentId'];
    const childId = this.route.snapshot.params['childId'];
    this.svc.getChild(this.parentId, childId).subscribe(c => {
      this.child = c;
      this.activePanel = c?.result?.message ? 'result' : 'spec';
    });
    this.svc.childViewTemplate(this.parentId).subscribe(t => (this.viewTemplate = t));
  }

  track(): void {
    if (!this.child) {
      return;
    }
    this.tracking = true;
    this.svc.childTicketName(this.child.id).subscribe({
      next: name => {
        this.tracking = false;
        if (!name) {
          return;
        }
        this.router.navigate(['/ai/service-desk', this.svc.workspaceId(), 'tickets', 'chat', name]);
      },
      error: () => { this.tracking = false; },
    });
  }

  back(): void {
    this.router.navigate(['../..'], { relativeTo: this.route });
  }
}
