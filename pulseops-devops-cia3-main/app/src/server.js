const express = require('express');
const os = require('os');
const path = require('path');
const client = require('prom-client');

function createApp() {
  const app = express();
  app.use(express.json());

  // Prometheus registry (isolated per app instance for clean testing)
  const register = new client.Registry();
  register.setDefaultLabels({
    service: 'pulseops-app',
    pod: os.hostname(),
  });
  client.collectDefaultMetrics({ register });

  const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests handled',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });

  const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2],
    registers: [register],
  });

  const tasksActiveGauge = new client.Gauge({
    name: 'pulseops_tasks_active',
    help: 'Current number of tasks in the store',
    registers: [register],
  });

  const tasksCreatedCounter = new client.Counter({
    name: 'pulseops_tasks_created_total',
    help: 'Total number of tasks created',
    registers: [register],
  });

  // Seed initial DevOps tasks
  const tasks = [
    { id: 1, title: 'Configure GitHub Actions CI/CD Pipeline', status: 'done', env: 'production' },
    { id: 2, title: 'Deploy Replicated Microservice to Kubernetes', status: 'done', env: 'production' },
    { id: 3, title: 'Enable Prometheus Scraping & Grafana Dashboards', status: 'in-progress', env: 'monitoring' },
  ];
  let nextId = 4;
  tasksActiveGauge.set(tasks.length);

  // Request instrumentation middleware
  app.use((req, res, next) => {
    if (req.path === '/metrics') {
      return next();
    }
    const end = httpRequestDuration.startTimer();
    res.on('finish', () => {
      const route = req.route ? req.baseUrl + req.route.path : req.path;
      const labels = {
        method: req.method,
        route,
        status_code: String(res.statusCode),
      };
      httpRequestsTotal.inc(labels);
      end(labels);
    });
    next();
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/healthz', (req, res) => {
    res.status(200).json({
      status: 'ok',
      pod: os.hostname(),
      uptimeSeconds: Math.floor(process.uptime()),
      version: process.env.APP_VERSION || '1.0.0',
      environment: process.env.APP_ENV || 'development',
    });
  });

  app.get('/readyz', (req, res) => {
    res.status(200).json({ ready: true, pod: os.hostname() });
  });

  app.get('/metrics', async (req, res) => {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (err) {
      res.status(500).end(err.message);
    }
  });

  app.get('/api/info', (req, res) => {
    res.json({
      service: 'PulseOps Task & Telemetry Service',
      version: process.env.APP_VERSION || '1.0.0',
      environment: process.env.APP_ENV || 'development',
      pod: os.hostname(),
      platform: `${os.type()} ${os.arch()}`,
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMB: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(2)),
    });
  });

  app.get('/api/tasks', (req, res) => {
    res.json({ tasks, count: tasks.length });
  });

  app.post('/api/tasks', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const env = typeof req.body?.env === 'string' && req.body.env.trim() ? req.body.env.trim() : 'production';
    if (!title) {
      return res.status(400).json({ error: 'Task title is required' });
    }
    const task = { id: nextId++, title, status: 'pending', env };
    tasks.push(task);
    tasksActiveGauge.set(tasks.length);
    tasksCreatedCounter.inc();
    res.status(201).json(task);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const id = Number(req.params.id);
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    const allowedStatuses = ['pending', 'in-progress', 'done'];
    if (req.body?.status && allowedStatuses.includes(req.body.status)) {
      task.status = req.body.status;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      task.title = req.body.title.trim();
    }
    res.json(task);
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const id = Number(req.params.id);
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Task not found' });
    }
    const [removed] = tasks.splice(index, 1);
    tasksActiveGauge.set(tasks.length);
    res.json({ deleted: removed });
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`PulseOps server listening on port ${port} (pod: ${os.hostname()})`);
  });

  const shutdown = () => {
    console.log('Shutting down gracefully...');
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createApp };
