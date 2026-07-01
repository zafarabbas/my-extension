import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CalculatorService, Calculator } from '../calculator.service';

@Component({
  selector: 'calc-list',
  template: `
    <div class="card datatable-card">
      <searchable-datatable
        [showAdd]="true"
        addLabel="Create Calculator"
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
              </div>
            </div>
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Name" [flexGrow]="160">
          <ng-template ngx-datatable-cell-template let-row="row">
            <a (click)="view(row)" class="text-primary font-weight-medium cursor-pointer">{{ row.name }}</a>
          </ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="A" [flexGrow]="80">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.a ?? '—' }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="B" [flexGrow]="80">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.b ?? '—' }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Sum" [flexGrow]="90">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.result?.sum ?? '—' }}</ng-template>
        </ngx-datatable-column>

        <ngx-datatable-column name="Product" [flexGrow]="90">
          <ng-template ngx-datatable-cell-template let-row="row">{{ row.result?.product ?? '—' }}</ng-template>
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
export class ListCalculatorComponent implements OnInit {
  rows: Calculator[] = [];

  constructor(private svc: CalculatorService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.svc.list().subscribe({
      next: rows => { this.rows = rows || []; },
      error: () => { this.rows = []; },
    });
  }

  add(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  view(r: Calculator): void {
    this.router.navigate(['view', r.id], { relativeTo: this.route });
  }
}
