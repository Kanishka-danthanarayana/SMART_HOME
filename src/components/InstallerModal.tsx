import React, { useState } from 'react';
import {
  Check,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Wrench,
  X,
  Server,
  Box,
  RefreshCw,
  Link2,
} from 'lucide-react';
import {
  CadBlueprint,
  DeviceType,
  FloorLevel,
  HomeAssistantEntitySummary,
  HomeConfig,
  InstallationStatus,
  SmartDevice,
} from '../types';

interface InstallerModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: HomeConfig;
  setConfig: React.Dispatch<React.SetStateAction<HomeConfig>>;
  onConnectHub: () => void;
  onAddDevice: (dev: Omit<SmartDevice, 'id' | 'lqi'>) => void;
  onRemoveDevice: (id: string) => void;
  onImportCadBlueprint: (bp: CadBlueprint) => void;
  onResetDefault: () => void;
  onFetchHaEntities: (adminToken: string) => Promise<HomeAssistantEntitySummary[]>;
  onSaveDeviceMappings: (
    homeId: string,
    mappings: Array<{
      deviceId: string;
      displayName: string;
      roomId: string;
      deviceType: string;
      floor: number;
      entityId: string;
      installationStatus: InstallationStatus;
    }>,
    adminToken: string
  ) => Promise<unknown>;
  clickToPlaceActive: boolean;
  setClickToPlaceActive: (v: boolean) => void;
  pendingDeviceTemplate: {
    name: string;
    room: string;
    floor: FloorLevel;
    type: DeviceType;
    zigbeeTopic: string;
    wattage: number;
  };
  setPendingDeviceTemplate: React.Dispatch<
    React.SetStateAction<{
      name: string;
      room: string;
      floor: FloorLevel;
      type: DeviceType;
      zigbeeTopic: string;
      wattage: number;
    }>
  >;
}

