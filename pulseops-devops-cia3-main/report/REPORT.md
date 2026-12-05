# CIA-3 DevOps Mini Project Report

**Project:** PulseOps — End-to-End CI/CD, Kubernetes & Observability Pipeline  
**Repository:** https://github.com/samarsubhash/pulseops-devops-cia3  
**Date:** December 4, 2026

---

## 1. Objective & Architecture

Design and implement an end-to-end cloud-native DevOps workflow integrating automated CI/CD, containerization, multi-node Kubernetes orchestration, and real-time Prometheus + Grafana monitoring.

```
GitHub Push (main)
  └──► GitHub Actions (.github/workflows/ci-cd.yml)
         ├── 1. Lint & Unit Tests (node --check, node --test)
         ├── 2. Docker Build & Push (ghcr.io/samarsubhash/pulseops-app)
         └── 3. Manifest Validation (kubeconform) & K8s Rollout
                │
                ▼
       Kubernetes Cluster (3 Nodes: control-plane + 2 workers)
         ├── Namespace: devops-project
         │     ├── Deployment: pulseops-app (3 replicas, RollingUpdate)
         │     ├── ConfigMap: pulseops-config
         │     ├── Service: pulseops-service (NodePort :30080)
         │     └── HPA: pulseops-hpa (2–5 replicas @ 75% CPU)
         └── Namespace: monitoring
               ├── Prometheus v2.55.1 (RBAC pod discovery, NodePort :30090)
               └── Grafana 11.3.0 (Provisioned dashboard, NodePort :30300)
```

---

## 2. Implementation Summary

| Component | Technology / Spec | Purpose |
| :--- | :--- | :--- |
| **Microservice** | Node.js 22, Express, `prom-client` | REST Task API (`/api/tasks`), UI (`/`), probes (`/healthz`, `/readyz`), and Prometheus metrics (`/metrics`). |
| **Testing** | Built-in `node:test` (`app/test/server.test.js`) | Automated API, validation, and metrics endpoint checks (5/5 passing). |
| **Container** | `node:22-alpine` (`app/Dockerfile`) | Lightweight non-root container (`node` user) with Docker `HEALTHCHECK`. |
| **CI/CD** | GitHub Actions (`.github/workflows/ci-cd.yml`) | Runs lint + unit tests, builds & pushes container images to GHCR, and strictly validates K8s manifests via `kubeconform`. |
| **Kubernetes** | Docker Desktop 3-Node Cluster (v1.36.1) | Deploys 3 replicas with `RollingUpdate` (`maxSurge: 1`, `maxUnavailable: 0`), liveness/readiness probes, resource limits, and HPA. |
| **Monitoring** | Prometheus v2.55.1 + Grafana 11.3.0 | RBAC-enabled Kubernetes pod auto-discovery (`5s` scrape interval) feeding an 8-panel Grafana dashboard. |

---

## 3. Verification & Screenshots

### 3.1 CI/CD Pipeline (GitHub Actions)
All three pipeline stages (`Lint & Unit Tests` in 10s, `Build & Push Container Image` in 27s, `Validate Manifests & Deploy` in 14s) completed with status **Success** on run `#47278088003`:

![GitHub Actions CI/CD Pipeline](screenshots/04-github-actions-cicd.png)

### 3.2 Kubernetes Cluster & Application Deployment
Cluster nodes (`desktop-control-plane`, `desktop-worker`, `desktop-worker2`) and deployed resources across `devops-project` and `monitoring` namespaces:

```text
NAME                    STATUS   ROLES           AGE   VERSION
desktop-control-plane   Ready    control-plane   25m   v1.36.1
desktop-worker          Ready    <none>          24m   v1.36.1
desktop-worker2         Ready    <none>          24m   v1.36.1

NAMESPACE        NAME                               READY   STATUS    RESTARTS   NODE
devops-project   pod/pulseops-app-6fcc5d784f-kzz44  1/1     Running   0          desktop-worker2
devops-project   pod/pulseops-app-6fcc5d784f-nbjms  1/1     Running   1          desktop-worker
devops-project   pod/pulseops-app-6fcc5d784f-pqd2k  1/1     Running   0          desktop-worker2
monitoring       pod/prometheus-664c75b7f5-545gz    1/1     Running   0          desktop-worker2
monitoring       pod/grafana-5659d7699-f7qlk        1/1     Running   0          desktop-worker
```

Live `PulseOps` application interface served by Kubernetes pod `pulseops-app-6fcc5d784f-kzz44`:

![PulseOps Web UI](screenshots/01-pulseops-app-ui.png)

### 3.3 Monitoring: Prometheus Service Discovery & Grafana Dashboard
Prometheus discovers all 3 `pulseops-app` pods dynamically via Kubernetes pod annotations (`prometheus.io/scrape: "true"`) and reports **5/5 active targets UP**:

![Prometheus Targets](screenshots/02-prometheus-targets.png)

Grafana renders real-time pod count (`3`), total HTTP requests (`1092`), active tasks (`4`), RSS memory (`61.8 MB`), per-pod request rates, P95 latency, CPU usage, and memory trends:

![Grafana Dashboard](screenshots/03-grafana-dashboard.png)

---

## 4. Conclusion

The end-to-end DevOps pipeline successfully automates code verification, container image publishing to GHCR, schema validation, zero-downtime Kubernetes deployment across worker nodes, and live telemetry collection via Prometheus and Grafana.
