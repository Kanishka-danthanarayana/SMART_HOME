import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Link2,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  Save,
  Trash2,
  Unlink,
  X,
  Zap,
} from 'lucide-react';
import {
  HomeAssistantEntitySummary,
  InstallationStatus,
  SmartDevice,
} from '../types';

const ADMIN_TOKEN_STORAGE_KEY = 'aura_studio_admin_token';

function readStoredAdminToken(): string {
  try {
    return (localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

function storeAdminToken(tok: string): void {
  try {
    const clean = tok.trim();
    if (clean) localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, clean);
  } catch {
    // ignore storage errors
  }
}

interface DevicePairModalProps {
  device: SmartDevice | null;
  floorName: string;
  homeId: string;
  customerSlug: string | null;
  onClose: () => void;
  onFetchHaEntities: (adminToken: string) => Promise<HomeAssistantEntitySummary[]>;
  onStartZigbeePermit: (
    adminToken: string,
    duration?: number
  ) => Promise<{ ok: boolean; protocol?: string; duration?: number; error?: string }>;
  onTestHaEntity: (
    adminToken: string,
    entityId: string,
    action?: 'toggle' | 'turn_on' | 'turn_off'
  ) => Promise<{ ok: boolean; entityId: string; state?: HomeAssistantEntitySummary | null }>;
  onSaveDevice: (args: {
    device: SmartDevice;
    homeId: string;
    adminToken: string;
    syncCloud?: boolean;
  }) => Promise<{ hubSaved: boolean; cloudSaved: boolean; hubError?: string; cloudError?: string }>;
  onRequestRepositionIn3D: (device: SmartDevice) => void;
  onRemoveDevice: (deviceId: string) => void;
}

export const DevicePairModal: React.FC<DevicePairModalProps> = ({
  device,
  floorName,
  homeId,
  customerSlug,
  onClose,
  onFetchHaEntities,
  onStartZigbeePermit,
  onTestHaEntity,
  onSaveDevice,
  onRequestRepositionIn3D,
  onRemoveDevice,
}) => {
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [entityId, setEntityId] = useState('');
  const [installationStatus, setInstallationStatus] =
    useState<InstallationStatus>('proposed');
  const [posX, setPosX] = useState('0');
  const [posZ, setPosZ] = useState('0');
  const [adminToken, setAdminToken] = useState(() => readStoredAdminToken());
  const [showTokenInput, setShowTokenInput] = useState(() => !readStoredAdminToken());

  const [entities, setEntities] = useState<HomeAssistantEntitySummary[]>([]);
  const [listening, setListening] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [detectedEntity, setDetectedEntity] =
    useState<HomeAssistantEntitySummary | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'ok' | 'info' | 'err';
    text: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<
    null | 'refresh' | 'test' | 'save'
  >(null);

  const pollTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const baselineRef = useRef<
    Map<string, { state: string; updatedAt: string }>
  >(new Map());

  const stopListening = () => {
    setListening(false);
    setSecondsLeft(0);
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!device) {
      stopListening();
      return;
    }
    setName(device.name || '');
    setRoom(device.room || '');
    setEntityId(device.entityId || '');
    setInstallationStatus(device.installationStatus || 'proposed');
    setPosX(String(Number((device.position?.x ?? 0).toFixed(2))));
    setPosZ(String(Number((device.position?.z ?? 0).toFixed(2))));
    setDetectedEntity(null);
    setStatusMsg(null);
    stopListening();

    const stored = readStoredAdminToken();
    if (stored) {
      setAdminToken(stored);
      setShowTokenInput(false);
      onFetchHaEntities(stored)
        .then((list) => setEntities(list))
        .catch(() => {
          // ignore silent background refresh if hub is offline
        });
    }
    return () => {
      stopListening();
    };
  }, [device, onFetchHaEntities]);

  if (!device) return null;

  const ensureToken = (): string | null => {
    const clean = adminToken.trim();
    if (!clean) {
      setShowTokenInput(true);
      setStatusMsg({
        tone: 'err',
        text: 'Enter your Hub Admin Token (saved automatically once entered).',
      });
      return null;
    }
    storeAdminToken(clean);
    return clean;
  };

  const handleRefreshEntities = async () => {
    const tok = ensureToken();
    if (!tok) return;
    setBusyAction('refresh');
    setStatusMsg(null);
    try {
      const list = await onFetchHaEntities(tok);
      setEntities(list);
      setStatusMsg({
        tone: 'info',
        text: `Loaded ${list.length} Home Assistant switch${list.length === 1 ? '' : 'es'}.`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Could not fetch Home Assistant switches',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartPairAndListen = async () => {
    const tok = ensureToken();
    if (!tok) return;

    stopListening();
    setDetectedEntity(null);
    setStatusMsg({
      tone: 'info',
      text: 'Opening 2-minute Zigbee pairing on your Hub…',
    });

    try {
      const initialList = await onFetchHaEntities(tok);
      setEntities(initialList);
      baselineRef.current = new Map(
        initialList.map((e) => [e.entityId, { state: e.state, updatedAt: e.updatedAt }])
      );

      let protocolLabel = 'zigbee';
      try {
        const permitRes = await onStartZigbeePermit(tok, 120);
        protocolLabel = permitRes.protocol || 'zigbee';
      } catch (permitErr) {
        // Still allow press-detection of already-paired switches even if ZHA permit reports busy
        setStatusMsg({
          tone: 'info',
          text:
            permitErr instanceof Error
              ? `${permitErr.message} — Still listening for any switch press…`
              : 'Listening for switch activity…',
        });
      }

      setListening(true);
      setSecondsLeft(120);
      setStatusMsg({
        tone: 'info',
        text: `Listening (${protocolLabel.toUpperCase()}) — Hold your wall switch glass for 5–10s until it flashes, or flip an existing switch once.`,
      });

      countdownTimerRef.current = window.setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            stopListening();
            setStatusMsg({
              tone: 'err',
              text: 'Pairing window ended. Tap Start Pairing & Listen to try again, or pick a switch manually below.',
            });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      pollTimerRef.current = window.setInterval(async () => {
        try {
          const latest = await onFetchHaEntities(tok);
          setEntities(latest);
          const baseline = baselineRef.current;

          const newlyJoined = latest.find((e) => !baseline.has(e.entityId));
          const recentlyToggled = latest.find((e) => {
            const snap = baseline.get(e.entityId);
            if (!snap) return false;
            return snap.state !== e.state || snap.updatedAt !== e.updatedAt;
          });

          const match = newlyJoined || recentlyToggled;
          if (match) {
            stopListening();
            setDetectedEntity(match);
            setEntityId(match.entityId);
            setInstallationStatus('installed');
            setStatusMsg({
              tone: 'ok',
              text: `${newlyJoined ? 'New Zigbee switch paired' : 'Physical switch press detected'}: ${match.name} (${match.entityId}). Tap "Save Forever" to lock it in!`,
            });
          }
        } catch {
          // Keep polling across transient retries
        }
      }, 1500);
    } catch (err) {
      stopListening();
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to connect to Home Assistant Hub',
      });
    }
  };

  const handleTestBlink = async () => {
    const tok = ensureToken();
    const targetId = entityId.trim();
    if (!tok || !targetId) {
      setStatusMsg({ tone: 'err', text: 'Select or enter a switch Entity ID to test.' });
      return;
    }
    setBusyAction('test');
    try {
      const res = await onTestHaEntity(tok, targetId, 'toggle');
      setStatusMsg({
        tone: 'ok',
        text: `Toggled ${targetId}${res.state ? ` (now ${res.state.on ? 'ON' : 'OFF'})` : ''} — check the real bulb!`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Test command failed',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnlink = () => {
    setEntityId('');
    setInstallationStatus('proposed');
    setDetectedEntity(null);
    setStatusMsg({
      tone: 'info',
      text: 'Switch unlinked locally. Click "Save Forever" to apply.',
    });
  };

  const handleSaveForever = async () => {
    const tok = ensureToken();
    if (!tok) return;
    stopListening();
    setBusyAction('save');
    setStatusMsg(null);

    const parsedX = Number(posX);
    const parsedZ = Number(posZ);
    const nextDevice: SmartDevice = {
      ...device,
      name: name.trim() || device.name,
      room: room.trim() || device.room,
      entityId: entityId.trim(),
      installationStatus,
      position: {
        x: Number.isFinite(parsedX) ? parsedX : device.position.x,
        z: Number.isFinite(parsedZ) ? parsedZ : device.position.z,
      },
    };

    try {
      const res = await onSaveDevice({
        device: nextDevice,
        homeId,
        adminToken: tok,
        syncCloud: Boolean(customerSlug),
      });

      if (!res.hubSaved && !res.cloudSaved) {
        setStatusMsg({
          tone: 'err',
          text: res.hubError || res.cloudError || 'Could not reach Hub or Cloud to save.',
        });
        setBusyAction(null);
        return;
      }

      const parts = [
        res.hubSaved ? 'Local Hub ✓' : res.hubError ? `Hub: ${res.hubError}` : '',
        res.cloudSaved ? 'Cloud ✓' : res.cloudError ? `Cloud: ${res.cloudError}` : '',
      ].filter(Boolean);

      setStatusMsg({
        tone: 'ok',
        text: `Saved permanently (${parts.join(' · ')}).`,
      });
      setBusyAction(null);
      window.setTimeout(() => {
        onClose();
      }, 650);
    } catch (err) {
      setStatusMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Save failed',
      });
      setBusyAction(null);
    }
  };

  const currentSnapshotDevice: SmartDevice = {
    ...device,
    name: name.trim() || device.name,
    room: room.trim() || device.room,
    entityId: entityId.trim(),
    installationStatus,
    position: {
      x: Number.isFinite(Number(posX)) ? Number(posX) : device.position.x,
      z: Number.isFinite(Number(posZ)) ? Number(posZ) : device.position.z,
    },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md">
      <div className="luxury-glass rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col border border-gold-400/35 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.22em] text-gold-300 font-semibold">
              Configure & Pair Physical Switch
            </p>
            <h2 className="font-serif text-lg sm:text-xl text-stone-100 truncate">
              {name || device.name}
              <span className="text-stone-400 text-sm font-sans font-normal">
                {' '}· {room || device.room} ({floorName})
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-stone-300"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Admin Token Bar (auto-remembered) */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs">
            {showTokenInput ? (
              <div className="flex-1 flex items-center gap-2">
                <input
                  type="password"
                  value={adminToken}
                  onChange={(e) => {
                    setAdminToken(e.target.value);
                    storeAdminToken(e.target.value);
                  }}
                  placeholder="Enter Hub ADMIN_TOKEN (saved in browser)"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-xs text-white font-mono outline-none focus:border-gold-400"
                />
                {adminToken.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowTokenInput(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-medium"
                  >
                    Done
                  </button>
                )}
              </div>
            ) : (
              <>
                <span className="text-emerald-300 flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Hub Admin Token saved
                  {customerSlug ? ` · Syncs to "${customerSlug}"` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setShowTokenInput(true)}
                  className="text-[11px] text-stone-400 hover:text-stone-200 underline"
                >
                  Change Token
                </button>
              </>
            )}
          </div>

          {/* 1-Click Auto Pair & Listen Box */}
          <div className="p-4 rounded-xl bg-emerald-500/[0.06] border border-emerald-400/30 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs uppercase tracking-[0.18em] text-emerald-300 font-semibold flex items-center gap-1.5">
                  <Radio className={`w-3.5 h-3.5 ${listening ? 'animate-ping' : ''}`} />
                  Step 1 · Auto-Pair Physical Switch
                </h3>
                <p className="text-[11px] text-stone-300 mt-1">
                  Tap the button below, then <strong>touch &amp; hold your BSEED glass switch</strong> until it blinks (or press an already-paired switch once).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {!listening ? (
                <button
                  type="button"
                  onClick={handleStartPairAndListen}
                  className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
                >
                  <Radio className="w-4 h-4" /> Start Pairing &amp; Listen (2 min)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopListening}
                  className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-200 font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <Loader2 className="w-4 h-4 animate-spin" /> Listening ({secondsLeft}s) — Tap to Stop
                </button>
              )}

              <button
                type="button"
                onClick={handleRefreshEntities}
                disabled={busyAction === 'refresh'}
                className="px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-stone-200 flex items-center gap-1.5"
                title="Refresh list of switches from Home Assistant"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'refresh' ? 'animate-spin' : ''}`} />
                Refresh List
              </button>
            </div>

            {detectedEntity && (
              <div className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
                <span className="truncate">
                  Matched: <strong>{detectedEntity.name}</strong> ({detectedEntity.entityId})
                </span>
                <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-200">
                  {detectedEntity.on ? 'ON' : 'OFF'}
                </span>
              </div>
            )}
          </div>

          {statusMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs border ${
                statusMsg.tone === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                  : statusMsg.tone === 'err'
                  ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                  : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Switch Assignment & Blink Test */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-[0.18em] text-sky-300 font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" /> Assigned Home Assistant Switch
              </h3>
              {entityId && (
                <button
                  type="button"
                  onClick={handleUnlink}
                  className="text-[11px] text-rose-300 hover:text-rose-200 flex items-center gap-1"
                >
                  <Unlink className="w-3 h-3" /> Unlink
                </button>
              )}
            </div>

            {entities.length > 0 && (
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">
                  Pick from Hub Switches ({entities.length} found)
                </label>
                <select
                  value={entities.some((e) => e.entityId === entityId) ? entityId : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEntityId(val);
                    if (val) setInstallationStatus('installed');
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-sky-400"
                >
                  <option value="">-- Choose a discovered switch --</option>
                  {entities.map((ent) => (
                    <option key={ent.entityId} value={ent.entityId}>
                      {ent.name} ({ent.entityId} · {ent.state})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={entityId}
                onChange={(e) => setEntityId(e.target.value)}
                placeholder="e.g. light.living_main"
                className="flex-1 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs font-mono text-sky-200 outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={handleTestBlink}
                disabled={!entityId.trim() || busyAction === 'test'}
                className="px-3 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 disabled:opacity-40 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                title="Flash the real ceiling bulb ON/OFF to verify"
              >
                <Zap className="w-3.5 h-3.5" />
                {busyAction === 'test' ? 'Testing…' : 'Blink Test'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Bulb / Switch Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-gold-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Room</label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-gold-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Status</label>
                <select
                  value={installationStatus}
                  onChange={(e) =>
                    setInstallationStatus(e.target.value as InstallationStatus)
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-gold-400"
                >
                  <option value="installed">Installed (Live)</option>
                  <option value="proposed">Proposed (Design)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Position X / Z (m)</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.2"
                    value={posX}
                    onChange={(e) => setPosX(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg bg-black/50 border border-white/15 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    step="0.2"
                    value={posZ}
                    onChange={(e) => setPosZ(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg bg-black/50 border border-white/15 text-xs font-mono text-white"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  onRequestRepositionIn3D(currentSnapshotDevice);
                }}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-gold-400/20 border border-white/15 hover:border-gold-400/40 text-xs text-stone-200 flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-gold-300" />
                Move in 3D
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-black/30 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopListening();
              onRemoveDevice(device.id);
              onClose();
            }}
            className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Bulb
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopListening();
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-stone-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveForever}
              disabled={busyAction === 'save'}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-gold-400 to-amber-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-gold-400/20"
            >
              <Save className="w-3.5 h-3.5" />
              {busyAction === 'save'
                ? 'Saving…'
                : customerSlug
                ? 'Save Forever (Hub + Cloud)'
                : 'Save to Hub'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
