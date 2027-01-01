import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AuthUserInfo,
  AuthorizedHomeSummary,
  CadBlueprint,
  ConnectionMode,
  ConnectionStatus,
  DeviceType,
  HomeAssistantEntitySummary,
  HomeConfig,
  HubStatusInfo,
  InstallationStatus,
  SmartDevice,
} from '../types';
import { DEFAULT_HOME_CONFIG } from '../data/defaultHome';

const BASE_STORAGE_KEY = 'aura_smart_home_config_v7';
const ACTIVE_HOME_SLUG_KEY = 'aura_active_home_slug';
const CLOUD_ORIGIN_KEY = 'aura_cloud_origin';
const DEFAULT_CLOUD_ORIGIN = 'https://aura-smart-home-642.pages.dev';
const AUTH_TOKEN_KEY = 'aura_session_token';
const ACTIVE_HOME_ID_KEY = 'aura_active_home_id';

function detectNativeShell(): boolean {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap && (typeof cap.isNativePlatform !== 'function' || cap.isNativePlatform())) {
      return true;
    }
    return (
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port)
    );
  } catch {
    return false;
  }
}

export interface PinPromptState {
  slug: string;
  homeName: string;
  customerName: string;
  error?: string;
}

function getCustomerHomeSlug(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const home = params.get('home');
    if (home) {
      const slug = home.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (slug) {
        localStorage.setItem(ACTIVE_HOME_SLUG_KEY, slug);
        return slug;
      }
    }
    if (detectNativeShell()) {
      return localStorage.getItem(ACTIVE_HOME_SLUG_KEY);
    }
    return null;
  } catch {
    return null;
  }
}

function getCloudOriginPrefix(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const cloud = params.get('cloud');
    if (cloud) {
      const cleaned = cloud.replace(/\/+$/, '');
      localStorage.setItem(CLOUD_ORIGIN_KEY, cleaned);
      return cleaned;
    }
    if (detectNativeShell()) {
      return localStorage.getItem(CLOUD_ORIGIN_KEY) || DEFAULT_CLOUD_ORIGIN;
    }
  } catch {
    // ignore
  }
  return '';
}

function stripSecretsFromConfig(cfg: HomeConfig): HomeConfig {
  const { hubToken: _ht, pin: _p, ...safe } = cfg;
  return safe;
}

function getBlueprintBounds(bp: CadBlueprint) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const push = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minZ) minZ = y;
    if (y > maxZ) maxZ = y;
  };
  (bp.walls || []).forEach((w) => {
    push(w.x1, w.y1);
    push(w.x2, w.y2);
  });
  (bp.staircases || []).forEach((s) => {
    push(s.x, s.y);
    push(s.x + s.w, s.y + s.h);
  });
  if (!isFinite(minX)) return { cx: 0, cz: 0 };
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

function convertCadDevicesToSmartDevices(bp: CadBlueprint): SmartDevice[] {
  const floorLayers = [...(bp.layers || [])]
    .filter((l) => l.kind === 'floor')
    .sort((a, b) => a.elevationMeters - b.elevationMeters);
  const floorIdxMap = new Map(floorLayers.map((l, idx) => [l.id, idx]));

  const kindMap: Record<string, { type: DeviceType; wattage: number; level: number }> = {
    bulb: { type: 'light', wattage: 25, level: 90 },
    strip: { type: 'strip', wattage: 32, level: 85 },
    fan: { type: 'fan', wattage: 55, level: 70 },
    ac: { type: 'ac', wattage: 1200, level: 22 },
    tv: { type: 'tv', wattage: 140, level: 100 },
  };

  return (bp.smartDevices || []).map((sd, idx) => {
    const meta = kindMap[sd.kind] || kindMap.bulb;
    const floor = floorIdxMap.get(sd.layerId) ?? 0;
    const floorName = floorLayers[floor]?.name || 'Ground Floor';
    const stableId = sd.deviceId || sd.id || `dev_cad_${idx}`;
    return {
      id: stableId,
      deviceId: stableId,
      name: sd.name || `${sd.kind.toUpperCase()} ${idx + 1}`,
      room: sd.room || floorName,
      floor,
      type: meta.type,
      on: meta.type === 'light' || meta.type === 'strip',
      level: meta.level,
      wattage: meta.wattage,
      zigbeeTopic: sd.zigbeeTopic || `zigbee2mqtt/${stableId}`,
      lqi: 220,
      integration: 'home_assistant',
      entityId: sd.entityId || '',
      installationStatus: sd.installationStatus || 'proposed',
      syncState: 'idle',
      position: { x: sd.x, z: sd.y },
    };
  });
}

function getActionForDevice(
  device: SmartDevice,
  nextOn: boolean,
  nextLevel?: number
): { action: string; parameters: Record<string, unknown> } {
  const entityDomain = (device.entityId || '').split('.')[0];
  if (entityDomain === 'cover') {
    if (typeof nextLevel === 'number') {
      return { action: 'set_cover_position', parameters: { position: nextLevel } };
    }
    return { action: nextOn ? 'open_cover' : 'close_cover', parameters: {} };
  }
  if (device.type === 'ac' || entityDomain === 'climate') {
    if (typeof nextLevel === 'number' && nextOn) {
      return { action: 'set_temperature', parameters: { temperature: nextLevel } };
    }
    return { action: nextOn ? 'turn_on' : 'turn_off', parameters: {} };
  }
  if (device.type === 'fan' || entityDomain === 'fan') {
    if (!nextOn) return { action: 'turn_off', parameters: {} };
    if (typeof nextLevel === 'number') {
      return { action: 'set_percentage', parameters: { percentage: nextLevel } };
    }
    return { action: 'turn_on', parameters: {} };
  }
  if (!nextOn) return { action: 'turn_off', parameters: {} };
  const params: Record<string, unknown> = {};
  if (
    typeof nextLevel === 'number' &&
    (device.type === 'light' || device.type === 'strip') &&
    entityDomain === 'light'
  ) {
    params.brightness_pct = Math.max(0, Math.min(100, Math.round(nextLevel)));
  }
  return { action: 'turn_on', parameters: params };
}

