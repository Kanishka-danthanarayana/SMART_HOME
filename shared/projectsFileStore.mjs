import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function sanitizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function sanitizeUsername(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 48);
}

export function nextCustomerUsername(storePath) {
  const db = readDb(storePath);
  const used = new Set(
    Object.values(db)
      .map((r) => sanitizeUsername(r?.username || ''))
      .filter(Boolean)
  );
  let i = 1;
  while (used.has(`customer${i}`)) i++;
  return `customer${i}`;
}

export function findProjectBySlugOrUsername(storePath, rawIdentifier) {
  const db = readDb(storePath);
  const slug = sanitizeSlug(rawIdentifier);
  if (slug && db[slug]) return db[slug];
  const uname = sanitizeUsername(rawIdentifier);
  if (!uname) return null;
  return Object.values(db).find((r) => sanitizeUsername(r?.username || '') === uname) || null;
}

function readDb(storePath) {
  try {
    if (!fs.existsSync(storePath)) return {};
    const raw = fs.readFileSync(storePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDb(storePath, db) {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${storePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, storePath);
}

function constantTimeEqual(a, b) {
  const da = crypto.createHash('sha256').update(String(a || '')).digest();
  const db = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(da, db);
}

// Sliding-window failed PIN rate limiter (5 failures per IP+slug per 15 min)
const pinAttempts = new Map();
const PIN_WINDOW_MS = 15 * 60 * 1000;
const PIN_MAX_FAILS = 5;

function getClientKey(req, slug) {
  const ip =
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  return `${ip}::${slug}`;
}

function isPinRateLimited(key) {
  const now = Date.now();
  const entry = pinAttempts.get(key);
  if (!entry) return false;
  const recent = entry.filter((t) => now - t < PIN_WINDOW_MS);
  if (recent.length === 0) {
    pinAttempts.delete(key);
    return false;
  }
  pinAttempts.set(key, recent);
  return recent.length >= PIN_MAX_FAILS;
}

function recordPinFailure(key) {
  const now = Date.now();
  const recent = (pinAttempts.get(key) || []).filter((t) => now - t < PIN_WINDOW_MS);
  recent.push(now);
  pinAttempts.set(key, recent);
}

function clearPinFailures(key) {
  pinAttempts.delete(key);
}

const VALID_STAGES = ['survey', 'cad', 'mapping', 'quote', 'install', 'deploy', 'handover'];

function computeProjectStats(row) {
  const cad = row?.cadProject || {};
  const bp = row?.aiBlueprint || {};
  const lines = Array.isArray(cad.lines) ? cad.lines : [];
  const wallCount =
    lines.length > 0
      ? lines.filter((l) => l.kind === 'wall').length
      : Array.isArray(bp.walls)
      ? bp.walls.length
      : 0;
  const devices = Array.isArray(cad.devices)
    ? cad.devices
    : Array.isArray(bp.smartDevices)
    ? bp.smartDevices
    : [];
  const deviceCount = devices.length;
  const installedDeviceCount = devices.filter((d) => d?.installationStatus === 'installed').length;
  const layers = Array.isArray(cad.layers)
    ? cad.layers
    : Array.isArray(bp.layers)
    ? bp.layers
    : [];
  const floorCount = layers.filter((l) => l.kind === 'floor').length;
  const defaultStage = wallCount > 0 || deviceCount > 0 ? 'cad' : 'survey';
  const stage = VALID_STAGES.includes(row?.stage) ? row.stage : defaultStage;
  return { wallCount, deviceCount, installedDeviceCount, floorCount, stage };
}

export function summarizeProjectRow(row) {
  const stats = computeProjectStats(row);
  return {
    slug: row.slug,
    username: sanitizeUsername(row.username || ''),
    customerName: row.customerName || '',
    homeName: row.homeName || row.slug,
    phone: row.phone || '',
    phone2: row.phone2 || '',
    address: row.address || '',
    notes: row.notes || '',
    hardwareProfile: row.hardwareProfile || 'intel_micro_pc',
    stage: stats.stage,
    wallCount: stats.wallCount,
    deviceCount: stats.deviceCount,
    installedDeviceCount: stats.installedDeviceCount,
    floorCount: stats.floorCount,
    localHubUrl: row.localHubUrl || '',
    remoteHubUrl: row.remoteHubUrl || '',
    hasPin: Boolean(row.pin),
    hasHubSecret: Boolean(row.hubToken),
    updatedAt: row.updatedAt || 0,
  };
}

export function readLocalProjects(storePath) {
  const db = readDb(storePath);
  return Object.values(db)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map(summarizeProjectRow);
}

export function getLocalProject(storePath, rawSlug) {
  const slug = sanitizeSlug(rawSlug);
  if (!slug) return null;
  const db = readDb(storePath);
  const row = db[slug];
  if (!row) return null;
  return {
    ...summarizeProjectRow(row),
    cadProject: row.cadProject || {},
    aiBlueprint: row.aiBlueprint || {},
    homeConfig: row.homeConfig || {},
    quoteConfig: row.quoteConfig || null,
  };
}

export function deleteLocalProject(storePath, rawSlug) {
  const slug = sanitizeSlug(rawSlug);
  if (!slug) return false;
  const db = readDb(storePath);
  if (!db[slug]) return false;
  delete db[slug];
  writeDb(storePath, db);
  return true;
}

export function upsertLocalProject(storePath, item) {
  const slug = sanitizeSlug(item.slug || item.homeName || item.customerName || '');
  if (!slug) throw new Error('Project slug is required');
  const db = readDb(storePath);
  const existing = db[slug];
  const updatedAt = Number(item.updatedAt) || Date.now();
  const incomingToken = String(item.hubToken || '').trim();
  const cadProject = item.cadProject !== undefined ? item.cadProject || {} : existing?.cadProject || {};
  const aiBlueprint = item.aiBlueprint !== undefined ? item.aiBlueprint || {} : existing?.aiBlueprint || {};
  const homeConfig = item.homeConfig !== undefined ? item.homeConfig || {} : existing?.homeConfig || {};
  const quoteConfig = item.quoteConfig !== undefined ? item.quoteConfig : existing?.quoteConfig || null;
  const rawStage = String(item.stage ?? existing?.stage ?? '').trim();
  const provisional = { cadProject, aiBlueprint, stage: rawStage };
  const stats = computeProjectStats(provisional);

  const incomingUsername =
    item.username !== undefined ? sanitizeUsername(item.username) : sanitizeUsername(existing?.username || '');

  db[slug] = {
    slug,
    username: incomingUsername,
    customerName: String(item.customerName ?? existing?.customerName ?? '').trim(),
    homeName: String(item.homeName ?? existing?.homeName ?? slug).trim(),
    phone: String(item.phone ?? existing?.phone ?? '').trim(),
    phone2: String(item.phone2 ?? existing?.phone2 ?? '').trim(),
    address: String(item.address ?? existing?.address ?? '').trim(),
    notes: String(item.notes ?? existing?.notes ?? '').trim(),
    hardwareProfile: String(item.hardwareProfile ?? existing?.hardwareProfile ?? 'intel_micro_pc').trim(),
    stage: stats.stage,
    localHubUrl: String(item.localHubUrl ?? existing?.localHubUrl ?? '').trim(),
    remoteHubUrl: String(item.remoteHubUrl ?? existing?.remoteHubUrl ?? '').trim(),
    hubToken: incomingToken || String(existing?.hubToken || '').trim(),
    pin: String(item.pin ?? existing?.pin ?? '').trim(),
    cadProject,
    aiBlueprint,
    homeConfig,
    quoteConfig,
    updatedAt,
  };
  writeDb(storePath, db);
  return db[slug];
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(data));
}

function readBodyJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    const maxBytes = 10 * 1024 * 1024;
    req.on('data', (c) => {
      bytes += c.length;
      if (bytes > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(Buffer.from(c));
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

/**
 * Fail-closed admin check unless caller explicitly passes allowInsecureDev: true.
 */
export function isAuthorizedAdmin(req, adminToken, { allowInsecureDev = false } = {}) {
  const expected = String(adminToken || '').trim();
  if (!expected) return Boolean(allowInsecureDev);
  const auth = String(req.headers['authorization'] || '');
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const hdr = String(req.headers['x-admin-token'] || '').trim();
  if (bearer && constantTimeEqual(bearer, expected)) return true;
  if (hdr && constantTimeEqual(hdr, expected)) return true;
  return false;
}

function checkAdminGate(req, res, adminToken, allowInsecureDev) {
  const expected = String(adminToken || '').trim();
  if (!expected && !allowInsecureDev) {
    sendJson(res, 503, { error: 'Server misconfigured: ADMIN_TOKEN is required (fail-closed)' });
    return false;
  }
  if (!isAuthorizedAdmin(req, adminToken, { allowInsecureDev })) {
    sendJson(res, 401, { error: 'Unauthorized — invalid Admin Token' });
    return false;
  }
  return true;
}

/**
 * Shared local /api/projects, /api/backup, and /api/health handler matching Cloudflare Pages Functions.
 * Returns true if the request path matched and was handled, false otherwise.
 */
export async function handleProjectsApiRequest({
  storePath,
  req,
  res,
  adminToken = '',
  allowInsecureDev = false,
}) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;

  if (pathname === '/api/health') {
    sendJson(res, 200, { ok: true, mode: 'local' });
    return true;
  }

  if (pathname === '/api/backup') {
    if (!checkAdminGate(req, res, adminToken, allowInsecureDev)) return true;
    if (req.method === 'GET') {
      const includeSecrets = req.headers['x-include-secrets'] === '1';
      const db = readDb(storePath);
      const projects = Object.values(db)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .map((row) => ({
          slug: row.slug,
          username: sanitizeUsername(row.username || ''),
          customerName: row.customerName || '',
          homeName: row.homeName || row.slug,
          localHubUrl: row.localHubUrl || '',
          remoteHubUrl: row.remoteHubUrl || '',
          ...(includeSecrets
            ? { hubToken: row.hubToken || '', pin: row.pin || '' }
            : { hasHubSecret: Boolean(row.hubToken), hasPin: Boolean(row.pin) }),
          cadProject: row.cadProject || {},
          aiBlueprint: row.aiBlueprint || {},
          homeConfig: row.homeConfig || {},
          updatedAt: row.updatedAt || 0,
        }));
      sendJson(res, 200, {
        schema: 'aura-projects-backup-v1',
        exportedAt: Date.now(),
        secretsIncluded: includeSecrets,
        projects,
      });
      return true;
    }
    if (req.method === 'POST') {
      try {
        const body = await readBodyJson(req);
        const list = Array.isArray(body?.projects) ? body.projects : [];
        let restored = 0;
        for (const item of list) {
          if (sanitizeSlug(item.slug || item.homeName || '')) {
            upsertLocalProject(storePath, item);
            restored++;
          }
        }
        sendJson(res, 200, { ok: true, restored });
      } catch {
        sendJson(res, 400, { error: 'Invalid backup JSON' });
      }
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (pathname === '/api/projects' || pathname === '/api/projects/') {
    if (!checkAdminGate(req, res, adminToken, allowInsecureDev)) return true;
    if (req.method === 'GET') {
      const projects = readLocalProjects(storePath);
      sendJson(res, 200, { projects });
      return true;
    }
    if (req.method === 'POST') {
      try {
        const body = await readBodyJson(req);
        const saved = upsertLocalProject(storePath, body);
        sendJson(res, 200, { ok: true, slug: saved.slug, updatedAt: saved.updatedAt });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid project JSON' });
      }
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (pathname === '/api/projects/change-credentials' && req.method === 'POST') {
    try {
      const body = await readBodyJson(req);
      const identifier = String(body.identifier || body.slug || body.username || '').trim();
      const currentPassword = String(body.currentPassword ?? body.pin ?? '').trim();
      const newUsername = sanitizeUsername(body.newUsername ?? '');
      const newPassword = String(body.newPassword ?? '').trim();

      if (!identifier) {
        sendJson(res, 400, { error: 'Project or username is required' });
        return true;
      }
      const db = readDb(storePath);
      const slugMatch = sanitizeSlug(identifier);
      const unameMatch = sanitizeUsername(identifier);
      const row =
        (slugMatch && db[slugMatch]) ||
        Object.values(db).find((r) => sanitizeUsername(r?.username || '') === unameMatch) ||
        null;
      if (!row) {
        sendJson(res, 404, { error: 'Customer project not found' });
        return true;
      }
      const storedPin = String(row.pin || '').trim();
      const effectivePin = storedPin || '0000';
      if (!constantTimeEqual(currentPassword, effectivePin)) {
        sendJson(res, 401, { error: 'Current password is incorrect' });
        return true;
      }
      if (newUsername && newUsername.length < 3) {
        sendJson(res, 400, { error: 'New username must be at least 3 characters' });
        return true;
      }
      if (newUsername) {
        const collision = Object.values(db).find(
          (r) => r.slug !== row.slug && sanitizeUsername(r?.username || '') === newUsername
        );
        if (collision) {
          sendJson(res, 409, { error: `Username "${newUsername}" is already taken` });
          return true;
        }
        row.username = newUsername;
      }
      if (newPassword) {
        if (newPassword.length < 4) {
          sendJson(res, 400, { error: 'New password must be at least 4 characters' });
          return true;
        }
        row.pin = newPassword;
      }
      row.updatedAt = Date.now();
      writeDb(storePath, db);
      sendJson(res, 200, {
        ok: true,
        slug: row.slug,
        username: row.username || '',
        hasPin: Boolean(row.pin),
      });
    } catch {
      sendJson(res, 400, { error: 'Invalid request body' });
    }
    return true;
  }

  if (pathname.startsWith('/api/projects/')) {
    const rawSlug = decodeURIComponent(pathname.slice('/api/projects/'.length));
    const slug = sanitizeSlug(rawSlug);
    const uname = sanitizeUsername(rawSlug);
    if (!slug && !uname) {
      sendJson(res, 400, { error: 'Invalid project slug or username' });
      return true;
    }
    const db = readDb(storePath);

    if (req.method === 'GET') {
      const row =
        (slug && db[slug]) ||
        (uname && Object.values(db).find((r) => sanitizeUsername(r?.username || '') === uname)) ||
        null;
      if (!row) {
        sendJson(res, 404, { error: `Project "${rawSlug}" not found` });
        return true;
      }
      const adminMode =
        urlObj.searchParams.get('admin') === '1' &&
        isAuthorizedAdmin(req, adminToken, { allowInsecureDev });

      // Accept customer PIN strictly via header (never via URL query string).
      const providedPin = String(req.headers['x-home-pin'] || '').trim();
      const attemptKey = getClientKey(req, slug);

      if (!adminMode && row.pin) {
        if (isPinRateLimited(attemptKey)) {
          sendJson(res, 429, { error: 'Too many failed PIN attempts. Try again later.' });
          return true;
        }
        if (!providedPin) {
          sendJson(res, 200, {
            requiresPin: true,
            slug: row.slug,
            homeName: row.homeName,
            customerName: row.customerName,
          });
          return true;
        }
        if (!constantTimeEqual(providedPin, row.pin)) {
          recordPinFailure(attemptKey);
          sendJson(res, 200, {
            requiresPin: true,
            slug: row.slug,
            homeName: row.homeName,
            customerName: row.customerName,
          });
          return true;
        }
        clearPinFailures(attemptKey);
      }

      const safeHomeConfig = { ...(row.homeConfig || {}) };
      delete safeHomeConfig.hubToken;
      delete safeHomeConfig.pin;

      const payload = {
        slug: row.slug,
        username: sanitizeUsername(row.username || ''),
        customerName: row.customerName,
        homeName: row.homeName,
        localHubUrl: row.localHubUrl,
        remoteHubUrl: row.remoteHubUrl,
        hasHubConfigured: Boolean(row.localHubUrl || row.remoteHubUrl),
        hasPin: Boolean(row.pin),
        updatedAt: row.updatedAt,
        aiBlueprint: row.aiBlueprint,
        homeConfig: safeHomeConfig,
      };
      if (adminMode) {
        payload.pin = row.pin;
        payload.hasHubSecret = Boolean(row.hubToken);
        payload.cadProject = row.cadProject;
      }
      sendJson(res, 200, payload);
      return true;
    }

    if (req.method === 'PATCH') {
      if (!checkAdminGate(req, res, adminToken, allowInsecureDev)) return true;
      const row =
        (slug && db[slug]) ||
        (uname && Object.values(db).find((r) => sanitizeUsername(r?.username || '') === uname)) ||
        null;
      if (!row) {
        sendJson(res, 404, { error: `Project "${rawSlug}" not found` });
        return true;
      }
      try {
        const body = await readBodyJson(req);
        const updates = Array.isArray(body.deviceUpdates) ? body.deviceUpdates : [];
        const byId = new Map();
        updates.forEach((u) => {
          const id = String(u?.deviceId || u?.id || '').trim();
          if (id) byId.set(id, u);
        });

        const patchDev = (d, isCad) => {
          const key = String(d?.deviceId || d?.id || '').trim();
          const u = byId.get(key);
          if (!u) return d;
          const next = { ...d };
          if (u.name !== undefined) next.name = String(u.name);
          if (u.room !== undefined) next.room = String(u.room);
          if (u.entityId !== undefined) next.entityId = String(u.entityId).trim();
          if (u.installationStatus !== undefined) {
            next.installationStatus = u.installationStatus === 'installed' ? 'installed' : 'proposed';
          }
          if (!isCad) next.integration = 'home_assistant';
          if (u.position && Number.isFinite(Number(u.position.x)) && Number.isFinite(Number(u.position.z))) {
            if (isCad) {
              next.x = Number(u.position.x);
              next.y = Number(u.position.z);
            } else {
              next.position = { ...(d.position || {}), x: Number(u.position.x), z: Number(u.position.z) };
            }
          }
          return next;
        };

        if (Array.isArray(row.homeConfig?.devices)) {
          row.homeConfig.devices = row.homeConfig.devices.map((d) => patchDev(d, false));
        }
        if (Array.isArray(row.aiBlueprint?.smartDevices)) {
          row.aiBlueprint.smartDevices = row.aiBlueprint.smartDevices.map((d) => patchDev(d, true));
        }
        if (Array.isArray(row.cadProject?.devices)) {
          row.cadProject.devices = row.cadProject.devices.map((d) => patchDev(d, true));
        }
        if (body.localHubUrl !== undefined) row.localHubUrl = String(body.localHubUrl).trim();
        if (body.remoteHubUrl !== undefined) row.remoteHubUrl = String(body.remoteHubUrl).trim();
        row.updatedAt = Date.now();
        writeDb(storePath, db);
        sendJson(res, 200, { ok: true, slug: row.slug, updatedAt: row.updatedAt, updatedCount: byId.size });
      } catch {
        sendJson(res, 400, { error: 'Invalid PATCH payload' });
      }
      return true;
    }

    if (req.method === 'DELETE') {
      if (!checkAdminGate(req, res, adminToken, allowInsecureDev)) return true;
      delete db[slug];
      writeDb(storePath, db);
      sendJson(res, 200, { ok: true, slug });
      return true;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  return false;
}

/**
 * Shared live JSON sync handler (/api/sync/cad and /api/sync/home) used by both
 * Vite dev servers and the standalone local server so designs seamlessly persist across ports.
 */
export async function handleLiveSyncRequest(filePath, req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(filePath)) {
      res.statusCode = 200;
      res.end(JSON.stringify({ empty: true, updatedAt: 0 }));
      return;
    }
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const since = Number(urlObj.searchParams.get('since') || '0');
      if (since > 0 && parsed.updatedAt <= since) {
        res.statusCode = 200;
        res.end(JSON.stringify({ unchanged: true, updatedAt: parsed.updatedAt }));
        return;
      }
      res.statusCode = 200;
      res.end(raw);
    } catch {
      res.statusCode = 200;
      res.end(JSON.stringify({ empty: true, updatedAt: 0 }));
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const parsed = await readBodyJson(req);
      const payload = {
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        data: parsed.data ?? parsed,
      };
      const tmpPath = `${filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf-8');
      fs.renameSync(tmpPath, filePath);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, updatedAt: payload.updatedAt }));
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Invalid sync JSON payload' }));
    }
    return;
  }

  res.statusCode = 405;
  res.end(JSON.stringify({ error: 'Method not allowed' }));
}
