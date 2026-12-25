import {
  PagesEnv,
  ProjectRow,
  ensureProjectsSchema,
  isAuthorizedAdmin,
  jsonResponse,
  sanitizeSlug,
} from '../_shared';

export const onRequestGet = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  if (!isAuthorizedAdmin(request, env)) {
    return jsonResponse({ error: 'Unauthorized — invalid Admin Token' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  await ensureProjectsSchema(env.DB);
  const { results } = await env.DB.prepare(
    `SELECT slug, customer_name, home_name, local_hub_url, remote_hub_url, pin, updated_at
     FROM projects ORDER BY updated_at DESC`
  ).all<Omit<ProjectRow, 'hub_token' | 'cad_project_json' | 'ai_blueprint_json' | 'home_config_json'>>();

  const projects = (results || []).map((r) => ({
    slug: r.slug,
    customerName: r.customer_name,
    homeName: r.home_name,
    localHubUrl: r.local_hub_url,
    remoteHubUrl: r.remote_hub_url,
    hasPin: Boolean(r.pin),
    updatedAt: r.updated_at,
  }));

  return jsonResponse({ projects });
};

export const onRequestPost = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  if (!isAuthorizedAdmin(request, env)) {
    return jsonResponse({ error: 'Unauthorized — invalid Admin Token' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  await ensureProjectsSchema(env.DB);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const slug = sanitizeSlug(String(body.slug || body.homeName || body.customerName || ''));
  if (!slug) {
    return jsonResponse({ error: 'Project slug is required (letters/numbers/hyphens)' }, 400);
  }

  const updatedAt = Date.now();
  const customerName = String(body.customerName || '').trim();
  const homeName = String(body.homeName || slug).trim();
  const localHubUrl = String(body.localHubUrl || '').trim();
  const remoteHubUrl = String(body.remoteHubUrl || '').trim();
  const hubToken = String(body.hubToken || '').trim();
  const pin = String(body.pin || '').trim();
  const cadProjectJson = JSON.stringify(body.cadProject || {});
  const aiBlueprintJson = JSON.stringify(body.aiBlueprint || {});
  const homeConfigJson = JSON.stringify(body.homeConfig || {});

  await env.DB.prepare(
    `INSERT INTO projects (
      slug, customer_name, home_name, local_hub_url, remote_hub_url,
      hub_token, pin, cad_project_json, ai_blueprint_json, home_config_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      customer_name = excluded.customer_name,
      home_name = excluded.home_name,
      local_hub_url = excluded.local_hub_url,
      remote_hub_url = excluded.remote_hub_url,
      hub_token = excluded.hub_token,
      pin = excluded.pin,
      cad_project_json = excluded.cad_project_json,
      ai_blueprint_json = excluded.ai_blueprint_json,
      home_config_json = excluded.home_config_json,
      updated_at = excluded.updated_at`
  )
    .bind(
      slug,
      customerName,
      homeName,
      localHubUrl,
      remoteHubUrl,
      hubToken,
      pin,
      cadProjectJson,
      aiBlueprintJson,
      homeConfigJson,
      updatedAt
    )
    .run();

  return jsonResponse({ ok: true, slug, updatedAt }, 200);
};
