import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RiPlannerService, Scope } from '../ri-planner.service';

@Component({
  selector: 'rip-add',
  styles: [`
    :host { display: block; }
    .panel-form-accordion { background: #fff; padding: 1.25rem 0 1rem 1.5rem; }
    .panel-content-title { width: 265px; min-width: 265px; }
    .panel-content-title-sub-text { max-width: 220px; }
    .panel-content-form { max-width: 768px; flex: 1 1 auto; margin: 0 1rem; padding: 0 1rem; }
    .panel-content-sidenav { width: 265px; min-width: 265px; margin-left: 2rem; }
    .panel-content-sidenav .help-item { padding-bottom: 1rem; }
    .panel-content-sidenav .help-item-title { margin: 0; font-weight: 600; font-size: 0.9rem; }
  `],
  template: `
    <div class="card panel-form-accordion">
      <div class="d-flex justify-content-between">

        <div class="panel-content-title">
          <h4 class="font-weight-bolder">Create RI Plan</h4>
          <p class="panel-content-title-sub-text text-muted">
            Scan an AWS account for running EC2 and RDS instances and generate Reserved Instance
            purchase recommendations. Read-only — no changes are made to your AWS account.
          </p>
        </div>

        <div class="panel-content-form">
          <form name="AddRiPlanForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">

              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       placeholder="e.g. prod-aws-ri-scan" required validation-state validation-errors
                       minlength="2" maxlength="60" pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>

              <form-field>
                <label class="element-label">AWS Credentials Scope *</label>
                <div *ngIf="loadingScopes" class="text-muted font-small-3">Loading scopes…</div>
                <div *ngIf="!loadingScopes && scopes.length === 0" class="alert alert-warning font-small-3">
                  No scopes configured. Ask an administrator to create an AWS credentials scope and attach it
                  to this workspace before creating an RI Plan.
                </div>
                <select *ngIf="!loadingScopes && scopes.length > 0"
                        class="form-control" name="scopeId" [(ngModel)]="selectedScopeId"
                        required validation-state validation-errors>
                  <option value="">— select a scope —</option>
                  <option *ngFor="let s of scopes" [value]="s.id">{{ s.name }}</option>
                </select>
              </form-field>

              <div class="alert alert-danger" *ngIf="error">{{ error }}</div>

              <div class="d-flex justify-content-end mt-1">
                <button type="button" class="btn btn-outline-secondary mr-1" (click)="cancel()">Cancel</button>
                <button type="submit" class="btn btn-primary"
                        [disabled]="saving || scopes.length === 0">Provision</button>
              </div>
            </div>
          </form>
        </div>

        <div class="panel-content-sidenav">
          <div class="help-item">
            <p class="help-item-title">Name</p>
            <small class="text-muted">A unique identifier for this RI planning run.</small>
          </div>
          <div class="help-item">
            <p class="help-item-title">AWS Credentials Scope</p>
            <small class="text-muted">
              The scope that holds your AWS access key ID and secret. The scan is read-only
              and requires <code>ec2:Describe*</code>, <code>rds:Describe*</code>, and
              <code>ec2:DescribeRegions</code> permissions.
            </small>
          </div>
        </div>

      </div>
    </div>
  `,
})
export class AddRiPlannerComponent implements OnInit {
  name = '';
  selectedScopeId = '';
  scopes: Scope[] = [];
  loadingScopes = true;
  saving = false;
  error = '';

  constructor(private svc: RiPlannerService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.svc.listScopes().subscribe({
      next: s => { this.scopes = s || []; this.loadingScopes = false; },
      error: () => { this.scopes = []; this.loadingScopes = false; },
    });
  }

  submit(): void {
    if (!this.selectedScopeId) return;
    this.saving = true;
    this.error = '';
    this.svc.create(this.name, { scopeIds: [this.selectedScopeId] }).subscribe({
      next: () => this.router.navigate(['..'], { relativeTo: this.route }),
      error: (e: any) => {
        this.saving = false;
        this.error = e?.error?.message || 'Failed to create RI Plan';
      },
    });
  }

  cancel(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }
}
