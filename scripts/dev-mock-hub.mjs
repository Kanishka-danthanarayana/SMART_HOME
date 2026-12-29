/**
 * AURA Smart Home — Laptop Local Hub with Built-In Mock Home Assistant Fallback
 * Loads `.env` (`DATA_DIR`, `PORT`, `ADMIN_TOKEN`), syncs latest customer projects from
 * the Desktop App's `projects-db.json` if newer, seeds each project's Home + owner login
 * + simulated Home Assistant entities, and serves LAN & Phone apps on port 3000.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuraServer } from '../server/index.js';
import { startMockHomeAssistant } from '../server/tests/mockHomeAssistant.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function loadDotEnv(envPath) {
  try {
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore malformed .env
  }
}

loadDotEnv(path.join(ROOT_DIR, '.env'));

const DATA_DIR = path.resolve(ROOT_DIR, process.env.DATA_DIR || path.join('data', 'mock-hub'));
const PORT = Number(process.env.PORT || 3000);
const ADMIN_TOKEN = (process.env.ADMIN_TOKEN || '').trim() || `mock_admin_${crypto.randomBytes(6).toString('hex')}`;
const DEFAULT_OWNER_PASSWORD = process.env.LAPTOP_HUB_PASSWORD || 'AuraHome2026!';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

/**
 * Keep DATA_DIR/projects-db.json synchronized with Desktop Studio's projects-db.json
 * (merges per slug, preferring whichever copy has the newer `updatedAt`).
 */
