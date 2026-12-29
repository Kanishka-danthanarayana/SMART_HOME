export interface D1DatabaseLike {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
      run(): Promise<{ success: boolean }>;
    };
    all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  };
}

export interface PagesEnv {
  DB?: D1DatabaseLike;
  ADMIN_TOKEN?: string;
}

export interface ProjectRow {
  slug: string;
  username?: string;
  customer_name: string;
  home_name: string;
  local_hub_url: string;
  remote_hub_url: string;
  hub_token: string;
  pin: string;
  cad_project_json: string;
  ai_blueprint_json: string;
  home_config_json: string;
  updated_at: number;
}

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token, X-Home-Pin',
};

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...CORS_HEADERS,
    },
  });
}

export function sanitizeSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Pure-JS constant-time string comparison safe for Cloudflare Workers runtime
 * (does not depend on Node.js built-ins).
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const sa = String(a);
  const sb = String(b);
  const maxLen = Math.max(sa.length, sb.length);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < sa.length ? sa.charCodeAt(i) : 0;
    const cb = i < sb.length ? sb.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function isAdminConfigured(env: PagesEnv): boolean {
  return Boolean((env.ADMIN_TOKEN || '').trim());
}

/**
 * Fail-closed admin authorization check.
 * Missing ADMIN_TOKEN always denies access.
 */
export function isAuthorizedAdmin(request: Request, env: PagesEnv): boolean {
  const expected = (env.ADMIN_TOKEN || '').trim();
  if (!expected) return false;
  const auth = request.headers.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const headerToken = (request.headers.get('X-Admin-Token') || '').trim();
  if (bearer && constantTimeEqual(bearer, expected)) return true;
  if (headerToken && constantTimeEqual(headerToken, expected)) return true;
  return false;
}

export function requireAdminResponse(request: Request, env: PagesEnv): Response | null {
  if (!isAdminConfigured(env)) {
    return jsonResponse(
      { error: 'Server misconfigured: ADMIN_TOKEN secret is required (fail-closed)' },
      503
    );
  }
  if (!isAuthorizedAdmin(request, env)) {
    return jsonResponse({ error: 'Unauthorized — invalid Admin Token' }, 401);
  }
  return null;
}

export async function ensureProjectsSchema(db: D1DatabaseLike): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS projects (
        slug TEXT PRIMARY KEY,
        username TEXT NOT NULL DEFAULT '',
        customer_name TEXT NOT NULL DEFAULT '',
        home_name TEXT NOT NULL DEFAULT '',
        local_hub_url TEXT NOT NULL DEFAULT '',
        remote_hub_url TEXT NOT NULL DEFAULT '',
        hub_token TEXT NOT NULL DEFAULT '',
        pin TEXT NOT NULL DEFAULT '',
        cad_project_json TEXT NOT NULL,
        ai_blueprint_json TEXT NOT NULL,
        home_config_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`
    )
    .bind()
    .run();
  try {
    await db.prepare(`ALTER TABLE projects ADD COLUMN username TEXT NOT NULL DEFAULT ''`).bind().run();
  } catch {
    // Column already exists
  }
}
