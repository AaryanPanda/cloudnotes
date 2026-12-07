# CloudNotes Readiness Checklist

## Review scope

| Field | Value |
|---|---|
| Reviewed commit | `0b7f42b` on `feature/k8s-local-cluster` (PR #2). It contains the app, the CI workflow and the `k8s/` manifests. |
| Assessment branch | `assessment/production-readiness`. It adds only `production-readiness/`. No app or manifest code changed. |
| Assessment date | 2026-12-07. The drills ran 10:12–10:15 UTC. |
| Environment | Docker Desktop Kubernetes v1.36.1 (kubeadm, single node) on a Windows laptop. The image is `aaryanpanda/cloudnotes:latest`, built locally from `0b7f42b` (`sha256:5f3da52b…`). |
| Intended release scope | A **local/simulated** release of the stateless CloudNotes web container: namespace `cloudnotes`, 3-replica Deployment, NodePort Service. There's no real users, cloud project or GKE cluster. |
| Workload / data assumptions | Synthetic local traffic only. This revision stores **no user data**: it serves a static page. `/ready` checks a Postgres dependency (`cloudnotes-db:5432`) that isn't defined anywhere in this repo. |
| Target SLO | **Not defined.** No agreed availability or latency target exists. Recorded as gap G1, not invented. |
| Target RTO / RPO | **Not defined.** Recorded as gap G1. |

Scoring: PASS = 2, PARTIAL = 1, FAIL = 0, UNVERIFIED = 0. Evidence IDs point to [02-evidence-index.md](02-evidence-index.md). The owner of every row is **Aaryan Panda** (repository owner, the only maintainer).

## Reliability: can users still get service when components fail or change?

| ID | Check | Status | Pts | Evidence | Finding | Next action / retest condition |
|---|---|---|---|---|---|---|
| R1 | Target and measurements | PARTIAL | 1 | E03, E04, E05 | Measured locally: 0 failures in 3,792 requests, p95 of 11–101 ms. But **no SLO target exists**, so nothing can be compared to a target. | Agree on an availability and latency SLO (G1), then re-run E05 and compare p95 and the error rate against it. |
| R2 | Failure / recovery | **PASS** | 2 | E03 | A pod was force-deleted under steady traffic: 256/256 requests got HTTP 200, and the Deployment replaced the pod within about 27 s. Local scope only: this doesn't cover a node or zone failure. | For production, repeat with a node drain on a multi-node cluster. |
| R3 | Rollout / rollback and controls | PARTIAL | 1 | E04, E02, E12 | A bad image never took traffic (`maxUnavailable: 0`), `rollout undo` restored service with 536/536 × 200, and CI passed on `0b7f42b`. **But** the manifest deploys the mutable tag `:latest`, so a rollback can't be pinned to a known build. | Deploy immutable `:<git-sha>` tags (CI already pushes them), then repeat E04 and confirm the rolled-back pod runs the expected digest. |
| R4 | Load, dependencies and capacity | PARTIAL | 1 | E05, E06 | 3,000 requests at concurrency 30 gave 0 errors and p95 of 100.5 ms. **The DB dependency is unreachable** (`/ready` returns 503) and isn't provisioned. There's no metrics API, so CPU and memory headroom weren't measured. | Provision or remove the DB dependency, install metrics-server, then re-run E05 while recording `kubectl top`. |

**Reliability: 5 / 8**

## Observability: will an operator detect and explain a user-impacting problem?

| ID | Check | Status | Pts | Evidence | Finding | Next action / retest condition |
|---|---|---|---|---|---|---|
| O1 | Dashboard signals | UNVERIFIED | 0 | **Missing.** No dashboard artifact is in any repo. | Latency, traffic, errors and saturation aren't visualised anywhere that can be shown. | Add a golden-signal dashboard (Prometheus + Grafana locally), then capture it during an E05 run with all 4 signals visible. |
| O2 | Tested alert and response | UNVERIFIED | 0 | **Missing.** No alert rule or firing record. | Nobody would be told if CloudNotes went down. **Gate.** | Create an alert for error rate or availability, trigger it with a drill (scale to 0), and record the notification and its acknowledgement by the owner. |
| O3 | Useful, safe logs | FAIL | 0 | E06 | The only log line is `CloudNotes listening on 3000`. Requests and errors aren't logged at all, so an incident can't be explained. | Add structured request and error logging with no personal data, then re-run E05 and show the per-request status in `kubectl logs`. |
| O4 | Incident procedure and owner | UNVERIFIED | 0 | **Missing.** No runbook or on-call record. | No written first-response steps or escalation. | Write a runbook (detect → triage → rollback with E04 commands → communicate) and exercise it once with a timestamped record. |

**Observability: 0 / 8**

## Security: are access and data boundaries enforced, with risks owned?

| ID | Check | Status | Pts | Evidence | Finding | Next action / retest condition |
|---|---|---|---|---|---|---|
| S1 | Access boundaries | **FAIL** | 0 | E07 | With no credentials, `GET /` and even `DELETE /notes/1` return 200: the handler answers every method and path. There's no authentication and no NetworkPolicy. **Gate.** | Add authentication, return 404/405 for unknown routes and methods, and add a default-deny NetworkPolicy. A negative test must then return 401/403/404. |
| S2 | Secret handling | PARTIAL | 1 | E08, E02 | The history scan found only `${{ secrets.* }}` references in CI, and no `.env`, kubeconfig, key or dump is committed. **But** there's no runtime secret mechanism (no Kubernetes Secret or Secret Manager), and the scan was pattern-based, not a dedicated scanner. **Gate (not PASS).** | Define DB credentials through a Kubernetes Secret or Secret Manager, then run gitleaks or trufflehog on the full history and record 0 findings. |
| S3 | Audit findings | PARTIAL | 1 | E09 | There are 0 npm dependencies, so the dependency attack surface is nil. The **image CVE scan was not run** (`docker scout` needs a Docker ID login). | Run Trivy or Scout on the image digest, then triage every HIGH or CRITICAL finding with an owner. |
| S4 | Network, transport and data exposure | FAIL | 0 | E07, E10 | Plain HTTP only (the TLS handshake fails). The container runs as **root** (uid 0) with no securityContext, and the service-account token is auto-mounted. | Set `runAsNonRoot`, `readOnlyRootFilesystem` and `automountServiceAccountToken: false`, and terminate TLS at an Ingress. Then re-run E07/E10 and show a non-root uid and HTTPS 200. |

**Security: 2 / 8**

## Disaster recovery: can we restore useful data and service within the declared objectives?

| ID | Check | Status | Pts | Evidence | Finding | Next action / retest condition |
|---|---|---|---|---|---|---|
| D1 | Backup coverage | UNVERIFIED | 0 | E11, E06. **No backup artifact.** | No PV or PVC exists and no backup job is present. The notes data store that `/ready` expects isn't defined, so what needs backing up is itself undefined. | Define the data store, schedule backups, and record backup metadata (time, size, location, retention). |
| D2 | Restore and integrity | UNVERIFIED | 0 | **Missing.** | No restore has ever been run, so restore integrity is unproven. Pod self-healing (E03) is **not** a data restore. **Gate.** | Restore into an isolated namespace, check row counts and a sample note checksum against the source, and confirm the app reads the restored notes. |
| D3 | Timing and data loss against targets | UNVERIFIED | 0 | **Missing.** | There's no RTO/RPO (G1) and no timed restore, so recovery can't be compared to any objective. **Gate.** | After G1 sets RTO/RPO, time the D2 restore, record the last-recovered write, and compare both to the targets. |
| D4 | Recovery procedure | PARTIAL | 1 | E13, E04 | The README documents how to rebuild and redeploy the stateless service, and E04 shows rollback working. There's no procedure for restoring data. | Extend the runbook with data-restore steps and verify it by following it during the D2 drill. |

**Disaster recovery: 1 / 8**

## Cost: is the footprint justified and financially owned?

| ID | Check | Status | Pts | Evidence | Finding | Next action / retest condition |
|---|---|---|---|---|---|---|
| C1 | Comparable analysis | UNVERIFIED | 0 | **Missing.** No cost estimate is committed. | No same-basis estimate (currency, region, runtime, inventory) exists for a GKE footprint. | Price 3 pods at the E12 requests on GKE Autopilot with the Google Pricing Calculator, recording region, hours and currency. Label it an *estimate*. |
| C2 | Safe sizing and savings | PARTIAL | 1 | E12, E05 | Requests and limits are set (100m/64Mi → 250m/128Mi), and 3,000 requests ran without errors within them. Actual usage wasn't measured (no metrics API), so neither right-sizing nor savings is proven. | Measure CPU and memory under E05 with metrics-server, then adjust the requests with that justification. |
| C3 | Budget-response ownership | UNVERIFIED | 0 | **Missing.** | No budget, threshold or response plan exists. Alerts would not cap spend anyway. | Document a budget, its alert thresholds and the owner's response, and record that no production alert delivery has been implemented. |
| C4 | Inventory and cleanup | PASS | 2 | E11 | The full local inventory is captured: 3 pods, 1 Service, 2 ReplicaSets (one at 0 after the drill), no PV/PVC and no cloud resources. Cleanup is `kubectl delete namespace cloudnotes`. Valid for the **local scope only**. | For production, add labels and a GCP asset-inventory export. |

**Cost: 3 / 8**

## Totals

| Dimension | Score | Minimum 6/8 |
|---|---|---|
| Reliability | 5 / 8 | ✗ |
| Observability | 0 / 8 | ✗ |
| Security | 2 / 8 | ✗ |
| Disaster recovery | 1 / 8 | ✗ |
| Cost | 3 / 8 | ✗ |
| **Overall** | **11 / 40** | ✗ (needs ≥ 32) |

The gates, gaps and decision are in [03-readiness-verdict.md](03-readiness-verdict.md).
