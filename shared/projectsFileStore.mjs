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
  fs.writeFileSync(storePath, JSON.stringify(db, null, 2), 'utf-8');
}

export function upsertLocalProject(storePath, item) {
  const slug = sanitizeSlug(item.slug || item.homeName || item.customerName || '');
  if (!slug) throw new Error('Project slug is required');
  const db = readDb(storePath);
  const updatedAt = Number(item.updatedAt) || Date.now();
  db[slug] = {
    slug,
    customerName: String(item.customerName || '').trim(),
    homeName: String(item.homeName || slug).trim(),
    localHubUrl: String(item.localHubUrl || '').trim(),
    remoteHubUrl: String(item.remoteHubUrl || '').trim(),
    hubToken: String(item.hubToken || '').trim(),
    pin: String(item.pin || '').trim(),
    cadProject: item.cadProject || {},
    aiBlueprint: item.aiBlueprint || {},
    homeConfig: item.homeConfig || {},
    updatedAt,
  };
  writeDb(storePath, db);
  return db[slug];
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readBodyJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(Buffer.from(c)));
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

function isAuthorizedAdmin(req, adminToken) {
  const expected = String(adminToken || '').trim();
  if (!expected) return true;
  const auth = String(req.headers['authorization'] || '');
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const hdr = String(req.headers['x-admin-token'] || '').trim();
  return bearer === expected || hdr === expected;
}

/**
 * Shared local /api/projects, /api/backup, and /api/health handler matching Cloudflare Pages Functions.
 * Returns true if the request path matched and was handled, false otherwise.
 */
export async function handleProjectsApiRequest({ storePath, req, res, adminToken = '' }) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;

  if (pathname === '/api/health') {
    const db = readDb(storePath);
    sendJson(res, 200, { ok: true, mode: 'local', projectCount: Object.keys(db).length });
    return true;
  }

  if (pathname === '/api/backup') {
    if (!isAuthorizedAdmin(req, adminToken)) {
      sendJson(res, 401, { error: 'Unauthorized — invalid Admin Token' });
      return true;
    }
    if (req.method === 'GET') {
      const db = readDb(storePath);
      const projects = Object.values(db).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      sendJson(res, 200, {
        schema: 'aura-projects-backup-v1',
        exportedAt: Date.now(),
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
    if (!isAuthorizedAdmin(req, adminToken)) {
      sendJson(res, 401, { error: 'Unauthorized — invalid Admin Token' });
      return true;
    }
    if (req.method === 'GET') {
      const db = readDb(storePath);
      const projects = Object.values(db)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .map((r) => ({
          slug: r.slug,
          customerName: r.customerName || '',
          homeName: r.homeName || r.slug,
          localHubUrl: r.localHubUrl || '',
          remoteHubUrl: r.remoteHubUrl || '',
          hasPin: Boolean(r.pin),
          updatedAt: r.updatedAt || 0,
        }));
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

  if (pathname.startsWith('/api/projects/')) {
    const rawSlug = decodeURIComponent(pathname.slice('/api/projects/'.length));
    const slug = sanitizeSlug(rawSlug);
    if (!slug) {
      sendJson(res, 400, { error: 'Invalid project slug' });
      return true;
    }
    const db = readDb(storePath);

    if (req.method === 'GET') {
      const row = db[slug];
      if (!row) {
        sendJson(res, 404, { error: `Project "${slug}" not found` });
        return true;
      }
      const adminMode =
        urlObj.searchParams.get('admin') === '1' && isAuthorizedAdmin(req, adminToken);
      const providedPin = String(
        req.headers['x-home-pin'] || urlObj.searchParams.get('pin') || ''
      ).trim();

      if (!adminMode && row.pin && providedPin !== row.pin) {
        sendJson(res, 200, {
          requiresPin: true,
          slug: row.slug,
          homeName: row.homeName,
          customerName: row.customerName,
        });
        return true;
      }

      const payload = {
        slug: row.slug,
        customerName: row.customerName,
        homeName: row.homeName,
        localHubUrl: row.localHubUrl,
        remoteHubUrl: row.remoteHubUrl,
        hubToken: row.hubToken,
        hasPin: Boolean(row.pin),
        updatedAt: row.updatedAt,
        aiBlueprint: row.aiBlueprint,
        homeConfig: row.homeConfig,
      };
      if (adminMode) {
        payload.pin = row.pin;
        payload.cadProject = row.cadProject;
      }
      sendJson(res, 200, payload);
      return true;
    }

    if (req.method === 'DELETE') {
      if (!isAuthorizedAdmin(req, adminToken)) {
        sendJson(res, 401, { error: 'Unauthorized — invalid Admin Token' });
        return true;
      }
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
      fs.writeFileSync(filePath, JSON.stringify(payload), 'utf-8');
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
