import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FlatStatusFilter } from '@duplocloud-internal/ng-common-lib';
import { RiPlannerService, RiPlan } from '../ri-planner.service';

const RI_PLANNER_VIEW_TEMPLATE: any = {
  resourceType: 'RiPlanner', subType: 'ri-planner', label: 'RI Planner', icon: 'dollar-sign', idField: 'id',
  groups: [
    {
      name: 'Summary',
      fields: [
        { type: 'single', key: 'scannedAt', label: 'Scanned At', value: 'result.scannedAt', hideWhenEmpty: true },
        { type: 'single', key: 'ec2Count', label: 'EC2 Instances', value: 'result.totalEc2InstanceCount' },
        { type: 'single', key: 'rdsCount', label: 'RDS Instances', value: 'result.totalRdsInstanceCount' },
        { type: 'multi', key: 'regions', label: 'Scanned Regions', source: 'result.scannedRegions' },
      ],
    },
    {
      name: 'EC2 Instances',
      fields: [
        {
          type: 'table', key: 'ec2Summary', label: 'Running EC2 Instances',
          source: 'result.ec2InstanceSummary',
          columns: [
            { key: 'region', label: 'Region' },
            { key: 'instanceType', label: 'Instance Type' },
            { key: 'platform', label: 'Platform' },
            { key: 'count', label: 'Count' },
          ],
        },
      ],
    },
    {
      name: 'EC2 RI Recommendations',
      fields: [
        {
          type: 'table', key: 'ec2Recs', label: 'EC2 Reserved Instance Recommendations',
          source: 'result.ec2Recommendations',
          columns: [
            { key: 'region', label: 'Region' },
            { key: 'instanceType', label: 'Instance Type' },
            { key: 'platform', label: 'Platform' },
            { key: 'count', label: 'Count' },
            { key: 'term', label: 'Term' },
            { key: 'paymentOption', label: 'Payment' },
            { key: 'estimatedSavingsPct', label: 'Est. Savings %' },
          ],
        },
      ],
    },
    {
      name: 'RDS Instances',
      fields: [
        {
          type: 'table', key: 'rdsSummary', label: 'Running RDS Instances',
          source: 'result.rdsInstanceSummary',
          columns: [
            { key: 'region', label: 'Region' },
            { key: 'dbInstanceClass', label: 'Instance Class' },
            { key: 'engine', label: 'Engine' },
            { key: 'multiAz', label: 'Multi-AZ' },
            { key: 'count', label: 'Count' },
          ],
        },
      ],
    },
    {
      name: 'RDS RI Recommendations',
      fields: [
        {
          type: 'table', key: 'rdsRecs', label: 'RDS Reserved Instance Recommendations',
          source: 'result.rdsRecommendations',
          columns: [
            { key: 'region', label: 'Region' },
            { key: 'dbInstanceClass', label: 'Instance Class' },
            { key: 'engine', label: 'Engine' },
            { key: 'multiAz', label: 'Multi-AZ' },
            { key: 'count', label: 'Count' },
            { key: 'term', label: 'Term' },
            { key: 'paymentOption', label: 'Payment' },
            { key: 'estimatedSavingsPct', label: 'Est. Savings %' },
          ],
        },
      ],
    },
  ],
};

@Component({
  selector: 'rip-view',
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
              <div class="col-12">
                <strong>Scope IDs:</strong>
                <span *ngIf="item.spec?.scopeIds?.length; else noScopes">
                  {{ item.spec!.scopeIds!.join(', ') }}
                </span>
                <ng-template #noScopes><span class="text-muted"> —</span></ng-template>
              </div>
            </div>
          </div>
          <ng-container *ngSwitchCase="'result'">
            <app-resource-template-view [template]="viewTemplate" [data]="item"></app-resource-template-view>
          </ng-container>
        </ng-container>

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
export class ViewRiPlannerComponent implements OnInit {
  item?: RiPlan;
  viewTemplate: any = null;
  activePanel: 'spec' | 'result' = 'spec';
  panelFilters = [
    new FlatStatusFilter({ name: 'spec', label: 'Spec' }),
    new FlatStatusFilter({ name: 'result', label: 'Result' }),
  ];
  tracking = false;

  constructor(private svc: RiPlannerService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    this.svc.get(id).subscribe(i => {
      this.item = i;
      this.activePanel = i?.result?.scannedAt ? 'result' : 'spec';
    });
    this.svc.getViewTemplate().subscribe(t => (this.viewTemplate = t || RI_PLANNER_VIEW_TEMPLATE));
  }

  track(): void {
    if (!this.item) return;
    this.tracking = true;
    this.svc.ticketName(this.item.id).subscribe({
      next: name => {
        this.tracking = false;
        if (!name) return;
        this.router.navigate(['/ai/service-desk', this.svc.workspaceId(), 'tickets', 'chat', name]);
      },
      error: () => { this.tracking = false; },
    });
  }
}
