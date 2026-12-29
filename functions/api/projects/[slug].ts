import {
  PagesEnv,
  ProjectRow,
  constantTimeEqual,
  ensureProjectsSchema,
  isAuthorizedAdmin,
  jsonResponse,
  requireAdminResponse,
  sanitizeSlug,
} from '../_shared';

export const onRequestGet = async (context: {
  request: Request;
  env: PagesEnv;
  params: { slug?: string };
}) => {
  const { request, env, params } = context;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  const rawId = decodeURIComponent(params.slug || '').trim();
  const slug = sanitizeSlug(rawId);
  const uname = rawId.toLowerCase().replace(/[^a-z0-9._-]+/g, '').slice(0, 48);
  if (!slug && !uname) {
    return jsonResponse({ error: 'Invalid project slug or username' }, 400);
  }

  await ensureProjectsSchema(env.DB);
  const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ? OR LOWER(username) = ?')
    .bind(slug || rawId, uname || rawId.toLowerCase())
    .first<ProjectRow>();

  if (!row) {
    return jsonResponse({ error: `Project "${rawId}" not found` }, 404);
  }

  const adminMode =
    new URL(request.url).searchParams.get('admin') === '1' && isAuthorizedAdmin(request, env);

  // Accept customer PIN strictly via header (never via URL query string).
  const providedPin = (request.headers.get('X-Home-Pin') || '').trim();

  if (!adminMode && row.pin && !constantTimeEqual(providedPin, row.pin)) {
    return jsonResponse(
      {
        requiresPin: true,
        slug: row.slug,
        homeName: row.home_name,
        customerName: row.customer_name,
      },
      200
    );
  }

  const aiBlueprint = JSON.parse(row.ai_blueprint_json || '{}');
  const rawHomeConfig = JSON.parse(row.home_config_json || '{}') as Record<string, unknown>;
  // Never leak stored hub tokens or PINs inside nested homeConfig blobs.
  const { hubToken: _ht, pin: _p, ...safeHomeConfig } = rawHomeConfig;

  const payload: Record<string, unknown> = {
    slug: row.slug,
    username: row.username || '',
    customerName: row.customer_name,
    homeName: row.home_name,
    localHubUrl: row.local_hub_url,
    remoteHubUrl: row.remote_hub_url,
    hasHubConfigured: Boolean(row.local_hub_url || row.remote_hub_url),
    hasPin: Boolean(row.pin),
    updatedAt: row.updated_at,
    aiBlueprint,
    homeConfig: safeHomeConfig,
  };

  if (adminMode) {
    payload.pin = row.pin;
    payload.hasHubSecret = Boolean(row.hub_token);
    payload.cadProject = JSON.parse(row.cad_project_json || '{}');
  }

  return jsonResponse(payload, 200);
};

export const onRequestDelete = async (context: {
  request: Request;
  env: PagesEnv;
  params: { slug?: string };
}) => {
  const { request, env, params } = context;
  const authErr = requireAdminResponse(request, env);
  if (authErr) return authErr;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  const slug = sanitizeSlug(params.slug || '');
  if (!slug) return jsonResponse({ error: 'Invalid project slug' }, 400);

  await ensureProjectsSchema(env.DB);
  await env.DB.prepare('DELETE FROM projects WHERE slug = ?').bind(slug).run();
  return jsonResponse({ ok: true, slug });
};
