/**
 * Lightweight mock Home Assistant HTTP + WebSocket server for automated tests.
 * Implements /api/states, /api/states/:entity_id, /api/services/:domain/:service,
 * and /api/websocket (auth_required -> auth -> subscribe_events -> state_changed).
 */
import http from 'node:http';
import { WebSocketServer } from 'ws';

export async function startMockHomeAssistant({ token = 'ha_test_secret_token', initialEntities = [] } = {}) {
  const states = new Map();
  for (const e of initialEntities) {
    states.set(e.entity_id, {
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      attributes: {},
      ...e,
    });
  }

  const wsClients = new Set();

  function broadcastStateChange(entityId, oldState, newState) {
    const msg = JSON.stringify({
      id: 1,
      type: 'event',
      event: {
        event_type: 'state_changed',
        data: {
          entity_id: entityId,
          old_state: oldState,
          new_state: newState,
        },
      },
    });
    for (const c of wsClients) {
      if (c.readyState === 1 && c._haAuthed && c._haSubscribed) {
        c.send(msg);
      }
    }
  }

  function updateEntity(entityId, stateValue, attrPatch = {}) {
    const prev = states.get(entityId) || null;
    const now = new Date().toISOString();
    const next = {
      entity_id: entityId,
      state: stateValue,
      attributes: { ...(prev?.attributes || {}), ...attrPatch },
      last_changed: now,
      last_updated: now,
    };
    states.set(entityId, next);
    broadcastStateChange(entityId, prev, next);
    return next;
  }

  const server = http.createServer((req, res) => {
    const auth = String(req.headers['authorization'] || '');
    if (auth !== `Bearer ${token}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: '401: Unauthorized' }));
      return;
    }

    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const p = urlObj.pathname;

    if (p === '/api/states' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(Array.from(states.values())));
      return;
    }

    const singleMatch = p.match(/^\/api\/states\/([^/]+)$/);
    if (singleMatch && req.method === 'GET') {
      const entity = states.get(decodeURIComponent(singleMatch[1]));
      if (!entity) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Entity not found.' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(entity));
      return;
    }

    const svcMatch = p.match(/^\/api\/services\/([^/]+)\/([^/]+)$/);
    if (svcMatch && req.method === 'POST') {
      const domain = svcMatch[1];
      const service = svcMatch[2];
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
        if (domain === 'zha' && service === 'permit') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify([{ duration: body.duration || 120 }]));
          return;
        }
        const eid = body.entity_id;
        if (!eid || !states.has(eid)) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify([]));
          return;
        }
        let updated;
        if (service === 'toggle') {
          const cur = states.get(eid);
          updated = updateEntity(eid, cur?.state === 'on' ? 'off' : 'on');
        } else if (service === 'turn_on') {
          const patch = {};
          if (typeof body.brightness_pct === 'number') {
            patch.brightness = Math.round((body.brightness_pct / 100) * 255);
          } else if (typeof body.brightness === 'number') {
            patch.brightness = body.brightness;
          }
          if (typeof body.percentage === 'number') patch.percentage = body.percentage;
          updated = updateEntity(eid, 'on', patch);
        } else if (service === 'turn_off') {
          updated = updateEntity(eid, 'off');
        } else if (domain === 'fan' && service === 'set_percentage') {
          updated = updateEntity(eid, body.percentage > 0 ? 'on' : 'off', {
            percentage: body.percentage,
          });
        } else if (domain === 'climate' && service === 'set_temperature') {
          updated = updateEntity(eid, 'cool', { temperature: body.temperature });
        } else if (domain === 'cover' && service === 'open_cover') {
          updated = updateEntity(eid, 'open', { current_position: 100 });
        } else if (domain === 'cover' && service === 'close_cover') {
          updated = updateEntity(eid, 'closed', { current_position: 0 });
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: `Unsupported mock service ${domain}.${service}` }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([updated]));
      });
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  const wss = new WebSocketServer({ server, path: '/api/websocket' });
  wss.on('connection', (ws) => {
    ws._haAuthed = false;
    ws._haSubscribed = false;
    wsClients.add(ws);
    ws.send(JSON.stringify({ type: 'auth_required', ha_version: '2026.1.0' }));

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'auth') {
        if (msg.access_token === token) {
          ws._haAuthed = true;
          ws.send(JSON.stringify({ type: 'auth_ok', ha_version: '2026.1.0' }));
        } else {
          ws.send(JSON.stringify({ type: 'auth_invalid', message: 'Invalid password' }));
          ws.close();
        }
      } else if (msg.type === 'subscribe_events' && ws._haAuthed) {
        ws._haSubscribed = true;
        ws.send(JSON.stringify({ id: msg.id, type: 'result', success: true, result: null }));
      }
    });

    ws.on('close', () => wsClients.delete(ws));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    token,
    simulatePhysicalToggle: (entityId, stateValue, attrPatch) =>
      updateEntity(entityId, stateValue, attrPatch),
    getState: (entityId) => states.get(entityId),
    close: () =>
      new Promise((resolve) => {
        wss.clients.forEach((c) => c.terminate());
        wss.close(() => server.close(() => resolve()));
      }),
  };
}
