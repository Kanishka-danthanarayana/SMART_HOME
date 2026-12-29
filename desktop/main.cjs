const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let mainWindow = null;
let hubInstance = null;
let mockHaInstance = null;
let boundPort = 3000;
let currentSettings = null;
let mockToggleState = new Map();
let projectsStoreMod = null;

// Single-instance lock: focusing the existing window instead of launching a duplicate on port 3000
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function getResourcesRoot() {
  return app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
}

function getDataDir() {
  return app.isPackaged
    ? path.join(app.getPath('userData'), 'data')
    : path.join(getResourcesRoot(), 'data', 'aura-data');
}

function getProjectsDbPath() {
  return path.join(getDataDir(), 'projects-db.json');
}

function getSettingsPath() {
  return path.join(getDataDir(), 'desktop-hub-settings.json');
}

async function getProjectsStore() {
  if (!projectsStoreMod) {
    projectsStoreMod = await import(
      pathToFileURL(path.join(getResourcesRoot(), 'shared', 'projectsFileStore.mjs')).href
    );
  }
  return projectsStoreMod;
}

function createBlankCadProject(projectName) {
  return {
    projectName: projectName || 'New Smart Home Project',
    gridSizeMeters: 0.5,
    autoStraighten: true,
    snapToGrid: true,
    layers: [
      { id: 'ground', name: 'Ground Floor', kind: 'floor', elevationMeters: 0, visible: true, opacity: 1 },
      { id: 'floor-1', name: '1st Floor', kind: 'floor', elevationMeters: 3.0, visible: true, opacity: 0.5 },
      {
        id: 'roof',
        name: 'Roof 1',
        kind: 'roof',
        parentLayerId: 'floor-1',
        roofOrder: 1,
        elevationMeters: 5.7,
        visible: true,
        opacity: 0.7,
      },
    ],
    activeLayerId: 'ground',
    referenceImage: null,
    lines: [],
    rects: [],
    poles: [],
    roofPoints: [],
    floorZones: [],
    devices: [],
  };
}

function buildBlueprintFromCad(proj) {
  const lines = Array.isArray(proj.lines) ? proj.lines : [];
  const rects = Array.isArray(proj.rects) ? proj.rects : [];
  const layers = Array.isArray(proj.layers) ? proj.layers : [];
  return {
    schema: 'aura-2d-cad-v1',
    projectName: proj.projectName || 'Smart Home',
    units: 'meters',
    coordinateSystem: {
      x: 'left-to-right',
      y: 'top-to-bottom (front-to-back)',
    },
    gridSizeMeters: proj.gridSizeMeters || 0.5,
    layers: layers.map((l) => ({
      id: l.id,
      name: l.name,
      kind: l.kind,
      elevationMeters: l.elevationMeters,
      ...(l.kind === 'roof'
        ? {
            parentFloorId: l.parentLayerId,
            roofOrder: l.roofOrder ?? 1,
          }
        : {}),
    })),
    walls: lines.filter((l) => l.kind === 'wall'),
    windows: lines.filter((l) => l.kind === 'window'),
    wallOpenings: lines.filter((l) => l.kind === 'wall_opening'),
    doors: lines.filter((l) => l.kind === 'door'),
    glassWalls: lines.filter((l) => l.kind === 'glass'),
    fences: lines.filter((l) => l.kind === 'fence'),
    balconyEdges: lines.filter((l) => l.kind === 'balcony'),
    floorSlabs: lines.filter((l) => l.kind === 'floor_slab'),
    floorCuts: lines.filter((l) => l.kind === 'floor_cut'),
    floorZones: proj.floorZones || [],
    balconies: rects.filter((r) => r.kind === 'balcony'),
    poles: proj.poles || [],
    staircases: rects.filter((r) => r.kind === 'staircase'),
    roof: {
      slopes: rects.filter((r) => r.kind === 'roof_slope'),
      edgesAndRidges: lines.filter((l) => l.kind === 'roof_ridge'),
      heightPoints: proj.roofPoints || [],
    },
    smartDevices: proj.devices || [],
  };
}

const DEFAULT_CLOUD_URL = 'https://aura-smart-home-642.pages.dev';

