# PulseOps — End-to-End DevOps Mini Project

An end-to-end cloud-native DevOps pipeline integrating **CI/CD (GitHub Actions)**, **Containerization (Docker)**, **Orchestration (Kubernetes)**, and **Observability (Prometheus & Grafana)**.

## Architecture

```
Developer Push (GitHub)
   └──► GitHub Actions CI/CD (.github/workflows/ci-cd.yml)
          ├── 1. Lint & Unit/Integration Tests (node --test)
          ├── 2. Docker Build & Push to GHCR (ghcr.io/<owner>/pulseops-app)
          └── 3. Kubernetes Manifest Validation (kubeconform) & Rollout
                 │
                 ▼
        Kubernetes Cluster (3-Node Docker Desktop)
          ├── Namespace: devops-project
          │     ├── Deployment: pulseops-app (3 replicas, RollingUpdate, probes)
          │     ├── ConfigMap: pulseops-config
          │     ├── Service: pulseops-service (NodePort :30080)
          │     └── HPA: pulseops-hpa (2–5 replicas @ 75% CPU)
          └── Namespace: monitoring
                ├── Prometheus (RBAC pod discovery + service scrape, NodePort :30090)
                └── Grafana (Provisioned datasource & dashboard, NodePort :30300)
```

## Project Structure

- `app/` — Node.js Express microservice (`PulseOps`) with `/healthz`, `/readyz`, `/metrics`, `/api/tasks`, and web dashboard UI
- `k8s/` — Kubernetes manifests (`namespace.yaml`, `configmap.yaml`, `deployment.yaml`, `service.yaml`, `hpa.yaml`)
- `monitoring/` — Prometheus RBAC/config/deployment (`prometheus.yaml`) and Grafana provisioned datasource & dashboard (`grafana.yaml`)
- `.github/workflows/ci-cd.yml` — Automated CI/CD pipeline

## Quick Start

```powershell
# 1. Run tests locally
npm --prefix app install
npm --prefix app run lint
npm --prefix app test

# 2. Build container image
docker build -t pulseops-app:1.0.0 ./app

# 3. Deploy to Kubernetes
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
kubectl apply -f monitoring/

# 4. Verify rollout
kubectl rollout status deployment/pulseops-app -n devops-project
kubectl get all -n devops-project
kubectl get all -n monitoring
```

## Endpoints

- **PulseOps App UI**: `http://localhost:30080`
- **Prometheus UI**: `http://localhost:30090`
- **Grafana Dashboard**: `http://localhost:30300` (anonymous viewer enabled / `admin`:`admin`)
