import {
  PagesEnv,
  ProjectRow,
  constantTimeEqual,
  ensureProjectsSchema,
  jsonResponse,
  sanitizeSlug,
} from '../_shared';

function sanitizeUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 48);
}

export const onRequestPost = async (context: { request: Request; env: PagesEnv }) => {
  const { request, env } = context;
  if (!env.DB) {
    return jsonResponse({ error: 'Cloudflare D1 binding "DB" is not configured' }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const identifier = String(body.identifier || body.slug || body.username || '').trim();
  const currentPassword = String(body.currentPassword ?? body.pin ?? '').trim();
  const newUsername = sanitizeUsername(String(body.newUsername ?? ''));
  const newPassword = String(body.newPassword ?? '').trim();

  if (!identifier) {
    return jsonResponse({ error: 'Project or username is required' }, 400);
  }

  await ensureProjectsSchema(env.DB);
  const slug = sanitizeSlug(identifier);
  const uname = sanitizeUsername(identifier);

  const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ? OR LOWER(username) = ?')
    .bind(slug || identifier, uname || identifier.toLowerCase())
    .first<ProjectRow>();

  if (!row) {
    return jsonResponse({ error: 'Customer project not found' }, 404);
  }

  const effectivePin = String(row.pin || '').trim() || '0000';
  if (!constantTimeEqual(currentPassword, effectivePin)) {
    return jsonResponse({ error: 'Current password is incorrect' }, 401);
  }

  let nextUsername = sanitizeUsername(row.username || '');
  if (newUsername) {
    if (newUsername.length < 3) {
      return jsonResponse({ error: 'New username must be at least 3 characters' }, 400);
    }
    const taken = await env.DB.prepare('SELECT slug FROM projects WHERE slug != ? AND LOWER(username) = ?')
      .bind(row.slug, newUsername)
      .first<{ slug: string }>();
    if (taken) {
      return jsonResponse({ error: `Username "${newUsername}" is already taken` }, 409);
    }
    nextUsername = newUsername;
  }

  let nextPin = String(row.pin || '').trim();
  if (newPassword) {
    if (newPassword.length < 4) {
      return jsonResponse({ error: 'New password must be at least 4 characters' }, 400);
    }
    nextPin = newPassword;
  }

  const updatedAt = Date.now();
  await env.DB.prepare('UPDATE projects SET username = ?, pin = ?, updated_at = ? WHERE slug = ?')
    .bind(nextUsername, nextPin, updatedAt, row.slug)
    .run();

  return jsonResponse({ ok: true, slug: row.slug, username: nextUsername, hasPin: Boolean(nextPin) }, 200);
};