function readDotEnvAdminToken() {
  try {
    const envPath = path.join(getResourcesRoot(), '.env');
    if (!fs.existsSync(envPath)) return '';
    const raw = fs.readFileSync(envPath, 'utf-8');
    const m = raw.match(/^ADMIN_TOKEN=(.+)$/m);
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}

function loadSettings() {
  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const settingsPath = getSettingsPath();
  if (fs.existsSync(settingsPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const version = Number(parsed.settingsVersion || 1);
        const upgraded = {
          settingsVersion: 2,
          mode: version < 2 ? 'real' : (parsed.mode === 'mock' ? 'mock' : 'real'),
          haBaseUrl: String(parsed.haBaseUrl || 'http://127.0.0.1:8123'),
          haToken: String(parsed.haToken || ''),
          hardwareProfile: String(parsed.hardwareProfile || 'universal'),
          adminToken:
            String(parsed.adminToken || '').trim() ||
            `aura_adm_${crypto.randomBytes(12).toString('hex')}`,
          cloudUrl: String(parsed.cloudUrl || DEFAULT_CLOUD_URL).trim().replace(/\/+$/, ''),
          cloudAdminToken: String(parsed.cloudAdminToken ?? '').trim() || readDotEnvAdminToken(),
        };
        if (version < 2) {
          fs.writeFileSync(settingsPath, JSON.stringify(upgraded, null, 2), 'utf-8');
        }
        return upgraded;
      }
    } catch {
      // fall through
    }
  }
  const fresh = {
    settingsVersion: 2,
    mode: 'real',
    haBaseUrl: 'http://127.0.0.1:8123',
    haToken: '',
    hardwareProfile: 'universal',
    adminToken: `aura_adm_${crypto.randomBytes(12).toString('hex')}`,
    cloudUrl: DEFAULT_CLOUD_URL,
    cloudAdminToken: readDotEnvAdminToken(),
  };
  fs.writeFileSync(settingsPath, JSON.stringify(fresh, null, 2), 'utf-8');
  return fresh;
}

