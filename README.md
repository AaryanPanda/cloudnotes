# CloudNotes

A tiny Node.js notes app (`server.js` listens on port 3000; `/health` returns `ok`).

## Run on a local Kubernetes cluster (free)

```bash
# 1. Cluster up (Docker Desktop Kubernetes, minikube or kind)
kubectl get nodes                              # STATUS = Ready

# 2. Build the image the Deployment uses
docker build -t aaryanpanda/cloudnotes:latest .
# kind only:     kind load docker-image aaryanpanda/cloudnotes:latest
# minikube only: minikube image load aaryanpanda/cloudnotes:latest

# 3. Apply the manifests
kubectl apply -f k8s/
kubectl get pods                               # 2 pods, 1/1 Running
kubectl get svc cloudnotes                     # ClusterIP, port 80
kubectl get endpoints cloudnotes               # two pod IPs on :3000

# 4. Expose and verify
kubectl port-forward svc/cloudnotes 8080:80
curl http://localhost:8080/                    # HTTP 200, CloudNotes page
```

## On GKE

The same manifests run unchanged on GKE. Only the cluster (a managed GKE cluster) and the
access method (a `LoadBalancer` Service or an Ingress instead of port-forward) change.
