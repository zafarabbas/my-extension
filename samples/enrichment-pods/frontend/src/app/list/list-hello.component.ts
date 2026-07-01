import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HelloService, HelloWorld } from '../hello.service';

// List view on the platform UI library's <searchable-datatable>.
@Component({
  selector: 'hw-list',
  template: `
    <div class="card datatable-card">
      <searchable-datatable
        [showAdd]="true"
        addLabel="Create MinIO"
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

        <ngx-datatable-column name="Namespace" [flexGrow]="140">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.namespace || '—' }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Replicas" [flexGrow]="90">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.replicas ?? '—' }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Pods" [flexGrow]="80">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.result?.pods?.length ?? 0 }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Status" [flexGrow]="110" [maxWidth]="150">
          <ng-template ngx-datatable-cell-template let-row="row">
            <app-status-badge [status]="row.status"></app-status-badge>
          </ng-template>
        </ngx-datatable-column>

      </searchable-datatable>
    </div>
  `,
})
export class ListHelloComponent implements OnInit {
  rows: HelloWorld[] = [];

  constructor(private svc: HelloService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.svc.list().subscribe({
      next: rows => { this.rows = rows || []; },
      error: () => { this.rows = []; },
    });
  }

  add(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  view(r: HelloWorld): void {
    this.router.navigate(['view', r.id], { relativeTo: this.route });
  }

  track(r: HelloWorld): void {
    this.svc.ticketName(r.id).subscribe(name => {
      if (!name) {
        return;
      }
      this.router.navigate(['/ai/service-desk', this.svc.workspaceId(), 'tickets', 'chat', name]);
    });
  }
}
