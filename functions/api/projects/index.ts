import {
  PagesEnv,
  ProjectRow,
  ensureProjectsSchema,
  hashPin,
  jsonResponse,
  requireAdminResponse,
  sanitizeSlug,
} from '../_shared';

export const onRequestGet = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  const authErr = requireAdminResponse(request, env);
  if (authErr) return authErr;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  await ensureProjectsSchema(env.DB);
  const { results } = await env.DB.prepare(
    `SELECT slug, username, customer_name, home_name, local_hub_url, remote_hub_url, pin, studio_meta_json, updated_at
     FROM projects ORDER BY updated_at DESC`
  ).all<Omit<ProjectRow, 'hub_token' | 'cad_project_json' | 'ai_blueprint_json' | 'home_config_json'>>();

  const projects = (results || []).map((r) => {
    let studioMeta: Record<string, unknown> = {};
    try {
      studioMeta = JSON.parse(r.studio_meta_json || '{}') as Record<string, unknown>;
    } catch {
      studioMeta = {};
    }
    return {
      slug: r.slug,
      username: r.username || '',
      customerName: r.customer_name,
      homeName: r.home_name,
      localHubUrl: r.local_hub_url,
      remoteHubUrl: r.remote_hub_url,
      hasPin: Boolean(r.pin),
      studioMeta,
      updatedAt: r.updated_at,
    };
  });

  return jsonResponse({ projects });
};

export const onRequestPost = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  const authErr = requireAdminResponse(request, env);
  if (authErr) return authErr;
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
  const username = String(body.username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 48);
  const customerName = String(body.customerName || '').trim();
  const homeName = String(body.homeName || slug).trim();
  const localHubUrl = String(body.localHubUrl || '').trim();
  const remoteHubUrl = String(body.remoteHubUrl || '').trim();
  const hubToken = String(body.hubToken || '').trim();
  const rawPin = String(body.pin ?? '').trim();
  const existingRow = await env.DB.prepare('SELECT pin FROM projects WHERE slug = ?')
    .bind(slug)
    .first<{ pin?: string }>();
  const storedPin = rawPin
    ? await hashPin(rawPin)
    : existingRow
    ? ''
    : await hashPin('0000');
  const cadObj = (body.cadProject && typeof body.cadProject === 'object' ? body.cadProject : {}) as Record<string, unknown>;
  const bpObj = (body.aiBlueprint && typeof body.aiBlueprint === 'object' ? body.aiBlueprint : {}) as Record<string, unknown>;
  const rawMeta = (body.studioMeta && typeof body.studioMeta === 'object' ? body.studioMeta : {}) as Record<string, unknown>;
  const cadLines = Array.isArray(cadObj.lines) ? (cadObj.lines as Array<Record<string, unknown>>) : [];
  const cadLayers = Array.isArray(cadObj.layers)
    ? (cadObj.layers as Array<Record<string, unknown>>)
    : Array.isArray(bpObj.layers)
    ? (bpObj.layers as Array<Record<string, unknown>>)
    : [];
  const cadDevs = Array.isArray(cadObj.devices)
    ? (cadObj.devices as Array<Record<string, unknown>>)
    : Array.isArray(bpObj.smartDevices)
    ? (bpObj.smartDevices as Array<Record<string, unknown>>)
    : [];
  const computedWallCount =
    cadLines.length > 0
      ? cadLines.filter((l) => l.kind === 'wall').length
      : Array.isArray(bpObj.walls)
      ? bpObj.walls.length
      : Number(rawMeta.wallCount || 0);
  const computedFloorCount = cadLayers.length
    ? cadLayers.filter((l) => l.kind === 'floor').length
    : Number(rawMeta.floorCount || 0);
  const computedDeviceCount = cadDevs.length || Number(rawMeta.deviceCount || 0);
  const computedInstalledCount = cadDevs.length
    ? cadDevs.filter((d) => d.installationStatus === 'installed').length
    : Number(rawMeta.installedDeviceCount || 0);

  const mergedMeta = {
    ...rawMeta,
    floorCount: computedFloorCount,
    wallCount: computedWallCount,
    deviceCount: computedDeviceCount,
    installedDeviceCount: computedInstalledCount,
    stage: rawMeta.stage || (computedWallCount > 0 || computedDeviceCount > 0 ? 'cad' : 'survey'),
  };

  const cadProjectJson = JSON.stringify(cadObj);
  const aiBlueprintJson = JSON.stringify(bpObj);
  const homeConfigJson = JSON.stringify(body.homeConfig || {});
  const studioMetaJson = JSON.stringify(mergedMeta);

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
      customerName,
      homeName,
      localHubUrl,
      remoteHubUrl,
      hubToken,
      storedPin,
      cadProjectJson,
      aiBlueprintJson,
      homeConfigJson,
      studioMetaJson,
      updatedAt
    )
    .run();

  return jsonResponse({ ok: true, slug, updatedAt }, 200);
};
