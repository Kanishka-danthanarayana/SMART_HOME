import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Link2,
  Sparkles,
  Wrench,
  Zap,
  Download,
  Lock,
  Wifi,
  Globe,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import { LuxuryHome3D } from './components/LuxuryHome3D';
import { ControlPanel } from './components/ControlPanel';
import { SceneControlsBar } from './components/SceneControlsBar';
import { InstallerModal } from './components/InstallerModal';
import { DevicePairModal } from './components/DevicePairModal';
import { BeforeInstallPromptEvent, InstallAppModal } from './components/InstallAppModal';
import { LandingPortal } from './components/LandingPortal';
import { useSmartHomeBridge } from './hooks/useSmartHomeBridge';
import { DeviceType, FloorLevel, SmartDevice, ViewMode } from './types';

export function App() {
  const {
    config,
    setConfig,
    customerSlug,
    liveMode,
    authUser,
    authorizedHomes,
    activeHomeId,
    connectionStatus,
    connectionMode,
    mixedContentBlocked,
    lastEvent,
    pinPrompt,
    submitPin,
    login,
    logout,
    changeCredentials,
    selectHome,
    linkHomeFromCode,
    connectToHub,
    reconnectNow,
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
  } = useSmartHomeBridge();

  const floorLayers = [...config.cadBlueprint.layers]
    .filter((l) => l.kind === 'floor')
    .sort((a, b) => a.elevationMeters - b.elevationMeters);

  const [viewMode, setViewMode] = useState<ViewMode>('exploded');
  const [floorFilter, setFloorFilter] = useState<'all' | FloorLevel>('all');
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>('night');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [hideRoofs, setHideRoofs] = useState<boolean>(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [installerOpen, setInstallerOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('download') === '1';
    } catch {
      return false;
    }
  });
  const [demo3dOpen, setDemo3dOpen] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('demo') === '1' || p.get('download') === '1';
    } catch {
      return false;
    }
  });
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pinEntry, setPinEntry] = useState('');
  const [clickToPlaceActive, setClickToPlaceActive] = useState(false);
  const [pairConfigMode, setPairConfigMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('pair') === '1';
    } catch {
      return false;
    }
  });
  const [pairModalDeviceId, setPairModalDeviceId] = useState<string | null>(null);
  const [repositionDevice, setRepositionDevice] = useState<SmartDevice | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [currPassInput, setCurrPassInput] = useState('');
  const [newUserInput, setNewUserInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [credBusy, setCredBusy] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [credOkMsg, setCredOkMsg] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const isLockedCustomerApp = (() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('app') === '1' || window.location.hash.includes('&app=1');
    } catch {
      return false;
    }
  })();

  const isEmbeddedIframe = (() => {
    try {
      return window.parent !== window;
    } catch {
      return false;
    }
  })();

  const hasCadHash = (() => {
    try {
      return window.location.hash.startsWith('#cad=');
    } catch {
      return false;
    }
  })();

  const showLandingPortal =
    !customerSlug &&
    !isLockedCustomerApp &&
    !hasCadHash &&
    !isEmbeddedIframe &&
    !authUser &&
    !demo3dOpen;

  const [pendingDeviceTemplate, setPendingDeviceTemplate] = useState<{
    name: string;
    room: string;
    floor: FloorLevel;
    type: DeviceType;
    zigbeeTopic: string;
    wattage: number;
  }>({
    name: 'New Accent Light',
    room: 'Grand Living',
    floor: 0,
    type: 'light',
    zigbeeTopic: 'zigbee2mqtt/new_switch',
    wattage: 25,
  });

  const activeWatts = config.devices
    .filter((d) => d.on)
    .reduce((sum, d) => sum + d.wattage, 0);

  const handlePlaceDevice = (floor: FloorLevel, x: number, z: number) => {
    if (repositionDevice) {
      const targetId = repositionDevice.id;
      updateDeviceLocal(targetId, {
        floor,
        position: { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) },
      });
      setRepositionDevice(null);
      setPairModalDeviceId(targetId);
      setSelectedDeviceId(targetId);
      return;
    }
    addDevice({
      name: pendingDeviceTemplate.name || 'Smart Switch',
      room: pendingDeviceTemplate.room || 'Custom Room',
      floor,
      type: pendingDeviceTemplate.type,
      on: true,
      level: pendingDeviceTemplate.type === 'ac' ? 22 : 85,
      wattage: pendingDeviceTemplate.wattage || 25,
      zigbeeTopic: pendingDeviceTemplate.zigbeeTopic || 'zigbee2mqtt/custom_switch',
      position: { x, z },
    });
    setClickToPlaceActive(false);
  };

  const handleDeviceTapOrPair = (id: string) => {
    if (pairConfigMode && !isLockedCustomerApp) {
      setSelectedDeviceId(id);
      setPairModalDeviceId(id);
      return;
    }
    toggleDevice(id);
  };

  const activePairDevice =
    pairModalDeviceId
      ? config.devices.find((d) => d.id === pairModalDeviceId || d.deviceId === pairModalDeviceId) || null
      : null;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#050609] overflow-hidden">
      {/* Subtle Ambient Champagne & Obsidian Radial Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_32%_22%,rgba(232,199,135,0.10),transparent_52%),radial-gradient(circle_at_80%_80%,rgba(56,189,248,0.05),transparent_45%)]" />

      {showLandingPortal ? (
        <LandingPortal
          hasPinPrompt={Boolean(pinPrompt)}
          onTryDemo={() => setDemo3dOpen(true)}
          onOpenSignIn={() => {
            setLoginError(null);
            setSignInOpen(true);
          }}
          onLinkHome={async (slugOrUrl, password) => {
            const secret = (password || '0000').trim();
            const [linkedOk, hubLogin] = await Promise.all([
              linkHomeFromCode(slugOrUrl, secret, { suppressPinPrompt: true }),
              !slugOrUrl.includes('://') ? login(slugOrUrl, secret) : Promise.resolve({ ok: false }),
            ]);
            return linkedOk || hubLogin.ok;
          }}
        />
      ) : (
        <>
          {/* Top Luxury Header Bar */}
          <header className="relative z-20 flex items-center justify-between gap-2 px-2.5 sm:px-4 md:px-7 py-2.5 md:py-3 border-b border-[#e8c787]/15 bg-[#08090e]/80 backdrop-blur-2xl">
            <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0 overflow-hidden">
              {demo3dOpen && !customerSlug && !isLockedCustomerApp && (
                <button
                  type="button"
                  onClick={() => setDemo3dOpen(false)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs text-stone-200 transition"
                  title="Back to AURA Portal"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Portal</span>
                </button>
              )}
              <div className="w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center text-[#07080d] font-serif font-bold text-base md:text-lg shadow-[0_0_20px_rgba(229,184,105,0.35)]">
                A
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <h1 className="font-serif text-sm sm:text-lg md:text-2xl tracking-wide text-stone-100 leading-none truncate">
                    {config.homeName}
                  </h1>
              <button
                type="button"
                onClick={reconnectNow}
                title="Click to re-probe Local Wi-Fi / Internet connection"
                className={`shrink-0 inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium border transition ${
                  connectionStatus === 'connected'
                    ? connectionMode === 'local'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    : 'bg-gold-400/15 text-gold-300 border-gold-400/30'
                }`}
              >
                {connectionStatus === 'connected' ? (
                  connectionMode === 'local' ? (
                    <>
                      <Wifi className="w-2.5 h-2.5" /> LOCAL WI-FI
                    </>
                  ) : (
                    <>
                      <Globe className="w-2.5 h-2.5" /> INTERNET
                    </>
                  )
                ) : (
                  '● 3D'
                )}
              </button>
            </div>
            <p className="text-[10px] md:text-[11px] text-stone-400 mt-0.5 truncate">{config.customerName}</p>
          </div>
        </div>

        {/* Right Telemetry, Install App & Installer Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.07]">
            <Zap className="w-3.5 h-3.5 text-gold-400" />
            <span className="text-[11px] md:text-xs font-medium text-stone-200">{activeWatts} W</span>
          </div>

          {authUser ? (
            <div className="flex items-center gap-1.5">
              {authorizedHomes.length > 1 && (
                <select
                  value={activeHomeId}
                  onChange={(e) => selectHome(e.target.value)}
                  className="hidden sm:block px-2 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] text-stone-200 outline-none"
                >
                  {authorizedHomes.map((h) => (
                    <option key={h.homeId} value={h.homeId}>
                      {h.displayName}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-xs text-stone-300 transition"
                title={`Signed in as ${authUser.email} — Sign Out`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                setSignInOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-medium text-sky-200 transition"
              title="Sign in to your AURA Home Assistant Hub"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          {(customerSlug || authUser) && (
            <button
              type="button"
              onClick={() => {
                setCurrPassInput('');
                setNewUserInput(authUser?.username || '');
                setNewPassInput('');
                setCredError(null);
                setCredOkMsg(null);
                setAccountOpen(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-gold-400/20 border border-white/10 hover:border-gold-400/35 text-xs text-stone-200 transition"
              title="Change your Username & Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-gold-300" />
              <span className="hidden lg:inline">Account</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 md:py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-medium text-emerald-200 transition"
            title="Download / Install Full Offline App & Local/Internet Setup"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">Download App</span>
            <span className="sm:hidden">Download</span>
          </button>

          {!isLockedCustomerApp && (
            <>
              <button
                type="button"
                onClick={() => {
                  setRepositionDevice(null);
                  setPairConfigMode((v) => !v);
                }}
                className={`flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-xl border text-xs font-semibold transition ${
                  pairConfigMode
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                    : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
                }`}
                title="Click any bulb in 3D or Rooms to pair & configure physical wall switch"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{pairConfigMode ? 'Done Mapping' : 'Pair & Map'}</span>
                <span className="sm:hidden">{pairConfigMode ? 'Done' : 'Pair'}</span>
              </button>

              <button
                type="button"
                onClick={() => setInstallerOpen(true)}
                className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-xl bg-white/[0.05] hover:bg-gold-400/20 border border-white/10 hover:border-gold-400/40 text-xs font-medium text-stone-300 transition"
                title="Installer & Footprint Studio"
              >
                <Wrench className="w-3.5 h-3.5 text-gold-300" />
                <span className="hidden sm:inline">Setup</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content Area: 3D Stage (+ Unified Dock Below) + Control Panel */}
      <main className="relative flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden p-2 sm:p-3 md:p-5 gap-2 sm:gap-3 md:gap-5">
        {/* 3D Interactive House Stage + Unified Controls Bar Below */}
        <section className="flex-1 min-h-[240px] flex flex-col rounded-2xl overflow-hidden border border-gold-400/20 bg-[#07080d] shadow-2xl">
          <div className="relative flex-1 min-h-[180px]">
            <LuxuryHome3D
              cadBlueprint={config.cadBlueprint}
              devices={config.devices}
              viewMode={
                repositionDevice
                  ? (`floor:${repositionDevice.floor}` as ViewMode)
                  : clickToPlaceActive
                  ? (`floor:${pendingDeviceTemplate.floor}` as ViewMode)
                  : viewMode
              }
              timeOfDay={timeOfDay}
              autoRotate={autoRotate && !clickToPlaceActive && !repositionDevice}
              hideRoofs={hideRoofs}
              selectedDeviceId={selectedDeviceId}
              installerMode={clickToPlaceActive || Boolean(repositionDevice)}
              activeInstallFloor={
                repositionDevice ? repositionDevice.floor : pendingDeviceTemplate.floor
              }
              onToggleDevice={handleDeviceTapOrPair}
              onSelectDevice={(id) =>
                pairConfigMode && !isLockedCustomerApp
                  ? handleDeviceTapOrPair(id)
                  : setSelectedDeviceId(id)
              }
              onPlaceDevice={handlePlaceDevice}
            />

            {/* Top-Left Live Status Toast */}
            <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <div
                className={`px-3 py-1.5 rounded-full luxury-glass text-[11px] flex items-center gap-2 max-w-[75%] truncate ${
                  pairConfigMode ? 'border border-emerald-400/45 text-emerald-200' : 'text-stone-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                    pairConfigMode ? 'bg-emerald-400' : 'bg-gold-400'
                  }`}
                />
                <span className="truncate">
                  {repositionDevice
                    ? `Tap new floor position on ${
                        floorLayers[repositionDevice.floor]?.name || `Floor ${repositionDevice.floor}`
                      } for "${repositionDevice.name}"`
                    : clickToPlaceActive
                    ? `Tap anywhere on ${
                        floorLayers[pendingDeviceTemplate.floor]?.name || `Floor ${pendingDeviceTemplate.floor}`
                      } to place "${pendingDeviceTemplate.name}"`
                    : pairConfigMode
                    ? 'PAIR & MAP MODE · Tap any bulb in 3D or Rooms to pair wall switch'
                    : lastEvent}
                </span>
              </div>

              {(clickToPlaceActive || repositionDevice) && (
                <button
                  type="button"
                  onClick={() => {
                    if (repositionDevice) setPairModalDeviceId(repositionDevice.id);
                    setRepositionDevice(null);
                    setClickToPlaceActive(false);
                  }}
                  className="pointer-events-auto px-3 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold"
                >
                  Cancel Move
                </button>
              )}
            </div>

            {/* Touch Hint */}
            <div className="pointer-events-none hidden lg:block absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/40 border border-white/5 text-[10px] text-stone-400">
              {pairConfigMode
                ? 'Pair Mode: Tap any bulb to configure'
                : 'Drag 360° • Scroll/Pinch • Tap any bulb'}
            </div>
          </div>

          <SceneControlsBar
            floorLayers={floorLayers}
            viewMode={viewMode}
            onSelectViewMode={(vm) => {
              setViewMode(vm);
              if (vm.startsWith('floor:')) {
                const idx = Number(vm.slice(6));
                if (Number.isFinite(idx)) setFloorFilter(idx as FloorLevel);
              } else {
                setFloorFilter('all');
              }
            }}
            hideRoofs={hideRoofs}
            onToggleRoofs={() => setHideRoofs((v) => !v)}
            timeOfDay={timeOfDay}
            onToggleTimeOfDay={() => setTimeOfDay((t) => (t === 'night' ? 'day' : 'night'))}
            autoRotate={autoRotate}
            onToggleAutoRotate={() => setAutoRotate((v) => !v)}
            onAllOn={() => applyScene('showcase')}
            onAllOff={() => applyScene('all_off')}
          />
        </section>

        {/* Right / Bottom Luxury Control Panel */}
        <ControlPanel
          devices={config.devices}
          floorNames={floorLayers.map((l) => l.name)}
          selectedDeviceId={selectedDeviceId}
          liveMode={liveMode}
          pairConfigMode={pairConfigMode && !isLockedCustomerApp}
          floorFilter={floorFilter}
          onFloorFilterChange={(f) => {
            setFloorFilter(f);
            if (typeof f === 'number') setViewMode(`floor:${f}` as ViewMode);
          }}
          onSelectDevice={setSelectedDeviceId}
          onToggleDevice={handleDeviceTapOrPair}
          onSetLevel={setDeviceLevel}
        />
      </main>

      {/* Click-to-Pair Physical Switch Configuration Popup */}
      <DevicePairModal
        device={activePairDevice}
        floorName={
          activePairDevice
            ? floorLayers[activePairDevice.floor]?.name || `Floor ${activePairDevice.floor}`
            : ''
        }
        homeId={config.homeId || activeHomeId || 'home_01'}
        customerSlug={customerSlug}
        onClose={() => setPairModalDeviceId(null)}
        onFetchHaEntities={fetchHaEntities}
        onStartZigbeePermit={startZigbeePermit}
        onTestHaEntity={testHaEntity}
        onSaveDevice={saveSingleDeviceEverywhere}
        onRequestRepositionIn3D={(snapshot) => {
          updateDeviceLocal(snapshot.id, {
            name: snapshot.name,
            room: snapshot.room,
            entityId: snapshot.entityId,
            installationStatus: snapshot.installationStatus,
            position: snapshot.position,
          });
          setPairModalDeviceId(null);
          setRepositionDevice(snapshot);
        }}
        onRemoveDevice={removeDevice}
      />

      {/* Installer & Footprint Studio Modal */}
      <InstallerModal
        isOpen={installerOpen}
        onClose={() => setInstallerOpen(false)}
        config={config}
        setConfig={setConfig}
        onConnectHub={connectToHub}
        onAddDevice={addDevice}
        onRemoveDevice={removeDevice}
        onImportCadBlueprint={importCadBlueprint}
        onResetDefault={resetToDefault}
        onFetchHaEntities={fetchHaEntities}
        onSaveDeviceMappings={saveDeviceMappings}
        clickToPlaceActive={clickToPlaceActive}
        setClickToPlaceActive={setClickToPlaceActive}
        pendingDeviceTemplate={pendingDeviceTemplate}
        setPendingDeviceTemplate={setPendingDeviceTemplate}
      />

      {/* Download / Offline App Install Modal */}
      <InstallAppModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        homeName={config.homeName}
        customerSlug={customerSlug}
        localHubUrl={config.localHubUrl}
        remoteHubUrl={config.remoteHubUrl}
        connectionStatus={connectionStatus}
        connectionMode={connectionMode}
        deferredPrompt={deferredPrompt}
        onClearPrompt={() => setDeferredPrompt(null)}
        onLinkHome={linkHomeFromCode}
      />
        </>
      )}

      {/* Customer Hub Sign-In Modal */}
      {signInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLoginBusy(true);
              setLoginError(null);
              const res = await login(loginEmail.trim(), loginPassword);
              setLoginBusy(false);
              if (res.ok) {
                setLoginPassword('');
                setSignInOpen(false);
              } else {
                setLoginError(res.error || 'Sign-in failed');
              }
            }}
            className="luxury-glass rounded-2xl w-full max-w-sm p-6 border border-sky-400/30 space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setSignInOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300">
                <LogIn className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-xl text-stone-100">AURA Home Sign In</h2>
              <p className="text-xs text-stone-400">
                Connect to your authorized home hub for live control.
              </p>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Username or email (e.g. customer1)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white outline-none focus:border-sky-400"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password (default: 0000)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>
            {loginError && <p className="text-xs text-rose-400">{loginError}</p>}
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold text-sm transition"
            >
              {loginBusy ? 'Signing In…' : 'Sign In'}
            </button>
          </form>
        </div>
      )}

      {/* Customer Account / Change Username & Password Modal */}
      {accountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCredBusy(true);
              setCredError(null);
              setCredOkMsg(null);
              const res = await changeCredentials({
                currentPassword: currPassInput.trim(),
                newUsername: newUserInput.trim(),
                newPassword: newPassInput.trim(),
              });
              setCredBusy(false);
              if (res.ok) {
                setCurrPassInput('');
                setNewPassInput('');
                setCredOkMsg(
                  `Updated! Sign in next time with ${res.username || 'your username'} and your new password.`
                );
              } else {
                setCredError(res.error || 'Could not update credentials');
              }
            }}
            className="luxury-glass rounded-2xl w-full max-w-sm p-6 border border-gold-400/30 space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setAccountOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-gold-400/15 border border-gold-400/40 flex items-center justify-center text-gold-300">
                <KeyRound className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-xl text-stone-100">Change Username &amp; Password</h2>
              <p className="text-xs text-stone-400">
                Update your default login (default password is <code>0000</code>).
              </p>
            </div>
            <div className="space-y-2.5">
              <input
                type="password"
                required
                value={currPassInput}
                onChange={(e) => setCurrPassInput(e.target.value)}
                placeholder="Current password (e.g. 0000)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white outline-none focus:border-gold-400"
              />
              <input
                type="text"
                value={newUserInput}
                onChange={(e) => setNewUserInput(e.target.value)}
                placeholder="New username (optional)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white outline-none focus:border-gold-400"
              />
              <input
                type="password"
                value={newPassInput}
                onChange={(e) => setNewPassInput(e.target.value)}
                placeholder="New password (min 4 chars)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white outline-none focus:border-gold-400"
              />
            </div>
            {credError && <p className="text-xs text-rose-400">{credError}</p>}
            {credOkMsg && <p className="text-xs text-emerald-300">{credOkMsg}</p>}
            <button
              type="submit"
              disabled={credBusy || (!newUserInput.trim() && !newPassInput.trim())}
              className="w-full py-2.5 rounded-xl bg-gold-400 hover:bg-gold-300 disabled:opacity-45 text-slate-950 font-semibold text-sm transition"
            >
              {credBusy ? 'Updating…' : 'Save New Login'}
            </button>
          </form>
        </div>
      )}

      {/* Customer Home PIN Gate */}
      {pinPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pinEntry.trim()) return;
              const ok = await submitPin(pinEntry.trim());
              if (ok) setPinEntry('');
            }}
            className="luxury-glass rounded-2xl w-full max-w-sm p-6 border border-gold-400/30 space-y-4 text-center"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gold-400/15 border border-gold-400/40 flex items-center justify-center text-gold-300">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-serif text-xl text-stone-100">{pinPrompt.homeName}</h2>
              <p className="text-xs text-stone-400 mt-1">
                Enter your Home PIN to unlock and cache this smart home offline.
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value)}
              placeholder="Enter Home PIN"
              className="w-full px-4 py-3 rounded-xl bg-black/50 border border-white/15 text-center text-lg tracking-[0.35em] text-white outline-none focus:border-gold-400"
            />
            {pinPrompt.error && <p className="text-xs text-rose-400">{pinPrompt.error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gold-400 hover:bg-gold-300 text-slate-950 font-semibold text-sm transition"
            >
              Unlock Smart Home
            </button>
          </form>
        </div>
      )}

      {/* Optional HTTPS -> Local Mixed-Content Hint Pill when Local Wi-Fi fails in Browser */}
      {mixedContentBlocked && config.localHubUrl && (
        <div className="fixed bottom-3 right-3 z-30">
          {authUser ? (
            <div className="flex items-center gap-1.5">
              {authorizedHomes.length > 1 && (
                <select
                  value={activeHomeId}
                  onChange={(e) => selectHome(e.target.value)}
                  className="hidden sm:block px-2 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] text-stone-200 outline-none"
                >
                  {authorizedHomes.map((h) => (
                    <option key={h.homeId} value={h.homeId}>
                      {h.displayName}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-xs text-stone-300 transition"
                title={`Signed in as ${authUser.email} — Sign Out`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                setSignInOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-medium text-sky-200 transition"
              title="Sign in to your AURA Home Assistant Hub"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] text-amber-200 font-medium shadow-lg backdrop-blur"
          >
            Using without internet? Tap for Full App / Local Wi-Fi Link
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
