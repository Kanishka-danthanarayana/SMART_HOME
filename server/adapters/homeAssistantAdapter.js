/**
 * AURA Smart Home — Home Assistant Adapter
 * Connects to Home Assistant's REST & WebSocket APIs strictly from the backend.
 * Enforces a strict domain/action/parameter allowlist and never exposes tokens.
 */
import WebSocket from 'ws';

const ENTITY_ID_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const ALLOWED_HVAC_MODES = new Set(['off', 'cool', 'heat', 'auto', 'dry', 'fan_only']);

export const SUPPORTED_DOMAINS = new Set([
  'light',
  'switch',
  'fan',
  'climate',
  'cover',
  'media_player',
]);

export const ACTION_ALLOWLIST = {
  light: new Set(['turn_on', 'turn_off']),
  switch: new Set(['turn_on', 'turn_off']),
  fan: new Set(['turn_on', 'turn_off', 'set_percentage']),
  climate: new Set(['turn_on', 'turn_off', 'set_temperature', 'set_hvac_mode']),
  cover: new Set(['open_cover', 'close_cover', 'stop_cover', 'set_cover_position']),
  media_player: new Set(['turn_on', 'turn_off']),
};

export class ValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

function assertRangeNumber(val, min, max, fieldName) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new ValidationError(`${fieldName} must be a number between ${min} and ${max}`);
  }
  return num;
}

/**
 * Validates entityId, action, and parameters against the strict allowlist.
 * Returns `{ domain, entityId, action, parameters }` with unexpected keys stripped.
 */
export function validateActionAllowlist(entityId, action, rawParameters = {}) {
  const eid = String(entityId || '').trim().toLowerCase();
  const act = String(action || '').trim().toLowerCase();

  if (!ENTITY_ID_RE.test(eid)) {
    throw new ValidationError(`Invalid entity_id format: "${entityId}"`);
  }
  const domain = eid.split('.')[0];
  const allowedActions = ACTION_ALLOWLIST[domain];
  if (!allowedActions) {
    throw new ValidationError(`Domain "${domain}" is not allowed for customer control`);
  }
  if (!allowedActions.has(act)) {
    throw new ValidationError(`Action "${act}" is not allowed for domain "${domain}"`);
  }

  const input = rawParameters && typeof rawParameters === 'object' ? rawParameters : {};
  const parameters = {};

  if (domain === 'light' && act === 'turn_on') {
    if (input.brightness !== undefined) {
      parameters.brightness = Math.round(assertRangeNumber(input.brightness, 0, 255, 'brightness'));
    } else if (input.brightness_pct !== undefined) {
      parameters.brightness_pct = Math.round(
        assertRangeNumber(input.brightness_pct, 0, 100, 'brightness_pct')
      );
    }
  } else if (domain === 'fan' && (act === 'turn_on' || act === 'set_percentage')) {
    if (input.percentage !== undefined) {
      parameters.percentage = Math.round(assertRangeNumber(input.percentage, 0, 100, 'percentage'));
    } else if (act === 'set_percentage') {
      throw new ValidationError('percentage is required for fan.set_percentage');
    }
  } else if (domain === 'climate' && act === 'set_temperature') {
    if (input.temperature === undefined) {
      throw new ValidationError('temperature is required for climate.set_temperature');
    }
    parameters.temperature = Number(
      assertRangeNumber(input.temperature, 16, 32, 'temperature').toFixed(1)
    );
  } else if (domain === 'climate' && act === 'set_hvac_mode') {
    const mode = String(input.hvac_mode || '').trim().toLowerCase();
    if (!ALLOWED_HVAC_MODES.has(mode)) {
      throw new ValidationError(`Invalid hvac_mode "${mode}"`);
    }
    parameters.hvac_mode = mode;
  } else if (domain === 'cover' && act === 'set_cover_position') {
    if (input.position === undefined) {
      throw new ValidationError('position is required for cover.set_cover_position');
    }
    parameters.position = Math.round(assertRangeNumber(input.position, 0, 100, 'position'));
  }

  return { domain, entityId: eid, action: act, parameters };
}

