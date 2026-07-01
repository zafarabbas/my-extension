import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RiPlannerService, RiPlan } from '../ri-planner.service';

@Component({
  selector: 'rip-list',
  template: `
    <div class="card datatable-card">
      <searchable-datatable
        [showAdd]="true"
        addLabel="Create RI Plan"
        (add)="add()"
        [rows]="rows"
        columnMode="force">

        <ngx-datatable-column [width]="50" [sortable]="false" [canAutoResize]="false" cellClass="actions">
          <ng-template ngx-datatable-cell-template let-row="row">
            <div ngbDropdown container="body">
              <button class="btn btn-sm hide-arrow" ngbDropdownToggle>
                <i data-feather="more-vertical"></i>
              </button>
              <div ngbDropdownMenu>
                <a ngbDropdownItem (click)="view(row)">
                  <i data-feather="eye" class="mr-50"></i><span>View</span>
                </a>
                <a ngbDropdownItem (click)="track(row)">
                  <i data-feather="activity" class="mr-50"></i><span>Track Provisioning</span>
                </a>
              </div>
            </div>
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Name" [flexGrow]="160">
          <ng-template ngx-datatable-cell-template let-row="row">
            <a (click)="view(row)" class="text-primary font-weight-medium cursor-pointer">{{ row.name }}</a>
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Status" [flexGrow]="110" [maxWidth]="150">
          <ng-template ngx-datatable-cell-template let-row="row">
            <app-status-badge [status]="row.status"></app-status-badge>
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="EC2 Instances" [flexGrow]="100">
          <ng-template ngx-datatable-cell-template let-row="row">
            {{ row.result?.totalEc2InstanceCount ?? '—' }}
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="RDS Instances" [flexGrow]="100">
          <ng-template ngx-datatable-cell-template let-row="row">
            {{ row.result?.totalRdsInstanceCount ?? '—' }}
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Regions Scanned" [flexGrow]="130">
          <ng-template ngx-datatable-cell-template let-row="row">
            {{ row.result?.scannedRegions?.length ?? '—' }}
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Scanned At" [flexGrow]="150">
          <ng-template ngx-datatable-cell-template let-row="row">
            {{ row.result?.scannedAt ? (row.result.scannedAt | date:'medium') : '—' }}
          </ng-template>
        </ngx-datatable-column>

      </searchable-datatable>
    </div>
  `,
})
export class ListRiPlannerComponent implements OnInit {
  rows: RiPlan[] = [];

  constructor(private svc: RiPlannerService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.svc.list().subscribe({
      next: rows => { this.rows = rows || []; },
      error: () => { this.rows = []; },
    });
  }

  add(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  view(r: RiPlan): void {
    this.router.navigate(['view', r.id], { relativeTo: this.route });
  }

  track(r: RiPlan): void {
    this.svc.ticketName(r.id).subscribe(name => {
      if (!name) return;
      this.router.navigate(['/ai/service-desk', this.svc.workspaceId(), 'tickets', 'chat', name]);
    });
  }
}
