import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { handleProjectsApiRequest } from './projectsFileStore.mjs';

/**
 * Shared local dev-server JSON sync & Customer Project DB middleware so blueprints,
 * customer projects, and smart-home states work identically offline & online.
 */
export function createAuraSyncPlugin(sharedDir: string): Plugin {
  const ensureDir = () => {
    if (!fs.existsSync(sharedDir)) {
      fs.mkdirSync(sharedDir, { recursive: true });
    }
  };

  const handleSyncEndpoint = (
    filePath: string,
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse
  ) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      ensureDir();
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
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      req.on('end', () => {
        try {
          ensureDir();
          const bodyStr = Buffer.concat(chunks).toString('utf-8');
          const parsed = JSON.parse(bodyStr);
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
      });
      return;
    }

    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
  };

  return {
    name: 'aura-pc-phone-sync',
    configureServer(server) {
      const projectsStorePath = path.join(sharedDir, 'projects-db.json');

      server.middlewares.use('/api/sync/cad', (req, res) => {
        handleSyncEndpoint(path.join(sharedDir, 'live-cad-project.json'), req, res);
      });
      server.middlewares.use('/api/sync/home', (req, res) => {
        handleSyncEndpoint(path.join(sharedDir, 'live-home-config.json'), req, res);
      });
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        if (
          urlPath === '/api/health' ||
          urlPath === '/api/backup' ||
          urlPath === '/api/projects' ||
          urlPath.startsWith('/api/projects/')
        ) {
          handleProjectsApiRequest({
            storePath: projectsStorePath,
            req,
            res,
            adminToken: process.env.ADMIN_TOKEN || '',
            allowInsecureDev: process.env.ALLOW_INSECURE_LOCAL_DEV === '1',
          }).catch(() => next());
          return;
        }
        next();
      });
    },
  };
}
