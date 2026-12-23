# Vantage Beacon — Deployment Guide

> **⚠️ DEPRECATED — ECS deployment cancelled (2026-12-06)**
>
> AWS account was closed. Active deployment target is **Hostinger VPS at 72.62.211.189**.
> See [`infra/vps/`](infra/vps/) for current deployment scripts and documentation.
> This file is retained as an architectural reference for the ECS/Terraform design decisions.

---

## ECS / Terraform Reference (archived)

## Ownership Boundary: Terraform vs CI

Vantage Beacon uses a strict two-layer deployment model. Violating this boundary (e.g. running `terraform apply` to change an image tag) causes state corruption.

### Terraform owns (infra layer)

| Resource | Notes |
|---|---|
| VPC, subnets, route tables, NAT gateways, security groups | eu-west-2 (UK) + us-east-1 (NA) |
| RDS PostgreSQL instances (uk, na, global) | Connection strings stored in Secrets Manager |
| Redis (Upstash URLs stored in Secrets Manager) | |
| S3 buckets (profile images, data exports) | |
| ECR repositories | Terraform creates repos; CI pushes images |
| CloudFront distribution, ACM certificates | |
| IAM task execution role, IAM task role, IAM policies | |
| ECS cluster + capacity providers (FARGATE / FARGATE_SPOT) | |
| ALB, HTTPS/HTTP listeners, listener rules, target groups | |
| CloudWatch log groups | |
| Secrets Manager secrets (initial values from tfvars) | |
| SES domain identity, DKIM | |
| **ECS service shape (initial only)**: task definition family name, network mode, CPU/memory, port mappings, env var names, secret ARN references | Terraform sets on first `apply`; CI advances `task_definition` and `desired_count` after that |

### CI owns (deployment layer)

| Resource | Notes |
|---|---|
| Docker image builds | web (port 3000), api (port 4000), ml (port 8000) |
| ECR image push | Tags: `:<git-sha>` (immutable, used for deployment) |
| Task definition updates | `aws ecs register-task-definition` with pinned SHA image |
| ECS service update | `aws ecs update-service --task-definition <new-arn>` |
| Deployment verification | Health check polling, smoke tests |

### Why `lifecycle { ignore_changes = [task_definition, desired_count] }` is correct

`infra/terraform/modules/ecs/main.tf` intentionally ignores these two attributes on `aws_ecs_service`. This is **not** drift — it is the documented boundary:

- Terraform bootstraps the service on first apply (revision 1, `:latest` image at provision time).
- CI advances `task_definition` to revision 2, 3, 4… via `register-task-definition` on every deploy.
- Running `terraform apply` after CI deploys will not revert the task definition — it silently skips it.
- `desired_count` is also ignored because auto-scaling or manual adjustments own the runtime count.

**Never remove `ignore_changes` from `aws_ecs_service`.** Doing so would cause `terraform apply` to revert every CI-deployed task definition revision back to revision 1.

---

## Deployment: Standard ECS Deploy Pattern

`scripts/deploy-staging.sh` and `.github/workflows/deploy-prod.yml` both use the register-task-definition pattern:

```
CI → docker build → ECR push (:<git-sha>) → register-task-definition → update-service --task-definition <new-arn>
```

This creates an immutable task definition revision per deploy, enabling reliable rollback (see below).

### Key invariant

Never use `--force-new-deployment` alone. It does not register a new task definition revision, so there is no rollback target and no deployment audit trail.

---

## Rollback Procedure for Bad ECS Deployments

Use this when a deployment causes errors and the deployment circuit breaker does not auto-revert (e.g. the service starts but returns errors).

### Prerequisites

```bash
export AWS_REGION="eu-west-2"            # or us-east-1 for NA
export CLUSTER="vb-production-uk"        # or vb-production-na / vb-staging-uk
export SERVICE="vb-production-uk-api"    # adjust: web, api, ml
```

### Step 1 — List recent task definition revisions

