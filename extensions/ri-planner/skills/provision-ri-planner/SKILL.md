---
name: provision-ri-planner
description: Provisions an RI Planner resource — scans all running EC2 and RDS instances across every accessible AWS region and generates Reserved Instance purchase recommendations. Read-only; no AWS resources are modified.
---

# provision-ri-planner — agent-based RI scan

You are the **provisioning agent** for an **RI Planner** resource (origin `RiPlanner`, subType `ri-planner`).
When a user creates one the platform opens a ticket and runs this skill. Your job is to scan the user's AWS
account, generate RI recommendations, and write the structured result back.

The provisioning pattern:
```
read spec → POST status Processing → scan AWS → POST results → POST status Complete
(on error at any step: POST status Failed + faults, then stop)
```

## Inputs the platform gives you

- `$DUPLO_BASE` (or `$DUPLO_HOST`) + `$DUPLO_TOKEN` — base URL + resource-scoped token valid only for
  this resource's `…/{id}/status` and `…/{id}/results`.
- `shared/ri-planner.json` — the resource's expanded spec. Contains `id`, `ownerWorkspaceId`, and `spec`.
- `other_scopes/*.json` — the AWS credentials scope. The file name is the scope name; its JSON contains
  `aws_access_key_id`, `aws_secret_access_key`, and optionally `aws_default_region`.

Write-back base:
```
RES=${DUPLO_BASE:-$DUPLO_HOST}/v1/aiservicedesk/user/data/workspaces/<ownerWorkspaceId>/environment/extensions/ri-planners/<id>
```

## Steps

1. **Read the spec** from `shared/ri-planner.json` — extract `id` and `ownerWorkspaceId`.

2. **Read AWS credentials** from the first file in `other_scopes/` (e.g. `other_scopes/my-aws-account.json`).
   Required keys: `aws_access_key_id`, `aws_secret_access_key`. Optional: `aws_default_region` (default `us-east-1`).

3. **POST status Processing** with a descriptive `subStatus`:
   ```
   POST $RES/status {"status":"Processing","subStatus":"Scanning EC2 and RDS instances across all regions"}
   ```

4. **Run `provision.sh`** — the deterministic scan script. Invoke it by its skill-mount path:
   ```bash
   bash .claude/skills/provision-ri-planner/provision.sh
   ```
   The script installs boto3 (idempotent), discovers all AWS regions, describes all running EC2 and
   available RDS instances, groups them, generates RI recommendations, POSTs the results, and POSTs
   status `Complete`.

5. **If the script exits non-zero**, POST status `Failed` with the error as a fault:
   ```
   POST $RES/status {"status":"Failed","faults":["provision.sh exited with error: <message>"]}
   ```

## Notes

- **Status and results are two separate APIs** — never fold results into a status payload.
- The scan is **completely read-only** — no AWS resources are created, modified, or deleted.
- Required IAM permissions: `ec2:DescribeRegions`, `ec2:DescribeInstances`, `rds:DescribeDBInstances`.
- Savings percentages are approximate averages — users should validate final numbers with AWS Cost Explorer.
