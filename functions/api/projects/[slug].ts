import {
  PagesEnv,
  ProjectRow,
  ensureProjectsSchema,
  hashPin,
  isAuthorizedAdmin,
  isHashedPin,
  jsonResponse,
  requireAdminResponse,
  sanitizeSlug,
  verifyPin,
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
  const pinOk = adminMode || !row.pin || (await verifyPin(providedPin, row.pin));

  if (!pinOk) {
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

  // Upgrade any legacy plaintext PIN in D1 to PBKDF2 transparently upon verification
  if (!adminMode && row.pin && !isHashedPin(row.pin)) {
    const upgradedHash = await hashPin(row.pin);
    await env.DB.prepare('UPDATE projects SET pin = ? WHERE slug = ?')
      .bind(upgradedHash, row.slug)
      .run()
      .catch(() => {});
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
    payload.hasHubSecret = Boolean(row.hub_token);
    payload.cadProject = JSON.parse(row.cad_project_json || '{}');
    try {
      payload.studioMeta = JSON.parse(row.studio_meta_json || '{}');
    } catch {
      payload.studioMeta = {};
    }
  }

  return jsonResponse(payload, 200);
};

export const onRequestPatch = async (context: {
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

  const rawId = decodeURIComponent(params.slug || '').trim();
  const slug = sanitizeSlug(rawId);
  const uname = rawId.toLowerCase().replace(/[^a-z0-9._-]+/g, '').slice(0, 48);
  if (!slug && !uname) {
    return jsonResponse({ error: 'Invalid project slug or username' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  await ensureProjectsSchema(env.DB);
  const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ? OR LOWER(username) = ?')
    .bind(slug || rawId, uname || rawId.toLowerCase())
    .first<ProjectRow>();

  if (!row) {
    return jsonResponse({ error: `Project "${rawId}" not found` }, 404);
  }

  const cadObj = JSON.parse(row.cad_project_json || '{}') as Record<string, unknown>;
  const bpObj = JSON.parse(row.ai_blueprint_json || '{}') as Record<string, unknown>;
  const homeObj = JSON.parse(row.home_config_json || '{}') as Record<string, unknown>;
  let metaObj: Record<string, unknown> = {};
  try {
    metaObj = JSON.parse(row.studio_meta_json || '{}') as Record<string, unknown>;
  } catch {
    metaObj = {};
  }

  const updates = Array.isArray(body.deviceUpdates) ? (body.deviceUpdates as Array<Record<string, unknown>>) : [];
  const byId = new Map<string, Record<string, unknown>>();
  updates.forEach((u) => {
    const id = String(u?.deviceId || u?.id || '').trim();
    if (id) byId.set(id, u);
  });

  const patchDeviceEntry = (d: Record<string, unknown>, isCad: boolean): Record<string, unknown> => {
    const key = String(d.deviceId || d.id || '').trim();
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
    const pos = u.position as { x?: unknown; z?: unknown } | undefined;
    if (pos && Number.isFinite(Number(pos.x)) && Number.isFinite(Number(pos.z))) {
      if (isCad) {
        next.x = Number(pos.x);
        next.y = Number(pos.z);
      } else {
        const oldPos = (d.position as Record<string, unknown>) || {};
        next.position = { ...oldPos, x: Number(pos.x), z: Number(pos.z) };
      }
    }
    return next;
  };

  if (Array.isArray(homeObj.devices)) {
    homeObj.devices = (homeObj.devices as Array<Record<string, unknown>>).map((d) => patchDeviceEntry(d, false));
  }
  if (Array.isArray(bpObj.smartDevices)) {
    bpObj.smartDevices = (bpObj.smartDevices as Array<Record<string, unknown>>).map((d) => patchDeviceEntry(d, true));
  }
  if (Array.isArray(cadObj.devices)) {
    cadObj.devices = (cadObj.devices as Array<Record<string, unknown>>).map((d) => patchDeviceEntry(d, true));
  }

  const devsForCount = Array.isArray(homeObj.devices)
    ? (homeObj.devices as Array<Record<string, unknown>>)
    : Array.isArray(bpObj.smartDevices)
    ? (bpObj.smartDevices as Array<Record<string, unknown>>)
    : [];
  if (devsForCount.length > 0) {
    metaObj.deviceCount = devsForCount.length;
    metaObj.installedDeviceCount = devsForCount.filter((d) => d.installationStatus === 'installed').length;
  }

  const nextLocalHub = body.localHubUrl !== undefined ? String(body.localHubUrl).trim() : row.local_hub_url;
  const nextRemoteHub = body.remoteHubUrl !== undefined ? String(body.remoteHubUrl).trim() : row.remote_hub_url;
  const updatedAt = Date.now();

  await env.DB.prepare(
    `UPDATE projects
     SET local_hub_url = ?, remote_hub_url = ?, cad_project_json = ?, ai_blueprint_json = ?, home_config_json = ?, studio_meta_json = ?, updated_at = ?
     WHERE slug = ?`
  )
    .bind(
      nextLocalHub,
      nextRemoteHub,
      JSON.stringify(cadObj),
      JSON.stringify(bpObj),
      JSON.stringify(homeObj),
      JSON.stringify(metaObj),
      updatedAt,
      row.slug
    )
    .run();

  return jsonResponse({ ok: true, slug: row.slug, updatedAt, updatedCount: byId.size }, 200);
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