export function useSmartHomeBridge() {
  const [customerSlug, setCustomerSlug] = useState<string | null>(() => getCustomerHomeSlug());
  const storageKey = customerSlug ? `${BASE_STORAGE_KEY}_${customerSlug}` : BASE_STORAGE_KEY;

  const [config, setConfig] = useState<HomeConfig>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return stripSecretsFromConfig(JSON.parse(saved) as HomeConfig);
    } catch {
      // ignore storage errors
    }
    return DEFAULT_HOME_CONFIG;
  });

  const [authToken, setAuthToken] = useState<string>(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authorizedHomes, setAuthorizedHomes] = useState<AuthorizedHomeSummary[]>([]);
  const [activeHomeId, setActiveHomeId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_HOME_ID_KEY) || sessionStorage.getItem(ACTIVE_HOME_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [hubStatus, setHubStatus] = useState<HubStatusInfo | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('demo');
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('demo');
  const [mixedContentBlocked] = useState(false);
  const [lastEvent, setLastEvent] = useState<string>('3D Simulation Active — Ready to Connect');
  const [pinPrompt, setPinPrompt] = useState<PinPromptState | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const wsTargetRef = useRef<string>('');
  const verifiedSessionTokenRef = useRef<string>('');
  const resolvedSlugsRef = useRef<Map<string, string>>(new Map());
  const lastSyncUpdatedAtRef = useRef<number>(0);
  const suppressNextPushRef = useRef<boolean>(false);
  const hasLocalSaveRef = useRef<boolean>(
    (() => {
      try {
        return Boolean(localStorage.getItem(storageKey));
      } catch {
        return false;
      }
    })()
  );

  const liveMode = Boolean(authToken && activeHomeId && connectionStatus === 'connected');

  useEffect(() => {
    if (config.homeName) {
      document.title = `${config.homeName} — Smart Home`;
    }
  }, [config.homeName]);

  // Persist sanitized config locally (never store hubToken or PIN in localStorage)
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(stripSecretsFromConfig(config)));
    } catch {
      // ignore
    }
  }, [config, storageKey]);

  const applyMappingsToDevices = useCallback((mappings: Array<Record<string, unknown>>) => {
    if (!Array.isArray(mappings) || mappings.length === 0) return;
    setConfig((prev) => {
      const byId = new Map(prev.devices.map((d) => [d.deviceId || d.id, d]));
      const nextDevices = [...prev.devices];
      mappings.forEach((m) => {
        const devId = String(m.deviceId || '');
        if (!devId) return;
        const existing = byId.get(devId);
        const patch: Partial<SmartDevice> = {
          deviceId: devId,
          integration: 'home_assistant',
          entityId: String(m.entityId || ''),
          installationStatus: m.installationStatus === 'installed' ? 'installed' : 'proposed',
          on: typeof m.on === 'boolean' ? m.on : existing?.on ?? false,
          level: typeof m.level === 'number' ? m.level : existing?.level ?? 100,
          syncState: (m.syncState as SmartDevice['syncState']) || existing?.syncState || 'idle',
        };
        if (existing) {
          const idx = nextDevices.findIndex((d) => (d.deviceId || d.id) === devId);
          if (idx >= 0) nextDevices[idx] = { ...nextDevices[idx], ...patch };
        }
      });
      return { ...prev, devices: nextDevices };
    });
  }, []);

  const refreshLiveHomeDevices = useCallback(
    async (homeId: string, token: string) => {
      const prefix = getCloudOriginPrefix();
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const [statusRes, devRes] = await Promise.all([
          fetch(`${prefix}/api/hub/status`, { headers, cache: 'no-store' }),
          fetch(`${prefix}/api/homes/${encodeURIComponent(homeId)}/devices`, {
            headers,
            cache: 'no-store',
          }),
        ]);
        if (statusRes.ok) {
          setHubStatus((await statusRes.json()) as HubStatusInfo);
        }
        if (devRes.ok) {
          const data = (await devRes.json()) as { devices?: Array<Record<string, unknown>> };
          applyMappingsToDevices(data.devices || []);
        }
      } catch {
        // leave current state visible
      }
    },
    [applyMappingsToDevices]
  );

  // Connect authenticated first-frame WebSocket to AURA Hub Backend (no ?token= in URL)
  const connectBackendWs = useCallback(
    (homeId: string, token: string, force = false) => {
      if (!homeId || !token) {
        wsTargetRef.current = '';
        if (wsRef.current) {
          wsRef.current.close();
          wsRef.current = null;
        }
        setConnectionStatus('demo');
        setConnectionMode('demo');
        return;
      }

      const targetKey = `${homeId}:${token}`;
      const existing = wsRef.current;
      if (
        !force &&
        existing &&
        wsTargetRef.current === targetKey &&
        (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      if (existing) {
        existing.close();
        wsRef.current = null;
      }

      const prefix = getCloudOriginPrefix();
      const wsBase = prefix
        ? prefix.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://')
        : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;
      const wsUrl = `${wsBase}/ws`;

      wsTargetRef.current = targetKey;
      setConnectionStatus('connecting');
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        wsTargetRef.current = '';
        setConnectionStatus('offline');
        setConnectionMode('demo');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token, homeId }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'auth_result') {
            if (msg.ok) {
              const isLan =
                window.location.hostname === 'localhost' ||
                /^\d+\.\d+\.\d+\.\d+$/.test(window.location.hostname) ||
                window.location.hostname.endsWith('.local');
              setConnectionStatus('connected');
              setConnectionMode(isLan ? 'local' : 'remote');
              setLastEvent('Connected to AURA Home Assistant Hub');
              refreshLiveHomeDevices(homeId, token);
            } else {
              setConnectionStatus('demo');
              setConnectionMode('demo');
              setLastEvent(`Hub auth denied: ${msg.error || 'Unauthorized'}`);
            }
          } else if (msg.type === 'device_state' && msg.deviceId) {
            setConfig((prev) => ({
              ...prev,
              devices: prev.devices.map((d) =>
                (d.deviceId || d.id) === msg.deviceId
                  ? {
                      ...d,
                      on: Boolean(msg.on),
                      level: typeof msg.level === 'number' ? msg.level : d.level,
                      syncState: msg.available ? 'confirmed' : 'unavailable',
                      lastError: undefined,
                    }
                  : d
              ),
            }));
          } else if (msg.type === 'hub_status' && msg.haStatus) {
            setHubStatus((prev) => (prev ? { ...prev, haStatus: msg.haStatus } : prev));
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          wsTargetRef.current = '';
          setConnectionStatus('offline');
          setConnectionMode('demo');
          setLastEvent('Hub disconnected — showing last known state');
        }
      };
    },
    [refreshLiveHomeDevices]
  );

  // Restore session on reload if token exists in sessionStorage
  useEffect(() => {
    if (!authToken) return;
    if (
      verifiedSessionTokenRef.current === authToken &&
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING) &&
      activeHomeId
    ) {
      return;
    }
    let active = true;
    const prefix = getCloudOriginPrefix();
    fetch(`${prefix}/api/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` },
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          verifiedSessionTokenRef.current = '';
          localStorage.removeItem(AUTH_TOKEN_KEY);
          sessionStorage.removeItem(AUTH_TOKEN_KEY);
          setAuthToken('');
          setAuthUser(null);
          return;
        }
        const data = (await res.json()) as {
          user: AuthUserInfo;
          homes: AuthorizedHomeSummary[];
        };
        setAuthUser(data.user);
        setAuthorizedHomes(data.homes || []);
        const slugMatched = customerSlug
          ? data.homes.find((h) => h.projectSlug === customerSlug)?.homeId
          : '';
        const targetHome =
          activeHomeId && data.homes.some((h) => h.homeId === activeHomeId)
            ? activeHomeId
            : slugMatched || data.homes?.[0]?.homeId || '';
        if (targetHome) {
          setActiveHomeId(targetHome);
          localStorage.setItem(ACTIVE_HOME_ID_KEY, targetHome);
          sessionStorage.setItem(ACTIVE_HOME_ID_KEY, targetHome);
          const homeMeta = data.homes.find((h) => h.homeId === targetHome);
          if (!customerSlug && homeMeta?.projectSlug) {
            localStorage.setItem(ACTIVE_HOME_SLUG_KEY, homeMeta.projectSlug);
            setCustomerSlug(homeMeta.projectSlug);
          }
          connectBackendWs(targetHome, authToken);
        }
      })
      .catch(() => {
        // leave offline demo active
      });
    return () => {
      active = false;
    };
  }, [authToken, activeHomeId, connectBackendWs]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const prefix = getCloudOriginPrefix();
      try {
        const res = await fetch(`${prefix}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: email, email, password }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          return { ok: false, error: 'Hub server login unavailable here' };
        }
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Sign-in failed' };
        }
        verifiedSessionTokenRef.current = data.token;
        localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        sessionStorage.setItem(AUTH_TOKEN_KEY, data.token);
        setAuthToken(data.token);
        setAuthUser(data.user);
        const homes: AuthorizedHomeSummary[] = data.homes || [];
        setAuthorizedHomes(homes);
        const matchedHome = customerSlug
          ? homes.find((h) => h.projectSlug === customerSlug)
          : undefined;
        const firstHome = matchedHome?.homeId || homes[0]?.homeId || '';
        const cleanSecret = password.trim();
        if (cleanSecret) {
          const uname = String(data.user?.username || email || '').trim().toLowerCase();
          if (uname) sessionStorage.setItem(`aura_home_pin_${uname}`, cleanSecret);
          if (customerSlug) sessionStorage.setItem(`aura_home_pin_${customerSlug}`, cleanSecret);
        }
        setPinPrompt(null);
        if (firstHome) {
          setActiveHomeId(firstHome);
          localStorage.setItem(ACTIVE_HOME_ID_KEY, firstHome);
          sessionStorage.setItem(ACTIVE_HOME_ID_KEY, firstHome);
          const chosenMeta = homes.find((h) => h.homeId === firstHome);
          if (cleanSecret && chosenMeta?.projectSlug) {
            sessionStorage.setItem(`aura_home_pin_${chosenMeta.projectSlug}`, cleanSecret);
          }
          if (!customerSlug && chosenMeta?.projectSlug) {
            localStorage.setItem(ACTIVE_HOME_SLUG_KEY, chosenMeta.projectSlug);
            setCustomerSlug(chosenMeta.projectSlug);
          }
          setConfig((prev) => ({ ...prev, homeId: firstHome, hubMode: 'home_assistant' }));
          connectBackendWs(firstHome, data.token);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not reach AURA Hub server' };
      }
    },
    [connectBackendWs, customerSlug]
  );

  const logout = useCallback(async () => {
    verifiedSessionTokenRef.current = '';
    wsTargetRef.current = '';
    const prefix = getCloudOriginPrefix();
    if (authToken) {
      await fetch(`${prefix}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(ACTIVE_HOME_ID_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(ACTIVE_HOME_ID_KEY);
    setAuthToken('');
    setAuthUser(null);
    setAuthorizedHomes([]);
    setActiveHomeId('');
    setHubStatus(null);
    setConnectionStatus('demo');
    setConnectionMode('demo');
    setLastEvent('Signed out — 3D Simulation Mode');
  }, [authToken]);

  const selectHome = useCallback(
    (homeId: string) => {
      setActiveHomeId(homeId);
      localStorage.setItem(ACTIVE_HOME_ID_KEY, homeId);
      sessionStorage.setItem(ACTIVE_HOME_ID_KEY, homeId);
      setConfig((prev) => ({ ...prev, homeId }));
      if (authToken) connectBackendWs(homeId, authToken);
    },
    [authToken, connectBackendWs]
  );

  const sendLiveDeviceCommand = useCallback(
    async (device: SmartDevice, nextOn: boolean, nextLevel?: number) => {
      const targetHomeId = activeHomeId || config.homeId || '';
      const deviceId = device.deviceId || device.id;
      if (!authToken || !targetHomeId) return false;

      if (device.installationStatus === 'proposed') {
        setLastEvent(`${device.name} is proposed (not yet installed)`);
        return false;
      }

      const { action, parameters } = getActionForDevice(device, nextOn, nextLevel);

      setConfig((prev) => ({
        ...prev,
        devices: prev.devices.map((d) =>
          d.id === device.id ? { ...d, syncState: 'pending', lastError: undefined } : d
        ),
      }));
      setLastEvent(`Sending ${action} to ${device.name}…`);

      try {
        const prefix = getCloudOriginPrefix();
        const res = await fetch(
          `${prefix}/api/homes/${encodeURIComponent(targetHomeId)}/devices/${encodeURIComponent(deviceId)}/action`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ action, parameters }),
          }
        );
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setConfig((prev) => ({
            ...prev,
            devices: prev.devices.map((d) =>
              d.id === device.id
                ? { ...d, syncState: 'failed', lastError: data.error || `HTTP ${res.status}` }
                : d
            ),
          }));
          setLastEvent(`${device.name}: ${data.error || 'Command failed'}`);
          return false;
        }

        const confirmedState = data.state;
        setConfig((prev) => ({
          ...prev,
          devices: prev.devices.map((d) =>
            d.id === device.id
              ? {
                  ...d,
                  on: confirmedState ? Boolean(confirmedState.on) : nextOn,
                  level:
                    confirmedState && typeof confirmedState.level === 'number'
                      ? confirmedState.level
                      : d.level,
                  syncState: data.confirmed ? 'confirmed' : 'unavailable',
                  lastError: undefined,
                }
              : d
          ),
        }));
        setLastEvent(
          data.confirmed
            ? `${device.name} confirmed ${confirmedState?.on ? 'ON' : 'OFF'}`
            : `${device.name} command sent (awaiting confirmation)`
        );
        return true;
      } catch {
        setConfig((prev) => ({
          ...prev,
          devices: prev.devices.map((d) =>
            d.id === device.id
              ? { ...d, syncState: 'failed', lastError: 'Network error reaching hub' }
              : d
          ),
        }));
        setLastEvent(`${device.name}: Hub unreachable`);
        return false;
      }
    },
    [activeHomeId, authToken, config.homeId]
  );

  const toggleDevice = useCallback(
    (deviceId: string) => {
      const target = config.devices.find((d) => d.id === deviceId);
      if (!target) return;

      if (liveMode) {
        void sendLiveDeviceCommand(target, !target.on, target.level);
        return;
      }

      // Demo simulation mode
      setConfig((prev) => {
        const nextOn = !target.on;
        setLastEvent(`${target.name} turned ${nextOn ? 'ON' : 'OFF'} (Demo)`);
        return {
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, on: nextOn } : d)),
        };
      });
    },
    [config.devices, liveMode, sendLiveDeviceCommand]
  );

  const setDeviceLevel = useCallback(
    (deviceId: string, level: number) => {
      const target = config.devices.find((d) => d.id === deviceId);
      if (!target) return;
      if (liveMode) {
        void sendLiveDeviceCommand(target, target.on, level);
        return;
      }
      setConfig((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, level } : d)),
      }));
    },
    [config.devices, liveMode, sendLiveDeviceCommand]
  );

  const applyScene = useCallback(
    (scene: 'all_off' | 'evening' | 'night' | 'showcase') => {
      const computeTarget = (d: SmartDevice) => {
        let nextOn = d.on;
        let nextLevel = d.level;
        if (scene === 'all_off') {
          nextOn = false;
        } else if (scene === 'evening') {
          nextOn =
            d.type === 'light' ||
            d.type === 'strip' ||
            (d.type === 'fan' && d.floor === 1);
          if (d.floor === 2 && d.room.includes('Master')) nextOn = false;
          if (d.type === 'light' || d.type === 'strip') nextLevel = 80;
        } else if (scene === 'night') {
          nextOn =
            d.type === 'ac' ||
            d.type === 'strip' ||
            (d.type === 'fan' && d.floor >= 1);
          if (d.type === 'strip') nextLevel = 35;
        } else if (scene === 'showcase') {
          nextOn = true;
          if (d.type === 'light' || d.type === 'strip') nextLevel = 100;
        }
        return { nextOn, nextLevel };
      };

      const labels: Record<typeof scene, string> = {
        all_off: 'All Off Scene Activated',
        evening: 'Evening Lounge Scene Activated',
        night: 'Night Sanctuary Scene Activated',
        showcase: 'Architectural Showcase Activated',
      };

      if (liveMode) {
        const toUpdate = config.devices.filter((d) => {
          if (d.installationStatus !== 'installed' || !d.entityId) return false;
          const { nextOn, nextLevel } = computeTarget(d);
          const needsOnChange = d.on !== nextOn;
          const needsLevelChange =
            nextOn &&
            typeof nextLevel === 'number' &&
            (d.type === 'light' || d.type === 'strip' || d.type === 'fan' || d.type === 'ac') &&
            d.level !== nextLevel;
          return needsOnChange || needsLevelChange;
        });
        toUpdate.forEach((d) => {
          const { nextOn, nextLevel } = computeTarget(d);
          void sendLiveDeviceCommand(d, nextOn, nextLevel);
        });
        setLastEvent(
          toUpdate.length > 0
            ? `${labels[scene]} (Updating ${toUpdate.length} device${toUpdate.length === 1 ? '' : 's'})`
            : `${labels[scene]} (Already set)`
        );
        return;
      }

      setConfig((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => {
          const { nextOn, nextLevel } = computeTarget(d);
          return { ...d, on: nextOn, level: nextLevel };
        }),
      }));
      setLastEvent(labels[scene]);
    },
    [config.devices, liveMode, sendLiveDeviceCommand]
  );

  const addDevice = useCallback((device: Omit<SmartDevice, 'id' | 'lqi'>) => {
    const id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const newDev: SmartDevice = {
      ...device,
      id,
      deviceId: device.deviceId || id,
      installationStatus: device.installationStatus || 'proposed',
      integration: 'home_assistant',
      syncState: 'idle',
      lqi: 215,
    };
    setConfig((prev) => ({
      ...prev,
      devices: [...prev.devices, newDev],
    }));
    setLastEvent(`Added ${device.name} to ${device.room}`);
  }, []);

  const removeDevice = useCallback((deviceId: string) => {
    setConfig((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== deviceId),
    }));
    setLastEvent('Device removed from footprint');
  }, []);

  const importCadBlueprint = useCallback((bp: CadBlueprint) => {
    const floorLayers = [...(bp.layers || [])]
      .filter((l) => l.kind === 'floor')
      .sort((a, b) => a.elevationMeters - b.elevationMeters);

    let nextDevices = convertCadDevicesToSmartDevices(bp);
    if (nextDevices.length === 0 && floorLayers.length > 0) {
      const b = getBlueprintBounds(bp);
      nextDevices = floorLayers.map((fl, idx) => {
        const id = `dev_auto_${fl.id}`;
        return {
          id,
          deviceId: id,
          name: `${fl.name} Main Light`,
          room: fl.name,
          floor: idx,
          type: 'light',
          on: true,
          level: 100,
          wattage: 30,
          zigbeeTopic: `zigbee2mqtt/floor_${idx}_light`,
          lqi: 220,
          installationStatus: 'proposed',
          syncState: 'idle',
          position: { x: Number(b.cx.toFixed(2)), z: Number(b.cz.toFixed(2)) },
        };
      });
    }

    setConfig((prev) => ({
      ...prev,
      homeName: bp.projectName || prev.homeName,
      customerName: `${floorLayers.length}-Story CAD Blueprint • ${bp.walls?.length || 0} Walls`,
      cadBlueprint: bp,
      devices: nextDevices,
    }));
    setLastEvent(`Loaded 3D Model from CAD: ${bp.projectName || 'Custom Blueprint'}`);
  }, []);

  // Installer-only Home Assistant entity discovery, pairing, testing & 1-click Hub+Cloud mapping
  const getHubBaseOrigin = useCallback((): string => {
    const prefix = getCloudOriginPrefix();
    if (prefix) return prefix;
    if (typeof window !== 'undefined' && window.location.origin === DEFAULT_CLOUD_ORIGIN) {
      if (config.remoteHubUrl) return config.remoteHubUrl.replace(/\/+$/, '');
      if (config.localHubUrl) return config.localHubUrl.replace(/\/+$/, '');
    }
    return '';
  }, [config.localHubUrl, config.remoteHubUrl]);

  const fetchHaEntities = useCallback(
    async (adminToken: string): Promise<HomeAssistantEntitySummary[]> => {
      const base = getHubBaseOrigin();
      const res = await fetch(`${base}/api/hub/entities`, {
        headers: { 'X-Admin-Token': adminToken },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return (data.entities || []) as HomeAssistantEntitySummary[];
    },
    [getHubBaseOrigin]
  );

  const startZigbeePermit = useCallback(
    async (adminToken: string, duration = 120): Promise<{ ok: boolean; protocol?: string; duration?: number; error?: string }> => {
      const base = getHubBaseOrigin();
      const res = await fetch(`${base}/api/hub/zigbee/permit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({ duration }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    },
    [getHubBaseOrigin]
  );

  const testHaEntity = useCallback(
    async (adminToken: string, entityId: string, action: 'toggle' | 'turn_on' | 'turn_off' = 'toggle') => {
      const base = getHubBaseOrigin();
      const res = await fetch(`${base}/api/hub/entities/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({ entityId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data as { ok: boolean; entityId: string; state?: HomeAssistantEntitySummary | null };
    },
    [getHubBaseOrigin]
  );

  const saveDeviceMappings = useCallback(
    async (
      homeId: string,
      updates: Array<{
        deviceId: string;
        displayName: string;
        roomId: string;
        deviceType: string;
        floor: number;
        entityId: string;
        installationStatus: InstallationStatus;
      }>,
      adminToken: string
    ) => {
      const base = getHubBaseOrigin();
      const res = await fetch(`${base}/api/homes/${encodeURIComponent(homeId)}/mappings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({ mappings: updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      // Sync local config state with saved mapping metadata
      setConfig((prev) => {
        const byId = new Map(updates.map((u) => [u.deviceId, u]));
        return {
          ...prev,
          homeId,
          devices: prev.devices.map((d) => {
            const u = byId.get(d.deviceId || d.id);
            return u
              ? {
                  ...d,
                  deviceId: u.deviceId,
                  entityId: u.entityId,
                  installationStatus: u.installationStatus,
                  integration: 'home_assistant',
                }
              : d;
          }),
        };
      });
      setLastEvent(`Saved ${updates.length} device mapping(s) to ${homeId}`);
      return data;
    },
    [getHubBaseOrigin]
  );

  const updateDeviceLocal = useCallback(
    (
      deviceId: string,
      patch: Partial<Pick<SmartDevice, 'name' | 'room' | 'entityId' | 'installationStatus' | 'position' | 'floor'>>
    ) => {
      setConfig((prev) => {
        const nextDevices = prev.devices.map((d) => {
          if (d.id !== deviceId && d.deviceId !== deviceId) return d;
          return {
            ...d,
            ...patch,
            integration: 'home_assistant' as const,
          };
        });
        const nextBp = prev.cadBlueprint
          ? {
              ...prev.cadBlueprint,
              smartDevices: (prev.cadBlueprint.smartDevices || []).map((sd) => {
                const key = sd.deviceId || sd.id;
                if (key !== deviceId) return sd;
                return {
                  ...sd,
                  ...(patch.name !== undefined ? { name: patch.name } : {}),
                  ...(patch.room !== undefined ? { room: patch.room } : {}),
                  ...(patch.entityId !== undefined ? { entityId: patch.entityId } : {}),
                  ...(patch.installationStatus !== undefined
                    ? { installationStatus: patch.installationStatus }
                    : {}),
                  ...(patch.position ? { x: patch.position.x, y: patch.position.z } : {}),
                };
              }),
            }
          : prev.cadBlueprint;
        return {
          ...prev,
          cadBlueprint: nextBp,
          devices: nextDevices,
        };
      });
    },
    []
  );

  const saveSingleDeviceEverywhere = useCallback(
    async ({
      device,
      homeId,
      adminToken,
      syncCloud = true,
    }: {
      device: SmartDevice;
      homeId: string;
      adminToken: string;
      syncCloud?: boolean;
    }): Promise<{ hubSaved: boolean; cloudSaved: boolean; hubError?: string; cloudError?: string }> => {
      const stableId = device.deviceId || device.id;
      updateDeviceLocal(stableId, {
        name: device.name,
        room: device.room,
        entityId: device.entityId || '',
        installationStatus: device.installationStatus || 'proposed',
        position: device.position,
      });

      let hubSaved = false;
      let cloudSaved = false;
      let hubError: string | undefined;
      let cloudError: string | undefined;

      const hubBase = getHubBaseOrigin();
      try {
        const res = await fetch(`${hubBase}/api/homes/${encodeURIComponent(homeId)}/mappings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Token': adminToken,
          },
          body: JSON.stringify({
            mappings: [
              {
                deviceId: stableId,
                displayName: device.name,
                roomId: device.room,
                deviceType: device.type,
                floor: device.floor,
                entityId: (device.entityId || '').trim(),
                installationStatus: device.installationStatus || 'proposed',
              },
            ],
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        hubSaved = true;
      } catch (err) {
        hubError = err instanceof Error ? err.message : 'Hub save failed';
      }

      if (syncCloud && customerSlug) {
        const cloudUrls = new Set<string>();
        if (typeof window !== 'undefined' && window.location.protocol !== 'capacitor:') {
          cloudUrls.add(window.location.origin);
        }
        cloudUrls.add(DEFAULT_CLOUD_ORIGIN);
        const patchBody = JSON.stringify({
          deviceUpdates: [
            {
              deviceId: stableId,
              name: device.name,
              room: device.room,
              entityId: (device.entityId || '').trim(),
              installationStatus: device.installationStatus || 'proposed',
              position: device.position,
            },
          ],
        });

        for (const origin of cloudUrls) {
          try {
            const res = await fetch(`${origin}/api/projects/${encodeURIComponent(customerSlug)}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                'X-Admin-Token': adminToken,
              },
              body: patchBody,
            });
            if (res.ok) {
              cloudSaved = true;
            } else if (origin === DEFAULT_CLOUD_ORIGIN) {
              const data = await res.json().catch(() => ({}));
              cloudError = data.error || `Cloud HTTP ${res.status}`;
            }
          } catch (err) {
            if (origin === DEFAULT_CLOUD_ORIGIN) {
              cloudError = err instanceof Error ? err.message : 'Cloud unreachable';
            }
          }
        }
      }

      if (hubSaved || cloudSaved) {
        setLastEvent(
          `Saved "${device.name}"${device.entityId ? ` → ${device.entityId}` : ''} (${[
            hubSaved ? 'Hub ✓' : '',
            cloudSaved ? 'Cloud ✓' : '',
          ]
            .filter(Boolean)
            .join(' · ')})`
        );
      }

      return { hubSaved, cloudSaved, hubError, cloudError };
    },
    [customerSlug, getHubBaseOrigin, updateDeviceLocal]
  );

  const applyCloudProjectPayload = useCallback(
    (data: Record<string, unknown>) => {
      const hc = (data.homeConfig || {}) as Partial<HomeConfig>;
      const bp = (data.aiBlueprint || hc.cadBlueprint) as CadBlueprint | undefined;
      const incomingUpdatedAt = Number(data.updatedAt) || 0;

      if (hc.cadBlueprint && Array.isArray(hc.devices)) {
        setConfig((prev) => {
          const prevDeviceMap = new Map(prev.devices.map((d) => [d.id, d]));
          const mergedDevices = (hc.devices || []).map((nd) => {
            const old = prevDeviceMap.get(nd.id);
            return old ? { ...nd, on: old.on, level: old.level } : nd;
          });
          return stripSecretsFromConfig({
            ...hc,
            homeName: String(data.homeName || hc.homeName || prev.homeName),
            customerName: String(data.customerName || hc.customerName || prev.customerName),
            hubUrl: String(data.remoteHubUrl || data.localHubUrl || hc.hubUrl || ''),
            localHubUrl: String(data.localHubUrl ?? hc.localHubUrl ?? ''),
            remoteHubUrl: String(data.remoteHubUrl ?? hc.remoteHubUrl ?? ''),
            updatedAt: incomingUpdatedAt,
            cadBlueprint: hc.cadBlueprint!,
            rooms: hc.rooms || prev.rooms,
            devices: mergedDevices,
          });
        });
        setLastEvent(`Loaded ${String(data.homeName || hc.homeName || 'Customer Home')}`);
      } else if (bp && Array.isArray(bp.layers)) {
        importCadBlueprint(bp);
        setConfig((prev) =>
          stripSecretsFromConfig({
            ...prev,
            homeName: String(data.homeName || bp.projectName || prev.homeName),
            customerName: String(data.customerName || prev.customerName),
            hubUrl: String(data.remoteHubUrl || data.localHubUrl || prev.hubUrl || ''),
            localHubUrl: String(data.localHubUrl ?? prev.localHubUrl ?? ''),
            remoteHubUrl: String(data.remoteHubUrl ?? prev.remoteHubUrl ?? ''),
            updatedAt: incomingUpdatedAt,
          })
        );
      }
    },
    [importCadBlueprint]
  );

  // Fetch customer project using header-based X-Home-Pin (never ?pin= in URL)
  const fetchCustomerProject = useCallback(
    async (
      slug: string,
      pinOverride?: string,
      cloudBaseOverride?: string,
      options?: { suppressPinPrompt?: boolean }
    ): Promise<boolean> => {
      const cloudPrefix = cloudBaseOverride ?? getCloudOriginPrefix();
      const pinKey = `aura_home_pin_${slug}`;
      const pin = (pinOverride ?? sessionStorage.getItem(pinKey) ?? '').trim();

      const tryFetchProject = async (
        base: string
      ): Promise<'ok' | 'pin_failed' | 'not_found' | 'network_err'> => {
        try {
          const headers: Record<string, string> = {};
          if (pin) headers['X-Home-Pin'] = pin;
          const apiUrl = `${base}/api/projects/${encodeURIComponent(slug)}`;
          const res = await fetch(apiUrl, { headers, cache: 'no-store' });
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const data = (await res.json()) as Record<string, unknown>;
            if (data.requiresPin) {
              if (!options?.suppressPinPrompt) {
                setPinPrompt({
                  slug,
                  homeName: String(data.homeName || slug),
                  customerName: String(data.customerName || ''),
                  error: pinOverride ? 'Incorrect PIN — please try again' : undefined,
                });
              }
              return 'pin_failed';
            }
            const canonicalSlug = typeof data.slug === 'string' ? data.slug.trim() : '';
            const accountUsername =
              typeof data.username === 'string' ? data.username.trim().toLowerCase() : '';
            if (canonicalSlug) {
              resolvedSlugsRef.current.set(slug, canonicalSlug);
            }
            if (pin) {
              sessionStorage.setItem(pinKey, pin);
              if (canonicalSlug && canonicalSlug !== slug) {
                sessionStorage.setItem(`aura_home_pin_${canonicalSlug}`, pin);
              }
              if (accountUsername && accountUsername !== slug) {
                sessionStorage.setItem(`aura_home_pin_${accountUsername}`, pin);
              }
            }
            setPinPrompt(null);
            applyCloudProjectPayload(data);
            return 'ok';
          }
          return 'not_found';
        } catch {
          return 'network_err';
        }
      };

      const firstOutcome = await tryFetchProject(cloudPrefix);
      if (firstOutcome === 'ok') return true;
      if (firstOutcome === 'pin_failed') return false;

      // In native Android/iOS APK, if a previously cached LAN/custom origin is unreachable away from home,
      // automatically fall back to the public Cloudflare Pages deployment.
      if (
        detectNativeShell() &&
        !cloudBaseOverride &&
        cloudPrefix &&
        cloudPrefix !== DEFAULT_CLOUD_ORIGIN &&
        firstOutcome === 'network_err'
      ) {
        const cloudOutcome = await tryFetchProject(DEFAULT_CLOUD_ORIGIN);
        if (cloudOutcome === 'ok') return true;
        if (cloudOutcome === 'pin_failed') return false;
      }

      // Fallback to static /homes/<slug>.json
      try {
        const staticRes = await fetch(`${cloudPrefix}/homes/${slug}.json`);
        if (staticRes.ok) {
          const data = await staticRes.json();
          if (!hasLocalSaveRef.current) {
            if (data.cadBlueprint && Array.isArray(data.devices)) {
              setConfig(stripSecretsFromConfig(data as HomeConfig));
              setLastEvent(`Loaded ${(data as HomeConfig).homeName}`);
            } else if (data.layers && (data.walls || data.lines)) {
              importCadBlueprint(data as CadBlueprint);
            }
          }
          return true;
        }
      } catch {
        // ignore offline
      }
      return false;
    },
    [applyCloudProjectPayload, importCadBlueprint]
  );

  // Auto-load #cad=... exported directly from 2D CAD Studio
  useEffect(() => {
    const loadFromHash = () => {
      if (!window.location.hash.startsWith('#cad=')) return;
      try {
        const rawHash = window.location.hash.slice(5);
        const [b64] = rawHash.split('&');
        const json = decodeURIComponent(escape(atob(b64)));
        const parsed = JSON.parse(json) as CadBlueprint;
        if (parsed && Array.isArray(parsed.layers)) {
          importCadBlueprint(parsed);
          const cleanUrl = window.location.pathname + window.location.search;
          window.history.replaceState(null, '', cleanUrl);
        }
      } catch {
        // ignore invalid hash payload
      }
    };
    loadFromHash();
    window.addEventListener('hashchange', loadFromHash);
    return () => window.removeEventListener('hashchange', loadFromHash);
  }, [importCadBlueprint]);

  // Load dedicated customer profile when ?home=<slug> is active
  useEffect(() => {
    if (!customerSlug || window.location.hash.startsWith('#cad=')) return;
    fetchCustomerProject(customerSlug);
  }, [customerSlug, fetchCustomerProject]);

  // Desktop App iframe bridge: receive currently opened project's 3D blueprint
  useEffect(() => {
    if (window.parent === window) return;
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'aura-load-blueprint') {
        const bp = msg.aiBlueprint as CadBlueprint | undefined;
        if (bp && Array.isArray(bp.layers)) {
          importCadBlueprint(bp);
        }
        setConfig((prev) => ({
          ...prev,
          homeName: String(msg.homeName || bp?.projectName || prev.homeName),
          customerName: String(msg.customerName || prev.customerName),
          homeId: String(msg.homeId || prev.homeId || ''),
        }));
      }
    };
    window.addEventListener('message', handleMessage);
    window.parent.postMessage({ type: 'aura-3d-ready' }, '*');
    return () => window.removeEventListener('message', handleMessage);
  }, [importCadBlueprint]);

  // Cleanup WS on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const linkHomeFromCode = useCallback(
    async (
      inputUrlOrSlug: string,
      pin?: string,
      options?: { suppressPinPrompt?: boolean }
    ) => {
      let targetSlug = inputUrlOrSlug.trim();
      let cloudBase = '';
      try {
        if (targetSlug.startsWith('http://') || targetSlug.startsWith('https://')) {
          const u = new URL(targetSlug);
          cloudBase = u.origin;
          targetSlug = u.searchParams.get('home') || targetSlug;
        }
      } catch {
        // ignore
      }
      targetSlug = targetSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!targetSlug) return false;
      const ok = await fetchCustomerProject(
        targetSlug,
        pin,
        cloudBase || undefined,
        options
      );
      if (!ok) return false;
      const resolvedSlug = resolvedSlugsRef.current.get(targetSlug) || targetSlug;
      if (cloudBase) {
        localStorage.setItem(CLOUD_ORIGIN_KEY, cloudBase);
      }
      localStorage.setItem(ACTIVE_HOME_SLUG_KEY, resolvedSlug);
      setCustomerSlug(resolvedSlug);
      try {
        if (!detectNativeShell()) {
          window.history.replaceState(
            null,
            '',
            `/?home=${encodeURIComponent(resolvedSlug)}&app=1`
          );
        }
      } catch {
        // ignore history errors
      }
      return true;
    },
    [fetchCustomerProject]
  );

  const changeCredentials = useCallback(
    async ({
      currentPassword,
      newUsername,
      newPassword,
    }: {
      currentPassword: string;
      newUsername?: string;
      newPassword?: string;
    }): Promise<{ ok: boolean; error?: string; username?: string }> => {
      const prefix = getCloudOriginPrefix();
      let updatedUsername = newUsername?.trim().toLowerCase() || '';
      let hubOk = false;

      if (authToken) {
        try {
          const res = await fetch(`${prefix}/api/auth/change-credentials`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ currentPassword, newUsername, newPassword }),
          });
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const data = await res.json();
            if (!res.ok) {
              return { ok: false, error: data.error || 'Could not update login' };
            }
            hubOk = true;
            if (data.user) {
              setAuthUser(data.user);
              updatedUsername = data.user.username || data.user.email || updatedUsername;
            }
          }
        } catch {
          // Fall through to project credential endpoint if standalone
        }
      }

      const cleanNewPassword = newPassword?.trim() || '';
      if (hubOk && cleanNewPassword) {
        if (customerSlug) sessionStorage.setItem(`aura_home_pin_${customerSlug}`, cleanNewPassword);
        if (updatedUsername) {
          sessionStorage.setItem(`aura_home_pin_${updatedUsername}`, cleanNewPassword);
        }
        const prevUsername = String(authUser?.username || '').trim().toLowerCase();
        if (prevUsername) sessionStorage.setItem(`aura_home_pin_${prevUsername}`, cleanNewPassword);
        for (const h of authorizedHomes) {
          if (h.projectSlug) sessionStorage.setItem(`aura_home_pin_${h.projectSlug}`, cleanNewPassword);
        }
      }

      const identifier = customerSlug || authUser?.username || authUser?.email || '';
      if (!hubOk && identifier) {
        try {
          const res = await fetch(`${prefix}/api/projects/change-credentials`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier,
              currentPassword,
              newUsername: newUsername || '',
              newPassword: cleanNewPassword,
            }),
          });
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const data = await res.json();
            if (!res.ok) {
              return { ok: false, error: data.error || 'Could not update login' };
            }
            if (data.username) updatedUsername = data.username;
            if (cleanNewPassword) {
              if (data.slug) sessionStorage.setItem(`aura_home_pin_${data.slug}`, cleanNewPassword);
              if (updatedUsername) {
                sessionStorage.setItem(`aura_home_pin_${updatedUsername}`, cleanNewPassword);
              }
              if (customerSlug) {
                sessionStorage.setItem(`aura_home_pin_${customerSlug}`, cleanNewPassword);
              }
            }
          }
        } catch {
          return { ok: false, error: 'Could not reach server to update login' };
        }
      } else if (!hubOk) {
        return { ok: false, error: 'Sign in or open your home first to update credentials' };
      }

      setLastEvent('Account username / password updated');
      return { ok: true, username: updatedUsername };
    },
    [authToken, authUser, authorizedHomes, customerSlug]
  );

  const resetToDefault = useCallback(() => {
    lastSyncUpdatedAtRef.current = 0;
    suppressNextPushRef.current = false;
    setConfig(DEFAULT_HOME_CONFIG);
    setLastEvent('Reset to Customer Home Blueprint');
  }, []);

  return {
    config,
    setConfig,
    customerSlug,
    liveMode,
    authUser,
    authorizedHomes,
    activeHomeId,
    hubStatus,
    connectionStatus,
    connectionMode,
    mixedContentBlocked,
    lastEvent,
    pinPrompt,
    submitPin: async (pin: string) => {
      if (!pinPrompt) return false;
      const slug = pinPrompt.slug;
      const ok = await fetchCustomerProject(slug, pin);
      if (ok) {
        localStorage.setItem(ACTIVE_HOME_SLUG_KEY, slug);
        setCustomerSlug(slug);
      }
      return ok;
    },
    login,
    logout,
    changeCredentials,
    selectHome,
    linkHomeFromCode,
    connectToHub: () => {
      if (activeHomeId && authToken) connectBackendWs(activeHomeId, authToken, true);
    },
    reconnectNow: () => {
      if (activeHomeId && authToken) connectBackendWs(activeHomeId, authToken, true);
    },
    fetchHaEntities,
    startZigbeePermit,
    testHaEntity,
    saveDeviceMappings,
    updateDeviceLocal,
    saveSingleDeviceEverywhere,
    toggleDevice,
    setDeviceLevel,
    applyScene,
    addDevice,
    removeDevice,
    importCadBlueprint,
    resetToDefault,
  };
}
