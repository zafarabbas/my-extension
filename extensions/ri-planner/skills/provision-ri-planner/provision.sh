#!/usr/bin/env bash
# Provisions an RI Planner resource: reads AWS credentials from other_scopes/, scans all accessible
# regions for running EC2 and RDS instances, generates RI recommendations, and writes results back.
# Read-only — no AWS resources are modified.
set -euo pipefail

SPEC_FILE="shared/ri-planner.json"

WORKSPACE_ID=$(jq -r '.ownerWorkspaceId' "$SPEC_FILE")
ID=$(jq -r '.id' "$SPEC_FILE")

BASE="${DUPLO_BASE:-$DUPLO_HOST}"
RES="$BASE/v1/aiservicedesk/user/data/workspaces/$WORKSPACE_ID/environment/extensions/ri-planners/$ID"
auth=(-H "Authorization: Bearer $DUPLO_TOKEN" -H "Content-Type: application/json")

# ── Read AWS credentials: other_scopes/ file → env vars → .aws/credentials ────
SCOPE_FILE=$(ls other_scopes/*.json 2>/dev/null | head -1 || true)
if [ -n "$SCOPE_FILE" ]; then
  # "other" category scope: credentials written as JSON file
  export AWS_ACCESS_KEY_ID
  export AWS_SECRET_ACCESS_KEY
  export AWS_DEFAULT_REGION
  AWS_ACCESS_KEY_ID=$(jq -r '.aws_access_key_id // empty' "$SCOPE_FILE")
  AWS_SECRET_ACCESS_KEY=$(jq -r '.aws_secret_access_key // empty' "$SCOPE_FILE")
  AWS_DEFAULT_REGION=$(jq -r '.aws_default_region // "us-east-1"' "$SCOPE_FILE")
elif [ -n "${AWS_ACCESS_KEY_ID:-}" ] && [ -n "${AWS_SECRET_ACCESS_KEY:-}" ]; then
  # Cloud-category scope: credentials already injected as env vars by the platform
  export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
elif [ -f ".aws/credentials" ]; then
  # Cloud-category scope: platform wrote .aws/credentials in the ticket workdir
  export AWS_SHARED_CREDENTIALS_FILE
  AWS_SHARED_CREDENTIALS_FILE="$(pwd)/.aws/credentials"
  export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
  # Also extract keys for the explicit-creds boto3 calls below
  AWS_ACCESS_KEY_ID=$(awk '/^\[/{p=0} /^\[default\]/{p=1} p && /^aws_access_key_id/{print $3}' .aws/credentials 2>/dev/null || true)
  AWS_SECRET_ACCESS_KEY=$(awk '/^\[/{p=0} /^\[default\]/{p=1} p && /^aws_secret_access_key/{print $3}' .aws/credentials 2>/dev/null || true)
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
elif [ -n "${AWS_SHARED_CREDENTIALS_FILE:-}" ] || [ -f "$HOME/.aws/credentials" ]; then
  # Credentials available via boto3 default chain (profile file set externally)
  export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
else
  curl -fsS -X POST "$RES/status" "${auth[@]}" \
    -d '{"status":"Failed","faults":["No AWS credentials found in other_scopes/, env vars, or .aws/credentials. Attach an AWS credentials scope to this resource."]}'
  exit 1
fi

# ── Report progress ───────────────────────────────────────────────────────────
curl -fsS -X POST "$RES/status" "${auth[@]}" \
  -d '{"status":"Processing","subStatus":"Scanning EC2 and RDS instances across all regions"}'

# ── Install boto3 (idempotent) ────────────────────────────────────────────────
pip install boto3 -q 2>/dev/null || pip3 install boto3 -q 2>/dev/null || true

# ── Scan and generate recommendations (inline Python) ────────────────────────
RESULT_JSON=$(python3 - <<'PYEOF'
import boto3, json, os, sys
from collections import defaultdict
from datetime import datetime, timezone

access_key = os.environ.get("AWS_ACCESS_KEY_ID", "")
secret_key = os.environ.get("AWS_SECRET_ACCESS_KEY", "")
default_region = os.environ.get("AWS_DEFAULT_REGION", "us-east-1")

def make_client(service, region):
    kwargs = {"region_name": region}
    if access_key and secret_key:
        kwargs["aws_access_key_id"] = access_key
        kwargs["aws_secret_access_key"] = secret_key
    return boto3.client(service, **kwargs)

# ── Discover all regions ──────────────────────────────────────────────────────
try:
    ec2_global = make_client("ec2", default_region)
    regions_resp = ec2_global.describe_regions(Filters=[{"Name": "opt-in-status", "Values": ["opt-in-not-required", "opted-in"]}])
    all_regions = [r["RegionName"] for r in regions_resp["Regions"]]
except Exception as e:
    print(json.dumps({"error": f"Failed to list regions: {e}"}), file=sys.stderr)
    sys.exit(1)

# ── Scan EC2 instances (running) ──────────────────────────────────────────────
ec2_groups = defaultdict(int)  # (region, instanceType, platform) -> count

for region in all_regions:
    try:
        ec2 = make_client("ec2", region)
        paginator = ec2.get_paginator("describe_instances")
        for page in paginator.paginate(Filters=[{"Name": "instance-state-name", "Values": ["running"]}]):
            for reservation in page.get("Reservations", []):
                for inst in reservation.get("Instances", []):
                    itype = inst.get("InstanceType", "unknown")
                    platform = inst.get("Platform", "Linux")  # 'windows' if Windows, else absent (Linux)
                    if isinstance(platform, str) and platform.lower() == "windows":
                        platform = "Windows"
                    else:
                        platform = "Linux"
                    ec2_groups[(region, itype, platform)] += 1
    except Exception:
        pass  # region may not be accessible

# ── Scan RDS instances (available) ───────────────────────────────────────────
rds_groups = defaultdict(int)  # (region, dbInstanceClass, engine, multiAz) -> count

for region in all_regions:
    try:
        rds = make_client("rds", region)
        paginator = rds.get_paginator("describe_db_instances")
        for page in paginator.paginate():
            for inst in page.get("DBInstances", []):
                if inst.get("DBInstanceStatus") != "available":
                    continue
                cls = inst.get("DBInstanceClass", "unknown")
                engine = inst.get("Engine", "unknown")
                multi_az = inst.get("MultiAZ", False)
                rds_groups[(region, cls, engine, multi_az)] += 1
    except Exception:
        pass

# ── Build summaries ───────────────────────────────────────────────────────────
ec2_summary = []
for (region, itype, platform), count in sorted(ec2_groups.items()):
    ec2_summary.append({"region": region, "instanceType": itype, "platform": platform, "count": count})

rds_summary = []
for (region, cls, engine, multi_az), count in sorted(rds_groups.items()):
    rds_summary.append({"region": region, "dbInstanceClass": cls, "engine": engine, "multiAz": multi_az, "count": count})

# ── Generate recommendations ──────────────────────────────────────────────────
# Approximate savings vs on-demand (AllUpfront):
#   EC2 1yr ≈ 37%, 3yr ≈ 55%
#   RDS 1yr ≈ 32%, 3yr ≈ 50%
ec2_recs = []
for (region, itype, platform), count in sorted(ec2_groups.items()):
    ec2_recs.append({"region": region, "instanceType": itype, "platform": platform, "count": count,
                     "term": "1yr", "paymentOption": "AllUpfront", "estimatedSavingsPct": 37.0})
    ec2_recs.append({"region": region, "instanceType": itype, "platform": platform, "count": count,
                     "term": "3yr", "paymentOption": "AllUpfront", "estimatedSavingsPct": 55.0})

rds_recs = []
for (region, cls, engine, multi_az), count in sorted(rds_groups.items()):
    rds_recs.append({"region": region, "dbInstanceClass": cls, "engine": engine, "multiAz": multi_az,
                     "count": count, "term": "1yr", "paymentOption": "AllUpfront", "estimatedSavingsPct": 32.0})
    rds_recs.append({"region": region, "dbInstanceClass": cls, "engine": engine, "multiAz": multi_az,
                     "count": count, "term": "3yr", "paymentOption": "AllUpfront", "estimatedSavingsPct": 50.0})

scanned_regions = [r for r in all_regions if
                   any(k[0] == r for k in ec2_groups) or any(k[0] == r for k in rds_groups)
                   or True]  # include all discovered regions even if empty

result = {
    "scannedRegions": sorted(all_regions),
    "scannedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "totalEc2InstanceCount": sum(ec2_groups.values()),
    "totalRdsInstanceCount": sum(rds_groups.values()),
    "totalEstimatedMonthlySavings": 0.0,  # no on-demand pricing lookup; use AWS Cost Explorer for exact figures
    "ec2InstanceSummary": ec2_summary,
    "ec2Recommendations": ec2_recs,
    "rdsInstanceSummary": rds_summary,
    "rdsRecommendations": rds_recs,
}

print(json.dumps(result))
PYEOF
)

if [ $? -ne 0 ] || [ -z "$RESULT_JSON" ]; then
  curl -fsS -X POST "$RES/status" "${auth[@]}" \
    -d '{"status":"Failed","faults":["Python scan script failed. Check that boto3 is available and credentials are valid."]}'
  exit 1
fi

# ── Write results ─────────────────────────────────────────────────────────────
curl -fsS -X POST "$RES/results" "${auth[@]}" -d "$RESULT_JSON"

# ── Complete ──────────────────────────────────────────────────────────────────
EC2_COUNT=$(echo "$RESULT_JSON" | jq -r '.totalEc2InstanceCount')
RDS_COUNT=$(echo "$RESULT_JSON" | jq -r '.totalRdsInstanceCount')
REGION_COUNT=$(echo "$RESULT_JSON" | jq -r '.scannedRegions | length')

curl -fsS -X POST "$RES/status" "${auth[@]}" \
  -d "$(jq -nc --arg msg "Scan complete: $EC2_COUNT EC2, $RDS_COUNT RDS instances across $REGION_COUNT regions" \
    '{status:"Complete",subStatus:$msg}')"

echo "Done: $EC2_COUNT EC2 + $RDS_COUNT RDS instances scanned across $REGION_COUNT regions"
