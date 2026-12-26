import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createAuraServer } from '../index.js';
import { startMockHomeAssistant } from './mockHomeAssistant.js';

const cleanups = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop();
    await fn();
  }
});

async function setupEnv({ adminToken = 'test_admin_secret_123' } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-test-'));
  const mockHa = await startMockHomeAssistant({
    token: 'ha_super_secret_token_never_leak',
    initialEntities: [
      {
        entity_id: 'light.home_a_living',
        state: 'off',
        attributes: { friendly_name: 'Home A Living Light' },
      },
      {
        entity_id: 'light.home_b_bedroom',
        state: 'off',
        attributes: { friendly_name: 'Home B Bedroom Light' },
      },
    ],
  });

  const aura = createAuraServer({
    dataDir: tmpDir,
    distDir: tmpDir,
    adminToken,
    allowInsecureDev: false,
    haBaseUrl: mockHa.baseUrl,
    haToken: mockHa.token,
    hardwareProfile: 'intel_n100_mini_pc',
  });

  await new Promise((resolve) => aura.server.listen(0, '127.0.0.1', resolve));
  const { port } = aura.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  cleanups.push(async () => {
    await aura.close();
    await mockHa.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  return { baseUrl, wsUrl, mockHa, aura, adminToken };
}

function waitForMessage(ws, predicate, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WS message timeout')), timeoutMs);
    const handler = (raw) => {
      const msg = JSON.parse(raw.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.off('message', handler);
        resolve(msg);
      }
    };
    ws.on('message', handler);
  });
}

