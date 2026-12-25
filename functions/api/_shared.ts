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

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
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

export function isAuthorizedAdmin(request: Request, env: PagesEnv): boolean {
  const expected = (env.ADMIN_TOKEN || '').trim();
  if (!expected) return true;
  const auth = request.headers.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const headerToken = (request.headers.get('X-Admin-Token') || '').trim();
  return bearer === expected || headerToken === expected;
}

export async function ensureProjectsSchema(db: D1DatabaseLike): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS projects (
        slug TEXT PRIMARY KEY,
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
}
