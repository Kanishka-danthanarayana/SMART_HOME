import {
  PagesEnv,
  ProjectRow,
  ensureProjectsSchema,
  isAuthorizedAdmin,
  jsonResponse,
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

  const slug = sanitizeSlug(params.slug || '');
  if (!slug) {
    return jsonResponse({ error: 'Invalid project slug' }, 400);
  }

  await ensureProjectsSchema(env.DB);
  const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ?')
    .bind(slug)
    .first<ProjectRow>();

  if (!row) {
    return jsonResponse({ error: `Project "${slug}" not found` }, 404);
  }

  const adminMode =
    new URL(request.url).searchParams.get('admin') === '1' && isAuthorizedAdmin(request, env);

  const providedPin = (
    request.headers.get('X-Home-Pin') ||
    new URL(request.url).searchParams.get('pin') ||
    ''
  ).trim();

  if (!adminMode && row.pin && providedPin !== row.pin) {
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
  const homeConfig = JSON.parse(row.home_config_json || '{}');

  const payload: Record<string, unknown> = {
    slug: row.slug,
    customerName: row.customer_name,
    homeName: row.home_name,
    localHubUrl: row.local_hub_url,
    remoteHubUrl: row.remote_hub_url,
    hubToken: row.hub_token,
    hasPin: Boolean(row.pin),
    updatedAt: row.updated_at,
    aiBlueprint,
    homeConfig,
  };

  if (adminMode) {
    payload.pin = row.pin;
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
  if (!isAuthorizedAdmin(request, env)) {
    return jsonResponse({ error: 'Unauthorized — invalid Admin Token' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  const slug = sanitizeSlug(params.slug || '');
  if (!slug) return jsonResponse({ error: 'Invalid project slug' }, 400);

  await ensureProjectsSchema(env.DB);
  await env.DB.prepare('DELETE FROM projects WHERE slug = ?').bind(slug).run();
  return jsonResponse({ ok: true, slug });
};