export function normalizeHaState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const entityId = String(raw.entity_id || '');
  if (!entityId.includes('.')) return null;
  const domain = entityId.split('.')[0];
  const stateStr = String(raw.state ?? 'unknown');
  const attrs = raw.attributes && typeof raw.attributes === 'object' ? raw.attributes : {};
  const unavailable = stateStr === 'unavailable' || stateStr === 'unknown';

  let on = false;
  let level = undefined;

  if (domain === 'light') {
    on = stateStr === 'on';
    if (typeof attrs.brightness === 'number') {
      level = Math.round((attrs.brightness / 255) * 100);
    }
  } else if (domain === 'fan') {
    on = stateStr === 'on';
    if (typeof attrs.percentage === 'number') {
      level = Math.round(attrs.percentage);
    }
  } else if (domain === 'climate') {
    on = stateStr !== 'off' && !unavailable;
    if (typeof attrs.temperature === 'number') {
      level = attrs.temperature;
    }
  } else if (domain === 'cover') {
    on = stateStr === 'open' || stateStr === 'opening';
    if (typeof attrs.current_position === 'number') {
      level = Math.round(attrs.current_position);
    }
  } else {
    on = stateStr === 'on' || stateStr === 'playing' || stateStr === 'home';
  }

  return {
    entityId,
    domain,
    name: String(attrs.friendly_name || entityId),
    state: stateStr,
    on,
    level,
    available: !unavailable,
    unavailable,
    attributes: attrs,
    updatedAt: raw.last_updated || raw.last_changed || new Date().toISOString(),
  };
}

function buildWsUrl(baseUrl) {
  const clean = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (clean === 'http://supervisor/core') return 'ws://supervisor/core/websocket';
  if (clean === 'https://supervisor/core') return 'wss://supervisor/core/websocket';
  const wsBase = clean.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
  return `${wsBase}/api/websocket`;
}