```bash
aws ecs list-task-definitions \
  --family-prefix "${CLUSTER}-api" \
  --sort DESC \
  --query "taskDefinitionArns[:5]" \
  --output table
```

Example output:
```
arn:aws:ecs:eu-west-2:123456789:task-definition/vb-production-uk-api:42   ← current (bad)
arn:aws:ecs:eu-west-2:123456789:task-definition/vb-production-uk-api:41   ← previous stable
```

### Step 2 — Confirm current state

```bash
aws ecs describe-services \
  --cluster "${CLUSTER}" \
  --services "${SERVICE}" \
  --query "services[0].{taskDef:taskDefinition,desired:desiredCount,running:runningCount}" \
  --output table
```

### Step 3 — Roll back to the previous revision

```bash
PREVIOUS_TASK_DEF="arn:aws:ecs:eu-west-2:123456789:task-definition/vb-production-uk-api:41"

aws ecs update-service \
  --cluster "${CLUSTER}" \
  --service "${SERVICE}" \
  --task-definition "${PREVIOUS_TASK_DEF}"
```

### Step 4 — Wait for stabilization

```bash
aws ecs wait services-stable \
  --cluster "${CLUSTER}" \
  --services "${SERVICE}"
echo "Rollback complete"
```

### Step 5 — Verify health

```bash
aws ecs describe-services \
  --cluster "${CLUSTER}" \
  --services "${SERVICE}" \
  --query "services[0].{desired:desiredCount,running:runningCount,pending:pendingCount}" \
  --output table

aws logs tail "/ecs/${CLUSTER}/api" --since 5m --follow
```

### Step 6 — Full rollback (all three services in parallel)

```bash
for svc in api web ml; do
  PREV=$(aws ecs list-task-definitions \
    --family-prefix "${CLUSTER}-${svc}" \
    --sort DESC \
    --query "taskDefinitionArns[1]" \
    --output text)
  echo "Rolling ${svc} back to ${PREV}"
  aws ecs update-service \
    --cluster "${CLUSTER}" \
    --service "${CLUSTER}-${svc}" \
    --task-definition "${PREV}" &
done
wait

for svc in api web ml; do
  aws ecs wait services-stable \
    --cluster "${CLUSTER}" \
    --services "${CLUSTER}-${svc}"
  echo "${svc} stable ✓"
done
```

> The deployment circuit breaker (`rollback = true` in Terraform) handles in-flight failures automatically. This manual procedure is for post-deployment issues where the circuit breaker did not trigger.

---

## Terraform State Audit

### Expected drift (by design — not actionable)

| Resource | Attribute | Terraform value | Live value | Why |
|---|---|---|---|---|
| `aws_ecs_service.*` | `task_definition` | Revision 1 ARN (bootstrap) | Current CI-deployed revision ARN | CI owns task definitions — `ignore_changes` is correct |
| `aws_ecs_service.*` | `desired_count` | 2 (api/web), 1 (ml) — prod | Auto-scaling / manually adjusted count | `ignore_changes` is correct |

### How to audit for unexpected drift

```bash
# Read-only: compare Terraform state against live AWS state
terraform -chdir=infra/terraform/staging plan -refresh-only

terraform -chdir=infra/terraform/prod plan -refresh-only
```

If `plan -refresh-only` shows changes beyond `task_definition` and `desired_count`, investigate before applying. Common unexpected drift sources:
- Security group rule additions (manual AWS Console changes)
- ALB listener rule mutations
- IAM policy attachment changes

### Running the audit

Requires AWS credentials with at minimum `ReadOnlyAccess`. Run:

```bash
cd infra/terraform/staging
terraform init
terraform plan -refresh-only 2>&1 | tee /tmp/staging-drift-$(date +%Y%m%d).txt

cd ../prod
terraform init
terraform plan -refresh-only 2>&1 | tee /tmp/prod-drift-$(date +%Y%m%d).txt
```

Review output and file a follow-up issue for any unexpected changes outside the expected drift list above.
