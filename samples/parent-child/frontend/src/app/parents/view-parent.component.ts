import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ParentChildService, HelloChild, HelloParent } from '../parentchild.service';

// Parent detail view (Pattern B from reference/08): the parent owns a Children tab + a Result tab.
// Header mirrors the platform resource pattern (avatar-badge title + Actions dropdown). The children are
// listed in a <searchable-datatable> with row-links into the nested child route; Result uses the
// declarative <app-resource-template-view>. Footer shows subStatus + a Track Provisioning Status button.
@Component({
  selector: 'pc-view-parent',
  template: `
    <view-with-sidecards *ngIf="parent; else loadingTpl">
      <view-header-card [compactActions]="true">
        <ng-template #title>
          <h3 class="text-uppercase mr-auto">
            <span class="badge avatar-badge">{{ parent.name?.[0] }}</span>
            <span class="name-badge">{{ parent.name }}</span>
          </h3>
        </ng-template>
        <ng-template #actions>
          <a ngbDropdownItem (click)="addChild()"><i data-feather="plus"></i> Add Child</a>
          <a ngbDropdownItem (click)="track()"><i data-feather="terminal"></i> View Provisioning Ticket</a>
        </ng-template>
      </view-header-card>

      <sidecard featherIcon="activity">
        <h6 class="card-subtitle text-muted">Status</h6>
        <h4 class="card-title"><app-status-badge [status]="parent.status"></app-status-badge></h4>
      </sidecard>
      <sidecard featherIcon="tag">
        <h6 class="card-subtitle text-muted">Title</h6>
        <h4 class="card-title">{{ parent.spec?.title || '—' }}</h4>
      </sidecard>

      <section class="card px-2 py-1">
        <ul ngbNav #nav="ngbNav" class="nav nav-tabs flat-tabs" [(activeId)]="activeTab">
          <li ngbNavItem="children">
            <a ngbNavLink>Children</a>
            <ng-template ngbNavContent>
              <div class="card datatable-card">
                <searchable-datatable [showAdd]="true" addLabel="Add Child" (add)="addChild()"
                                      [rows]="children" columnMode="force">
                  <ngx-datatable-column name="Name" [flexGrow]="160">
                    <ng-template ngx-datatable-cell-template let-row="row">
                      <a (click)="viewChild(row)" class="text-primary font-weight-medium cursor-pointer">{{ row.name }}</a>
                    </ng-template>
                  </ngx-datatable-column>
                  <ngx-datatable-column name="Note" [flexGrow]="200">
                    <ng-template ngx-datatable-cell-template let-row="row">{{ row.spec?.note || '—' }}</ng-template>
                  </ngx-datatable-column>
                  <ngx-datatable-column name="Status" [flexGrow]="110" [maxWidth]="150">
                    <ng-template ngx-datatable-cell-template let-row="row">
                      <app-status-badge [status]="row.status"></app-status-badge>
                    </ng-template>
                  </ngx-datatable-column>
                </searchable-datatable>
              </div>
            </ng-template>
          </li>
          <li ngbNavItem="result">
            <a ngbNavLink>Result</a>
            <ng-template ngbNavContent>
              <app-resource-template-view [template]="viewTemplate || PARENT_TEMPLATE" [data]="parent">
              </app-resource-template-view>
            </ng-template>
          </li>
        </ul>
        <div [ngbNavOutlet]="nav" class="mt-1"></div>

        <div class="d-flex justify-content-end align-items-center px-1 pb-1 pt-50">
          <span *ngIf="parent.subStatus" class="font-small-3 text-muted mr-75 text-truncate" style="max-width:60%"
                [title]="parent.subStatus">{{ parent.subStatus }}</span>
          <button class="btn btn-primary btn-sm" (click)="track()" [disabled]="tracking">
            <i data-feather="zap" class="mr-50"></i> Track Provisioning Status
          </button>
        </div>
      </section>
    </view-with-sidecards>
    <ng-template #loadingTpl><div class="text-muted p-2">Loading…</div></ng-template>
  `,
})
export class ViewParentComponent implements OnInit {
  parent?: HelloParent;
  children: HelloChild[] = [];
  viewTemplate: any = null;
  activeTab = 'children';
  parentId = '';
  tracking = false;

  readonly PARENT_TEMPLATE: any = {
    resourceType: 'HelloParent', subType: 'hello-parent', label: 'Parent', idField: 'id',
    groups: [{ name: 'Result', fields: [
      { type: 'single', key: 'slug', label: 'Slug', value: 'result.slug', hideWhenEmpty: true },
      { type: 'single', key: 'title', label: 'Title', value: 'spec.title', mono: false },
    ] }],
  };

  constructor(private svc: ParentChildService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.parentId = this.route.snapshot.params['parentId'];
    this.svc.getParent(this.parentId).subscribe(p => (this.parent = p));
    this.svc.listChildren(this.parentId).subscribe(c => (this.children = c || []));
    this.svc.parentViewTemplate().subscribe(t => (this.viewTemplate = t));
  }

  addChild(): void {
    this.router.navigate(['children', 'add'], { relativeTo: this.route });
  }

  viewChild(c: HelloChild): void {
    this.router.navigate(['children', c.id], { relativeTo: this.route });
  }

  track(): void {
    if (!this.parent) {
      return;
    }
    this.tracking = true;
    this.svc.parentTicketName(this.parent.id).subscribe({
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
