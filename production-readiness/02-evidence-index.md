# CloudNotes Evidence Index

Paths are relative to the repository root. All captured outputs were sanitized: they contain no tokens, kubeconfigs, `.env` files or personal data. "Local env" below always means Docker Desktop Kubernetes v1.36.1 (kubeadm, single node) running the locally built image `aaryanpanda/cloudnotes:latest` (`sha256:5f3da52b…`) from commit `0b7f42b`.

A configuration file proves that a control is *defined*. Only an executed drill proves that it *worked*. Each entry says which of the two it is.

| ID | Path / URL | Description | Captured (UTC) | Environment | Source revision | Expected result | Observed result | Limits | Supports |
|---|---|---|---|---|---|---|---|---|---|
| E01 | `production-readiness/evidence/E01-unit-tests.txt` | `npm test` output | 2026-12-07 10:14 | Local Node v22.22.1 | `0b7f42b` | All tests pass | 2/2 pass: `/health` returns 200 `ok`, `/` serves the page | Only 2 tests, with no negative or auth tests | R3 |
| E02 | `production-readiness/evidence/E02-ci-results.txt` · [checks](https://github.com/AaryanPanda/cloudnotes/commit/0b7f42b/checks) | GitHub Actions results for the reviewed commit | 2026-12-07 10:15 (runs finished 09:48–09:49) | GitHub-hosted runners | `0b7f42b` | `test` and `build-and-push` succeed | Both `success` | CI deploys nothing and has no security-scan step. The pushed image isn't the one the manifest pins (`:latest`). | R3, S2 |
| E03 | `production-readiness/evidence/E03-failover-drill.txt` | Pod force-deleted under steady traffic (1 request every 100 ms for 30 s) | 2026-12-07 10:12:27–10:12:57 | Local env | `0b7f42b` | 0 failed requests and the pod is replaced | 256/256 × 200, 0 failures, p95 13.8 ms, max 412 ms. Replacement pod Running after about 27 s. | Single node: doesn't prove node, zone or region failure, or any data recovery | R1, R2 |
| E04 | `production-readiness/evidence/E04-rollout-rollback-drill.txt` | Bad image tag rolled out under traffic, then `rollout undo` | 2026-12-07 10:13:11–10:14:11 | Local env | `0b7f42b` | The bad release takes no traffic, rollback restores it, 0 failures | The new pod sat in `ImagePullBackOff` while the 3 old pods kept serving. Rollback succeeded with 536/536 × 200 and 0 failures. | Image tag is mutable `:latest`. `rollout undo` leaves the `last-applied` annotation stale (warning shown). | R1, R3, D4 |
| E05 | `production-readiness/evidence/E05-load-test.txt` | 3,000 requests at concurrency 30 through the NodePort | 2026-12-07 10:14:48 | Local env, client on the same laptop | `0b7f42b` | 0 errors; latency recorded | 3,000 × 200, p50 17.6 ms, p95 100.5 ms, p99 182.9 ms. `kubectl top` reported *Metrics API not available*. | Synthetic GET `/` only (a static page, no DB). Client and cluster share a host. No resource-usage data. | R1, R4, C2 |
| E06 | `production-readiness/evidence/E06-logs-and-ready.txt` | Pod logs and the `/ready` dependency check | 2026-12-07 10:14 | Local env | `0b7f42b` | Request and error logs present; `/ready` returns 200 | Logs contain only `CloudNotes listening on 3000`. `/ready` returns **503 `db unreachable`**. | Probes use `/health`, so pods are Ready even though the DB dependency is down | R4, O3, D1 |
| E07 | `production-readiness/evidence/E07-access-boundary.txt` | Unauthenticated requests, NetworkPolicy, runtime uid, securityContext, SA token | 2026-12-07 10:14 | Local env | `0b7f42b` | Unauthorized calls rejected; non-root; restricted network | `GET /` → 200, `DELETE /notes/1` → 200. No NetworkPolicy. `uid=0(root)`. Empty securityContext; SA token auto-mounted. | `DELETE` returning 200 reflects a catch-all handler, not real deletion (no notes API exists) | S1, S4 |
| E08 | `production-readiness/evidence/E08-secret-scan.txt` | Pattern scan of all 17 commits plus a tracked-file check | 2026-12-07 10:14 | Local git clone | all refs | No literal secrets; no `.env`, kubeconfig, keys or dumps | Only `${{ secrets.DOCKERHUB_* }}` references in CI. No sensitive files tracked. | Regex scan, not a dedicated scanner. No runtime secret store exists to review. | S2 |
| E09 | `production-readiness/evidence/E09-dependency-image-audit.txt` | Dependency list, image metadata, image scan attempt | 2026-12-07 10:14 | Local Docker | `0b7f42b` image | 0 vulnerable dependencies; image scanned | `dependencies: {}`. Image user empty (root). **Scout scan not run** (needs a Docker ID login). | Base-image CVEs unknown | S3, S4 |
| E10 | `production-readiness/evidence/E10-transport-exposure.txt` | Service type, HTTPS attempt, Ingress | 2026-12-07 10:14 | Local env | `0b7f42b` | TLS-terminated entry point | NodePort HTTP only. HTTPS handshake fails (curl exit 35). No Ingress. | Local NodePort is bound to localhost only on Docker Desktop | S4 |
| E11 | `production-readiness/evidence/E11-inventory.txt` | `kubectl get all`, PV/PVC, resources, cleanup command | 2026-12-07 10:14 | Local env | `0b7f42b` | Complete inventory and a cleanup path | 3 pods, 1 Service, 1 Deployment, 2 ReplicaSets. 0 PV/PVC. Requests 100m/64Mi, limits 250m/128Mi. Cleanup is `kubectl delete namespace cloudnotes`. | Local inventory only. No cloud asset inventory or billing data. | C2, C4, D1 |
| E12 | `k8s/deployment.yaml`, `k8s/service.yaml` at `0b7f42b` | Committed manifests (**configuration**, not a drill) | committed 2026-12-07 | n/a | `0b7f42b` | Probes, rolling-update controls, requests/limits, selector matches labels | Defined: `maxUnavailable: 0`, `/health` probes, requests/limits, `app: cloudnotes` selector | Proves the controls are defined. E03 and E04 are what prove they work. | R3, C2 |
| E13 | `README.md` at `0b7f42b` | Documented build, deploy and verify procedure | committed 2026-12-07 | n/a | `0b7f42b` | A repeatable redeploy procedure | Steps: build → apply → get pods/svc/endpoints → curl | Stateless redeploy only. No data-restore steps. Not timed. | D4 |
| — | *none* | **Missing evidence** | — | — | — | — | No dashboard, alert record, runbook, backup, restore drill, RTO/RPO, cost estimate or budget plan exists in any CloudNotes repo | Recorded as UNVERIFIED with a plan | O1, O2, O4, D1, D2, D3, C1, C3 |

## Check → evidence map

| Check | Evidence | Check | Evidence |
|---|---|---|---|
| R1 | E03, E04, E05 | D1 | E11, E06 + missing backup |
| R2 | E03 | D2 | **missing** |
| R3 | E04, E02, E01, E12 | D3 | **missing** |
| R4 | E05, E06 | D4 | E13, E04 |
| O1 | **missing** | C1 | **missing** |
| O2 | **missing** | C2 | E12, E05, E11 |
| O3 | E06 | C3 | **missing** |
| O4 | **missing** | C4 | E11 |
| S1 | E07 | | |
| S2 | E08, E02 | | |
| S3 | E09 | | |
| S4 | E07, E09, E10 | | |

## Freshness

All evidence was captured on the reviewed commit `0b7f42b` on 2026-12-07. The assessment branch changes only `production-readiness/`, so nothing needs revalidating. Any later change to `app.js`, `server.js`, the `Dockerfile` or `k8s/` invalidates E01–E07 and E09–E12, and those drills must be re-run.

Evidence from earlier course modules (the M1/M2 deployment in `cloudnotes-v1` and the M2 Terraform blueprint in `cloudnotes-v1` PR #2) was **not reused**. It covers a different app (a Python build with a committed SQLite file) and a `null_resource` blueprint that creates no real resources, so it doesn't apply to this revision.
