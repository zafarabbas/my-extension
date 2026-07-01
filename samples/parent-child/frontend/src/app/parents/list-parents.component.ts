import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ParentChildService, HelloParent } from '../parentchild.service';

// Parent list — <searchable-datatable> from @duplocloud-internal/ng-common-lib. Row click opens the
// parent's detail view, where its children are listed in a tab (Pattern B, reference/08).
@Component({
  selector: 'pc-list-parents',
  template: `
    <div class="card datatable-card">
      <searchable-datatable [showAdd]="true" addLabel="Create Parent" (add)="add()" [rows]="rows" columnMode="force">
        <ngx-datatable-column [width]="50" [sortable]="false" [canAutoResize]="false" cellClass="actions">
          <ng-template ngx-datatable-cell-template let-row="row">
            <div ngbDropdown container="body">
              <button class="btn btn-sm hide-arrow" ngbDropdownToggle><i data-feather="more-vertical"></i></button>
              <div ngbDropdownMenu>
                <a ngbDropdownItem (click)="view(row)"><i data-feather="eye" class="mr-50"></i><span>View</span></a>
              </div>
            </div>
          </ng-template>
        </ngx-datatable-column>
        <ngx-datatable-column name="Name" [flexGrow]="160">
          <ng-template ngx-datatable-cell-template let-row="row">
            <a (click)="view(row)" class="text-primary font-weight-medium cursor-pointer">{{ row.name }}</a>
          </ng-template>
        </ngx-datatable-column>
        <ngx-datatable-column name="Title" [flexGrow]="200">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.title || '—' }}</ng-template>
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
export class ListParentsComponent implements OnInit {
  rows: HelloParent[] = [];

  constructor(private svc: ParentChildService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.svc.listParents().subscribe({ next: r => (this.rows = r || []), error: () => (this.rows = []) });
  }

  add(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  view(r: HelloParent): void {
    this.router.navigate(['view', r.id], { relativeTo: this.route });
  }
}