describe('AURA server security, tenant isolation, and bidirectional flow', () => {
  it('fails closed (503) when ADMIN_TOKEN is not configured', async () => {
    const { baseUrl } = await setupEnv({ adminToken: '' });
    const res = await fetch(`${baseUrl}/api/projects`);
    assert.equal(res.status, 503);

    const backupRes = await fetch(`${baseUrl}/api/backup`);
    assert.equal(backupRes.status, 503);

    const syncRes = await fetch(`${baseUrl}/api/sync/cad`);
    assert.equal(syncRes.status, 503);
  });

  it('rejects invalid admin tokens (401), never leaks hub secrets, and blocks path traversal', async () => {
    const { baseUrl, adminToken } = await setupEnv();
    const badRes = await fetch(`${baseUrl}/api/projects`, {
      headers: { 'X-Admin-Token': 'wrong' },
    });
    assert.equal(badRes.status, 401);

    // Save project containing a secret hubToken
    const createRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({
        slug: 'silva-villa',
        homeName: 'Silva Villa',
        hubToken: 'secret_hub_token_xyz',
        localHubUrl: 'http://192.168.1.50:3000',
        homeConfig: { homeName: 'Silva Villa', hubToken: 'nested_secret' },
      }),
    });
    assert.equal(createRes.status, 200);

    // Customer GET must NOT return hubToken
    const getRes = await fetch(`${baseUrl}/api/projects/silva-villa`);
    assert.equal(getRes.status, 200);
    const body = await getRes.json();
    assert.equal(body.hubToken, undefined);
    assert.equal(body.homeConfig.hubToken, undefined);
    assert.equal(JSON.stringify(body).includes('secret_hub_token_xyz'), false);

    // Path traversal blocked
    const travRes = await fetch(`${baseUrl}/..%2Fpackage.json`);
    assert.ok(travRes.status === 403 || travRes.status === 404);
  });

  it('rate-limits repeated failed login attempts (429)', async () => {
    const { baseUrl } = await setupEnv();
    let lastStatus = 0;
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'victim@example.com', password: 'wrongpassword' }),
      });
      lastStatus = r.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('enforces multi-home isolation and bidirectional Home Assistant control + WS updates', async () => {
    const { baseUrl, wsUrl, mockHa, adminToken } = await setupEnv();
    const adminHeaders = { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken };

    // Create two isolated homes
    await fetch(`${baseUrl}/api/admin/homes`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ homeId: 'home_a', displayName: 'Home A' }),
    });
    await fetch(`${baseUrl}/api/admin/homes`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ homeId: 'home_b', displayName: 'Home B' }),
    });

    // Map devices (one installed, one proposed in Home A; one installed in Home B)
    await fetch(`${baseUrl}/api/homes/home_a/mappings`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        mappings: [
          {
            deviceId: 'dev_a_living',
            displayName: 'Home A Living Light',
            deviceType: 'light',
            entityId: 'light.home_a_living',
            installationStatus: 'installed',
          },
          {
            deviceId: 'dev_a_proposed',
            displayName: 'Proposed Garden Light',
            deviceType: 'light',
            entityId: '',
            installationStatus: 'proposed',
          },
        ],
      }),
    });
    await fetch(`${baseUrl}/api/homes/home_b/mappings`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        mappings: [
          {
            deviceId: 'dev_b_bedroom',
            displayName: 'Home B Bedroom Light',
            deviceType: 'light',
            entityId: 'light.home_b_bedroom',
            installationStatus: 'installed',
          },
        ],
      }),
    });

    // Create homeowner accounts
    await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        email: 'alice@home-a.test',
        password: 'AliceStrongPassword1!',
        role: 'customer',
        homeId: 'home_a',
      }),
    });
    await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        email: 'bob@home-b.test',
        password: 'BobStrongPassword1!',
        role: 'customer',
        homeId: 'home_b',
      }),
    });

    const aliceLogin = await (
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@home-a.test', password: 'AliceStrongPassword1!' }),
      })
    ).json();
    const bobLogin = await (
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'bob@home-b.test', password: 'BobStrongPassword1!' }),
      })
    ).json();

    // Hub status never exposes HA token
    const hubStatusRes = await fetch(`${baseUrl}/api/hub/status`, {
      headers: { Authorization: `Bearer ${aliceLogin.token}` },
    });
    const hubStatusText = await hubStatusRes.text();
    assert.equal(hubStatusText.includes('ha_super_secret_token_never_leak'), false);

    // Tenant isolation: Alice CANNOT read or command Home B
    const crossRead = await fetch(`${baseUrl}/api/homes/home_b/devices`, {
      headers: { Authorization: `Bearer ${aliceLogin.token}` },
    });
    assert.equal(crossRead.status, 403);

    const crossAction = await fetch(`${baseUrl}/api/homes/home_b/devices/dev_b_bedroom/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceLogin.token}`,
      },
      body: JSON.stringify({ action: 'turn_on' }),
    });
    assert.equal(crossAction.status, 403);

    // Proposed device CANNOT be actuated (409)
    const proposedRes = await fetch(`${baseUrl}/api/homes/home_a/devices/dev_a_proposed/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceLogin.token}`,
      },
      body: JSON.stringify({ action: 'turn_on' }),
    });
    assert.equal(proposedRes.status, 409);

    // Connect Alice & Bob WebSockets with first-frame auth
    const wsAlice = new WebSocket(wsUrl);
    const wsBob = new WebSocket(wsUrl);
    cleanups.push(async () => {
      wsAlice.terminate();
      wsBob.terminate();
    });
    await Promise.all([
      new Promise((r) => wsAlice.once('open', r)),
      new Promise((r) => wsBob.once('open', r)),
    ]);

    wsAlice.send(JSON.stringify({ type: 'auth', token: aliceLogin.token, homeId: 'home_a' }));
    wsBob.send(JSON.stringify({ type: 'auth', token: bobLogin.token, homeId: 'home_b' }));

    const aliceAuthMsg = await waitForMessage(wsAlice, (m) => m.type === 'auth_result');
    const bobAuthMsg = await waitForMessage(wsBob, (m) => m.type === 'auth_result');
    assert.equal(aliceAuthMsg.ok, true);
    assert.equal(bobAuthMsg.ok, true);

    // Reject WS subscription to another home
    const wsEvil = new WebSocket(wsUrl);
    cleanups.push(async () => wsEvil.terminate());
    await new Promise((r) => wsEvil.once('open', r));
    wsEvil.send(JSON.stringify({ type: 'auth', token: aliceLogin.token, homeId: 'home_b' }));
    const evilAuth = await waitForMessage(wsEvil, (m) => m.type === 'auth_result');
    assert.equal(evilAuth.ok, false);

    // Track Bob's WS messages to confirm he never receives Home A updates
    const bobEvents = [];
    wsBob.on('message', (raw) => bobEvents.push(JSON.parse(raw.toString())));

    // Alice -> HA: turn ON her living room light
    const actionRes = await fetch(`${baseUrl}/api/homes/home_a/devices/dev_a_living/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceLogin.token}`,
      },
      body: JSON.stringify({ action: 'turn_on', parameters: { brightness_pct: 75 } }),
    });
    assert.equal(actionRes.status, 200);
    const actionBody = await actionRes.json();
    assert.equal(actionBody.ok, true);
    assert.equal(actionBody.confirmed, true);
    assert.equal(mockHa.getState('light.home_a_living').state, 'on');

    // Physical switch toggle -> Alice WS receives confirmed OFF; Bob receives nothing
    const aliceUpdatePromise = waitForMessage(
      wsAlice,
      (m) => m.type === 'device_state' && m.deviceId === 'dev_a_living' && m.on === false
    );
    mockHa.simulatePhysicalToggle('light.home_a_living', 'off');
    const aliceUpdate = await aliceUpdatePromise;
    assert.equal(aliceUpdate.homeId, 'home_a');
    assert.equal(aliceUpdate.available, true);

    await new Promise((r) => setTimeout(r, 80));
    assert.equal(
      bobEvents.some((e) => e.homeId === 'home_a' || e.deviceId === 'dev_a_living'),
      false
    );

    // Audit log captured denied cross-home attempt and ok command
    const auditRes = await fetch(`${baseUrl}/api/admin/audit?homeId=home_b`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    const auditBody = await auditRes.json();
    assert.ok(auditBody.events.some((e) => e.action === 'device.action' && e.outcome === 'denied'));
  });

  it('forwards EADDRINUSE cleanly without crashing via unhandled WebSocketServer error', async () => {
    const { aura } = await setupEnv();
    const { port } = aura.server.address();
    const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-eaddr-'));
    const second = createAuraServer({
      dataDir: tmpDir2,
      distDir: tmpDir2,
      adminToken: 'test_admin_secret_123',
    });
    cleanups.push(async () => {
      await second.close();
      fs.rmSync(tmpDir2, { recursive: true, force: true });
    });

    const err = await new Promise((resolve) => {
      second.server.once('error', resolve);
      second.server.listen(port, '127.0.0.1');
    });
    assert.equal(err.code, 'EADDRINUSE');

    // Recover cleanly onto an available port
    await new Promise((resolve) => second.server.listen(0, '127.0.0.1', resolve));
    assert.ok(second.server.address().port > 0);
  });
});