export const InstallerModal: React.FC<InstallerModalProps> = ({
  isOpen,
  onClose,
  config,
  setConfig,
  onConnectHub,
  onRemoveDevice,
  onImportCadBlueprint,
  onResetDefault,
  onFetchHaEntities,
  onSaveDeviceMappings,
  clickToPlaceActive,
  setClickToPlaceActive,
  pendingDeviceTemplate,
  setPendingDeviceTemplate,
}) => {
  const [localHubInput, setLocalHubInput] = useState(config.localHubUrl || '');
  const [remoteHubInput, setRemoteHubInput] = useState(config.remoteHubUrl || '');
  const [homeIdInput, setHomeIdInput] = useState(config.homeId || 'home_01');
  const [adminTokenInput, setAdminTokenInput] = useState('');
  const [discoveredEntities, setDiscoveredEntities] = useState<HomeAssistantEntitySummary[]>([]);
  const [mapperLoading, setMapperLoading] = useState(false);
  const [mapperSaving, setMapperSaving] = useState(false);
  const [mapperStatus, setMapperStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [cadJsonText, setCadJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const floorLayers = [...(config.cadBlueprint?.layers || [])]
    .filter((l) => l.kind === 'floor')
    .sort((a, b) => a.elevationMeters - b.elevationMeters);

  const tryParseAndImportCad = (raw: string) => {
    try {
      const cleaned = raw
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as CadBlueprint;
      if (!parsed.layers || !Array.isArray(parsed.layers)) {
        setImportError('Invalid CAD blueprint JSON: missing layers[]');
        return;
      }
      setImportError(null);
      onImportCadBlueprint(parsed);
      setCadJsonText('');
      onClose();
    } catch {
      setImportError('Could not parse JSON. Export or copy directly from the 2D CAD Studio.');
    }
  };

  const handleCadFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => tryParseAndImportCad(String(reader.result || ''));
    reader.readAsText(file);
  };

  // Strip sensitive fields (hubToken, pin) from exported customer footprint JSON
  const handleExport = () => {
    const { hubToken: _ht, pin: _p, ...safeConfig } = config;
    const blob = new Blob([JSON.stringify(safeConfig, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.homeName.toLowerCase().replace(/\s+/g, '_')}_footprint.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDiscoverEntities = async () => {
    if (!adminTokenInput.trim()) {
      setMapperStatus({ ok: false, text: 'Enter Hub Admin Token to discover Home Assistant entities.' });
      return;
    }
    setMapperLoading(true);
    setMapperStatus(null);
    try {
      const list = await onFetchHaEntities(adminTokenInput.trim());
      setDiscoveredEntities(list);
      setMapperStatus({
        ok: true,
        text: `Discovered ${list.length} controllable Home Assistant entit${list.length === 1 ? 'y' : 'ies'}.`,
      });
    } catch (err) {
      setMapperStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Entity discovery failed',
      });
    } finally {
      setMapperLoading(false);
    }
  };

  const handleSaveMappings = async () => {
    if (!adminTokenInput.trim()) {
      setMapperStatus({ ok: false, text: 'Enter Hub Admin Token to save mappings.' });
      return;
    }
    const cleanHomeId = homeIdInput.trim();
    if (!cleanHomeId) {
      setMapperStatus({ ok: false, text: 'Enter a stable Home ID (e.g. home_silva_01).' });
      return;
    }
    setMapperSaving(true);
    setMapperStatus(null);
    try {
      await onSaveDeviceMappings(
        cleanHomeId,
        config.devices.map((d) => ({
          deviceId: d.deviceId || d.id,
          displayName: d.name,
          roomId: d.room,
          deviceType: d.type,
          floor: d.floor,
          entityId: d.entityId || '',
          installationStatus: d.installationStatus || 'proposed',
        })),
        adminTokenInput.trim()
      );
      setMapperStatus({ ok: true, text: `Mappings saved to "${cleanHomeId}".` });
    } catch (err) {
      setMapperStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save mappings',
      });
    } finally {
      setMapperSaving(false);
    }
  };

  const updateDeviceMappingField = (
    id: string,
    patch: Partial<Pick<SmartDevice, 'entityId' | 'installationStatus'>>
  ) => {
    setConfig((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
      <div className="luxury-glass rounded-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif text-xl text-stone-100">
                Installer &amp; Home Assistant Studio
              </h2>
              <p className="text-xs text-stone-400">
                Intel N100 Mini PC / Raspberry Pi 5 + Home Assistant OS (tokens stay server-side)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-stone-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Customer & Home Assistant Hub Info */}
          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.2em] text-gold-400 font-semibold flex items-center gap-2">
              <Server className="w-3.5 h-3.5" /> Home Assistant Hub (Intel N100 / Pi 5)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-stone-400 block mb-1">Home Name</label>
                <input
                  type="text"
                  value={config.homeName}
                  onChange={(e) => setConfig((p) => ({ ...p, homeName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white focus:border-gold-400 outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-stone-400 block mb-1">Customer Label</label>
                <input
                  type="text"
                  value={config.customerName}
                  onChange={(e) => setConfig((p) => ({ ...p, customerName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white focus:border-gold-400 outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-emerald-300/90 block mb-1">
                  Local Hub Address (LAN / Home Wi-Fi)
                </label>
                <input
                  type="text"
                  value={localHubInput}
                  onChange={(e) => setLocalHubInput(e.target.value)}
                  placeholder="http://homeassistant.local:3000"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white focus:border-emerald-400 outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-sky-300/90 block mb-1">
                  Remote Access URL (Nabu Casa / HTTPS)
                </label>
                <input
                  type="text"
                  value={remoteHubInput}
                  onChange={(e) => setRemoteHubInput(e.target.value)}
                  placeholder="https://xxxx.ui.nabu.casa"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white focus:border-sky-400 outline-none"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-400">
              Long-lived Home Assistant access tokens are stored strictly in the hub server&apos;s
              environment/add-on config and are never sent to customer browsers.
            </p>
            <button
              type="button"
              onClick={() => {
                setConfig((p) => ({
                  ...p,
                  homeId: homeIdInput.trim() || p.homeId,
                  hubUrl: remoteHubInput || localHubInput || p.hubUrl,
                  localHubUrl: localHubInput,
                  remoteHubUrl: remoteHubInput,
                }));
                onConnectHub();
              }}
              className="px-4 py-2 rounded-lg bg-gold-400 text-[#090a0f] text-xs font-semibold hover:bg-gold-300 transition flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> Save Hub Endpoints
            </button>
          </div>

          {/* Installer-Only Home Assistant Entity Mapper (Milestone 3) */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-sky-400/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs uppercase tracking-[0.2em] text-sky-300 font-semibold flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5" /> 3D Device → Home Assistant Entity Mapper
                </h3>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Link stable AURA device IDs to real Home Assistant entities and mark devices as Installed after commissioning.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={homeIdInput}
                onChange={(e) => setHomeIdInput(e.target.value)}
                placeholder="Home ID (e.g. home_01)"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white font-mono outline-none focus:border-sky-400"
              />
              <input
                type="password"
                value={adminTokenInput}
                onChange={(e) => setAdminTokenInput(e.target.value)}
                placeholder="Hub Admin Token"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={handleDiscoverEntities}
                disabled={mapperLoading}
                className="px-3 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${mapperLoading ? 'animate-spin' : ''}`} />
                Discover HA Entities
              </button>
            </div>

            {mapperStatus && (
              <p className={`text-[11px] ${mapperStatus.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                {mapperStatus.text}
              </p>
            )}

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {config.devices.map((d) => (
                <div
                  key={d.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center px-3 py-2 rounded-lg bg-black/30 border border-white/5 text-xs"
                >
                  <div className="sm:col-span-4 min-w-0">
                    <p className="text-stone-100 font-medium truncate">{d.name}</p>
                    <p className="text-[10px] text-stone-500 font-mono truncate">
                      {d.deviceId || d.id}
                    </p>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={d.installationStatus || 'proposed'}
                      onChange={(e) =>
                        updateDeviceMappingField(d.id, {
                          installationStatus: e.target.value as InstallationStatus,
                        })
                      }
                      className="w-full px-2 py-1.5 rounded bg-black/50 border border-white/10 text-[11px] text-white"
                    >
                      <option value="proposed">Proposed (Design)</option>
                      <option value="installed">Installed (Live)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      list="aura-ha-entities"
                      type="text"
                      value={d.entityId || ''}
                      onChange={(e) =>
                        updateDeviceMappingField(d.id, { entityId: e.target.value })
                      }
                      placeholder="light.living_room_main"
                      className="w-full px-2 py-1.5 rounded bg-black/50 border border-white/10 text-[11px] font-mono text-sky-200 outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onRemoveDevice(d.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-400"
                      title="Remove device"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <datalist id="aura-ha-entities">
                {discoveredEntities.map((ent) => (
                  <option key={ent.entityId} value={ent.entityId}>
                    {ent.name} ({ent.state})
                  </option>
                ))}
              </datalist>
            </div>

            <button
              type="button"
              onClick={handleSaveMappings}
              disabled={mapperSaving}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition"
            >
              {mapperSaving ? 'Saving Mappings…' : 'Save Mappings to Hub'}
            </button>
          </div>

          {/* Import 2D CAD Blueprint JSON -> Instant 3D Generation */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-emerald-400/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs uppercase tracking-[0.2em] text-emerald-300 font-semibold flex items-center gap-2">
                  <Box className="w-3.5 h-3.5" /> Generate 3D Model from 2D CAD Blueprint
                </h3>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Upload any exported <code className="text-emerald-300">_blueprint.json</code> from your 2D CAD Studio or paste the JSON below.
                </p>
              </div>
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Load JSON File
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCadFileUpload(f);
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <textarea
                rows={2}
                placeholder='Paste 2D CAD JSON here (or "Copy for AI" output)...'
                value={cadJsonText}
                onChange={(e) => setCadJsonText(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white font-mono focus:border-emerald-400 outline-none resize-none"
              />
              <button
                type="button"
                disabled={!cadJsonText.trim()}
                onClick={() => tryParseAndImportCad(cadJsonText)}
                className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 border border-emerald-400/40 text-emerald-200 text-xs font-semibold shrink-0"
              >
                Build 3D
              </button>
            </div>
            {importError && <p className="text-[11px] text-rose-400">{importError}</p>}
          </div>

          {/* 3D Click-to-Place New Switch */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-gold-400/20 space-y-3">
            <div>
              <h3 className="text-xs uppercase tracking-[0.2em] text-gold-400 font-semibold flex items-center gap-2">
                <Plus className="w-3.5 h-3.5" /> Add Device to 3D Footprint
              </h3>
              <p className="text-[11px] text-stone-400 mt-0.5">
                New devices start as <strong>Proposed</strong> until physically installed and mapped above.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Device Name"
                value={pendingDeviceTemplate.name}
                onChange={(e) =>
                  setPendingDeviceTemplate((p) => ({ ...p, name: e.target.value }))
                }
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Room Name"
                value={pendingDeviceTemplate.room}
                onChange={(e) =>
                  setPendingDeviceTemplate((p) => ({ ...p, room: e.target.value }))
                }
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              />
              <select
                value={pendingDeviceTemplate.floor}
                onChange={(e) =>
                  setPendingDeviceTemplate((p) => ({
                    ...p,
                    floor: Number(e.target.value) as FloorLevel,
                  }))
                }
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              >
                {floorLayers.length > 0 ? (
                  floorLayers.map((fl, idx) => (
                    <option key={fl.id} value={idx}>
                      {fl.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value={0}>Ground Floor</option>
                    <option value={1}>1st Floor</option>
                    <option value={2}>2nd Floor</option>
                  </>
                )}
              </select>
              <select
                value={pendingDeviceTemplate.type}
                onChange={(e) =>
                  setPendingDeviceTemplate((p) => ({
                    ...p,
                    type: e.target.value as DeviceType,
                  }))
                }
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              >
                <option value="light">Ceiling Light / Bulb</option>
                <option value="strip">LED Strip / Cove</option>
                <option value="fan">Ceiling Fan</option>
                <option value="ac">Climate AC</option>
                <option value="tv">Smart TV</option>
              </select>
              <input
                type="text"
                placeholder="light.room_name (optional)"
                value={pendingDeviceTemplate.zigbeeTopic}
                onChange={(e) =>
                  setPendingDeviceTemplate((p) => ({ ...p, zigbeeTopic: e.target.value }))
                }
                className="col-span-2 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setClickToPlaceActive(!clickToPlaceActive);
                if (!clickToPlaceActive) onClose();
              }}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition ${
                clickToPlaceActive
                  ? 'bg-emerald-500 text-black'
                  : 'bg-gold-400/20 text-gold-300 border border-gold-400/40 hover:bg-gold-400/30'
              }`}
            >
              {clickToPlaceActive
                ? 'Placement Active — Tap Any Floor in 3D View'
                : 'Place on 3D Floor'}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-black/25">
          <button
            type="button"
            onClick={onResetDefault}
            className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Villa Demo
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-stone-100"
          >
            <Download className="w-3.5 h-3.5 text-gold-300" /> Export Sanitized JSON
          </button>
        </div>
      </div>
    </div>
  );
};
