/**
 * AURA Smart Home — Hub Bridge & API Server
 * Runs on Intel N100 Mini PC or Raspberry Pi 5 (Home Assistant OS Add-on or standalone).
 *
 * Security model:
 * - Fail-closed authentication on all admin, sync, mapping, and device-control endpoints.
 * - Home Assistant credentials stay strictly server-side (never returned to browsers).
 * - Multi-home tenant isolation enforced server-side for REST and WebSocket subscriptions.
 * - Strict entity domain/action/parameter allowlist in HomeAssistantAdapter.
 * - Sliding-window rate limiting on login, invite acceptance, and device commands.
 * - First-frame WebSocket authentication (never accepts tokens in URL query strings).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  handleLiveSyncRequest,
  handleProjectsApiRequest,
  isAuthorizedAdmin,
  upsertLocalProject,
} from '../shared/projectsFileStore.mjs';
import { createHubStore } from './store/hubStore.js';
import {
  ValidationError,
  createHomeAssistantAdapter,
} from './adapters/homeAssistantAdapter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST_DIR = path.resolve(__dirname, '../dist');
const DEFAULT_SYNC_DIR = path.resolve(__dirname, '../shared/sync');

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

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

function readBodyJson(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new ValidationError('Request body too large', 413));
        req.destroy();
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new ValidationError('Invalid JSON request body', 400));
      }
    });
    req.on('error', reject);
  });
}

function extractBearerToken(req) {
  const auth = String(req.headers['authorization'] || '');
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return String(req.headers['x-session-token'] || '').trim();
}

function createRateLimiter({ windowMs, maxRequests }) {
  const buckets = new Map();
  return (key) => {
    const now = Date.now();
    const list = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= maxRequests) {
      buckets.set(key, list);
      return false;
    }
    list.push(now);
    buckets.set(key, list);
    return true;
  };
}

function getClientIp(req) {
  return (
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

export function createAuraServer(options = {}) {
  const dataDir = options.dataDir || process.env.DATA_DIR || DEFAULT_SYNC_DIR;
  const distDir = path.resolve(options.distDir || DEFAULT_DIST_DIR);
  const projectsDbPath = options.projectsDbPath || process.env.PROJECTS_DB || path.join(dataDir, 'projects-db.json');
  const hubStatePath = options.hubStatePath || process.env.HUB_STATE_PATH || path.join(dataDir, 'hub-state.json');
  const adminToken = String(options.adminToken ?? process.env.ADMIN_TOKEN ?? '').trim();
  const allowInsecureDev = Boolean(options.allowInsecureDev ?? (process.env.ALLOW_INSECURE_LOCAL_DEV === '1'));
  const hardwareProfile = String(options.hardwareProfile || process.env.HARDWARE_PROFILE || 'intel_n100_mini_pc').trim();
  const cloudUrl = String(options.cloudUrl ?? process.env.CLOUD_URL ?? '').replace(/\/+$/, '');
  const syncSlug = String(options.syncSlug ?? process.env.SYNC_SLUG ?? '').trim();
  const syncPin = String(options.syncPin ?? process.env.SYNC_PIN ?? '').trim();
  const startedAt = Date.now();

  // Automatically detect Home Assistant Add-on Supervisor environment
  const supervisorToken = String(process.env.SUPERVISOR_TOKEN || '').trim();
  const haBaseUrl = String(
    options.haBaseUrl ?? (process.env.HA_BASE_URL || (supervisorToken ? 'http://supervisor/core' : ''))
  ).trim();
  const haToken = String(options.haToken ?? (process.env.HA_TOKEN || supervisorToken)).trim();

  const store = createHubStore(hubStatePath);
  const haAdapter = options.haAdapter || createHomeAssistantAdapter({ baseUrl: haBaseUrl, token: haToken });

  const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 10 });

  const checkAdmin = (req) => isAuthorizedAdmin(req, adminToken, { allowInsecureDev });

  function resolveActor(req) {
    if (checkAdmin(req)) {
      return { isAdmin: true, userId: 'admin', role: 'admin', email: 'admin@local' };
    }
    const token = extractBearerToken(req);
    if (!token) return null;
    const found = store.getSessionByToken(token);
    if (!found) return null;
    return {
      isAdmin: found.user.role === 'admin' || found.user.role === 'installer',
      sessionToken: token,
      ...found.user,
    };
  }

  function requireAdminOrFailClosed(req, res) {
    if (!adminToken && !allowInsecureDev) {
      sendJson(res, 503, { error: 'Server misconfigured: ADMIN_TOKEN is required (fail-closed)' });
      return false;
    }
    if (!checkAdmin(req)) {
      sendJson(res, 401, { error: 'Unauthorized — invalid Admin Token' });
      return false;
    }
    return true;
  }

  function requireActor(req, res) {
    const actor = resolveActor(req);
    if (!actor) {
      sendJson(res, 401, { error: 'Authentication required' });
      return null;
    }
    return actor;
  }

  async function pullProjectFromCloud() {
    if (!cloudUrl || !syncSlug) {
      return { synced: false, reason: 'CLOUD_URL or SYNC_SLUG not configured' };
    }
    const headers = {};
    if (syncPin) headers['X-Home-Pin'] = syncPin;
    if (adminToken) headers['X-Admin-Token'] = adminToken;
    const res = await fetch(`${cloudUrl}/api/projects/${encodeURIComponent(syncSlug)}`, { headers });
    if (!res.ok) throw new Error(`Cloud returned HTTP ${res.status}`);
    const data = await res.json();
    if (data.requiresPin) throw new Error('Cloud requires SYNC_PIN to sync locked project');
    const saved = upsertLocalProject(projectsDbPath, { ...data, pin: syncPin || data.pin || '' });
    return { synced: true, slug: saved.slug, updatedAt: saved.updatedAt };
  }

  // Optional legacy MQTT bridge — strictly opt-in and never allows arbitrary raw topics.
  let mqttClient = null;
  if (options.enableLegacyMqtt || process.env.ENABLE_LEGACY_MQTT === '1') {
    import('mqtt')
      .then(({ default: mqtt }) => {
        const mqttUrl = process.env.MQTT_URL || 'mqtt://127.0.0.1:1883';
        mqttClient = mqtt.connect(mqttUrl, { reconnectPeriod: 5000 });
        mqttClient.on('connect', () => {
          console.log(`[MQTT] Legacy monitor connected to ${mqttUrl}`);
          mqttClient.subscribe('zigbee2mqtt/#');
        });
      })
      .catch(() => {
        console.warn('[MQTT] Legacy MQTT module unavailable');
      });
  }

  const server = http.createServer(async (req, res) => {
    try {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Admin-Token, X-Home-Pin, X-Session-Token, X-Include-Secrets'
      );
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const urlObj = new URL(req.url || '/', 'http://localhost');
      const safePath = urlObj.pathname;

      // 1. Existing project / backup / health API
      if (
        safePath === '/api/health' ||
        safePath === '/api/backup' ||
        safePath === '/api/projects' ||
        safePath.startsWith('/api/projects/')
      ) {
        await handleProjectsApiRequest({
          storePath: projectsDbPath,
          req,
          res,
          adminToken,
          allowInsecureDev,
        });
        return;
      }

      // 2. Protected local sync endpoints
      if (safePath === '/api/sync/cad') {
        if (!requireAdminOrFailClosed(req, res)) return;
        await handleLiveSyncRequest(path.join(dataDir, 'live-cad-project.json'), req, res);
        return;
      }

      if (safePath === '/api/sync/home') {
        if (!requireAdminOrFailClosed(req, res)) return;
        await handleLiveSyncRequest(path.join(dataDir, 'live-home-config.json'), req, res);
        return;
      }

      if (safePath === '/api/sync-from-cloud' && req.method === 'POST') {
        if (!requireAdminOrFailClosed(req, res)) return;
        try {
          const result = await pullProjectFromCloud();
          sendJson(res, 200, result);
        } catch (err) {
          sendJson(res, 502, { error: err instanceof Error ? err.message : 'Cloud sync failed' });
        }
        return;
      }

      // 3. Auth endpoints (Milestone 4)
      if (safePath === '/api/auth/login' && req.method === 'POST') {
        if (!loginLimiter(`login:${getClientIp(req)}`)) {
          sendJson(res, 429, { error: 'Too many login attempts. Please wait and try again.' });
          return;
        }
        const body = await readBodyJson(req);
        const loginIdentifier = String(body.username || body.email || '').trim();
        const user = store.verifyCredentials(loginIdentifier, body.password);
        if (!user) {
          store.recordAudit({
            actorRole: 'anonymous',
            action: 'auth.login',
            targetId: loginIdentifier.slice(0, 80),
            outcome: 'denied',
          });
          sendJson(res, 401, { error: 'Invalid username or password' });
          return;
        }
        const session = store.createSession(user.userId);
        const homes =
          user.role === 'admin' || user.role === 'installer'
            ? store.listAllHomes()
            : store.listHomesForUser(user.userId);
        store.recordAudit({
          actorUserId: user.userId,
          actorRole: user.role,
          action: 'auth.login',
          outcome: 'ok',
        });
        sendJson(res, 200, {
          token: session.token,
          expiresAt: session.expiresAt,
          user,
          homes,
        });
        return;
      }

      if (safePath === '/api/auth/logout' && req.method === 'POST') {
        const token = extractBearerToken(req);
        if (token) store.revokeSession(token);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (safePath === '/api/auth/me' && req.method === 'GET') {
        const actor = requireActor(req, res);
        if (!actor) return;
        const homes = actor.isAdmin
          ? store.listAllHomes()
          : store.listHomesForUser(actor.userId);
        sendJson(res, 200, {
          user: {
            userId: actor.userId,
            username: actor.username || actor.email,
            email: actor.email,
            role: actor.role,
            isAdmin: Boolean(actor.isAdmin),
          },
          homes,
        });
        return;
      }

      if (safePath === '/api/auth/change-credentials' && req.method === 'POST') {
        const actor = requireActor(req, res);
        if (!actor) return;
        const body = await readBodyJson(req);
        if (actor.isAdmin && actor.userId === 'admin') {
          sendJson(res, 400, { error: 'Update ADMIN_TOKEN in .env for installer admin account' });
          return;
        }
        try {
          const updatedUser = store.updateUserLogin({
            userId: actor.userId,
            currentPassword: body.currentPassword,
            newUsername: body.newUsername || '',
            newPassword: body.newPassword || '',
          });
          // Sync username / PIN on the user's linked project record(s) too
          const userHomes = store.listHomesForUser(actor.userId);
          for (const h of userHomes) {
            if (h.projectSlug) {
              const existingProj = await import('../shared/projectsFileStore.mjs').then((m) =>
                m.findProjectBySlugOrUsername(projectsDbPath, h.projectSlug)
              );
              if (existingProj) {
                upsertLocalProject(projectsDbPath, {
                  ...existingProj,
                  username: updatedUser.username || existingProj.username || '',
                  pin: body.newPassword ? String(body.newPassword).trim() : existingProj.pin,
                });
              }
            }
          }
          store.recordAudit({
            actorUserId: actor.userId,
            actorRole: actor.role,
            action: 'auth.change_credentials',
            outcome: 'ok',
          });
          sendJson(res, 200, { ok: true, user: updatedUser });
        } catch (err) {
          sendJson(res, 400, { error: err instanceof Error ? err.message : 'Failed to update login' });
        }
        return;
      }

      if (safePath === '/api/auth/accept-invite' && req.method === 'POST') {
        if (!loginLimiter(`invite:${getClientIp(req)}`)) {
          sendJson(res, 429, { error: 'Too many attempts. Try again later.' });
          return;
        }
        const body = await readBodyJson(req);
        if (!body.inviteToken || !body.password || String(body.password).length < 8) {
          sendJson(res, 400, { error: 'inviteToken and password (min 8 chars) are required' });
          return;
        }
        const accepted = store.acceptInvitation({
          inviteToken: body.inviteToken,
          password: body.password,
          displayName: body.displayName || '',
        });
        if (!accepted) {
          sendJson(res, 400, { error: 'Invitation is invalid or expired' });
          return;
        }
        store.recordAudit({
          homeId: accepted.homeId,
          actorUserId: accepted.user.userId,
          actorRole: accepted.user.role,
          action: 'invitation.accept',
          targetId: accepted.homeId,
          outcome: 'ok',
        });
        const session = store.createSession(accepted.user.userId);
        sendJson(res, 200, {
          ok: true,
          token: session.token,
          expiresAt: session.expiresAt,
          user: accepted.user,
          homeId: accepted.homeId,
        });
        return;
      }

      // 4. Admin / Installer management endpoints
      if (safePath === '/api/admin/homes') {
        if (!requireAdminOrFailClosed(req, res)) return;
        if (req.method === 'GET') {
          sendJson(res, 200, { homes: store.listAllHomes() });
          return;
        }
        if (req.method === 'POST') {
          const body = await readBodyJson(req);
          const home = store.createHome({
            homeId: body.homeId,
            displayName: body.displayName || body.homeName,
            customerId: body.customerId,
            projectSlug: body.projectSlug,
            hardwareType: body.hardwareType || hardwareProfile,
          });
          store.recordAudit({
            homeId: home.homeId,
            actorRole: 'admin',
            action: 'home.upsert',
            targetId: home.homeId,
            outcome: 'ok',
          });
          sendJson(res, 200, { ok: true, home });
          return;
        }
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }

      if (safePath === '/api/admin/users' && req.method === 'POST') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const body = await readBodyJson(req);
        try {
          const user = store.createUser({
            email: body.email || body.username,
            username: body.username || '',
            password: body.password,
            role: body.role || 'customer',
            displayName: body.displayName || '',
            homeId: body.homeId || '',
            membershipRole: body.membershipRole || 'owner',
          });
          store.recordAudit({
            homeId: body.homeId || null,
            actorRole: 'admin',
            action: 'user.create',
            targetId: user.userId,
            outcome: 'ok',
          });
          sendJson(res, 201, { ok: true, user });
        } catch (err) {
          sendJson(res, 400, { error: err instanceof Error ? err.message : 'Failed to create user' });
        }
        return;
      }

      const inviteMatch = safePath.match(/^\/api\/admin\/homes\/([^/]+)\/invitations$/);
      if (inviteMatch && req.method === 'POST') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const homeId = decodeURIComponent(inviteMatch[1]);
        const body = await readBodyJson(req);
        try {
          const invite = store.createInvitation({
            homeId,
            email: body.email,
            role: body.role || 'owner',
          });
          store.recordAudit({
            homeId,
            actorRole: 'admin',
            action: 'invitation.create',
            targetId: invite.inviteId,
            outcome: 'ok',
          });
          sendJson(res, 201, { ok: true, invite });
        } catch (err) {
          sendJson(res, 400, { error: err instanceof Error ? err.message : 'Failed to create invite' });
        }
        return;
      }

      const revokeMatch = safePath.match(/^\/api\/admin\/homes\/([^/]+)\/memberships\/([^/]+)$/);
      if (revokeMatch && req.method === 'DELETE') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const homeId = decodeURIComponent(revokeMatch[1]);
        const userId = decodeURIComponent(revokeMatch[2]);
        const result = store.revokeUserAccess(homeId, userId);
        store.recordAudit({
          homeId,
          actorRole: 'admin',
          action: 'membership.revoke',
          targetId: userId,
          outcome: 'ok',
          details: result,
        });
        sendJson(res, 200, { ok: true, ...result });
        return;
      }

      if (safePath === '/api/admin/audit' && req.method === 'GET') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const homeId = urlObj.searchParams.get('homeId') || null;
        const limit = Number(urlObj.searchParams.get('limit') || '100');
        sendJson(res, 200, { events: store.listAuditEvents({ homeId, limit }) });
        return;
      }

      // 5. Hub status & Home Assistant entity discovery (zero token exposure)
      if (safePath === '/api/hub/status' && req.method === 'GET') {
        const actor = requireActor(req, res);
        if (!actor) return;
        sendJson(res, 200, {
          adapter: 'home_assistant',
          configured: haAdapter.isConfigured(),
          haStatus: haAdapter.getConnectionStatus(),
          hardwareProfile,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        });
        return;
      }

      if (safePath === '/api/hub/entities' && req.method === 'GET') {
        if (!requireAdminOrFailClosed(req, res)) return;
        if (!haAdapter.isConfigured()) {
          sendJson(res, 503, { error: 'Home Assistant is not configured (set HA_BASE_URL and HA_TOKEN)' });
          return;
        }
        const entities = await haAdapter.getEntities('hub');
        sendJson(res, 200, { entities });
        return;
      }

      if (safePath === '/api/hub/zigbee/permit' && req.method === 'POST') {
        if (!requireAdminOrFailClosed(req, res)) return;
        if (!haAdapter.isConfigured()) {
          sendJson(res, 503, { error: 'Home Assistant is not configured (set HA_BASE_URL and HA_TOKEN)' });
          return;
        }
        const body = await readBodyJson(req).catch(() => ({}));
        const duration = Number(body.duration) || 120;
        const result = await haAdapter.startZigbeePermit(duration);
        sendJson(res, result.ok ? 200 : result.status || 502, result);
        return;
      }

      if (safePath === '/api/hub/entities/test' && req.method === 'POST') {
        if (!requireAdminOrFailClosed(req, res)) return;
        if (!haAdapter.isConfigured()) {
          sendJson(res, 503, { error: 'Home Assistant is not configured (set HA_BASE_URL and HA_TOKEN)' });
          return;
        }
        const body = await readBodyJson(req);
        const result = await haAdapter.testEntity(body.entityId, body.action || 'toggle');
        sendJson(res, result.ok ? 200 : result.status || 502, result);
        return;
      }

      // 6. Per-home devices, mappings & authorized device actions (Milestones 2, 3, 4)
      const homeDevicesMatch = safePath.match(/^\/api\/homes\/([^/]+)\/devices$/);
      if (homeDevicesMatch && req.method === 'GET') {
        const actor = requireActor(req, res);
        if (!actor) return;
        const homeId = decodeURIComponent(homeDevicesMatch[1]);
        if (!store.hasHomeAccess(actor, homeId)) {
          store.recordAudit({
            homeId,
            actorUserId: actor.userId,
            actorRole: actor.role,
            action: 'home.devices.read',
            targetId: homeId,
            outcome: 'denied',
          });
          sendJson(res, 403, { error: 'Forbidden — no access to this home' });
          return;
        }
        const mappings = store.getMappingsForHome(homeId);
        let entityMap = new Map();
        if (haAdapter.isConfigured() && mappings.some((m) => m.entityId)) {
          try {
            const entities = await haAdapter.getEntities(homeId);
            entityMap = new Map(entities.map((e) => [e.entityId, e]));
          } catch {
            // Keep mappings visible with unavailable state if HA is momentarily unreachable
          }
        }
        const devices = mappings.map((m) => {
          const live = m.entityId ? entityMap.get(m.entityId) : null;
          return {
            ...m,
            state: live?.state ?? 'unknown',
            on: live ? live.on : false,
            level: live?.level,
            available: live ? live.available : false,
            syncState:
              m.installationStatus !== 'installed'
                ? 'idle'
                : live && live.available
                ? 'confirmed'
                : 'unavailable',
          };
        });
        sendJson(res, 200, { homeId, devices });
        return;
      }

      const mappingsMatch = safePath.match(/^\/api\/homes\/([^/]+)\/mappings$/);
      if (mappingsMatch && req.method === 'PUT') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const homeId = decodeURIComponent(mappingsMatch[1]);
        const body = await readBodyJson(req);
        const items = Array.isArray(body.mappings) ? body.mappings : [];
        const saved = store.upsertMappingsForHome(homeId, items);
        store.recordAudit({
          homeId,
          actorRole: 'admin',
          action: 'mappings.upsert',
          targetId: homeId,
          outcome: 'ok',
          details: { count: saved.length },
        });
        sendJson(res, 200, { ok: true, homeId, mappings: saved });
        return;
      }

      const deleteMappingMatch = safePath.match(/^\/api\/homes\/([^/]+)\/mappings\/([^/]+)$/);
      if (deleteMappingMatch && req.method === 'DELETE') {
        if (!requireAdminOrFailClosed(req, res)) return;
        const homeId = decodeURIComponent(deleteMappingMatch[1]);
        const deviceId = decodeURIComponent(deleteMappingMatch[2]);
        const removed = store.deleteMapping(homeId, deviceId);
        store.recordAudit({
          homeId,
          actorRole: 'admin',
          action: 'mappings.delete',
          targetId: deviceId,
          outcome: removed ? 'ok' : 'error',
        });
        sendJson(res, removed ? 200 : 404, { ok: removed, deviceId });
        return;
      }

      const actionMatch = safePath.match(/^\/api\/homes\/([^/]+)\/devices\/([^/]+)\/action$/);
      if (actionMatch && req.method === 'POST') {
        const actor = requireActor(req, res);
        if (!actor) return;
        const homeId = decodeURIComponent(actionMatch[1]);
        const deviceId = decodeURIComponent(actionMatch[2]);

        if (!store.hasHomeAccess(actor, homeId)) {
          store.recordAudit({
            homeId,
            actorUserId: actor.userId,
            actorRole: actor.role,
            action: 'device.action',
            targetId: deviceId,
            outcome: 'denied',
          });
          sendJson(res, 403, { error: 'Forbidden — no access to this home' });
          return;
        }

        const mapping = store.getMappingByDeviceId(homeId, deviceId);
        if (!mapping) {
          sendJson(res, 404, { error: `Device "${deviceId}" is not mapped in home "${homeId}"` });
          return;
        }
        if (mapping.installationStatus !== 'installed') {
          sendJson(res, 409, {
            error: `Device "${mapping.displayName}" is marked as proposed (not yet installed)`,
          });
          return;
        }
        if (!mapping.entityId) {
          sendJson(res, 409, {
            error: `Device "${mapping.displayName}" has no Home Assistant entity mapped`,
          });
          return;
        }

        const body = await readBodyJson(req);
        const result = await haAdapter.callAction(
          homeId,
          mapping.entityId,
          body.action,
          body.parameters || {}
        );

        store.recordAudit({
          homeId,
          actorUserId: actor.userId,
          actorRole: actor.role,
          action: `device.${String(body.action || 'unknown')}`,
          targetId: deviceId,
          outcome: result.ok ? 'ok' : 'error',
          details: { entityId: mapping.entityId, confirmed: Boolean(result.confirmed) },
        });

        if (!result.ok) {
          sendJson(res, result.status || 502, {
            ok: false,
            deviceId,
            entityId: mapping.entityId,
            confirmed: false,
            error: result.error || 'Command failed',
          });
          return;
        }

        if (result.state) {
          broadcastToHome(homeId, {
            type: 'device_state',
            homeId,
            deviceId,
            entityId: mapping.entityId,
            state: result.state.state,
            on: result.state.on,
            level: result.state.level,
            available: result.state.available,
            updatedAt: result.state.updatedAt,
          });
        }

        sendJson(res, 200, {
          ok: true,
          deviceId,
          entityId: mapping.entityId,
          confirmed: result.confirmed,
          state: result.state,
        });
        return;
      }

      // 7. Serve unified dist/ safely (with path.sep boundary check)
      const relPath = safePath === '/' ? 'index.html' : safePath.replace(/^\/+/, '');
      let candidate = path.resolve(distDir, relPath);
      if (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        candidate = path.join(candidate, 'index.html');
      }

      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const ext = path.extname(candidate);
        const stat = fs.statSync(candidate);
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Content-Length': stat.size,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(candidate).pipe(res);
        return;
      }

      const fallback = safePath.startsWith('/cad')
        ? path.join(distDir, 'cad', 'index.html')
        : safePath.startsWith('/studio')
        ? path.join(distDir, 'studio', 'index.html')
        : path.join(distDir, 'index.html');

      if (fs.existsSync(fallback)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(fallback).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Run npm run build:pages first');
      }
    } catch (err) {
      if (err instanceof ValidationError) {
        sendJson(res, err.status || 400, { error: err.message });
        return;
      }
      sendJson(res, 500, { error: 'Internal server error' });
    }
  });

  // Hardened WebSocket server — first-frame auth only, per-home isolation
  const wss = new WebSocketServer({ server, path: '/ws' });
  // Prevent forwarded http.Server bind errors (e.g. EADDRINUSE) from crashing as unhandled 'error' events on wss.
  wss.on('error', () => {});

  function broadcastToHome(homeId, payload) {
    const msg = JSON.stringify(payload);
    wss.clients.forEach((client) => {
      if (client.readyState === 1 && client._auraAuthed && client._auraHomeId === homeId) {
        client.send(msg);
      }
    });
  }

  wss.on('connection', (ws) => {
    ws._auraAuthed = false;
    ws._auraHomeId = null;

    // Require authentication frame within 5 seconds
    const authTimer = setTimeout(() => {
      if (!ws._auraAuthed) {
        try {
          ws.close(4001, 'Unauthorized');
        } catch {
          // ignore
        }
      }
    }, 5000);

    ws.on('message', (raw) => {
      let data;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (data.type === 'auth') {
        const token = String(data.token || '').trim();
        const homeId = String(data.homeId || '').trim();
        let actor = null;
        if (adminToken && token && isAuthorizedAdmin({ headers: { 'x-admin-token': token } }, adminToken)) {
          actor = { isAdmin: true, userId: 'admin', role: 'admin' };
        } else if (token) {
          const found = store.getSessionByToken(token);
          if (found) {
            actor = {
              isAdmin: found.user.role === 'admin' || found.user.role === 'installer',
              ...found.user,
            };
          }
        }
        if (!actor) {
          ws.send(JSON.stringify({ type: 'auth_result', ok: false, error: 'Unauthorized' }));
          ws.close(4001, 'Unauthorized');
          return;
        }
        if (!homeId || !store.hasHomeAccess(actor, homeId)) {
          ws.send(JSON.stringify({ type: 'auth_result', ok: false, error: 'Forbidden home scope' }));
          ws.close(4003, 'Forbidden');
          return;
        }
        clearTimeout(authTimer);
        ws._auraAuthed = true;
        ws._auraHomeId = homeId;
        ws._auraActor = actor;
        ws.send(
          JSON.stringify({
            type: 'auth_result',
            ok: true,
            homeId,
            haStatus: haAdapter.getConnectionStatus(),
          })
        );
      }
    });

    ws.on('close', () => clearTimeout(authTimer));
  });

  // Subscribe to live Home Assistant state_changed events and push ONLY to matching homeId subscribers
  const unsubscribeHa = haAdapter.subscribeToStates(
    'hub',
    (update) => {
      const matched = store.findMappingsByEntityId(update.entityId);
      for (const mapping of matched) {
        broadcastToHome(mapping.homeId, {
          type: 'device_state',
          homeId: mapping.homeId,
          deviceId: mapping.deviceId,
          entityId: update.entityId,
          state: update.state,
          on: update.on,
          level: update.level,
          available: update.available,
          updatedAt: update.updatedAt,
        });
      }
    },
    (status) => {
      const msg = JSON.stringify({ type: 'hub_status', haStatus: status });
      wss.clients.forEach((client) => {
        if (client.readyState === 1 && client._auraAuthed) {
          client.send(msg);
        }
      });
    }
  );

  let syncInterval = null;
  function startCloudSyncLoop() {
    if (!cloudUrl || !syncSlug) return;
    pullProjectFromCloud().catch((err) => {
      console.warn(`[CLOUD SYNC] Offline fallback active (${err.message})`);
    });
    syncInterval = setInterval(() => {
      pullProjectFromCloud().catch(() => {});
    }, 5 * 60 * 1000);
  }

  function close() {
    return new Promise((resolve) => {
      if (syncInterval) clearInterval(syncInterval);
      unsubscribeHa();
      const finish = () => {
        wss.clients.forEach((c) => {
          try {
            c.terminate();
          } catch {
            // ignore
          }
        });
        wss.close(() => {
          server.close(() => resolve());
        });
      };
      if (mqttClient) {
        mqttClient.end(true, finish);
      } else {
        finish();
      }
    });
  }

  return { server, wss, store, haAdapter, startCloudSyncLoop, close };
}

// Zero-dependency .env loader (runs only when server/index.js is executed directly)
function loadDotEnv(envPath) {
  try {
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore malformed .env
  }
}

// Only bind & listen when executed directly (`node server/index.js`)
const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  loadDotEnv(path.resolve(__dirname, '../.env'));
  const port = Number(process.env.PORT || 3000);
  const instance = createAuraServer();
  instance.server.listen(port, () => {
    console.log(`[AURA SERVER] http://0.0.0.0:${port} (Customer: / | Studio: /cad/ | WS: /ws)`);
    console.log(`[AURA HA] Adapter configured: ${instance.haAdapter.isConfigured()}`);
    if (!process.env.ADMIN_TOKEN && process.env.ALLOW_INSECURE_LOCAL_DEV !== '1') {
      console.warn('[SECURITY] ADMIN_TOKEN is not set — admin, sync & mapping APIs are fail-closed (503).');
    }
    instance.startCloudSyncLoop();
  });

  const handleShutdown = () => {
    instance.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', handleShutdown);
  process.on('SIGINT', handleShutdown);
}
