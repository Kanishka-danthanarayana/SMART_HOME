import { useState, useEffect, useCallback, useRef } from 'react';
import {
  CadBlueprint,
  ConnectionMode,
  ConnectionStatus,
  DeviceType,
  HomeConfig,
  SmartDevice,
} from '../types';
import { DEFAULT_HOME_CONFIG } from '../data/defaultHome';

const BASE_STORAGE_KEY = 'aura_smart_home_config_v7';
const ACTIVE_HOME_SLUG_KEY = 'aura_active_home_slug';
const CLOUD_ORIGIN_KEY = 'aura_cloud_origin';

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
    const isNativeShell =
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port);
    if (isNativeShell) {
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
    const isNativeShell =
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port);
    if (isNativeShell) {
      return localStorage.getItem(CLOUD_ORIGIN_KEY) || '';
    }
  } catch {
    // ignore
  }
  return '';
}

function normalizeWsUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('ws://') || trimmed.startsWith('wss://')) return trimmed;
  if (trimmed.startsWith('http://')) return `ws://${trimmed.slice(7)}`;
  if (trimmed.startsWith('https://')) return `wss://${trimmed.slice(8)}`;
  const isIpOrLocal =
    /^(\d{1,3}\.){3}\d{1,3}(:\d+)?/.test(trimmed) ||
    trimmed.includes('.local') ||
    trimmed.startsWith('localhost');
  return isIpOrLocal
    ? `ws://${trimmed}${trimmed.includes('/ws') ? '' : '/ws'}`
    : `wss://${trimmed}${trimmed.includes('/ws') ? '' : '/ws'}`;
}

function isLocalUrl(wsUrl: string): boolean {
  return (
    wsUrl.startsWith('ws://') &&
    (/(^ws:\/\/(\d{1,3}\.){3}\d{1,3})/.test(wsUrl) ||
      wsUrl.includes('.local') ||
      wsUrl.includes('localhost'))
  );
}

function appendTokenToWsUrl(wsUrl: string, token?: string): string {
  const t = (token || '').trim();
  if (!t) return wsUrl;
  const sep = wsUrl.includes('?') ? '&' : '?';
  return `${wsUrl}${sep}token=${encodeURIComponent(t)}`;
}

function isDemoPlaceholderHub(url: string): boolean {
  return !url || url.includes('yourbrand.com') || url.includes('yourdomain.com');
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
    return {
      id: sd.id || `cad-dev-${idx}`,
      name: sd.name || `${sd.kind.toUpperCase()} ${idx + 1}`,
      room: sd.room || floorName,
      floor,
      type: meta.type,
      on: meta.type === 'light' || meta.type === 'strip',
      level: meta.level,
      wattage: meta.wattage,
      zigbeeTopic: sd.zigbeeTopic || `zigbee2mqtt/${sd.id || `device_${idx + 1}`}`,
      lqi: 220,
      position: { x: sd.x, z: sd.y },
    };
  });
}

