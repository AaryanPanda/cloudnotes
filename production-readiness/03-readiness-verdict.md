# CloudNotes Readiness Verdict

## Recommendation: **NO-GO**

This decision covers the declared scope only: a local/simulated release of `0b7f42b` on Docker Desktop Kubernetes. CloudNotes is **not** ready for that release, and even less for real production on GKE.

## Scores

| Dimension | Row scores | Total | Minimum 6/8 |
|---|---|---|---|
| Reliability | R1 1 · R2 2 · R3 1 · R4 1 | **5 / 8** | ✗ |
| Observability | O1 0 · O2 0 · O3 0 · O4 0 | **0 / 8** | ✗ |
| Security | S1 0 · S2 1 · S3 1 · S4 0 | **2 / 8** | ✗ |
| Disaster recovery | D1 0 · D2 0 · D3 0 · D4 1 | **1 / 8** | ✗ |
| Cost | C1 0 · C2 1 · C3 0 · C4 2 | **3 / 8** | ✗ |
| **Overall** | | **11 / 40** | ✗ (needs ≥ 32) |

## Gates (all must PASS)

| Gate | Status | Result |
|---|---|---|
| R2 Failure / recovery | PASS | ✓ 256/256 requests served during a pod kill (E03) |
| O2 Tested alert and response | UNVERIFIED | ✗ no alert exists |
| S1 Access boundaries | FAIL | ✗ unauthenticated `DELETE` returns 200 and there's no NetworkPolicy (E07) |
| S2 Secret handling | PARTIAL | ✗ no runtime secret store; the scan was pattern-only |
| D2 Restore and integrity | UNVERIFIED | ✗ no restore has ever been run |
| D3 Timing against RTO/RPO | UNVERIFIED | ✗ no targets and no timing |

**Policy result:** every condition fails. 5 of 6 gates fail, all 5 dimensions are below 6/8, the total is 11/40 (below 32), critical gaps are open, and the SLO/RTO/RPO targets are missing. Any one of these alone would force NO-GO.

## Why, in evidence terms

The service is resilient to the failures we could actually test locally. Killing a pod (E03) and shipping a broken image (E04) caused **0 failed requests out of 792**, and 3,000 load-test requests all succeeded (E05). What's missing is everything *around* that: nobody would be alerted to an outage, logs can't explain one, anyone can call any endpoint, the container runs as root over plain HTTP, and there's no data store, backup or restore to recover from. A strong reliability result can't average away an untested restore or an open access boundary.

## Gap register, ranked by severity

Owner for every gap: **Aaryan Panda**, the repository owner and only maintainer. The target dates are the owner's proposed commitments; no stakeholder has agreed to them.

| # | Gap | Severity | Promise affected | Target date | Closure / retest condition |
|---|---|---|---|---|---|
| G1 | No SLO, RTO or RPO defined (R1, D3) | **Critical** (planning) | Every promise: without a target, GO can't be defended | 2026-12-14 | A written SLO (for example 99.5% availability, p95 < 300 ms) and RTO/RPO are committed and referenced by the R1 and D3 rows |
| G2 | Access boundary open (S1) | **Critical** | Access and data protection: any client can call any method or path | 2026-12-21 | Unauthenticated `DELETE`/`POST` return 401/403, unknown routes return 404, a default-deny NetworkPolicy is applied, and an E07 re-run shows these codes |
| G3 | No restore proof or data store defined (D1, D2) | **Critical** | Recoverability: notes can't be shown to survive a data loss | 2026-12-28 | Data store defined and backed up, an isolated restore completes, the restored row count and sample checksum match the source, and the app reads the restored notes |
| G4 | No alerting or incident response (O2, O4) | **Critical** | Incident response: an outage would go unnoticed | 2026-12-21 | An alert fires during a scale-to-0 drill, the notification is received, the owner acknowledges it within 15 min, and the runbook steps are logged |
| G5 | Recovery timing unmeasured (D3) | **Critical** | Recoverability against the RTO/RPO in G1 | 2026-12-28 | The D2 restore is timed and its recovery point recorded, and both are within the G1 targets |
| G6 | Logs and dashboards can't explain incidents (O1, O3) | High | Incident response | 2026-12-21 | Request/error logs and a golden-signal dashboard are captured during an E05 re-run |
| G7 | Transport and runtime hardening (S4) | High | Data protection in transit, container breakout risk | 2026-12-21 | HTTPS 200 via Ingress/TLS, `id` shows a non-root uid, SA token not mounted (E07/E10 re-run) |
| G8 | Runtime secrets and full secret scan (S2) | High | Credential protection | 2026-12-21 | DB credentials come from a Kubernetes Secret or Secret Manager, and gitleaks reports 0 findings on the full history |
| G9 | Image CVE scan missing (S3) | Medium | Supply-chain risk | 2026-12-14 | A Trivy/Scout report for the image digest is committed, and every HIGH/CRITICAL finding is triaged |
| G10 | Mutable `:latest` deploy tag (R3) | Medium | Predictable rollback | 2026-12-14 | Manifests pin `:<git-sha>`, and an E04 re-run shows the rollback lands on the expected digest |
| G11 | Unprovisioned DB dependency and no capacity metrics (R4, C2) | Medium | Availability under real load; right-sizing | 2026-12-28 | `/ready` returns 200 with the DB present, and `kubectl top` usage is recorded under load |
| G12 | No cost estimate or budget plan (C1, C3) | Medium | Financial ownership | 2026-12-21 | A same-basis GKE estimate (labelled as an estimate) and a budget-response plan are committed |

**Risk acceptance:** no risk is accepted. G1–G5 are critical or block a gate, so they can't be accepted. For G9–G12, the mitigation until closure is that the release stays local-only, so no cost or supply-chain exposure reaches users. This mitigation is reviewed on 2026-12-28 and is void if the scope widens.

## What GO would need

All 6 gates PASS, every dimension at least 6/8, a total of at least 32/40, and G1–G5 closed with fresh drills on the new reviewed commit. Even then, a local GO would **not** certify production. It would still leave multi-zone failover, managed-database restore, real alert delivery, IAM and billing on GKE unverified.

## Post-review changes

None. The assessment branch adds only `production-readiness/`, and no application or manifest file changed after `0b7f42b`. During the review, the E04 drill temporarily changed the live Deployment's image and then rolled it back. The cluster ended on the reviewed image (E04, E11).
