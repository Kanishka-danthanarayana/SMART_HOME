import {
  PagesEnv,
  ProjectRow,
  ensureProjectsSchema,
  hashPin,
  jsonResponse,
  requireAdminResponse,
  sanitizeSlug,
} from './_shared';

export const onRequestGet = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  const authErr = requireAdminResponse(request, env);
  if (authErr) return authErr;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  const includeSecrets = request.headers.get('X-Include-Secrets') === '1';

  await ensureProjectsSchema(env.DB);
  const { results } = await env.DB.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all<ProjectRow>();

  const projects = (results || []).map((row) => {
    let studioMeta: Record<string, unknown> = {};
    try {
      studioMeta = JSON.parse(row.studio_meta_json || '{}') as Record<string, unknown>;
    } catch {
      studioMeta = {};
    }
    return {
      slug: row.slug,
      username: row.username || '',
      customerName: row.customer_name,
      homeName: row.home_name,
      localHubUrl: row.local_hub_url,
      remoteHubUrl: row.remote_hub_url,
      ...(includeSecrets
        ? { hubToken: row.hub_token, pin: row.pin }
        : { hasHubSecret: Boolean(row.hub_token), hasPin: Boolean(row.pin) }),
      cadProject: JSON.parse(row.cad_project_json || '{}'),
      aiBlueprint: JSON.parse(row.ai_blueprint_json || '{}'),
      homeConfig: JSON.parse(row.home_config_json || '{}'),
      studioMeta,
      updatedAt: row.updated_at,
    };
  });

  const payload = {
    schema: 'aura-projects-backup-v1',
    exportedAt: Date.now(),
    secretsIncluded: includeSecrets,
    projects,
  };

  let savedToR2: string | null = null;
  if (env.BACKUP_BUCKET && new URL(request.url).searchParams.get('saveR2') === '1') {
    const dayKey = `backups/aura_backup_${new Date().toISOString().slice(0, 10)}.json`;
    const serialized = JSON.stringify(payload, null, 2);
    await env.BACKUP_BUCKET.put(dayKey, serialized);
    await env.BACKUP_BUCKET.put('backups/latest.json', serialized);
    savedToR2 = dayKey;
  }

  return jsonResponse(savedToR2 ? { ...payload, savedToR2 } : payload);
};

export const onRequestPost = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  const authErr = requireAdminResponse(request, env);
  if (authErr) return authErr;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  await ensureProjectsSchema(env.DB);
  const body = (await request.json()) as { projects?: Array<Record<string, unknown>> };
  const list = Array.isArray(body?.projects) ? body.projects : [];
  let restored = 0;

  for (const item of list) {
    const slug = sanitizeSlug(String(item.slug || item.homeName || ''));
    if (!slug) continue;
    const username = String(item.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '')
      .slice(0, 48);
    const rawPin = String(item.pin || '').trim();
    const hashedOrEmptyPin = rawPin ? await hashPin(rawPin) : '';
    const studioMetaJson = JSON.stringify(
      item.studioMeta && typeof item.studioMeta === 'object' ? item.studioMeta : {}
    );
    await env.DB.prepare(
      `INSERT INTO projects (
        slug, username, customer_name, home_name, local_hub_url, remote_hub_url,
        hub_token, pin, cad_project_json, ai_blueprint_json, home_config_json, studio_meta_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        username = CASE WHEN excluded.username != '' THEN excluded.username ELSE projects.username END,
        customer_name = excluded.customer_name,
        home_name = excluded.home_name,
        local_hub_url = excluded.local_hub_url,
        remote_hub_url = excluded.remote_hub_url,
        hub_token = CASE WHEN excluded.hub_token != '' THEN excluded.hub_token ELSE projects.hub_token END,
        pin = CASE WHEN excluded.pin != '' THEN excluded.pin ELSE projects.pin END,
        cad_project_json = excluded.cad_project_json,
        ai_blueprint_json = excluded.ai_blueprint_json,
        home_config_json = excluded.home_config_json,
        studio_meta_json = CASE WHEN excluded.studio_meta_json != '{}' THEN excluded.studio_meta_json ELSE projects.studio_meta_json END,
        updated_at = excluded.updated_at`
    )
      .bind(
        slug,
        username,
        String(item.customerName || ''),
        String(item.homeName || slug),
        String(item.localHubUrl || ''),
        String(item.remoteHubUrl || ''),
        String(item.hubToken || ''),
        hashedOrEmptyPin,
        JSON.stringify(item.cadProject || {}),
        JSON.stringify(item.aiBlueprint || {}),
        JSON.stringify(item.homeConfig || {}),
        studioMetaJson,
        Number(item.updatedAt) || Date.now()
      )
      .run();
    restored++;
  }

  return jsonResponse({ ok: true, restored });
};
