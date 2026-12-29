/**
 * AURA Smart Home — Local Hub State Store
 * Persists homes, users (scrypt salted hashes), memberships, hashed sessions,
 * invitations, stable device-to-Home-Assistant mappings, and audit events.
 * Uses atomic temp-file writes to resist corruption on sudden power loss.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_AUDIT_EVENTS = 2000;

function generateId(prefix) {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPasswordHash(password, stored) {
  if (!stored || typeof stored !== 'string' || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function constantTimeTokenEqual(a, b) {
  const da = crypto.createHash('sha256').update(String(a || '')).digest();
  const db = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(da, db);
}

function emptyState() {
  return {
    version: 1,
    homes: {},
    users: {},
    memberships: [],
    sessions: {},
    invitations: {},
    deviceMappings: {},
    auditEvents: [],
  };
}

export function createHubStore(statePath) {
  let state = emptyState();

  function load() {
    try {
      if (statePath && fs.existsSync(statePath)) {
        const raw = fs.readFileSync(statePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = {
            ...emptyState(),
            ...parsed,
            homes: parsed.homes || {},
            users: parsed.users || {},
            memberships: Array.isArray(parsed.memberships) ? parsed.memberships : [],
            sessions: parsed.sessions || {},
            invitations: parsed.invitations || {},
            deviceMappings: parsed.deviceMappings || {},
            auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
          };
        }
      }
    } catch {
      state = emptyState();
    }
  }

  function persist() {
    if (!statePath) return;
    const dir = path.dirname(statePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${statePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, statePath);
  }

  load();

  function sanitizeUser(user) {
    if (!user) return null;
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  function createHome({ homeId, displayName, customerId = '', projectSlug = '', hardwareType = 'intel_n100_mini_pc' }) {
    const id = String(homeId || generateId('home')).trim();
    const now = Date.now();
    const existing = state.homes[id];
    const record = {
      homeId: id,
      displayName: String(displayName || existing?.displayName || id).trim(),
      customerId: String(customerId || existing?.customerId || '').trim(),
      projectSlug: String(projectSlug || existing?.projectSlug || '').trim(),
      hardwareType: String(hardwareType || existing?.hardwareType || 'intel_n100_mini_pc').trim(),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    state.homes[id] = record;
    persist();
    return record;
  }

  function getHome(homeId) {
    return state.homes[String(homeId || '').trim()] || null;
  }

  function listAllHomes() {
    return Object.values(state.homes).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function listHomesForUser(userId) {
    const allowedIds = new Set(
      state.memberships
        .filter((m) => m.userId === userId && !m.revokedAt)
        .map((m) => m.homeId)
    );
    return Object.values(state.homes)
      .filter((h) => allowedIds.has(h.homeId))
      .map((h) => {
        const mem = state.memberships.find((m) => m.userId === userId && m.homeId === h.homeId && !m.revokedAt);
        return { ...h, membershipRole: mem?.role || 'member' };
      });
  }

  function findUserByEmail(identifier) {
    const normalized = String(identifier || '').trim().toLowerCase();
    if (!normalized) return null;
    return (
      Object.values(state.users).find(
        (u) => u.email === normalized || (u.username && u.username === normalized)
      ) || null
    );
  }

  function createUser({ email, username = '', password, role = 'customer', displayName = '', homeId = '', membershipRole = 'owner' }) {
    const cleanUsername = String(username || (!String(email || '').includes('@') ? email : '') || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '');
    const normalizedEmail = String(email || cleanUsername || '').trim().toLowerCase();
    if (!normalizedEmail) {
      throw new Error('Username or email is required');
    }
    if (!password || String(password).length < 4) {
      throw new Error('Password must be at least 4 characters');
    }
    if (findUserByEmail(normalizedEmail) || (cleanUsername && findUserByEmail(cleanUsername))) {
      throw new Error(`User "${cleanUsername || normalizedEmail}" already exists`);
    }
    const allowedRoles = ['admin', 'installer', 'customer'];
    const safeRole = allowedRoles.includes(role) ? role : 'customer';
    const userId = generateId('usr');
    const user = {
      userId,
      username: cleanUsername || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      displayName: String(displayName || cleanUsername || normalizedEmail.split('@')[0]).trim(),
      role: safeRole,
      status: 'active',
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
    };
    state.users[userId] = user;
    if (homeId) {
      if (!state.homes[homeId]) {
        createHome({ homeId, displayName: homeId });
      }
      assignMembership({ userId, homeId, role: membershipRole });
    }
    persist();
    return sanitizeUser(user);
  }

  function assignMembership({ userId, homeId, role = 'owner' }) {
    const existing = state.memberships.find((m) => m.userId === userId && m.homeId === homeId);
    const now = Date.now();
    if (existing) {
      existing.role = role;
      existing.revokedAt = null;
      existing.updatedAt = now;
    } else {
      state.memberships.push({
        userId,
        homeId,
        role,
        createdAt: now,
        updatedAt: now,
        revokedAt: null,
      });
    }
    persist();
  }

  function verifyCredentials(email, password) {
    const user = findUserByEmail(email);
    if (!user || user.status !== 'active') return null;
    if (!verifyPasswordHash(password, user.passwordHash)) return null;
    return sanitizeUser(user);
  }

  function createSession(userId, ttlMs = DEFAULT_SESSION_TTL_MS) {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);
    const now = Date.now();
    const session = {
      sessionId: generateId('ses'),
      userId,
      tokenHash,
      expiresAt: now + ttlMs,
      revokedAt: null,
      createdAt: now,
    };
    state.sessions[tokenHash] = session;
    persist();
    return { token: rawToken, sessionId: session.sessionId, expiresAt: session.expiresAt };
  }

  function getSessionByToken(rawToken) {
    if (!rawToken) return null;
    const tokenHash = hashToken(rawToken);
    const session = state.sessions[tokenHash];
    if (!session || session.revokedAt) return null;
    if (Date.now() > session.expiresAt) {
      session.revokedAt = Date.now();
      persist();
      return null;
    }
    const user = state.users[session.userId];
    if (!user || user.status !== 'active') return null;
    return { session, user: sanitizeUser(user) };
  }

  function revokeSession(rawToken) {
    if (!rawToken) return false;
    const tokenHash = hashToken(rawToken);
    const session = state.sessions[tokenHash];
    if (!session) return false;
    session.revokedAt = Date.now();
    persist();
    return true;
  }

  function revokeAllSessionsForUser(userId) {
    const now = Date.now();
    let count = 0;
    for (const s of Object.values(state.sessions)) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = now;
        count++;
      }
    }
    if (count > 0) persist();
    return count;
  }

  function revokeUserAccess(homeId, userId) {
    const now = Date.now();
    let changed = false;
    for (const m of state.memberships) {
      if (m.homeId === homeId && m.userId === userId && !m.revokedAt) {
        m.revokedAt = now;
        changed = true;
      }
    }
    const revokedSessions = revokeAllSessionsForUser(userId);
    if (changed) persist();
    return { membershipRevoked: changed, sessionsRevoked: revokedSessions };
  }

  function createInvitation({ homeId, email, role = 'owner', ttlMs = DEFAULT_INVITE_TTL_MS }) {
    if (!state.homes[homeId]) {
      throw new Error(`Home "${homeId}" not found`);
    }
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      throw new Error('Valid email is required');
    }
    const rawInviteToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = hashToken(rawInviteToken);
    const now = Date.now();
    const invite = {
      inviteId: generateId('inv'),
      homeId,
      email: normalizedEmail,
      role,
      tokenHash,
      expiresAt: now + ttlMs,
      acceptedAt: null,
      createdAt: now,
    };
    state.invitations[tokenHash] = invite;
    persist();
    return {
      inviteId: invite.inviteId,
      inviteToken: rawInviteToken,
      homeId,
      email: normalizedEmail,
      role,
      expiresAt: invite.expiresAt,
    };
  }

  function acceptInvitation({ inviteToken, password, displayName = '' }) {
    const tokenHash = hashToken(inviteToken);
    const invite = state.invitations[tokenHash];
    if (!invite || invite.acceptedAt || Date.now() > invite.expiresAt) {
      return null;
    }
    let user = findUserByEmail(invite.email);
    if (!user) {
      const created = createUser({
        email: invite.email,
        password,
        role: 'customer',
        displayName,
        homeId: invite.homeId,
        membershipRole: invite.role,
      });
      user = state.users[created.userId];
    } else {
      assignMembership({ userId: user.userId, homeId: invite.homeId, role: invite.role });
    }
    invite.acceptedAt = Date.now();
    persist();
    return { user: sanitizeUser(user), homeId: invite.homeId, role: invite.role };
  }

  function hasHomeAccess(actor, homeId) {
    if (!actor || !homeId) return false;
    if (actor.isAdmin || actor.role === 'admin' || actor.role === 'installer') return true;
    return state.memberships.some(
      (m) => m.userId === actor.userId && m.homeId === homeId && !m.revokedAt
    );
  }

  function getMappingsForHome(homeId) {
    return Object.values(state.deviceMappings)
      .filter((m) => m.homeId === homeId)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  function getMappingByDeviceId(homeId, deviceId) {
    const key = `${homeId}::${deviceId}`;
    return state.deviceMappings[key] || null;
  }

  function findMappingsByEntityId(entityId) {
    const target = String(entityId || '').trim();
    if (!target) return [];
    return Object.values(state.deviceMappings).filter((m) => m.entityId === target);
  }

  function upsertMappingsForHome(homeId, items) {
    if (!state.homes[homeId]) {
      createHome({ homeId, displayName: homeId });
    }
    const now = Date.now();
    const saved = [];
    for (const raw of items) {
      const deviceId = String(raw.deviceId || raw.id || '').trim();
      if (!deviceId) continue;
      const key = `${homeId}::${deviceId}`;
      const existing = state.deviceMappings[key];
      const entityId = String(raw.entityId ?? existing?.entityId ?? '').trim();
      const installationStatus =
        raw.installationStatus === 'installed'
          ? 'installed'
          : raw.installationStatus === 'proposed'
          ? 'proposed'
          : existing?.installationStatus || 'proposed';
      const mapping = {
        deviceId,
        homeId,
        roomId: String(raw.roomId ?? raw.room ?? existing?.roomId ?? '').trim(),
        displayName: String(raw.displayName ?? raw.name ?? existing?.displayName ?? deviceId).trim(),
        deviceType: String(raw.deviceType ?? raw.type ?? existing?.deviceType ?? 'light').trim(),
        modelObjectId: String(raw.modelObjectId ?? existing?.modelObjectId ?? deviceId).trim(),
        floor: Number.isFinite(Number(raw.floor)) ? Number(raw.floor) : existing?.floor ?? 0,
        integration: 'home_assistant',
        entityId,
        installationStatus,
        updatedAt: now,
      };
      state.deviceMappings[key] = mapping;
      saved.push(mapping);
    }
    persist();
    return saved;
  }

  function deleteMapping(homeId, deviceId) {
    const key = `${homeId}::${deviceId}`;
    if (!state.deviceMappings[key]) return false;
    delete state.deviceMappings[key];
    persist();
    return true;
  }

  function recordAudit({ homeId = null, actorUserId = null, actorRole = 'system', action, targetId = null, outcome = 'ok', details = {} }) {
    const evt = {
      eventId: generateId('evt'),
      homeId,
      actorUserId,
      actorRole,
      action,
      targetId,
      outcome,
      details,
      createdAt: Date.now(),
    };
    state.auditEvents.push(evt);
    if (state.auditEvents.length > MAX_AUDIT_EVENTS) {
      state.auditEvents = state.auditEvents.slice(state.auditEvents.length - MAX_AUDIT_EVENTS);
    }
    persist();
    return evt;
  }

  function listAuditEvents({ homeId = null, limit = 100 } = {}) {
    const capped = Math.max(1, Math.min(500, Number(limit) || 100));
    const filtered = homeId
      ? state.auditEvents.filter((e) => e.homeId === homeId)
      : state.auditEvents;
    return filtered.slice(-capped).reverse();
  }

  function resetUserPassword(userId, newPassword) {
    const user = state.users[String(userId || '').trim()];
    if (!user) throw new Error('User not found');
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('Password must be at least 4 characters');
    }
    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = Date.now();
    persist();
    return sanitizeUser(user);
  }

  function updateUserLogin({ userId, currentPassword, newUsername = '', newPassword = '' }) {
    const user = state.users[String(userId || '').trim()];
    if (!user) throw new Error('User not found');
    if (!verifyPasswordHash(currentPassword, user.passwordHash)) {
      throw new Error('Current password is incorrect');
    }
    const cleanUsername = String(newUsername || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '');
    if (cleanUsername) {
      if (cleanUsername.length < 3) {
        throw new Error('New username must be at least 3 characters');
      }
      const conflict = Object.values(state.users).find(
        (u) =>
          u.userId !== user.userId &&
          (u.email === cleanUsername || (u.username && u.username === cleanUsername))
      );
      if (conflict) {
        throw new Error(`Username "${cleanUsername}" is already taken`);
      }
      user.username = cleanUsername;
      if (!String(user.email || '').includes('@')) {
        user.email = cleanUsername;
      }
    }
    if (newPassword) {
      if (String(newPassword).length < 4) {
        throw new Error('New password must be at least 4 characters');
      }
      user.passwordHash = hashPassword(newPassword);
    }
    user.updatedAt = Date.now();
    persist();
    return sanitizeUser(user);
  }

  return {
    createHome,
    getHome,
    listAllHomes,
    listHomesForUser,
    createUser,
    resetUserPassword,
    updateUserLogin,
    findUserByEmail,
    assignMembership,
    verifyCredentials,
    createSession,
    getSessionByToken,
    revokeSession,
    revokeAllSessionsForUser,
    revokeUserAccess,
    createInvitation,
    acceptInvitation,
    hasHomeAccess,
    getMappingsForHome,
    getMappingByDeviceId,
    findMappingsByEntityId,
    upsertMappingsForHome,
    deleteMapping,
    recordAudit,
    listAuditEvents,
  };
}