function saveSettings(next) {
  currentSettings = { ...currentSettings, ...next };
  fs.mkdirSync(getDataDir(), { recursive: true });
  fs.writeFileSync(getSettingsPath(), JSON.stringify(currentSettings, null, 2), 'utf-8');
  return currentSettings;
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

async function seedPreviousBlueprintIfEmpty() {
  const store = await getProjectsStore();
  const dbPath = getProjectsDbPath();
  const existing = store.readLocalProjects(dbPath);
  if (existing.length > 0) return;

  const syncCadPath = path.join(getResourcesRoot(), 'shared', 'sync', 'live-cad-project.json');
  if (!fs.existsSync(syncCadPath)) return;

  try {
    const raw = JSON.parse(fs.readFileSync(syncCadPath, 'utf-8'));
    const cadProject = raw?.data?.project;
    if (!cadProject || !Array.isArray(cadProject.layers)) return;
    const aiBlueprint = raw?.data?.aiBlueprint || buildBlueprintFromCad(cadProject);
    const homeName = cadProject.projectName || 'Customer Home Blueprint';
    store.upsertLocalProject(dbPath, {
      slug: store.sanitizeSlug(homeName) || 'customer-home-blueprint',
      homeName,
      customerName: 'Imported Existing Blueprint',
      hardwareProfile: 'universal',
      stage: 'cad',
      notes: 'Automatically imported from shared/sync/live-cad-project.json.',
      cadProject,
      aiBlueprint,
      updatedAt: Number(raw.updatedAt) || Date.now(),
    });
  } catch {
    // ignore malformed seed
  }
}

async function stopEmbeddedHub() {
  if (hubInstance) {
    try {
      await hubInstance.close();
    } catch {
      // ignore
    }
    hubInstance = null;
  }
  if (mockHaInstance) {
    try {
      await mockHaInstance.close();
    } catch {
      // ignore
    }
    mockHaInstance = null;
  }
}

async function startEmbeddedHub() {
  await stopEmbeddedHub();
  const resourcesRoot = getResourcesRoot();
  const dataDir = getDataDir();
  const distDir = path.join(resourcesRoot, 'dist');

  const serverMod = await import(pathToFileURL(path.join(resourcesRoot, 'server', 'index.js')).href);

  let haBaseUrl = currentSettings.haBaseUrl;
  let haToken = currentSettings.haToken;

  if (currentSettings.mode === 'mock') {
    const mockMod = await import(pathToFileURL(path.join(__dirname, 'mockHa.mjs')).href);
    mockHaInstance = await mockMod.startDesktopMockHa({
      token: 'desktop_mock_ha_token',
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
    mockToggleState = new Map([
      ['light.living_room_main', 'on'],
      ['light.porch_accent', 'off'],
      ['fan.living_ceiling_fan', 'off'],
    ]);
    haBaseUrl = mockHaInstance.baseUrl;
    haToken = mockHaInstance.token;
  }

  hubInstance = serverMod.createAuraServer({
    dataDir,
    distDir,
    adminToken: currentSettings.adminToken,
    allowInsecureDev: false,
    haBaseUrl,
    haToken,
    hardwareProfile: currentSettings.hardwareProfile,
  });

  if (currentSettings.mode === 'mock') {
    const homeId = 'home_demo_01';
    hubInstance.store.createHome({
      homeId,
      displayName: 'Laptop Demo Home',
      hardwareType: currentSettings.hardwareProfile,
    });
    if (!hubInstance.store.findUserByEmail('demo@aura.local')) {
      hubInstance.store.createUser({
        email: 'demo@aura.local',
        password: 'AuraDemo123!',
        role: 'customer',
        displayName: 'Demo Homeowner',
        homeId,
        membershipRole: 'owner',
      });
    }
    if (hubInstance.store.getMappingsForHome(homeId).length === 0) {
      hubInstance.store.upsertMappingsForHome(homeId, [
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
  }

  // Try 3000 -> 3001 -> OS-assigned free port cleanly on EADDRINUSE
  const listenOnPort = (portToTry) =>
    new Promise((resolve, reject) => {
      const onError = (err) => {
        hubInstance.server.removeListener('error', onError);
        reject(err);
      };
      hubInstance.server.once('error', onError);
      hubInstance.server.listen(portToTry, '0.0.0.0', () => {
        hubInstance.server.removeListener('error', onError);
        boundPort = hubInstance.server.address().port;
        resolve(boundPort);
      });
    });

  try {
    await listenOnPort(3000);
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') {
      try {
        await listenOnPort(3001);
      } catch (err2) {
        if (err2 && err2.code === 'EADDRINUSE') {
          await listenOnPort(0);
        } else {
          throw err2;
        }
      }
    } else {
      throw err;
    }
  }
}

function buildStatusPayload() {
  const lanIp = getLanIp();
  return {
    port: boundPort,
    localUrl: `http://127.0.0.1:${boundPort}/`,
    cadUrl: `http://127.0.0.1:${boundPort}/cad/`,
    lanUrl: lanIp ? `http://${lanIp}:${boundPort}/` : null,
    mode: currentSettings.mode,
    haBaseUrl: currentSettings.haBaseUrl,
    hasHaToken: Boolean(currentSettings.haToken),
    hardwareProfile: currentSettings.hardwareProfile,
    adminToken: currentSettings.adminToken,
    haStatus: hubInstance ? hubInstance.haAdapter.getConnectionStatus() : 'disconnected',
    dataDir: getDataDir(),
    demoCredentials:
      currentSettings.mode === 'mock'
        ? { email: 'demo@aura.local', password: 'AuraDemo123!', homeId: 'home_demo_01' }
        : null,
  };
}

function createWindow() {
  Menu.setApplicationMenu(null);
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1040,
    minHeight: 680,
    backgroundColor: '#08090e',
    title: 'AURA Smart Home Studio',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'shell', 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ==================== Cloudflare D1 Online Sync & Backup ====================

function getCloudConfig() {
  const cloudUrl = String(currentSettings?.cloudUrl || DEFAULT_CLOUD_URL).trim().replace(/\/+$/, '');
  const cloudAdminToken = String(currentSettings?.cloudAdminToken || '').trim();
  return {
    cloudUrl,
    cloudAdminToken,
    configured: Boolean(cloudUrl && cloudAdminToken),
  };
}

function stripHeavyMediaForCloud(cadProject) {
  if (!cadProject || typeof cadProject !== 'object') return {};
  const ref = cadProject.referenceImage;
  if (ref && typeof ref.dataUrl === 'string' && ref.dataUrl.length > 180_000) {
    return { ...cadProject, referenceImage: { ...ref, dataUrl: '' } };
  }
  return cadProject;
}

async function pushProjectToCloud(project, explicitPin = '') {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured || !project?.slug) return { ok: false, error: 'Cloud Sync not configured' };

  const lanIp = getLanIp();
  const body = {
    slug: project.slug,
    username: project.username || '',
    customerName: project.customerName || project.homeName || project.slug,
    homeName: project.homeName || project.slug,
    localHubUrl: project.localHubUrl || (lanIp ? `ws://${lanIp}:${boundPort}/ws` : ''),
    remoteHubUrl: project.remoteHubUrl || '',
    pin: explicitPin,
    cadProject: stripHeavyMediaForCloud(project.cadProject || {}),
    aiBlueprint: project.aiBlueprint || {},
    homeConfig: project.homeConfig || {},
    studioMeta: {
      address: project.address || '',
      phone: project.phone || '',
      phone2: project.phone2 || '',
      notes: project.notes || '',
      stage: project.stage || 'survey',
      hardwareProfile: project.hardwareProfile || 'universal',
      quoteConfig: project.quoteConfig || null,
    },
  };

  try {
    const res = await fetch(`${cloudUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': cloudAdminToken,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };
    return { ok: true, slug: data.slug, updatedAt: data.updatedAt };
  } catch (err) {
    return { ok: false, error: err?.message || 'Cloud unreachable' };
  }
}

async function deleteProjectFromCloud(slug) {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured || !slug) return false;
  try {
    const res = await fetch(`${cloudUrl}/api/projects/${encodeURIComponent(slug)}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Token': cloudAdminToken },
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchCloudProjectDetail(slug) {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured || !slug) return null;
  try {
    const res = await fetch(`${cloudUrl}/api/projects/${encodeURIComponent(slug)}?admin=1`, {
      headers: { 'X-Admin-Token': cloudAdminToken },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function mergeCloudDetailIntoLocal(store, dbPath, detail, existingLocal) {
  const meta = detail.studioMeta && typeof detail.studioMeta === 'object' ? detail.studioMeta : {};
  let cadProject = detail.cadProject && typeof detail.cadProject === 'object' ? detail.cadProject : existingLocal?.cadProject || {};
  if (
    existingLocal?.cadProject?.referenceImage?.dataUrl &&
    cadProject?.referenceImage &&
    !cadProject.referenceImage.dataUrl
  ) {
    cadProject = {
      ...cadProject,
      referenceImage: existingLocal.cadProject.referenceImage,
    };
  }
  return store.upsertLocalProject(dbPath, {
    slug: detail.slug,
    username: detail.username ?? existingLocal?.username ?? '',
    pin: existingLocal?.pin ?? '',
    homeName: detail.homeName || existingLocal?.homeName || detail.slug,
    customerName: detail.customerName || existingLocal?.customerName || detail.homeName || detail.slug,
    address: meta.address ?? existingLocal?.address ?? '',
    phone: meta.phone ?? existingLocal?.phone ?? '',
    phone2: meta.phone2 ?? existingLocal?.phone2 ?? '',
    notes: meta.notes ?? existingLocal?.notes ?? '',
    stage: meta.stage ?? existingLocal?.stage ?? 'cad',
    hardwareProfile: meta.hardwareProfile ?? existingLocal?.hardwareProfile ?? 'universal',
    quoteConfig: meta.quoteConfig !== undefined ? meta.quoteConfig : existingLocal?.quoteConfig ?? null,
    localHubUrl: detail.localHubUrl ?? existingLocal?.localHubUrl ?? '',
    remoteHubUrl: detail.remoteHubUrl ?? existingLocal?.remoteHubUrl ?? '',
    cadProject,
    aiBlueprint: detail.aiBlueprint || existingLocal?.aiBlueprint || {},
    homeConfig: detail.homeConfig || existingLocal?.homeConfig || {},
    hasPin: Boolean(detail.hasPin),
    updatedAt: Number(detail.updatedAt) || Date.now(),
  });
}

async function syncWithCloud() {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured) return { synced: false, error: 'Cloud Admin Token not configured' };

  const store = await getProjectsStore();
  const dbPath = getProjectsDbPath();
  try {
    const res = await fetch(`${cloudUrl}/api/projects`, {
      headers: { 'X-Admin-Token': cloudAdminToken },
      signal: AbortSignal.timeout(4500),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { synced: false, error: data.error || `HTTP ${res.status}` };

    const cloudList = Array.isArray(data.projects) ? data.projects : [];
    const cloudSlugs = new Set(cloudList.map((c) => c.slug));

    for (const c of cloudList) {
      const existing = store.getLocalProject(dbPath, c.slug);
      if (!existing || Number(c.updatedAt || 0) > Number(existing.updatedAt || 0)) {
        const detail = await fetchCloudProjectDetail(c.slug);
        if (detail && detail.slug) {
          mergeCloudDetailIntoLocal(store, dbPath, detail, existing);
        }
      }
    }

    const localProjects = store.readLocalProjects(dbPath);
    for (const lp of localProjects) {
      if (!cloudSlugs.has(lp.slug)) {
        const full = store.getLocalProject(dbPath, lp.slug);
        if (full) await pushProjectToCloud(full, full.pin || '0000');
      }
    }
    return { synced: true, count: Math.max(cloudList.length, localProjects.length) };
  } catch (err) {
    return { synced: false, error: err?.message || 'Offline' };
  }
}

// ==================== Project Management IPC ====================

ipcMain.handle('projects:list', async () => {
  await syncWithCloud();
  const store = await getProjectsStore();
  return store.readLocalProjects(getProjectsDbPath());
});

ipcMain.handle('projects:get', async (_evt, slug) => {
  const store = await getProjectsStore();
  const dbPath = getProjectsDbPath();
  const existing = store.getLocalProject(dbPath, slug);
  const detail = await fetchCloudProjectDetail(slug);
  if (detail && detail.slug && (!existing || Number(detail.updatedAt || 0) >= Number(existing.updatedAt || 0))) {
    mergeCloudDetailIntoLocal(store, dbPath, detail, existing);
  }
  const proj = store.getLocalProject(dbPath, slug);
  if (!proj) return null;
  return { ...proj, hasPin: proj.hasPin ?? Boolean(proj.pin) };
});

ipcMain.handle('projects:create', async (_evt, payload) => {
  const store = await getProjectsStore();
  const displayName = String(payload?.name || payload?.homeName || payload?.customerName || 'New Customer').trim();
  const baseSlug = store.sanitizeSlug(payload?.slug || displayName) || `home-${Date.now()}`;
  const dbPath = getProjectsDbPath();
  let slug = baseSlug;
  let n = 2;
  while (store.getLocalProject(dbPath, slug)) {
    slug = `${baseSlug}-${n++}`;
  }

  const cadProject = createBlankCadProject(displayName);
  const aiBlueprint = buildBlueprintFromCad(cadProject);
  const username = store.sanitizeUsername(payload?.username || '') || store.nextCustomerUsername(dbPath);
  const pin = String(payload?.pin ?? '0000').trim() || '0000';
  const saved = store.upsertLocalProject(dbPath, {
    slug,
    username,
    pin,
    hasPin: true,
    homeName: displayName,
    customerName: displayName,
    phone: String(payload?.phone || '').trim(),
    phone2: String(payload?.phone2 || '').trim(),
    address: String(payload?.address || '').trim(),
    notes: String(payload?.notes || '').trim(),
    remoteHubUrl: String(payload?.remoteHubUrl || '').trim(),
    hardwareProfile: String(payload?.hardwareProfile || 'universal').trim(),
    stage: 'survey',
    cadProject,
    aiBlueprint,
    updatedAt: Date.now(),
  });

  if (hubInstance) {
    const homeId = `home_${slug}`;
    hubInstance.store.createHome({
      homeId,
      displayName,
      projectSlug: slug,
      hardwareType: saved.hardwareProfile,
    });
    const existingOwner = hubInstance.store.findUserByEmail(username);
    if (!existingOwner) {
      hubInstance.store.createUser({
        username,
        email: username,
        password: pin,
        role: 'customer',
        displayName,
        homeId,
        membershipRole: 'owner',
      });
    } else {
      hubInstance.store.assignMembership({ userId: existingOwner.userId, homeId, role: 'owner' });
    }
  }

  const fullCreated = store.getLocalProject(dbPath, slug);
  await pushProjectToCloud(fullCreated, pin);
  return fullCreated;
});

ipcMain.handle('projects:save', async (_evt, payload) => {
  const store = await getProjectsStore();
  const dbPath = getProjectsDbPath();
  const slug = store.sanitizeSlug(payload?.slug || payload?.name || payload?.homeName || '');
  if (!slug) throw new Error('Project slug is required');

  const existing = store.getLocalProject(dbPath, slug);
  const displayName = String(payload.name ?? payload.homeName ?? existing?.homeName ?? slug).trim();
  const cadProject = payload.cadProject ?? existing?.cadProject ?? createBlankCadProject(displayName);
  const aiBlueprint = payload.aiBlueprint ?? buildBlueprintFromCad(cadProject);

  const username =
    payload.username !== undefined
      ? store.sanitizeUsername(payload.username) || store.nextCustomerUsername(dbPath)
      : existing?.username || store.nextCustomerUsername(dbPath);
  const explicitPin = typeof payload.pin === 'string' ? payload.pin.trim() : '';
  const storedPin = explicitPin || existing?.pin || (existing?.hasPin ? '' : '0000');

  store.upsertLocalProject(dbPath, {
    slug,
    username,
    pin: storedPin,
    hasPin: Boolean(storedPin || existing?.hasPin),
    homeName: displayName,
    customerName: String(payload.customerName ?? displayName).trim(),
    phone: payload.phone ?? existing?.phone ?? '',
    phone2: payload.phone2 ?? existing?.phone2 ?? '',
    address: payload.address ?? existing?.address ?? '',
    notes: payload.notes ?? existing?.notes ?? '',
    remoteHubUrl: payload.remoteHubUrl ?? existing?.remoteHubUrl ?? '',
    hardwareProfile: payload.hardwareProfile ?? existing?.hardwareProfile ?? 'universal',
    stage: payload.stage ?? existing?.stage,
    cadProject,
    aiBlueprint,
    quoteConfig: payload.quoteConfig !== undefined ? payload.quoteConfig : existing?.quoteConfig ?? null,
    updatedAt: Date.now(),
  });

  if (hubInstance && username) {
    const homeId = `home_${slug}`;
    hubInstance.store.createHome({
      homeId,
      displayName,
      projectSlug: slug,
      hardwareType: payload.hardwareProfile ?? existing?.hardwareProfile ?? 'universal',
    });
    const existingOwner = hubInstance.store.findUserByEmail(username);
    if (existingOwner) {
      if (explicitPin) {
        hubInstance.store.resetUserPassword(existingOwner.userId, explicitPin);
      }
      hubInstance.store.assignMembership({ userId: existingOwner.userId, homeId, role: 'owner' });
    } else {
      hubInstance.store.createUser({
        username,
        email: username,
        password: storedPin || '0000',
        role: 'customer',
        displayName,
        homeId,
        membershipRole: 'owner',
      });
    }
  }

  const savedProj = store.getLocalProject(dbPath, slug);
  const cloudRes = await pushProjectToCloud(savedProj, explicitPin);
  return {
    ok: true,
    project: savedProj,
    cloudSynced: cloudRes.ok,
    cloudError: cloudRes.error || null,
  };
});

ipcMain.handle('projects:delete', async (_evt, slug) => {
  const store = await getProjectsStore();
  const deleted = store.deleteLocalProject(getProjectsDbPath(), slug);
  await deleteProjectFromCloud(slug);
  return { ok: deleted };
});

ipcMain.handle('cloud:getConfig', () => {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  return {
    cloudUrl,
    hasToken: Boolean(cloudAdminToken),
    configured,
  };
});

ipcMain.handle('cloud:saveConfig', async (_evt, cfg) => {
  const patch = {};
  if (typeof cfg?.cloudUrl === 'string' && cfg.cloudUrl.trim()) {
    patch.cloudUrl = cfg.cloudUrl.trim().replace(/\/+$/, '');
  }
  if (typeof cfg?.cloudAdminToken === 'string' && cfg.cloudAdminToken.trim()) {
    patch.cloudAdminToken = cfg.cloudAdminToken.trim();
  }
  saveSettings(patch);
  const syncRes = await syncWithCloud();
  return { ...getCloudConfig(), cloudAdminToken: undefined, hasToken: Boolean(getCloudConfig().cloudAdminToken), syncRes };
});

ipcMain.handle('cloud:syncNow', async () => syncWithCloud());

ipcMain.handle('cloud:exportBackup', async () => {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured) throw new Error('Configure Cloud Admin Token first.');
  const res = await fetch(`${cloudUrl}/api/backup`, {
    headers: { 'X-Admin-Token': cloudAdminToken, 'X-Include-Secrets': '1' },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

  const saveRes = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Full Cloudflare Backup JSON',
    defaultPath: `aura_cloud_backup_${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });
  if (saveRes.canceled || !saveRes.filePath) return { canceled: true };
  fs.writeFileSync(saveRes.filePath, JSON.stringify(data, null, 2), 'utf-8');
  return { canceled: false, outPath: saveRes.filePath, count: (data.projects || []).length };
});

ipcMain.handle('cloud:restoreBackup', async () => {
  const { cloudUrl, cloudAdminToken, configured } = getCloudConfig();
  if (!configured) throw new Error('Configure Cloud Admin Token first.');
  const openRes = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore Cloudflare Backup JSON',
    properties: ['openFile'],
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });
  if (openRes.canceled || !openRes.filePaths[0]) return { canceled: true };

  const raw = JSON.parse(fs.readFileSync(openRes.filePaths[0], 'utf-8'));
  const res = await fetch(`${cloudUrl}/api/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': cloudAdminToken },
    body: JSON.stringify(raw),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  await syncWithCloud();
  return { canceled: false, restored: data.restored || 0 };
});

ipcMain.handle('projects:importFile', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Existing AURA CAD Project or Blueprint JSON',
    properties: ['openFile'],
    filters: [{ name: 'JSON Files', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };

  const store = await getProjectsStore();
  const raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf-8'));

  // Handle live-cad-project.json sync envelope, full CAD project, or compact aiBlueprint
  let cadProject = raw?.data?.project || (Array.isArray(raw?.lines) ? raw : null);
  let aiBlueprint = raw?.data?.aiBlueprint || (Array.isArray(raw?.walls) ? raw : null);

  if (!cadProject && aiBlueprint) {
    cadProject = {
      ...createBlankCadProject(aiBlueprint.projectName || 'Imported Home'),
      layers: (aiBlueprint.layers || []).map((l) => ({
        ...l,
        visible: true,
        opacity: 1,
      })),
      lines: [
        ...(aiBlueprint.walls || []),
        ...(aiBlueprint.windows || []),
        ...(aiBlueprint.wallOpenings || []),
        ...(aiBlueprint.doors || []),
        ...(aiBlueprint.glassWalls || []),
        ...(aiBlueprint.fences || []),
        ...(aiBlueprint.balconyEdges || []),
        ...(aiBlueprint.floorSlabs || []),
        ...(aiBlueprint.floorCuts || []),
        ...(aiBlueprint.roof?.edgesAndRidges || []),
      ],
      rects: [
        ...(aiBlueprint.balconies || []),
        ...(aiBlueprint.staircases || []),
        ...(aiBlueprint.roof?.slopes || []),
      ],
      poles: aiBlueprint.poles || [],
      roofPoints: aiBlueprint.roof?.heightPoints || [],
      floorZones: aiBlueprint.floorZones || [],
      devices: aiBlueprint.smartDevices || [],
    };
  }
  if (!cadProject || !Array.isArray(cadProject.layers)) {
    throw new Error('Selected JSON file is not a valid AURA CAD project or blueprint.');
  }
  if (!aiBlueprint) aiBlueprint = buildBlueprintFromCad(cadProject);

  const fileStem = path.basename(res.filePaths[0], '.json').replace(/_/g, ' ');
  const homeName = cadProject.projectName || aiBlueprint.projectName || fileStem;
  const baseSlug = store.sanitizeSlug(homeName) || `imported-${Date.now()}`;
  const dbPath = getProjectsDbPath();
  let slug = baseSlug;
  let n = 2;
  while (store.getLocalProject(dbPath, slug)) {
    slug = `${baseSlug}-${n++}`;
  }

  store.upsertLocalProject(dbPath, {
    slug,
    username: store.nextCustomerUsername(dbPath),
    pin: '0000',
    hasPin: true,
    homeName,
    customerName: 'Imported Project',
    stage: 'cad',
    hardwareProfile: 'universal',
    cadProject,
    aiBlueprint,
    updatedAt: Date.now(),
  });

  const importedProj = store.getLocalProject(dbPath, slug);
  await pushProjectToCloud(importedProj, '0000');
  return { canceled: false, project: importedProj };
});

// ==================== Hub & Deploy IPC ====================

ipcMain.handle('hub:getStatus', () => buildStatusPayload());

ipcMain.handle('hub:saveConfig', async (_evt, cfg) => {
  const patch = {
    settingsVersion: 2,
    mode: cfg?.mode === 'mock' ? 'mock' : 'real',
    haBaseUrl: String(cfg?.haBaseUrl || 'http://127.0.0.1:8123').trim().replace(/\/+$/, ''),
    hardwareProfile: String(cfg?.hardwareProfile || 'universal').trim(),
  };
  if (typeof cfg?.haToken === 'string' && cfg.haToken.trim()) {
    patch.haToken = cfg.haToken.trim();
  }
  saveSettings(patch);
  await startEmbeddedHub();
  return buildStatusPayload();
});

function hasLocalCommand(cmd) {
  try {
    execFileSync('where', [cmd], { stdio: 'ignore', timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

ipcMain.handle('hub:checkHa', async (_evt, rawUrl) => {
  const baseUrl = String(rawUrl || currentSettings.haBaseUrl || 'http://127.0.0.1:8123')
    .trim()
    .replace(/\/+$/, '');
  const dockerInstalled = hasLocalCommand('docker');
  const vboxInstalled = hasLocalCommand('VBoxManage');

  try {
    const resp = await fetch(`${baseUrl}/api/`, { signal: AbortSignal.timeout(3000) });
    const running = resp.status === 200 || resp.status === 401;
    return {
      url: baseUrl,
      running,
      httpStatus: resp.status,
      dockerInstalled,
      vboxInstalled,
      message: running
        ? `Home Assistant is running at ${baseUrl} (HTTP ${resp.status}). Proceed to Step 6.2 to link your token.`
        : `Server responded at ${baseUrl} with HTTP ${resp.status}.`,
    };
  } catch {
    const extras = [];
    extras.push(dockerInstalled ? 'Docker detected' : 'Docker not installed');
    extras.push(vboxInstalled ? 'VirtualBox detected' : 'VirtualBox not installed');
    return {
      url: baseUrl,
      running: false,
      httpStatus: null,
      dockerInstalled,
      vboxInstalled,
      message: `Home Assistant is not reachable at ${baseUrl} yet (${extras.join(' • ')}). Install and start Home Assistant OS (VirtualBox/Docker on this PC, or Intel PC / Raspberry Pi), then check again.`,
    };
  }
});

ipcMain.handle('hub:testHa', async (_evt, payload) => {
  const baseUrl = String(payload?.haBaseUrl || currentSettings.haBaseUrl || 'http://127.0.0.1:8123')
    .trim()
    .replace(/\/+$/, '');
  const token = String(payload?.haToken || '').trim() || currentSettings.haToken;
  if (!token) {
    return { ok: false, error: 'Paste your Home Assistant Long-Lived Access Token first.' };
  }
  try {
    const resp = await fetch(`${baseUrl}/api/states`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (resp.status === 401 || resp.status === 403) {
      return {
        ok: false,
        error: 'Home Assistant rejected the token (401). Create a fresh Long-Lived Access Token in HA Profile → Security.',
      };
    }
    if (!resp.ok) {
      return { ok: false, error: `Home Assistant returned HTTP ${resp.status}.` };
    }
    const list = await resp.json();
    const entities = Array.isArray(list) ? list : [];
    const tracked = ['light', 'fan', 'switch', 'climate', 'media_player', 'cover'];
    const counts = {};
    for (const d of tracked) counts[d] = 0;
    for (const e of entities) {
      const domain = String(e?.entity_id || '').split('.')[0];
      if (domain in counts) counts[domain]++;
    }
    const summary = tracked
      .filter((d) => counts[d] > 0)
      .map((d) => `${counts[d]} ${d}`)
      .join(', ');
    return {
      ok: true,
      total: entities.length,
      counts,
      message: `Connected! Found ${entities.length} Home Assistant entities${summary ? ` (${summary})` : ''}.`,
    };
  } catch {
    return {
      ok: false,
      error: `Cannot reach Home Assistant at ${baseUrl}. Make sure Home Assistant is running first (Step 6.1).`,
    };
  }
});

ipcMain.handle('hub:createOwner', async (_evt, payload) => {
  if (!hubInstance) {
    return { ok: false, error: 'AURA Hub server is not running yet.' };
  }
  const email = String(payload?.email || payload?.username || '').trim().toLowerCase();
  const password = String(payload?.password || '0000');
  if (!email) {
    return { ok: false, error: 'Enter a homeowner username (e.g. customer1) or email.' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }
  const projectSlug = String(payload?.projectSlug || '').trim();
  const homeId = projectSlug ? `home_${projectSlug}` : 'home_primary';
  const homeName = String(payload?.homeName || payload?.displayName || 'Smart Home').trim();

  hubInstance.store.createHome({
    homeId,
    displayName: homeName,
    projectSlug,
    hardwareType: currentSettings.hardwareProfile,
  });

  const existing = hubInstance.store.findUserByEmail(email);
  if (existing) {
    hubInstance.store.resetUserPassword(existing.userId, password);
    hubInstance.store.assignMembership({ userId: existing.userId, homeId, role: 'owner' });
    return { ok: true, updated: true, email: existing.username || existing.email, homeId };
  }
  const created = hubInstance.store.createUser({
    username: email.includes('@') ? '' : email,
    email,
    password,
    role: 'customer',
    displayName: String(payload?.displayName || homeName || 'Homeowner').trim(),
    homeId,
    membershipRole: 'owner',
  });
  return { ok: true, updated: false, email: created.username || created.email, homeId };
});

ipcMain.handle('hub:deployFolder', async (_evt, opts) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Folder or USB Drive for Intel Hub Deploy Package',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };

  const resourcesRoot = getResourcesRoot();
  const deployMod = await import(
    pathToFileURL(path.join(resourcesRoot, 'scripts', 'deploy-hub-folder.mjs')).href
  );
  const folderSuffix = opts?.projectSlug ? `-${opts.projectSlug}` : '';
  const targetDir = path.join(res.filePaths[0], `AURA-Universal-Hub-Deploy${folderSuffix}`);
  const result = deployMod.createIntelHubDeployFolder({
    dataDir: getDataDir(),
    targetDir,
    adminToken: currentSettings.adminToken,
    haBaseUrl: currentSettings.mode === 'real' ? currentSettings.haBaseUrl : 'http://homeassistant:8123',
    haToken: currentSettings.haToken,
    hardwareProfile: opts?.hardwareProfile || currentSettings.hardwareProfile,
    includeSecrets: Boolean(opts?.includeSecrets),
    repoRoot: resourcesRoot,
  });
  await shell.openPath(targetDir);
  return { canceled: false, ...result };
});

ipcMain.handle('hub:exportBundle', async (_evt, opts) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Export AURA Hub Backup Bundle',
    defaultPath: `aura-${new Date().toISOString().slice(0, 10)}.hub-bundle.json`,
    filters: [{ name: 'AURA Hub Bundle', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };

  const resourcesRoot = getResourcesRoot();
  const migMod = await import(
    pathToFileURL(path.join(resourcesRoot, 'scripts', 'migrate-bundle.mjs')).href
  );
  const bundle = migMod.exportHubBundle({
    dataDir: getDataDir(),
    outPath: res.filePath,
    includeSecrets: Boolean(opts?.includeSecrets),
  });
  return {
    canceled: false,
    outPath: res.filePath,
    fileCount: Object.keys(bundle.files).length,
    secretsIncluded: bundle.secretsIncluded,
  };
});

ipcMain.handle('hub:importBundle', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import AURA Hub Backup Bundle',
    properties: ['openFile'],
    filters: [{ name: 'AURA Hub Bundle', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };

  const resourcesRoot = getResourcesRoot();
  const migMod = await import(
    pathToFileURL(path.join(resourcesRoot, 'scripts', 'migrate-bundle.mjs')).href
  );
  const result = migMod.importHubBundle({
    bundlePath: res.filePaths[0],
    dataDir: getDataDir(),
  });
  await startEmbeddedHub();
  return { canceled: false, ...result, status: buildStatusPayload() };
});

ipcMain.handle('hub:openDataFolder', () => shell.openPath(getDataDir()));

ipcMain.handle('hub:openExternal', (_evt, rawUrl) => {
  const s = String(rawUrl || '');
  if (s.startsWith('http://') || s.startsWith('https://')) {
    return shell.openExternal(s);
  }
  return false;
});

ipcMain.handle('hub:simulateToggle', (_evt, entityId) => {
  if (!mockHaInstance) return { ok: false, error: 'Only available in Mock HA Demo mode' };
  const eid = String(entityId || 'light.living_room_main');
  const next = mockToggleState.get(eid) === 'on' ? 'off' : 'on';
  mockToggleState.set(eid, next);
  mockHaInstance.simulatePhysicalToggle(eid, next);
  return { ok: true, entityId: eid, state: next };
});

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  currentSettings = loadSettings();
  await startEmbeddedHub();
  await seedPreviousBlueprintIfEmpty();
  createWindow();
});

app.on('before-quit', async () => {
  await stopEmbeddedHub();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