function syncDesktopProjectsDb(hubProjectsPath) {
  const desktopDbPath = process.env.APPDATA
    ? path.join(process.env.APPDATA, 'aura-smart-home-desktop', 'data', 'projects-db.json')
    : '';
  if (!desktopDbPath || !fs.existsSync(desktopDbPath)) {
    return readJsonSafe(hubProjectsPath);
  }

  const hubDb = readJsonSafe(hubProjectsPath);
  const desktopDb = readJsonSafe(desktopDbPath);
  let changed = false;

  for (const [slug, desktopRow] of Object.entries(desktopDb)) {
    if (!desktopRow || typeof desktopRow !== 'object') continue;
    const hubRow = hubDb[slug];
    const dUpdated = Number(desktopRow.updatedAt) || 0;
    const hUpdated = Number(hubRow?.updatedAt) || 0;
    if (!hubRow || dUpdated > hUpdated) {
      hubDb[slug] = { ...desktopRow };
      changed = true;
    }
  }

  if (changed) {
    fs.mkdirSync(path.dirname(hubProjectsPath), { recursive: true });
    const tmp = `${hubProjectsPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(hubDb, null, 2), 'utf-8');
    fs.renameSync(tmp, hubProjectsPath);
  }
  return hubDb;
}

function readJsonSafe(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function toSafeEntityToken(raw) {
  return String(raw || 'device')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'device';
}

function mapDeviceKindToDomain(kind) {
  if (kind === 'fan') return 'fan';
  if (kind === 'ac') return 'climate';
  if (kind === 'tv') return 'media_player';
  if (kind === 'cover' || kind === 'gate' || kind === 'door') return 'cover';
  return 'light';
}

function buildMockEntitiesForProjects(projectsDb) {
  const entities = new Map([
    [
      'light.living_room_main',
      {
        entity_id: 'light.living_room_main',
        state: 'on',
        attributes: { friendly_name: 'Living Room Main Light', brightness: 220 },
      },
    ],
    [
      'light.porch_accent',
      {
        entity_id: 'light.porch_accent',
        state: 'off',
        attributes: { friendly_name: 'Front Porch Accent LED' },
      },
    ],
    [
      'fan.living_ceiling_fan',
      {
        entity_id: 'fan.living_ceiling_fan',
        state: 'off',
        attributes: { friendly_name: 'Living Room Ceiling Fan', percentage: 0 },
      },
    ],
  ]);

  const projectPlans = [];

  for (const [slug, row] of Object.entries(projectsDb)) {
    if (!row || typeof row !== 'object') continue;
    const rawDevices =
      Array.isArray(row.aiBlueprint?.smartDevices) && row.aiBlueprint.smartDevices.length > 0
        ? row.aiBlueprint.smartDevices
        : Array.isArray(row.cadProject?.devices)
        ? row.cadProject.devices
        : [];
    const layers = row.aiBlueprint?.layers || row.cadProject?.layers || [];
    const floorLayers = [...layers]
      .filter((l) => l.kind === 'floor')
      .sort((a, b) => (a.elevationMeters || 0) - (b.elevationMeters || 0));
    const floorIdxByLayer = new Map(floorLayers.map((l, idx) => [l.id, idx]));

    const slugToken = toSafeEntityToken(slug);
    const devices = rawDevices.map((sd, idx) => {
      const deviceId = sd.deviceId || sd.id || `dev_${slugToken}_${idx + 1}`;
      const domain = mapDeviceKindToDomain(sd.kind);
      const nameToken = toSafeEntityToken(sd.name || `${sd.kind || 'bulb'}_${idx + 1}`);
      let entityId = sd.entityId && sd.entityId.includes('.') ? sd.entityId : `${domain}.${slugToken}_${nameToken}`;
      if (entities.has(entityId)) {
        entityId = `${domain}.${slugToken}_${nameToken}_${idx + 1}`;
      }
      if (!entities.has(entityId)) {
        entities.set(entityId, {
          entity_id: entityId,
          state: domain === 'light' ? 'on' : 'off',
          attributes: {
            friendly_name: `${row.homeName || slug} — ${sd.name || `Device ${idx + 1}`}`,
            ...(domain === 'light' ? { brightness: 230 } : {}),
            ...(domain === 'fan' ? { percentage: 0 } : {}),
          },
        });
      }
      return {
        deviceId,
        displayName: sd.name || `Device ${idx + 1}`,
        roomId: sd.room || floorLayers[floorIdxByLayer.get(sd.layerId) ?? 0]?.name || 'Living Area',
        deviceType: sd.kind === 'fan' ? 'fan' : sd.kind === 'ac' ? 'ac' : sd.kind === 'tv' ? 'tv' : sd.kind === 'strip' ? 'strip' : 'light',
        floor: floorIdxByLayer.get(sd.layerId) ?? 0,
        entityId,
        installationStatus: 'installed',
      };
    });

    projectPlans.push({
      slug,
      homeId: `home_${slug}`,
      displayName: row.homeName || row.customerName || slug,
      devices,
    });
  }

  return { initialEntities: Array.from(entities.values()), projectPlans };
}

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return null;
}

const projectsDbPath = path.join(DATA_DIR, 'projects-db.json');
const projectsDb = syncDesktopProjectsDb(projectsDbPath);

// Ensure every project has simple default customer login credentials (customer1, customer2... / 0000)
let dbCredsUpdated = false;
const sortedSlugs = Object.keys(projectsDb).sort(
  (a, b) => (Number(projectsDb[b]?.updatedAt) || 0) - (Number(projectsDb[a]?.updatedAt) || 0)
);
const takenUsernames = new Set(
  sortedSlugs.map((s) => String(projectsDb[s]?.username || '').trim().toLowerCase()).filter(Boolean)
);
let custCounter = 1;
for (const slug of sortedSlugs) {
  const row = projectsDb[slug];
  if (!row || typeof row !== 'object') continue;
  if (!row.username) {
    while (takenUsernames.has(`customer${custCounter}`)) custCounter++;
    row.username = `customer${custCounter}`;
    takenUsernames.add(row.username);
    dbCredsUpdated = true;
  }
  if (!row.pin) {
    row.pin = '0000';
    dbCredsUpdated = true;
  }
}
if (dbCredsUpdated) {
  const tmp = `${projectsDbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(projectsDb, null, 2), 'utf-8');
  fs.renameSync(tmp, projectsDbPath);
}

const { initialEntities, projectPlans } = buildMockEntitiesForProjects(projectsDb);

const mockHa = await startMockHomeAssistant({
  token: 'mock_ha_internal_token',
  initialEntities,
});

const aura = createAuraServer({
  dataDir: DATA_DIR,
  projectsDbPath,
  adminToken: ADMIN_TOKEN,
  allowInsecureDev: false,
  haBaseUrl: mockHa.baseUrl,
  haToken: mockHa.token,
  hardwareProfile: process.env.HARDWARE_PROFILE || 'laptop_dev',
});

// Seed built-in demo home once
const demoHomeId = 'home_demo_01';
aura.store.createHome({
  homeId: demoHomeId,
  displayName: 'Laptop Demo Home',
  hardwareType: process.env.HARDWARE_PROFILE || 'laptop_dev',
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

// Seed every CAD project home, owner login, and smart-device mappings
const seededOwners = [];
for (const plan of projectPlans) {
  const row = projectsDb[plan.slug] || {};
  const customerUsername = String(row.username || plan.slug).trim().toLowerCase();
  const customerPassword = String(row.pin || '0000').trim() || '0000';

  aura.store.createHome({
    homeId: plan.homeId,
    displayName: plan.displayName,
    projectSlug: plan.slug,
    hardwareType: process.env.HARDWARE_PROFILE || 'laptop_dev',
  });

  // Primary simple customer username/password (e.g. customer1 / 0000)
  let simpleUser = aura.store.findUserByEmail(customerUsername);
  if (!simpleUser) {
    simpleUser = aura.store.createUser({
      username: customerUsername,
      email: customerUsername,
      password: customerPassword,
      role: 'customer',
      displayName: plan.displayName,
      homeId: plan.homeId,
      membershipRole: 'owner',
    });
  } else {
    aura.store.assignMembership({ userId: simpleUser.userId, homeId: plan.homeId, role: 'owner' });
  }

  // Keep legacy @aura.local login working if used
  const firstWord = toSafeEntityToken(plan.slug.split(/[-_]/)[0] || plan.slug);
  const ownerEmail = `${firstWord}@aura.local`;
  let ownerUser = aura.store.findUserByEmail(ownerEmail);
  if (!ownerUser) {
    ownerUser = aura.store.createUser({
      email: ownerEmail,
      password: DEFAULT_OWNER_PASSWORD,
      role: 'customer',
      displayName: plan.displayName,
      homeId: plan.homeId,
      membershipRole: 'owner',
    });
  } else {
    aura.store.assignMembership({ userId: ownerUser.userId, homeId: plan.homeId, role: 'owner' });
  }

  const existingMappings = aura.store.getMappingsForHome(plan.homeId);
  const existingById = new Map(existingMappings.map((m) => [m.deviceId, m]));
  const merged = plan.devices.map((d) => {
    const prev = existingById.get(d.deviceId);
    return prev && prev.entityId ? prev : d;
  });
  if (merged.length > 0) {
    aura.store.upsertMappingsForHome(plan.homeId, merged);
  }

  seededOwners.push({
    slug: plan.slug,
    homeId: plan.homeId,
    displayName: plan.displayName,
    customerUsername,
    customerPassword,
    ownerEmail,
    deviceCount: merged.length,
  });
}

aura.server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log('');
  console.log('=== AURA Smart Home — Laptop Hub Ready ===');
  console.log(`Data Folder     : ${DATA_DIR}`);
  console.log(`3D Customer App : http://localhost:${PORT}/`);
  console.log(`2D CAD Studio   : http://localhost:${PORT}/cad/`);
  if (lanIp) {
    console.log(`Phone (Wi-Fi)   : http://${lanIp}:${PORT}/`);
  }
  console.log(`HA Backend      : ${mockHa.baseUrl} (Built-in Simulator until real HA_TOKEN is set in .env)`);
  console.log('');
  for (const o of seededOwners) {
    const urlBase = lanIp ? `http://${lanIp}:${PORT}` : `http://localhost:${PORT}`;
    console.log(`Project: ${o.displayName} (${o.deviceCount} devices ready)`);
    console.log(`  Phone App Link : ${urlBase}/?home=${o.slug}&app=1`);
    console.log(`  Simple Login   : ${o.customerUsername} / ${o.customerPassword}`);
    console.log(`  Legacy Login   : ${o.ownerEmail} / ${DEFAULT_OWNER_PASSWORD}`);
    console.log('');
  }
  console.log(`Demo Sign-In     : demo@aura.local / AuraDemo123! (home: ${demoHomeId})`);
  console.log(`Admin Token      : ${ADMIN_TOKEN}`);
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