export function createHomeAssistantAdapter({
  baseUrl = '',
  token = '',
  fetchImpl = globalThis.fetch,
  WebSocketImpl = WebSocket,
  requestTimeoutMs = 8000,
} = {}) {
  const normalizedBaseUrl = String(baseUrl || '').trim().replace(/\/+$/, '');
  const normalizedToken = String(token || '').trim();
  const configured = Boolean(normalizedBaseUrl && normalizedToken);
  let wsStatus = configured ? 'disconnected' : 'unconfigured';

  function assertConfigured() {
    if (!configured) {
      throw new ValidationError(
        'Home Assistant adapter is not configured (HA_BASE_URL / HA_TOKEN missing)',
        503
      );
    }
  }

  async function haFetch(apiPath, init = {}) {
    assertConfigured();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const res = await fetchImpl(`${normalizedBaseUrl}${apiPath}`, {
        ...init,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${normalizedToken}`,
          'Content-Type': 'application/json',
          ...(init.headers || {}),
        },
      });
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  async function getEntities(_homeId) {
    const res = await haFetch('/api/states', { method: 'GET' });
    if (!res.ok) {
      throw new Error(`Home Assistant returned HTTP ${res.status} fetching entities`);
    }
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list
      .map(normalizeHaState)
      .filter((e) => e && SUPPORTED_DOMAINS.has(e.domain))
      .sort((a, b) => a.entityId.localeCompare(b.entityId));
  }

  async function getState(_homeId, entityId) {
    const eid = String(entityId || '').trim().toLowerCase();
    if (!ENTITY_ID_RE.test(eid)) {
      throw new ValidationError(`Invalid entity_id format: "${entityId}"`);
    }
    const res = await haFetch(`/api/states/${encodeURIComponent(eid)}`, { method: 'GET' });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Home Assistant returned HTTP ${res.status} fetching state`);
    }
    const raw = await res.json();
    return normalizeHaState(raw);
  }

  async function callAction(homeId, entityId, action, rawParameters = {}) {
    assertConfigured();
    const validated = validateActionAllowlist(entityId, action, rawParameters);
    const body = {
      entity_id: validated.entityId,
      ...validated.parameters,
    };
    const res = await haFetch(`/api/services/${validated.domain}/${validated.action}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        ok: false,
        entityId: validated.entityId,
        action: validated.action,
        status: res.status,
        error: text ? `Home Assistant HTTP ${res.status}: ${text.slice(0, 180)}` : `Home Assistant HTTP ${res.status}`,
      };
    }

    let resultingState = null;
    try {
      const changed = await res.json();
      if (Array.isArray(changed)) {
        const match = changed.find((item) => item?.entity_id === validated.entityId);
        if (match) resultingState = normalizeHaState(match);
      }
    } catch {
      // ignore empty response body
    }

    if (!resultingState) {
      try {
        resultingState = await getState(homeId, validated.entityId);
      } catch {
        // leave null if state read fails
      }
    }

    return {
      ok: true,
      entityId: validated.entityId,
      action: validated.action,
      confirmed: Boolean(resultingState && resultingState.available),
      state: resultingState,
    };
  }

  function subscribeToStates(_homeId, onUpdate, onStatus = () => {}) {
    if (!configured) {
      wsStatus = 'unconfigured';
      onStatus(wsStatus);
      return () => {};
    }

    const wsUrl = buildWsUrl(normalizedBaseUrl);
    let stopped = false;
    let ws = null;
    let retryTimer = null;
    let attempt = 0;

    const setStatus = (next) => {
      wsStatus = next;
      try {
        onStatus(next);
      } catch {
        // ignore listener errors
      }
    };

    const scheduleReconnect = () => {
      if (stopped) return;
      const delayMs = Math.min(30_000, 1000 * Math.pow(2, Math.min(attempt, 5)));
      attempt++;
      retryTimer = setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (stopped) return;
      setStatus('connecting');
      try {
        ws = new WebSocketImpl(wsUrl);
      } catch {
        setStatus('disconnected');
        scheduleReconnect();
        return;
      }

      ws.on('message', (raw) => {
        if (stopped) return;
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        if (msg.type === 'auth_required') {
          ws.send(JSON.stringify({ type: 'auth', access_token: normalizedToken }));
        } else if (msg.type === 'auth_ok') {
          attempt = 0;
          setStatus('connected');
          ws.send(JSON.stringify({ id: 1, type: 'subscribe_events', event_type: 'state_changed' }));
        } else if (msg.type === 'auth_invalid') {
          setStatus('auth_failed');
          stopped = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
        } else if (msg.type === 'event' && msg.event?.event_type === 'state_changed') {
          const newState = msg.event?.data?.new_state;
          const normalized = normalizeHaState(newState);
          if (normalized && SUPPORTED_DOMAINS.has(normalized.domain)) {
            try {
              onUpdate(normalized);
            } catch {
              // ignore callback errors
            }
          }
        }
      });

      ws.on('error', () => {
        // handled by close event
      });

      ws.on('close', () => {
        if (stopped) return;
        setStatus('disconnected');
        scheduleReconnect();
      });
    };

    connect();

    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      setStatus('disconnected');
    };
  }

  async function startZigbeePermit(durationSec = 120) {
    assertConfigured();
    const duration = Math.min(254, Math.max(15, Math.round(Number(durationSec) || 120)));
    const res = await haFetch('/api/services/zha/permit', {
      method: 'POST',
      body: JSON.stringify({ duration }),
    });
    if (res.ok) {
      return { ok: true, protocol: 'zha', duration };
    }
    const z2mRes = await haFetch('/api/services/mqtt/publish', {
      method: 'POST',
      body: JSON.stringify({
        topic: 'zigbee2mqtt/bridge/request/permit_join',
        payload: JSON.stringify({ value: true, time: duration }),
      }),
    });
    if (z2mRes.ok) {
      return { ok: true, protocol: 'zigbee2mqtt', duration };
    }
    const detail = await res.text().catch(() => '');
    return {
      ok: false,
      status: res.status || 502,
      error:
        detail ||
        `Zigbee pairing unavailable (HTTP ${res.status}). Enable ZHA or Zigbee2MQTT in Home Assistant first.`,
    };
  }

  async function testEntity(entityId, action = 'toggle') {
    assertConfigured();
    const eid = String(entityId || '').trim().toLowerCase();
    if (!ENTITY_ID_RE.test(eid)) {
      throw new ValidationError(`Invalid entity_id format: "${entityId}"`);
    }
    const domain = eid.split('.')[0];
    if (!SUPPORTED_DOMAINS.has(domain)) {
      throw new ValidationError(`Domain "${domain}" is not allowed for visual test`);
    }
    const act = action === 'turn_on' || action === 'turn_off' ? action : 'toggle';
    const service = domain === 'cover' ? (act === 'turn_off' ? 'close_cover' : 'open_cover') : act;
    const res = await haFetch(`/api/services/${domain}/${service}`, {
      method: 'POST',
      body: JSON.stringify({ entity_id: eid }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        ok: false,
        entityId: eid,
        status: res.status,
        error: text ? `Home Assistant HTTP ${res.status}: ${text.slice(0, 160)}` : `HTTP ${res.status}`,
      };
    }
    let state = null;
    try {
      state = await getState('hub', eid);
    } catch {
      // ignore follow-up read error
    }
    return { ok: true, entityId: eid, action: service, state };
  }

  return {
    isConfigured: () => configured,
    getConnectionStatus: () => wsStatus,
    getBaseUrlRedacted: () => (normalizedBaseUrl ? normalizedBaseUrl.replace(/\/\/([^@/]+@)/, '//') : ''),
    getEntities,
    getState,
    callAction,
    startZigbeePermit,
    testEntity,
    subscribeToStates,
  };
}