export function useSmartHomeBridge() {
  const [customerSlug, setCustomerSlug] = useState<string | null>(() => getCustomerHomeSlug());
  const storageKey = customerSlug ? `${BASE_STORAGE_KEY}_${customerSlug}` : BASE_STORAGE_KEY;

  const [config, setConfig] = useState<HomeConfig>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return DEFAULT_HOME_CONFIG;
  });

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('demo');
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('demo');
  const [mixedContentBlocked, setMixedContentBlocked] = useState(false);
  const [lastEvent, setLastEvent] = useState<string>('3D Simulation Active — Ready to Connect');
  const [pinPrompt, setPinPrompt] = useState<PinPromptState | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const connectAttemptRef = useRef(0);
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

  useEffect(() => {
    if (config.homeName) {
      document.title = `${config.homeName} — Smart Home`;
    }
  }, [config.homeName]);

  // Persist config locally for instant offline startup + mirror to Vite PC-Phone sync API when in dev
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(config));
    } catch {
      // ignore
    }
    if (customerSlug || suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const now = Date.now();
      lastSyncUpdatedAtRef.current = now;
      fetch('/api/sync/home', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedAt: now, data: config }),
      }).catch(() => {
        // ignore in static/offline hosting
      });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [config, customerSlug, storageKey]);

  const attachLiveHandlers = useCallback((ws: WebSocket, mode: ConnectionMode, token?: string) => {
    wsRef.current = ws;
    setConnectionStatus('connected');
    setConnectionMode(mode);
    setMixedContentBlocked(false);
    setLastEvent(
      mode === 'local'
        ? 'Connected Locally (Home Wi-Fi — Zero Internet Needed)'
        : 'Connected Remotely via Internet Tunnel'
    );

    if (token) {
      try {
        ws.send(JSON.stringify({ type: 'auth', token }));
      } catch {
        // ignore
      }
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'state_update' && msg.topic) {
          setConfig((prev) => ({
            ...prev,
            devices: prev.devices.map((d) =>
              d.zigbeeTopic === msg.topic
                ? {
                    ...d,
                    on: msg.payload?.state === 'ON',
                    level:
                      typeof msg.payload?.brightness === 'number'
                        ? Math.round((msg.payload.brightness / 254) * 100)
                        : d.level,
                    lqi: typeof msg.payload?.linkquality === 'number' ? msg.payload.linkquality : d.lqi,
                  }
                : d
            ),
          }));
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
        setConnectionStatus('demo');
        setConnectionMode('demo');
        setLastEvent('Hub disconnected — Offline 3D Mode');
      }
    };
  }, []);

  /**
   * Smart Local-First -> Remote Failover:
   * 1) Proves/probes localHubUrl (`ws://192.168.x.x:3000/ws`) first (~1000ms) for zero-internet LAN speed.
   * 2) Automatically falls back to remoteHubUrl (`wss://...`) if away from home.
   */
  const connectWithFailover = useCallback(
    (opts: { localHubUrl?: string; remoteHubUrl?: string; hubUrl?: string; hubToken?: string }) => {
      const attemptId = ++connectAttemptRef.current;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const rawLocal = normalizeWsUrl(opts.localHubUrl || '');
      const rawRemote = normalizeWsUrl(opts.remoteHubUrl || '');
      const rawPrimary = normalizeWsUrl(opts.hubUrl || '');

      const candidates: Array<{ url: string; mode: ConnectionMode }> = [];
      if (rawLocal && !isDemoPlaceholderHub(rawLocal)) {
        candidates.push({ url: rawLocal, mode: 'local' });
      }
      if (rawPrimary && !isDemoPlaceholderHub(rawPrimary)) {
        const mode: ConnectionMode = isLocalUrl(rawPrimary) ? 'local' : 'remote';
        if (!candidates.some((c) => c.url === rawPrimary)) {
          candidates.push({ url: rawPrimary, mode });
        }
      }
      if (rawRemote && !isDemoPlaceholderHub(rawRemote)) {
        if (!candidates.some((c) => c.url === rawRemote)) {
          candidates.push({ url: rawRemote, mode: 'remote' });
        }
      }

      if (candidates.length === 0) {
        setConnectionStatus('demo');
        setConnectionMode('demo');
        setMixedContentBlocked(false);
        setLastEvent('Demo Mode (Assign Orange Pi IP/Tunnel in Setup)');
        return;
      }

      const tryCandidate = (index: number, sawMixedBlock: boolean) => {
        if (attemptId !== connectAttemptRef.current) return;
        if (index >= candidates.length) {
          setConnectionStatus('demo');
          setConnectionMode('demo');
          setMixedContentBlocked(sawMixedBlock);
          setLastEvent(
            sawMixedBlock
              ? 'Browser blocked local ws:// from HTTPS — use Android App or Local HTTP'
              : 'Hub unreachable — Offline 3D Mode'
          );
          return;
        }

        const target = candidates[index];
        if (window.location.protocol === 'https:' && target.url.startsWith('ws://')) {
          tryCandidate(index + 1, true);
          return;
        }

        setConnectionStatus('connecting');
        let settled = false;
        let ws: WebSocket;
        try {
          ws = new WebSocket(appendTokenToWsUrl(target.url, opts.hubToken));
        } catch {
          tryCandidate(index + 1, sawMixedBlock);
          return;
        }

        const timeoutMs = target.mode === 'local' ? 1100 : 3500;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          tryCandidate(index + 1, sawMixedBlock);
        }, timeoutMs);

        ws.onopen = () => {
          if (settled || attemptId !== connectAttemptRef.current) {
            ws.close();
            return;
          }
          settled = true;
          window.clearTimeout(timer);
          attachLiveHandlers(ws, target.mode, opts.hubToken);
        };

        ws.onerror = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          try {
            ws.close();
          } catch {
            // ignore
          }
          tryCandidate(index + 1, sawMixedBlock);
        };

        ws.onclose = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          tryCandidate(index + 1, sawMixedBlock);
        };
      };

      tryCandidate(0, false);
    },
    [attachLiveHandlers]
  );

  const connectToHub = useCallback(
    (url: string) => {
      connectWithFailover({
        hubUrl: url,
        localHubUrl: config.localHubUrl,
        remoteHubUrl: config.remoteHubUrl,
        hubToken: config.hubToken,
      });
    },
    [config.hubToken, config.localHubUrl, config.remoteHubUrl, connectWithFailover]
  );

  // Auto-reconnect whenever hub endpoints update or network comes back online
  useEffect(() => {
    connectWithFailover({
      hubUrl: config.hubUrl,
      localHubUrl: config.localHubUrl,
      remoteHubUrl: config.remoteHubUrl,
      hubToken: config.hubToken,
    });
    const handleOnline = () => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        connectWithFailover({
          hubUrl: config.hubUrl,
          localHubUrl: config.localHubUrl,
          remoteHubUrl: config.remoteHubUrl,
          hubToken: config.hubToken,
        });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [config.hubUrl, config.localHubUrl, config.remoteHubUrl, config.hubToken, connectWithFailover]);

  const publishDeviceCommand = useCallback(
    (device: SmartDevice, nextOn: boolean, nextLevel?: number) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const payload: Record<string, unknown> = {
          state: nextOn ? 'ON' : 'OFF',
        };
        if (typeof nextLevel === 'number' && (device.type === 'light' || device.type === 'strip')) {
          payload.brightness = Math.round((nextLevel / 100) * 254);
        }
        wsRef.current.send(
          JSON.stringify({
            type: 'set_device',
            topic: `${device.zigbeeTopic}/set`,
            payload,
          })
        );
      }
    },
    []
  );

  const toggleDevice = useCallback(
    (deviceId: string) => {
      setConfig((prev) => {
        const target = prev.devices.find((d) => d.id === deviceId);
        if (!target) return prev;
        const nextOn = !target.on;
        publishDeviceCommand(target, nextOn, target.level);
        setLastEvent(`${target.name} turned ${nextOn ? 'ON' : 'OFF'}`);
        return {
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, on: nextOn } : d)),
        };
      });
    },
    [publishDeviceCommand]
  );

  const setDeviceLevel = useCallback(
    (deviceId: string, level: number) => {
      setConfig((prev) => {
        const target = prev.devices.find((d) => d.id === deviceId);
        if (!target) return prev;
        publishDeviceCommand(target, target.on, level);
        return {
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, level } : d)),
        };
      });
    },
    [publishDeviceCommand]
  );

  const applyScene = useCallback(
    (scene: 'all_off' | 'evening' | 'night' | 'showcase') => {
      setConfig((prev) => {
        const updated = prev.devices.map((d) => {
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

          publishDeviceCommand(d, nextOn, nextLevel);
          return { ...d, on: nextOn, level: nextLevel };
        });

        const labels: Record<typeof scene, string> = {
          all_off: 'All Off Scene Activated',
          evening: 'Evening Lounge Scene Activated',
          night: 'Night Sanctuary Scene Activated',
          showcase: 'Architectural Showcase Activated',
        };
        setLastEvent(labels[scene]);
        return { ...prev, devices: updated };
      });
    },
    [publishDeviceCommand]
  );

  const addDevice = useCallback((device: Omit<SmartDevice, 'id' | 'lqi'>) => {
    const newDev: SmartDevice = {
      ...device,
      id: `dev-${Date.now()}`,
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
      nextDevices = floorLayers.map((fl, idx) => ({
        id: `auto-light-${fl.id}`,
        name: `${fl.name} Main Light`,
        room: fl.name,
        floor: idx,
        type: 'light',
        on: true,
        level: 100,
        wattage: 30,
        zigbeeTopic: `zigbee2mqtt/floor_${idx}_light`,
        lqi: 220,
        position: { x: Number(b.cx.toFixed(2)), z: Number(b.cz.toFixed(2)) },
      }));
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

  const applyCloudProjectPayload = useCallback(
    (data: Record<string, unknown>, hubParam: string | null) => {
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
          return {
            ...hc,
            homeName: String(data.homeName || hc.homeName || prev.homeName),
            customerName: String(data.customerName || hc.customerName || prev.customerName),
            hubUrl: hubParam || String(data.remoteHubUrl || data.localHubUrl || hc.hubUrl || ''),
            localHubUrl: String(data.localHubUrl ?? hc.localHubUrl ?? ''),
            remoteHubUrl: String(data.remoteHubUrl ?? hc.remoteHubUrl ?? ''),
            hubToken: String(data.hubToken ?? hc.hubToken ?? ''),
            updatedAt: incomingUpdatedAt,
            cadBlueprint: hc.cadBlueprint!,
            rooms: hc.rooms || prev.rooms,
            devices: mergedDevices,
          };
        });
        setLastEvent(`Loaded ${String(data.homeName || hc.homeName || 'Customer Home')}`);
      } else if (bp && Array.isArray(bp.layers)) {
        importCadBlueprint(bp);
        setConfig((prev) => ({
          ...prev,
          homeName: String(data.homeName || bp.projectName || prev.homeName),
          customerName: String(data.customerName || prev.customerName),
          hubUrl: hubParam || String(data.remoteHubUrl || data.localHubUrl || prev.hubUrl || ''),
          localHubUrl: String(data.localHubUrl ?? prev.localHubUrl ?? ''),
          remoteHubUrl: String(data.remoteHubUrl ?? prev.remoteHubUrl ?? ''),
          hubToken: String(data.hubToken ?? prev.hubToken ?? ''),
          updatedAt: incomingUpdatedAt,
        }));
      }
    },
    [importCadBlueprint]
  );

  // Fetch customer project from API (/api/projects/:slug) or fallback to static /homes/:slug.json
  const fetchCustomerProject = useCallback(
    async (slug: string, pinOverride?: string, cloudBaseOverride?: string): Promise<boolean> => {
      const cloudPrefix = cloudBaseOverride ?? getCloudOriginPrefix();
      const urlParams = new URLSearchParams(window.location.search);
      const hubParam = urlParams.get('hub');
      const pinKey = `aura_home_pin_${slug}`;
      const pin = (pinOverride ?? localStorage.getItem(pinKey) ?? urlParams.get('pin') ?? '').trim();

      try {
        const apiUrl = `${cloudPrefix}/api/projects/${encodeURIComponent(slug)}${
          pin ? `?pin=${encodeURIComponent(pin)}` : ''
        }`;
        const res = await fetch(apiUrl, { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as Record<string, unknown>;
          if (data.requiresPin) {
            setPinPrompt({
              slug,
              homeName: String(data.homeName || slug),
              customerName: String(data.customerName || ''),
              error: pinOverride ? 'Incorrect PIN — please try again' : undefined,
            });
            return false;
          }
          if (pin) localStorage.setItem(pinKey, pin);
          setPinPrompt(null);
          applyCloudProjectPayload(data, hubParam);
          return true;
        }
      } catch {
        // Offline or unreachable: keep using locally cached config
      }

      // Fallback to static /homes/<slug>.json
      try {
        const staticRes = await fetch(`${cloudPrefix}/homes/${slug}.json`);
        if (staticRes.ok) {
          const data = await staticRes.json();
          if (!hasLocalSaveRef.current) {
            if (data.cadBlueprint && Array.isArray(data.devices)) {
              const loaded = data as HomeConfig;
              if (hubParam) loaded.hubUrl = hubParam;
              setConfig(loaded);
              setLastEvent(`Loaded ${loaded.homeName}`);
            } else if (data.layers && (data.walls || data.lines)) {
              importCadBlueprint(data as CadBlueprint);
              if (hubParam) setConfig((prev) => ({ ...prev, hubUrl: hubParam }));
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

  // Load & sync dedicated customer profile when ?home=<slug> (or native linked home) is active
  useEffect(() => {
    if (!customerSlug || window.location.hash.startsWith('#cad=')) return;
    fetchCustomerProject(customerSlug);
  }, [customerSlug, fetchCustomerProject]);

  // PC <-> Phone live LAN sync via Vite middleware (active only on local dev server without ?home=)
  useEffect(() => {
    if (customerSlug) return;
    let active = true;
    const syncInitial = async () => {
      if (window.location.hash.startsWith('#cad=')) return;
      try {
        const res = await fetch('/api/sync/home');
        if (!res.ok || !active) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const json = await res.json();
        if (!json.empty && json.data && typeof json.updatedAt === 'number') {
          if (!hasLocalSaveRef.current || json.updatedAt > lastSyncUpdatedAtRef.current) {
            suppressNextPushRef.current = true;
            lastSyncUpdatedAtRef.current = json.updatedAt;
            const incoming = json.data as HomeConfig;
            setConfig((prev) => ({
              ...incoming,
              cadBlueprint:
                JSON.stringify(prev.cadBlueprint) === JSON.stringify(incoming.cadBlueprint)
                  ? prev.cadBlueprint
                  : incoming.cadBlueprint,
            }));
            setLastEvent(`Synced PC Design (${incoming.homeName || 'Home'})`);
            return;
          }
        }
        if (!hasLocalSaveRef.current) {
          const cadRes = await fetch('/api/sync/cad');
          if (cadRes.ok && active) {
            const cadJson = await cadRes.json();
            if (cadJson?.data?.aiBlueprint) {
              importCadBlueprint(cadJson.data.aiBlueprint as CadBlueprint);
            }
          }
        }
      } catch {
        // ignore in standalone static builds
      }
    };
    syncInitial();

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/sync/home?since=${lastSyncUpdatedAtRef.current}`);
        if (!res.ok || !active) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const json = await res.json();
        if (!json.unchanged && !json.empty && json.data && json.updatedAt > lastSyncUpdatedAtRef.current) {
          suppressNextPushRef.current = true;
          lastSyncUpdatedAtRef.current = json.updatedAt;
          const incoming = json.data as HomeConfig;
          setConfig((prev) => ({
            ...incoming,
            cadBlueprint:
              JSON.stringify(prev.cadBlueprint) === JSON.stringify(incoming.cadBlueprint)
                ? prev.cadBlueprint
                : incoming.cadBlueprint,
          }));
        }
      } catch {
        // ignore
      }
    }, 2500);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [customerSlug, importCadBlueprint]);

  const linkHomeFromCode = useCallback(
    async (inputUrlOrSlug: string, pin?: string) => {
      let targetSlug = inputUrlOrSlug.trim();
      let cloudBase = '';
      try {
        if (targetSlug.startsWith('http://') || targetSlug.startsWith('https://')) {
          const u = new URL(targetSlug);
          cloudBase = u.origin;
          targetSlug = u.searchParams.get('home') || targetSlug;
          localStorage.setItem(CLOUD_ORIGIN_KEY, cloudBase);
        }
      } catch {
        // ignore
      }
      targetSlug = targetSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!targetSlug) return false;
      localStorage.setItem(ACTIVE_HOME_SLUG_KEY, targetSlug);
      setCustomerSlug(targetSlug);
      return fetchCustomerProject(targetSlug, pin, cloudBase || undefined);
    },
    [fetchCustomerProject]
  );

  const resetToDefault = useCallback(() => {
    setConfig(DEFAULT_HOME_CONFIG);
    setLastEvent('Reset to Customer Home Blueprint');
  }, []);

  return {
    config,
    setConfig,
    customerSlug,
    connectionStatus,
    connectionMode,
    mixedContentBlocked,
    lastEvent,
    pinPrompt,
    submitPin: (pin: string) =>
      pinPrompt ? fetchCustomerProject(pinPrompt.slug, pin) : Promise.resolve(false),
    linkHomeFromCode,
    connectToHub,
    reconnectNow: () =>
      connectWithFailover({
        hubUrl: config.hubUrl,
        localHubUrl: config.localHubUrl,
        remoteHubUrl: config.remoteHubUrl,
        hubToken: config.hubToken,
      }),
    toggleDevice,
    setDeviceLevel,
    applyScene,
    addDevice,
    removeDevice,
    importCadBlueprint,
    resetToDefault,
  };
}
