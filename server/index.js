/**
 * AURA Smart Home — Local Backup Server & Orange Pi Zero 3W Edge Hub
 * 1) Serves the unified built UI (`/` 3D Customer App + `/cad/` 2D CAD Studio) completely offline.
 * 2) Implements `/api/projects`, `/api/backup`, and `/api/health` matching Cloudflare D1.
 * 3) Bridges WebSocket clients (`/ws`) to local Mosquitto & Zigbee2MQTT with optional HUB_TOKEN auth.
 * 4) Optional CLOUD_URL + SYNC_SLUG pulls latest project updates from your Cloudflare website to local disk.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mqtt from 'mqtt';
import { WebSocketServer } from 'ws';
import {
  handleLiveSyncRequest,
  handleProjectsApiRequest,
  upsertLocalProject,
} from '../shared/projectsFileStore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const SHARED_SYNC_DIR = path.resolve(__dirname, '../shared/sync');
const PROJECTS_DB_PATH =
  process.env.PROJECTS_DB || path.join(SHARED_SYNC_DIR, 'projects-db.json');
const PORT = Number(process.env.PORT || 3000);
const MQTT_URL = process.env.MQTT_URL || 'mqtt://127.0.0.1:1883';
const HUB_TOKEN = (process.env.HUB_TOKEN || '').trim();
const ADMIN_TOKEN = (process.env.ADMIN_TOKEN || '').trim();
const CLOUD_URL = (process.env.CLOUD_URL || '').replace(/\/+$/, '');
const SYNC_SLUG = (process.env.SYNC_SLUG || '').trim();
const SYNC_PIN = (process.env.SYNC_PIN || '').trim();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.apk': 'application/vnd.android.package-archive',
};

async function pullProjectFromCloud(cloudUrl = CLOUD_URL, slug = SYNC_SLUG, pin = SYNC_PIN) {
  if (!cloudUrl || !slug) return { synced: false, reason: 'CLOUD_URL or SYNC_SLUG not configured' };
  const headers = {};
  if (pin) headers['X-Home-Pin'] = pin;
  if (ADMIN_TOKEN) headers['X-Admin-Token'] = ADMIN_TOKEN;
  const res = await fetch(`${cloudUrl}/api/projects/${encodeURIComponent(slug)}`, { headers });
  if (!res.ok) throw new Error(`Cloud returned HTTP ${res.status}`);
  const data = await res.json();
  if (data.requiresPin) throw new Error('Cloud requires SYNC_PIN to sync locked project');
  const saved = upsertLocalProject(PROJECTS_DB_PATH, { ...data, pin: pin || data.pin || '' });
  console.log(`[CLOUD SYNC] Cached "${saved.slug}" locally at ${PROJECTS_DB_PATH}`);
  return { synced: true, slug: saved.slug, updatedAt: saved.updatedAt };
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const safePath = urlObj.pathname;

  // Handle local cloud-compatible REST endpoints (/api/projects, /api/backup, /api/health)
  if (
    safePath === '/api/health' ||
    safePath === '/api/backup' ||
    safePath === '/api/projects' ||
    safePath.startsWith('/api/projects/')
  ) {
    await handleProjectsApiRequest({
      storePath: PROJECTS_DB_PATH,
      req,
      res,
      adminToken: ADMIN_TOKEN,
    });
    return;
  }

  if (safePath === '/api/sync/cad') {
    await handleLiveSyncRequest(path.join(SHARED_SYNC_DIR, 'live-cad-project.json'), req, res);
    return;
  }

  if (safePath === '/api/sync/home') {
    await handleLiveSyncRequest(path.join(SHARED_SYNC_DIR, 'live-home-config.json'), req, res);
    return;
  }

  if (safePath === '/api/sync-from-cloud' && req.method === 'POST') {
    try {
      const result = await pullProjectFromCloud();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Cloud sync failed' }));
    }
    return;
  }

  // Serve unified dist/ (including /cad/ sub-app and SPA fallbacks)
  const relPath = safePath === '/' ? 'index.html' : safePath.replace(/^\/+/, '');
  let candidate = path.resolve(DIST_DIR, relPath);
  if (!candidate.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, 'index.html');
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    const ext = path.extname(candidate);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(candidate).pipe(res);
    return;
  }

  const fallback = safePath.startsWith('/cad')
    ? path.join(DIST_DIR, 'cad', 'index.html')
    : path.join(DIST_DIR, 'index.html');

  if (fs.existsSync(fallback)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(fallback).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Run npm run build:pages first');
  }
});

const wss = new WebSocketServer({ server, path: '/ws' });
const mqttClient = mqtt.connect(MQTT_URL, { reconnectPeriod: 4000 });
let mqttConnected = false;

const broadcast = (data) => {
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1 && client._auraAuthed) {
      client.send(msg);
    }
  });
};

mqttClient.on('connect', () => {
  mqttConnected = true;
  console.log(`[MQTT] Connected to ${MQTT_URL}`);
  mqttClient.subscribe('zigbee2mqtt/#');
});

mqttClient.on('error', () => {
  if (mqttConnected) {
    console.warn('[MQTT] Connection lost — retrying in background');
  }
  mqttConnected = false;
});

mqttClient.on('message', (topic, message) => {
  if (topic.startsWith('zigbee2mqtt/bridge')) return;
  try {
    const payload = JSON.parse(message.toString());
    broadcast({ type: 'state_update', topic, payload });
  } catch {
    // ignore non-JSON payloads
  }
});

wss.on('connection', (ws, req) => {
  const reqUrl = new URL(req.url || '/ws', 'http://localhost');
  const queryToken = (reqUrl.searchParams.get('token') || '').trim();
  ws._auraAuthed = !HUB_TOKEN || queryToken === HUB_TOKEN;
  console.log(`[WS] Client connected (auth=${ws._auraAuthed ? 'ok' : 'pending'})`);

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString());
      if (data.type === 'auth') {
        ws._auraAuthed = !HUB_TOKEN || String(data.token || '').trim() === HUB_TOKEN;
        ws.send(JSON.stringify({ type: 'auth_result', ok: ws._auraAuthed }));
        if (!ws._auraAuthed) ws.close(4001, 'Unauthorized');
        return;
      }
      if (!ws._auraAuthed) return;
      if (data.type === 'set_device' && data.topic && data.payload && mqttConnected) {
        mqttClient.publish(data.topic, JSON.stringify(data.payload));
      }
    } catch (err) {
      console.error('[WS] Invalid command', err);
    }
  });
});

server.listen(PORT, () => {
  console.log(`[AURA SERVER] http://0.0.0.0:${PORT} (Customer: / | Studio: /cad/ | WS: /ws)`);
  console.log(`[AURA DB] Local store: ${PROJECTS_DB_PATH}`);
  if (CLOUD_URL && SYNC_SLUG) {
    pullProjectFromCloud().catch((err) => {
      console.warn(`[CLOUD SYNC] Offline fallback active (${err.message})`);
    });
    setInterval(() => {
      pullProjectFromCloud().catch(() => {});
    }, 5 * 60 * 1000);
  }
});

export function shutdownServer() {
  return new Promise((resolve) => {
    mqttClient.end(true, () => {
      wss.close(() => {
        server.close(() => resolve());
      });
    });
  });
}
