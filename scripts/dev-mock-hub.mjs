/**
 * AURA Smart Home — Laptop Local Dev Hub with Built-In Mock Home Assistant
 * Lets you test real Sign-In, Entity Discovery, Device Mapping, and live
 * bidirectional control (`Pending -> Confirmed` + simulated wall-switch toggles)
 * on your Windows laptop with zero external hardware.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuraServer } from '../server/index.js';
import { startMockHomeAssistant } from '../server/tests/mockHomeAssistant.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT_DIR, 'data', 'mock-hub'));
const PORT = Number(process.env.PORT || 3000);
const ADMIN_TOKEN = (process.env.ADMIN_TOKEN || '').trim() || `mock_admin_${crypto.randomBytes(6).toString('hex')}`;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const mockHa = await startMockHomeAssistant({
  token: 'mock_ha_internal_token',
  initialEntities: [
    {
      entity_id: 'light.living_room_main',
      state: 'on',
      attributes: { friendly_name: 'Living Room Main Light', brightness: 220 },
    },
    {
      entity_id: 'light.porch_accent',
      state: 'off',
      attributes: { friendly_name: 'Front Porch Accent LED' },
    },
    {
      entity_id: 'fan.living_ceiling_fan',
      state: 'off',
      attributes: { friendly_name: 'Living Room Ceiling Fan', percentage: 0 },
    },
  ],
});

const aura = createAuraServer({
  dataDir: DATA_DIR,
  adminToken: ADMIN_TOKEN,
  allowInsecureDev: false,
  haBaseUrl: mockHa.baseUrl,
  haToken: mockHa.token,
  hardwareProfile: 'laptop_dev',
});

// Seed demo home, mappings, and customer user once
const demoHomeId = 'home_demo_01';
aura.store.createHome({
  homeId: demoHomeId,
  displayName: 'Laptop Demo Home',
  hardwareType: 'laptop_dev',
});

if (!aura.store.findUserByEmail('demo@aura.local')) {
  aura.store.createUser({
    email: 'demo@aura.local',
    password: 'AuraDemo123!',
    role: 'customer',
    displayName: 'Demo Homeowner',
    homeId: demoHomeId,
    membershipRole: 'owner',
  });
}

if (aura.store.getMappingsForHome(demoHomeId).length === 0) {
  aura.store.upsertMappingsForHome(demoHomeId, [
    {
      deviceId: 'gf-hall-light',
      displayName: 'Entry Hall Chandelier',
      roomId: 'GF Living Hall',
      deviceType: 'light',
      floor: 0,
      entityId: 'light.living_room_main',
      installationStatus: 'installed',
    },
    {
      deviceId: 'gf-porch-strip',
      displayName: 'Front Porch Accent',
      roomId: 'Front Porch',
      deviceType: 'strip',
      floor: 0,
      entityId: 'light.porch_accent',
      installationStatus: 'installed',
    },
    {
      deviceId: 'f1-living-fan',
      displayName: '1F Living Fan',
      roomId: '1F Living Lounge',
      deviceType: 'fan',
      floor: 1,
      entityId: 'fan.living_ceiling_fan',
      installationStatus: 'installed',
    },
  ]);
}

aura.server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('=== AURA Smart Home — Laptop Mock Hub Ready ===');
  console.log(`3D Customer App : http://localhost:${PORT}/`);
  console.log(`2D CAD Studio   : http://localhost:${PORT}/cad/`);
  console.log(`Mock HA Backend : ${mockHa.baseUrl}`);
  console.log('');
  console.log('Customer Sign-In (click "Sign In" in the 3D app):');
  console.log('  Email    : demo@aura.local');
  console.log('  Password : AuraDemo123!');
  console.log(`  Home ID  : ${demoHomeId}`);
  console.log('');
  console.log(`Installer Admin Token (for Setup -> Entity Mapper): ${ADMIN_TOKEN}`);
  console.log('Press Ctrl+C to stop.');
  console.log('');
});

const shutdown = async () => {
  await aura.close();
  await mockHa.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
