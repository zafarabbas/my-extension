import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FlatStatusFilter } from '@duplocloud-internal/ng-common-lib';
import { HelloService, HelloWorld } from '../hello.service';

// Declarative Result view-template (ideally served by the backend GET …/view-template; falls back to this
// local copy so the Result panel always renders via <app-resource-template-view>).
const HELLO_VIEW_TEMPLATE: any = {
  resourceType: 'HelloWorld', subType: 'hello-world', label: 'Hello World', icon: 'user', idField: 'id',
  groups: [{
    name: 'Result',
    fields: [
      { type: 'single', key: 'fullName', label: 'Full Name', value: 'result.fullName', hideWhenEmpty: true },
      { type: 'single', key: 'status', label: 'Status', value: 'status', mono: false },
    ],
  }],
};

// Detail view mirroring the platform resource pattern (network-baselines / TFDeployment):
//  • view-header-card with avatar-badge title + an Actions dropdown + a Spec/Result toggle (app-flat-status-filter);
//  • [ngSwitch]="activePanel" → Spec cards | <app-resource-template-view> (template-driven Result);
//  • a footer with the agent's subStatus + a "Track Provisioning Status" button.
@Component({
  selector: 'hw-view',
  template: `
    <view-with-sidecards *ngIf="item; else loadingTpl">
      <view-header-card [compactActions]="true">
        <ng-template #title>
          <h3 class="text-uppercase mr-auto">
            <span class="badge avatar-badge">{{ item.name?.[0] }}</span>
            <span class="name-badge">{{ item.name }}</span>
          </h3>
        </ng-template>

        <ng-template #actions>
          <a ngbDropdownItem (click)="track()"><i data-feather="terminal"></i> View Provisioning Ticket</a>
        </ng-template>

        <ng-template #headerFilter>
          <app-flat-status-filter
            [filters]="panelFilters"
            [activeStatus]="activePanel"
            [showCount]="false"
            (changed)="activePanel = $event">
          </app-flat-status-filter>
        </ng-template>
      </view-header-card>

      <sidecard featherIcon="activity">
        <h6 class="card-subtitle text-muted">Status</h6>
        <h4 class="card-title"><app-status-badge [status]="item.status"></app-status-badge></h4>
      </sidecard>
      <sidecard featherIcon="calendar">
        <h6 class="card-subtitle text-muted">Created At</h6>
        <h4 class="card-title">{{ item.createdAt | date:'medium' }}</h4>
      </sidecard>

      <section class="card px-2 py-1">
        <ng-container [ngSwitch]="activePanel">
          <div *ngSwitchCase="'spec'" class="p-1">
            <div class="row">
              <div class="col-md-6"><strong>First Name:</strong> {{ item.spec?.firstName || '—' }}</div>
              <div class="col-md-6"><strong>Last Name:</strong> {{ item.spec?.lastName || '—' }}</div>
            </div>
          </div>
          <ng-container *ngSwitchCase="'result'">
            <app-resource-template-view [template]="viewTemplate" [data]="item"></app-resource-template-view>
          </ng-container>
        </ng-container>

        <!-- Status footer: subStatus + Track button (network-baselines pattern) -->
        <div class="d-flex justify-content-end align-items-center px-1 pb-1 pt-50">
          <span *ngIf="item.subStatus" class="font-small-3 text-muted mr-75 text-truncate" style="max-width:60%"
                [title]="item.subStatus">{{ item.subStatus }}</span>
          <button class="btn btn-primary btn-sm" (click)="track()" [disabled]="tracking">
            <i data-feather="zap" class="mr-50"></i> Track Provisioning Status
          </button>
        </div>
      </section>
    </view-with-sidecards>
    <ng-template #loadingTpl><div class="text-muted p-2">Loading…</div></ng-template>
  `,
})
export class ViewHelloComponent implements OnInit {
  item?: HelloWorld;
  viewTemplate: any = null;
  activePanel: 'spec' | 'result' = 'spec';
  panelFilters = [
    new FlatStatusFilter({ name: 'spec', label: 'Spec' }),
    new FlatStatusFilter({ name: 'result', label: 'Result' }),
  ];
  tracking = false;

  constructor(private svc: HelloService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    this.svc.get(id).subscribe(i => {
      this.item = i;
      this.activePanel = i?.result?.fullName ? 'result' : 'spec';
    });
    this.svc.getViewTemplate().subscribe(t => (this.viewTemplate = t || HELLO_VIEW_TEMPLATE));
  }

  track(): void {
    if (!this.item) {
      return;
    }
    this.tracking = true;
    this.svc.ticketName(this.item.id).subscribe({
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
}
