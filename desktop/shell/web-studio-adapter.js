// Web browser adapter for AURA Smart Home Studio (/studio/)
// When running on Cloudflare Pages (outside Electron), implements window.auraDesktop
// directly over /api/projects and /api/backup so zero local PC files are needed.
(function initAuraWebStudioAdapter() {
  if (typeof window === 'undefined' || window.auraDesktop) return;

  const ADMIN_TOKEN_KEY = 'aura_studio_admin_token';

  function getAdminToken() {
    try {
      return (localStorage.getItem(ADMIN_TOKEN_KEY) || '').replace(/^["'\s]+|["'\s]+$/g, '');
    } catch {
      return '';
    }
  }

  function setAdminToken(tok) {
    try {
      const clean = String(tok || '').replace(/^["'\s]+|["'\s]+$/g, '');
      if (clean) localStorage.setItem(ADMIN_TOKEN_KEY, clean);
      else localStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // ignore
    }
  }

  function authHeaders(extra = {}) {
    const h = { 'Content-Type': 'application/json', ...extra };
    const tok = getAdminToken();
    if (tok) h['X-Admin-Token'] = tok;
    return h;
  }

  function sanitizeSlug(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
  }

  function sanitizeUsername(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '')
      .slice(0, 48);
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
    const lines = Array.isArray(proj?.lines) ? proj.lines : [];
    const rects = Array.isArray(proj?.rects) ? proj.rects : [];
    const layers = Array.isArray(proj?.layers) ? proj.layers : [];
    return {
      schema: 'aura-2d-cad-v1',
      projectName: proj?.projectName || 'Smart Home',
      units: 'meters',
      coordinateSystem: { x: 'left-to-right', y: 'top-to-bottom (front-to-back)' },
      gridSizeMeters: proj?.gridSizeMeters || 0.5,
      layers: layers.map((l) => ({
        id: l.id,
        name: l.name,
        kind: l.kind,
        elevationMeters: l.elevationMeters,
        ...(l.kind === 'roof' ? { parentFloorId: l.parentLayerId, roofOrder: l.roofOrder ?? 1 } : {}),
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
      floorZones: proj?.floorZones || [],
      balconies: rects.filter((r) => r.kind === 'balcony'),
      poles: proj?.poles || [],
      staircases: rects.filter((r) => r.kind === 'staircase'),
      roof: {
        slopes: rects.filter((r) => r.kind === 'roof_slope'),
        edgesAndRidges: lines.filter((l) => l.kind === 'roof_ridge'),
        heightPoints: proj?.roofPoints || [],
      },
      smartDevices: proj?.devices || [],
    };
  }

  function computeStats(cadProject, aiBlueprint, studioMeta) {
    const lines = Array.isArray(cadProject?.lines) ? cadProject.lines : [];
    const layers = Array.isArray(cadProject?.layers) ? cadProject.layers : Array.isArray(aiBlueprint?.layers) ? aiBlueprint.layers : [];
    const devices = Array.isArray(cadProject?.devices) ? cadProject.devices : Array.isArray(aiBlueprint?.smartDevices) ? aiBlueprint.smartDevices : [];
    const wallCount =
      lines.length > 0
        ? lines.filter((l) => l.kind === 'wall').length
        : Array.isArray(aiBlueprint?.walls)
        ? aiBlueprint.walls.length
        : Number(studioMeta?.wallCount || 0);
    const floorCount = layers.length
      ? layers.filter((l) => l.kind === 'floor').length
      : Number(studioMeta?.floorCount || 0);
    const deviceCount = devices.length || Number(studioMeta?.deviceCount || 0);
    const installedDeviceCount = devices.length
      ? devices.filter((d) => d?.installationStatus === 'installed').length
      : Number(studioMeta?.installedDeviceCount || 0);
    return { floorCount, wallCount, deviceCount, installedDeviceCount };
  }

  function stripHeavyMediaForCloud(cadProject) {
    if (!cadProject || typeof cadProject !== 'object') return {};
    const ref = cadProject.referenceImage;
    if (ref && typeof ref.dataUrl === 'string' && ref.dataUrl.length > 180_000) {
      return { ...cadProject, referenceImage: { ...ref, dataUrl: '' } };
    }
    return cadProject;
  }

  function flattenProjectDetail(detail) {
    const meta = detail.studioMeta && typeof detail.studioMeta === 'object' ? detail.studioMeta : {};
    const stats = computeStats(detail.cadProject, detail.aiBlueprint, meta);
    return {
      slug: detail.slug,
      username: detail.username || '',
      pin: '',
      hasPin: Boolean(detail.hasPin),
      homeName: detail.homeName || detail.slug,
      customerName: detail.customerName || detail.homeName || detail.slug,
      address: meta.address || '',
      phone: meta.phone || '',
      phone2: meta.phone2 || '',
      notes: meta.notes || '',
      stage: meta.stage || (stats.wallCount > 0 || stats.deviceCount > 0 ? 'cad' : 'survey'),
      hardwareProfile: meta.hardwareProfile || 'universal',
      quoteConfig: meta.quoteConfig ?? null,
      localHubUrl: detail.localHubUrl || '',
      remoteHubUrl: detail.remoteHubUrl || '',
      cadProject: detail.cadProject || {},
      aiBlueprint: detail.aiBlueprint || {},
      homeConfig: detail.homeConfig || {},
      ...stats,
      updatedAt: detail.updatedAt || Date.now(),
    };
  }

  function pickJsonFile() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const f = input.files && input.files[0];
        if (!f) {
          resolve(null);
          return;
        }
        try {
          resolve({ name: f.name, data: JSON.parse(await f.text()) });
        } catch {
          resolve({ name: f.name, error: 'Invalid JSON file' });
        }
      };
      input.click();
    });
  }

  async function nextCustomerUsername() {
    try {
      const res = await fetch('/api/projects', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      const used = new Set((data.projects || []).map((p) => sanitizeUsername(p.username)).filter(Boolean));
      let i = 1;
      while (used.has(`customer${i}`)) i++;
      return `customer${i}`;
    } catch {
      return 'customer1';
    }
  }

  window.__auraWebStudioMode = true;
  window.__auraWebNeedsAuth = false;
  window.__auraWebAuthError = '';

  window.auraDesktop = {
    isWeb: true,

    getStatus: async () => ({
      webMode: true,
      port: window.location.port || (window.location.protocol === 'https:' ? 443 : 80),
      localUrl: `${window.location.origin}/?app=1`,
      cadUrl: `${window.location.origin}/cad/`,
      lanUrl: null,
      mode: 'real',
      haBaseUrl: '',
      hasHaToken: false,
      hardwareProfile: 'universal',
      adminToken: getAdminToken(),
      haStatus: 'cloud',
      dataDir: 'Cloudflare D1',
      demoCredentials: null,
    }),

    saveConfig: async () => ({
      ...(await window.auraDesktop.getStatus()),
    }),

    checkHa: async () => ({
      running: false,
      message: 'Home Assistant (:8123) runs locally on the customer Hub (Mini PC / Raspberry Pi) — use this Online Studio to manage projects anywhere.',
    }),

    testHa: async () => ({
      ok: false,
      error: 'Test HA directly on the customer Hub on-site; save its Cloudflare Tunnel URL in Step 1 for remote access.',
    }),

    createOwner: async ({ email, password, projectSlug, homeName }) => {
      if (!projectSlug) return { ok: false, error: 'Open a project first.' };
      const existing = await window.auraDesktop.projects.get(projectSlug);
      if (!existing) return { ok: false, error: 'Project not found.' };
      const res = await window.auraDesktop.projects.save({
        ...existing,
        slug: projectSlug,
        homeName: homeName || existing.homeName,
        username: sanitizeUsername(email || existing.username),
        pin: String(password || '').trim(),
      });
      return { ok: Boolean(res?.ok), email: sanitizeUsername(email), homeId: `home_${projectSlug}`, updated: true };
    },

    deployFolder: async () => {
      alert('Deploy folders are generated inside the Windows Desktop Studio or via CLI (npm run deploy:hub). All customer logins & blueprints are already live on Cloudflare D1!');
      return { canceled: true };
    },

    exportBundle: async () => window.auraDesktop.cloud.exportBackup(),
    importBundle: async () => window.auraDesktop.cloud.restoreBackup(),
    openDataFolder: async () => false,
    openExternal: async (url) => {
      if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
        window.open(url, '_blank', 'noopener');
      }
      return true;
    },
    simulateToggle: async () => ({ ok: false }),

    projects: {
      list: async () => {
        if (!getAdminToken()) {
          window.__auraWebNeedsAuth = true;
          window.__auraWebAuthError = '';
          return [];
        }
        const res = await fetch('/api/projects', { headers: authHeaders(), cache: 'no-store' });
        if (res.status === 401 || res.status === 503) {
          const err = await res.json().catch(() => ({}));
          window.__auraWebNeedsAuth = true;
          window.__auraWebAuthError = err.error || `HTTP ${res.status}`;
          return [];
        }
        const data = await res.json();
        window.__auraWebNeedsAuth = false;
        window.__auraWebAuthError = '';
        return (data.projects || []).map((p) => {
          const meta = p.studioMeta && typeof p.studioMeta === 'object' ? p.studioMeta : {};
          return {
            slug: p.slug,
            username: p.username || '',
            customerName: p.customerName || p.homeName || p.slug,
            homeName: p.homeName || p.slug,
            address: meta.address || '',
            phone: meta.phone || '',
            phone2: meta.phone2 || '',
            stage: meta.stage || 'cad',
            floorCount: Number(meta.floorCount || 0),
            wallCount: Number(meta.wallCount || 0),
            deviceCount: Number(meta.deviceCount || 0),
            installedDeviceCount: Number(meta.installedDeviceCount || 0),
            localHubUrl: p.localHubUrl || '',
            remoteHubUrl: p.remoteHubUrl || '',
            hasPin: Boolean(p.hasPin),
            updatedAt: p.updatedAt || Date.now(),
          };
        });
      },

      get: async (slug) => {
        const res = await fetch(`/api/projects/${encodeURIComponent(slug)}?admin=1`, {
          headers: authHeaders(),
          cache: 'no-store',
        });
        if (!res.ok) return null;
        return flattenProjectDetail(await res.json());
      },

      create: async (payload) => {
        const displayName = String(payload?.name || payload?.homeName || payload?.customerName || 'New Customer').trim();
        const slug = sanitizeSlug(payload?.slug || displayName) || `home-${Date.now()}`;
        const cadProject = createBlankCadProject(displayName);
        const aiBlueprint = buildBlueprintFromCad(cadProject);
        const username = sanitizeUsername(payload?.username || '') || (await nextCustomerUsername());
        const pin = String(payload?.pin ?? '0000').trim() || '0000';
        const stats = computeStats(cadProject, aiBlueprint, {});
        const studioMeta = {
          address: String(payload?.address || '').trim(),
          phone: String(payload?.phone || '').trim(),
          phone2: String(payload?.phone2 || '').trim(),
          notes: String(payload?.notes || '').trim(),
          stage: 'survey',
          hardwareProfile: 'universal',
          quoteConfig: null,
          ...stats,
        };

        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            slug,
            username,
            customerName: displayName,
            homeName: displayName,
            remoteHubUrl: String(payload?.remoteHubUrl || '').trim(),
            pin,
            cadProject,
            aiBlueprint,
            studioMeta,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `HTTP ${res.status}`);
        }
        return await window.auraDesktop.projects.get(slug);
      },

      save: async (payload) => {
        const slug = sanitizeSlug(payload?.slug || payload?.name || payload?.homeName || '');
        if (!slug) throw new Error('Project slug is required');
        const displayName = String(payload.name ?? payload.homeName ?? slug).trim();
        const cadProject = stripHeavyMediaForCloud(payload.cadProject || {});
        const aiBlueprint = payload.aiBlueprint || buildBlueprintFromCad(cadProject);
        const stats = computeStats(cadProject, aiBlueprint, {});
        const studioMeta = {
          address: payload.address || '',
          phone: payload.phone || '',
          phone2: payload.phone2 || '',
          notes: payload.notes || '',
          stage: payload.stage || (stats.wallCount > 0 || stats.deviceCount > 0 ? 'cad' : 'survey'),
          hardwareProfile: payload.hardwareProfile || 'universal',
          quoteConfig: payload.quoteConfig ?? null,
          ...stats,
        };
        const explicitPin = typeof payload.pin === 'string' ? payload.pin.trim() : '';

        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            slug,
            username: sanitizeUsername(payload.username || ''),
            customerName: String(payload.customerName ?? displayName).trim(),
            homeName: displayName,
            localHubUrl: payload.localHubUrl || '',
            remoteHubUrl: payload.remoteHubUrl || '',
            pin: explicitPin,
            cadProject,
            aiBlueprint,
            homeConfig: payload.homeConfig || {},
            studioMeta,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, cloudSynced: false, cloudError: data.error || `HTTP ${res.status}` };
        }
        const refreshed = await window.auraDesktop.projects.get(slug);
        return { ok: true, project: refreshed, cloudSynced: true };
      },

      delete: async (slug) => {
        const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        return { ok: res.ok };
      },

      importFile: async () => {
        const picked = await pickJsonFile();
        if (!picked) return { canceled: true };
        if (picked.error) throw new Error(picked.error);
        const raw = picked.data;
        let cadProject = raw?.data?.project || (Array.isArray(raw?.lines) ? raw : null);
        let aiBlueprint = raw?.data?.aiBlueprint || (Array.isArray(raw?.walls) ? raw : null);
        if (!cadProject && aiBlueprint) {
          cadProject = {
            ...createBlankCadProject(aiBlueprint.projectName || 'Imported Home'),
            layers: (aiBlueprint.layers || []).map((l) => ({ ...l, visible: true, opacity: 1 })),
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

        const stem = picked.name.replace(/\.json$/i, '').replace(/_/g, ' ');
        const homeName = cadProject.projectName || aiBlueprint.projectName || stem;
        const slug = sanitizeSlug(homeName) || `imported-${Date.now()}`;
        const username = await nextCustomerUsername();
        const stats = computeStats(cadProject, aiBlueprint, {});

        await fetch('/api/projects', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            slug,
            username,
            customerName: 'Imported Project',
            homeName,
            pin: '0000',
            cadProject: stripHeavyMediaForCloud(cadProject),
            aiBlueprint,
            studioMeta: { stage: 'cad', hardwareProfile: 'universal', ...stats },
          }),
        });
        return { canceled: false, project: await window.auraDesktop.projects.get(slug) };
      },
    },

    cloud: {
      getConfig: async () => ({
        cloudUrl: window.location.origin,
        hasToken: Boolean(getAdminToken()),
        configured: Boolean(getAdminToken()),
        webMode: true,
      }),

      saveConfig: async (cfg) => {
        if (cfg?.clearToken) {
          setAdminToken('');
          window.__auraWebNeedsAuth = true;
          window.__auraWebAuthError = '';
          return { cloudUrl: window.location.origin, hasToken: false, syncRes: { synced: false, signedOut: true } };
        }
        if (typeof cfg?.cloudAdminToken === 'string' && cfg.cloudAdminToken.trim()) {
          setAdminToken(cfg.cloudAdminToken);
        }
        const tok = getAdminToken();
        if (!tok) {
          window.__auraWebNeedsAuth = true;
          return { cloudUrl: window.location.origin, hasToken: false, syncRes: { synced: false, error: 'Please paste your Admin Token.' } };
        }
        try {
          const res = await fetch('/api/projects', { headers: authHeaders(), cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            window.__auraWebNeedsAuth = true;
            window.__auraWebAuthError = data.error || `HTTP ${res.status}`;
            return {
              cloudUrl: window.location.origin,
              hasToken: true,
              syncRes: { synced: false, error: data.error || `HTTP ${res.status}` },
            };
          }
          window.__auraWebNeedsAuth = false;
          window.__auraWebAuthError = '';
          return {
            cloudUrl: window.location.origin,
            hasToken: true,
            syncRes: { synced: true, count: (data.projects || []).length },
          };
        } catch (err) {
          return {
            cloudUrl: window.location.origin,
            hasToken: true,
            syncRes: { synced: false, error: err?.message || 'Network error' },
          };
        }
      },

      syncNow: async () => ({ synced: true }),

      exportBackup: async () => {
        const res = await fetch('/api/backup', {
          headers: authHeaders({ 'X-Include-Secrets': '1' }),
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        const filename = `aura_cloud_backup_${new Date().toISOString().slice(0, 10)}.json`;
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        return { canceled: false, outPath: filename, count: (data.projects || []).length };
      },

      restoreBackup: async () => {
        const picked = await pickJsonFile();
        if (!picked) return { canceled: true };
        if (picked.error) throw new Error(picked.error);
        const res = await fetch('/api/backup', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify(picked.data),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return { canceled: false, restored: data.restored || 0 };
      },
    },
  };
})();
