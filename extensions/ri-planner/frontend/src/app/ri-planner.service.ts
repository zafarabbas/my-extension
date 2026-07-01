import { Injectable, Inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

export const REMOTE_DuploHttpClient = 'REMOTE_DuploHttpClient';
export const REMOTE_UserSession = 'REMOTE_UserSession';

const ORIGIN_TYPE = 'RiPlanner';
const SUB_TYPE = 'ri-planner';
const REST_SEGMENT = 'extensions/ri-planners';

export interface Ec2InstanceSummaryItem {
  region?: string;
  instanceType?: string;
  platform?: string;
  count?: number;
}

export interface Ec2RiRecommendation {
  region?: string;
  instanceType?: string;
  platform?: string;
  count?: number;
  term?: string;
  paymentOption?: string;
  estimatedSavingsPct?: number;
}

export interface RdsInstanceSummaryItem {
  region?: string;
  dbInstanceClass?: string;
  engine?: string;
  multiAz?: boolean;
  count?: number;
}

export interface RdsRiRecommendation {
  region?: string;
  dbInstanceClass?: string;
  engine?: string;
  multiAz?: boolean;
  count?: number;
  term?: string;
  paymentOption?: string;
  estimatedSavingsPct?: number;
}

export interface RiPlan {
  id: string;
  name: string;
  status: string;
  subStatus?: string;
  createdAt?: string;
  spec?: { scopeIds?: string[] };
  result?: {
    scannedRegions?: string[];
    scannedAt?: string;
    totalEc2InstanceCount?: number;
    totalRdsInstanceCount?: number;
    totalEstimatedMonthlySavings?: number;
    ec2InstanceSummary?: Ec2InstanceSummaryItem[];
    ec2Recommendations?: Ec2RiRecommendation[];
    rdsInstanceSummary?: RdsInstanceSummaryItem[];
    rdsRecommendations?: RdsRiRecommendation[];
  };
}

export interface Scope {
  id: string;
  name: string;
  providerId?: string;
}

@Injectable({ providedIn: 'root' })
export class RiPlannerService {
  constructor(
    @Inject(REMOTE_DuploHttpClient) private http: any,
    @Inject(REMOTE_UserSession) private session: any,
  ) {}

  workspaceId(): string {
    return this.session?.tenant?.TenantId ?? '';
  }

  private base(): string {
    return `/v1/aiservicedesk/user/data/workspaces/${this.workspaceId()}/environment/${REST_SEGMENT}`;
  }

  private unwrap = (r: any) => (r && r.data !== undefined ? r.data : r);

  list(): Observable<RiPlan[]> {
    return this.http.get(this.base()).pipe(map((r: any) => {
      const d = this.unwrap(r);
      return (d?.items ?? d ?? []) as RiPlan[];
    }));
  }

  get(id: string): Observable<RiPlan> {
    return this.http.get(`${this.base()}/${id}`).pipe(map((r: any) => this.unwrap(r)));
  }

  create(name: string, spec: { scopeIds: string[] }): Observable<RiPlan> {
    return this.http.post(this.base(), { name, spec }).pipe(map((r: any) => this.unwrap(r)));
  }

  listScopes(): Observable<Scope[]> {
    const url = `/v1/aiservicedesk/user/data/workspaces/${this.workspaceId()}/scopes`;
    return this.http.get(url).pipe(
      map((r: any) => {
        const d = this.unwrap(r);
        return (d?.items ?? d ?? []) as Scope[];
      }),
      catchError(() => of([])),
    );
  }

  ticketName(id: string): Observable<string | null> {
    const url = `/v1/aiservicedesk/tickets/${this.workspaceId()}/origin-context`
      + `?type=${ORIGIN_TYPE}&id=${id}&subType=${SUB_TYPE}`;
    return this.http.get(url).pipe(map((r: any) => this.unwrap(r)?.name ?? null));
  }

  getViewTemplate(type: string = ORIGIN_TYPE, subType: string = SUB_TYPE): Observable<any | null> {
    const q = `type=${encodeURIComponent(type)}&subType=${encodeURIComponent(subType)}`;
    return this.http.get(`${this.base()}/view-template?${q}`).pipe(
      map((r: any) => this.unwrap(r) ?? null),
      catchError(() => of(null)),
    );
  }
}
