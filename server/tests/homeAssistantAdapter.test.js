import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ValidationError,
  createHomeAssistantAdapter,
  validateActionAllowlist,
} from '../adapters/homeAssistantAdapter.js';
import { startMockHomeAssistant } from './mockHomeAssistant.js';

let mockHa = null;

afterEach(async () => {
  if (mockHa) {
    await mockHa.close();
    mockHa = null;
  }
});

describe('validateActionAllowlist', () => {
  it('allows valid light.turn_on with brightness_pct and strips extra keys', () => {
    const out = validateActionAllowlist('light.living_main', 'turn_on', {
      brightness_pct: 80,
      malicious_key: 'drop',
    });
    assert.equal(out.domain, 'light');
    assert.equal(out.entityId, 'light.living_main');
    assert.equal(out.action, 'turn_on');
    assert.deepEqual(out.parameters, { brightness_pct: 80 });
  });

  it('rejects disallowed domains like homeassistant.restart', () => {
    assert.throws(
      () => validateActionAllowlist('homeassistant.core', 'restart', {}),
      ValidationError
    );
  });

  it('rejects disallowed actions and out-of-range brightness', () => {
    assert.throws(
      () => validateActionAllowlist('light.living_main', 'delete_all', {}),
      ValidationError
    );
    assert.throws(
      () => validateActionAllowlist('light.living_main', 'turn_on', { brightness_pct: 150 }),
      ValidationError
    );
    assert.throws(
      () => validateActionAllowlist('bad-entity-format', 'turn_on', {}),
      ValidationError
    );
  });
});

describe('createHomeAssistantAdapter', () => {
  it('fails closed when unconfigured', async () => {
    const adapter = createHomeAssistantAdapter({ baseUrl: '', token: '' });
    assert.equal(adapter.isConfigured(), false);
    assert.equal(adapter.getConnectionStatus(), 'unconfigured');
    await assert.rejects(() => adapter.getEntities('home_1'), ValidationError);
  });

  it('reads entities, executes light actions, and receives live WS state_changed updates', async () => {
    mockHa = await startMockHomeAssistant({
      initialEntities: [
        {
          entity_id: 'light.living_main',
          state: 'off',
          attributes: { friendly_name: 'Living Room Main Light' },
        },
        {
          entity_id: 'sensor.uptime',
          state: '1234',
          attributes: { friendly_name: 'Uptime' },
        },
      ],
    });

    const adapter = createHomeAssistantAdapter({
      baseUrl: mockHa.baseUrl,
      token: mockHa.token,
    });

    const entities = await adapter.getEntities('home_1');
    assert.equal(entities.length, 1); // sensor domain filtered out
    assert.equal(entities[0].entityId, 'light.living_main');
    assert.equal(entities[0].on, false);

    // Subscribe to live WS updates
    const updates = [];
    let connectedResolve;
    const connectedPromise = new Promise((resolve) => {
      connectedResolve = resolve;
    });
    const unsubscribe = adapter.subscribeToStates(
      'home_1',
      (upd) => updates.push(upd),
      (status) => {
        if (status === 'connected') connectedResolve();
      }
    );

    await connectedPromise;

    // AURA -> Home Assistant command
    const res = await adapter.callAction('home_1', 'light.living_main', 'turn_on', {
      brightness_pct: 60,
    });
    assert.equal(res.ok, true);
    assert.equal(res.confirmed, true);
    assert.equal(res.state.on, true);
    assert.equal(mockHa.getState('light.living_main').state, 'on');

    // Home Assistant physical switch -> AURA WS callback
    mockHa.simulatePhysicalToggle('light.living_main', 'off');
    await new Promise((r) => setTimeout(r, 150));

    unsubscribe();
    assert.ok(updates.some((u) => u.entityId === 'light.living_main' && u.on === false));

    // Zigbee permit & visual blink test
    const permit = await adapter.startZigbeePermit(120);
    assert.equal(permit.ok, true);
    assert.equal(permit.protocol, 'zha');

    const blink = await adapter.testEntity('light.living_main', 'toggle');
    assert.equal(blink.ok, true);
    assert.equal(blink.state.on, true);
  });
});
