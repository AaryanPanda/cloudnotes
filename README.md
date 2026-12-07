# CloudNotes

A tiny Node.js notes app. `server.js` listens on port 3000, and `/health` returns `ok`.

## Deploy on a free local Kubernetes cluster

```bash
kubectl get nodes                                # cluster is Ready (Docker Desktop / minikube / kind)
docker build -t aaryanpanda/cloudnotes:latest .  # image used by the Deployment

kubectl apply -f k8s/                            # namespace, Deployment, Service
kubectl -n cloudnotes get pods                   # 3 pods, 1/1 Running
kubectl -n cloudnotes get svc cloudnotes         # NodePort 80:30080
kubectl -n cloudnotes get endpoints cloudnotes   # 3 pod IPs on :3000

curl -i http://localhost:30080/                  # HTTP 200 via NodePort
kubectl -n cloudnotes port-forward svc/cloudnotes 8080:80   # or via port-forward
```

| File | Purpose |
|---|---|
| `k8s/00-namespace.yaml` | `cloudnotes` namespace (sorted first so `apply -f k8s/` creates it before the rest) |
| `k8s/deployment.yaml` | 3 replicas, rolling updates with `maxUnavailable: 0`, port `http` = 3000, requests/limits, `/health` probes |
| `k8s/service.yaml` | NodePort Service, selector `app: cloudnotes` = pod label, 80 → `http`, nodePort 30080 |

## On GKE

The same manifests run unchanged on a managed GKE cluster. Only the cluster and the access method change: a `LoadBalancer` Service or an Ingress replaces the NodePort or port-forward.
