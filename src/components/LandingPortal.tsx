import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Cpu,
  Download,
  Home,
  Layers,
  Lock,
  LogIn,
  Maximize2,
  PenTool,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import { LuxuryHome3D } from './LuxuryHome3D';
import { ControlPanel } from './ControlPanel';
import { SceneControlsBar } from './SceneControlsBar';
import { DEFAULT_HOME_CONFIG } from '../data/defaultHome';
import { FloorLevel, SmartDevice, ViewMode } from '../types';

const GITHUB_APK_RELEASE_URL =
  'https://github.com/Kanishka-danthanarayana/SMART_HOME/releases/download/android-latest/aura-smart-home.apk';

interface LandingPortalProps {
  hasPinPrompt?: boolean;
  onTryDemo: () => void;
  onOpenSignIn: () => void;
  onLinkHome: (slugOrUrl: string, pin?: string) => Promise<boolean>;
}

export const LandingPortal: React.FC<LandingPortalProps> = ({
  hasPinPrompt = false,
  onTryDemo,
  onOpenSignIn,
  onLinkHome,
}) => {
  const [homeInput, setHomeInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localApkExists, setLocalApkExists] = useState(false);

  // Interactive Customer 1 3D Showcase state (unified structure with individual customer app)
  const [demoDevices, setDemoDevices] = useState<SmartDevice[]>(() => DEFAULT_HOME_CONFIG.devices);
  const [viewMode, setViewMode] = useState<ViewMode>('exploded');
  const [floorFilter, setFloorFilter] = useState<'all' | FloorLevel>('all');
  const [hideRoofs, setHideRoofs] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>('night');
  const [autoRotate, setAutoRotate] = useState(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [heroHint, setHeroHint] = useState('Tap floor or bulb to control');

  const floorLayers = useMemo(
    () =>
      [...(DEFAULT_HOME_CONFIG.cadBlueprint.layers || [])]
        .filter((l) => l.kind === 'floor')
        .sort((a, b) => a.elevationMeters - b.elevationMeters),
    []
  );

  const isNativeShell =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port));

  useEffect(() => {
    document.title = 'AURA Smart Home — Live 3D Digital Twin';
    if (isNativeShell) return;
    fetch('/downloads/aura-smart-home.apk', { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        setLocalApkExists(res.ok && !ct.includes('text/html'));
      })
      .catch(() => setLocalApkExists(false));
  }, [isNativeShell]);

  const handleOpenHome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    const ok = await onLinkHome(homeInput.trim(), pinInput.trim() || '0000');
    setLoading(false);
    if (!ok) {
      setErrorMsg('Invalid username or password. Default password is 0000.');
    }
  };

  const handleToggleDemoDevice = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setDemoDevices((prev) =>
      prev.map((d) => {
        if ((d.deviceId || d.id) !== deviceId) return d;
        const nextOn = !d.on;
        setHeroHint(`${d.name} → ${nextOn ? 'ON' : 'OFF'}`);
        return { ...d, on: nextOn };
      })
    );
  };

  const handleSetDemoLevel = (deviceId: string, level: number) => {
    setDemoDevices((prev) =>
      prev.map((d) => ((d.deviceId || d.id) === deviceId ? { ...d, level } : d))
    );
  };

  const handleSelectViewMode = (vm: ViewMode) => {
    setViewMode(vm);
    if (vm.startsWith('floor:')) {
      const idx = Number(vm.slice(6));
      if (Number.isFinite(idx)) {
        setFloorFilter(idx as FloorLevel);
        setHeroHint(`${floorLayers[idx]?.name || `Floor ${idx + 1}`} — Tap any bulb`);
      }
    } else {
      setFloorFilter('all');
      setHeroHint(vm === 'exploded' ? 'Exploded View — Both Floors Open' : 'Full 2-Story Architecture');
    }
  };

  const handleAllOn = () => {
    setDemoDevices((prev) => prev.map((d) => ({ ...d, on: true })));
    setHeroHint('All Lights On');
  };

  const handleAllOff = () => {
    setDemoDevices((prev) => prev.map((d) => ({ ...d, on: false })));
    setHeroHint('All Lights Off');
  };

  const activeWatts = demoDevices.filter((d) => d.on).reduce((sum, d) => sum + d.wattage, 0);
  const activeCount = demoDevices.filter((d) => d.on).length;
  const apkHref = localApkExists ? '/downloads/aura-smart-home.apk' : GITHUB_APK_RELEASE_URL;

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#050609] text-stone-100">
      {/* Ambient Champagne & Obsidian Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_24%_16%,rgba(232,199,135,0.14),transparent_48%),radial-gradient(circle_at_85%_82%,rgba(56,189,248,0.08),transparent_46%)]" />

      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-[#e8c787]/15 bg-[#08090e]/85 backdrop-blur-2xl">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center text-[#07080d] font-serif font-bold text-base sm:text-lg shadow-[0_0_22px_rgba(229,184,105,0.38)]">
              A
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-lg tracking-wide text-stone-100 leading-none truncate">
                AURA <span className="text-gold-300">3D</span>
              </h1>
              <p className="text-[10px] sm:text-[11px] text-stone-400 mt-0.5 truncate">
                Smart Home 3D OS
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onTryDemo}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-stone-200 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-300" />
              Full Screen 3D
            </button>
            <a
              href="/cad/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-stone-200 transition"
            >
              <PenTool className="w-3.5 h-3.5 text-gold-300" />
              <span className="hidden sm:inline">CAD Studio</span>
              <span className="sm:hidden">CAD</span>
            </a>
            {!isNativeShell && (
              <a
                href="/studio/"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-gold-200 transition"
              >
                <Building2 className="w-3.5 h-3.5 text-gold-300" />
                <span>
                  <span className="hidden md:inline">Installer </span>Studio
                </span>
              </a>
            )}
            <a
              href={apkHref}
              download={localApkExists ? 'aura-smart-home.apk' : undefined}
              target={localApkExists ? undefined : '_blank'}
              rel={localApkExists ? undefined : 'noopener noreferrer'}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Get Android App</span>
              <span className="sm:hidden">APK</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-[1400px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        {/* Punchy First-Look Headline Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-2">
          <h2 className="font-serif text-2xl sm:text-4xl lg:text-[42px] text-stone-100 leading-[1.08] tracking-tight">
            Control Your Entire Home in{' '}
            <span className="text-[#f3d48a]">Live 3D</span>.
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 md:text-right">
            Tap any floor or bulb · Offline Home Wi-Fi ·{' '}
            <span className="text-emerald-300 font-semibold">$0/mo fees</span>
          </p>
        </div>

        {/* Hero Stage: Unified (3D + Controls Bar + Rooms Switches) + Login Card */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Interactive 3D Stage + SceneControlsBar + Unified Rooms Panel */}
          <div className="xl:col-span-9 flex flex-col lg:flex-row gap-3 items-stretch">
            {/* Left: 3D Viewport + Clean Controls Bar Underneath */}
            <div className="flex-1 min-w-0 flex flex-col luxury-glass rounded-2xl overflow-hidden border border-gold-400/30 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
              <div className="relative w-full h-[310px] sm:h-[400px] lg:h-[455px] bg-[#07080d]">
                <LuxuryHome3D
                  cadBlueprint={DEFAULT_HOME_CONFIG.cadBlueprint}
                  devices={demoDevices}
                  viewMode={viewMode}
                  timeOfDay={timeOfDay}
                  autoRotate={autoRotate}
                  hideRoofs={hideRoofs}
                  selectedDeviceId={selectedDeviceId}
                  installerMode={false}
                  activeInstallFloor={0}
                  onToggleDevice={handleToggleDemoDevice}
                  onSelectDevice={setSelectedDeviceId}
                  onPlaceDevice={() => {}}
                />

                {/* Top HUD inside 3D Viewport */}
                <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  <div className="px-3 py-1 rounded-full luxury-glass text-[11px] text-stone-200 flex items-center gap-2 max-w-[58%] truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
                    <span className="truncate">{heroHint}</span>
                  </div>

                  <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full luxury-glass text-[11px] font-medium text-gold-200 whitespace-nowrap">
                      <Zap className="w-3 h-3 text-gold-300" />
                      {activeCount}/{demoDevices.length} · {activeWatts} W
                    </span>
                    <button
                      type="button"
                      onClick={onTryDemo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold-400 hover:bg-gold-300 text-[#07080d] text-[11px] font-semibold shadow-lg transition"
                      title="Open Full Screen 3D Experience"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span className="hidden sm:inline">Full Screen</span>
                    </button>
                  </div>
                </div>
              </div>

              <SceneControlsBar
                floorLayers={floorLayers}
                viewMode={viewMode}
                onSelectViewMode={handleSelectViewMode}
                hideRoofs={hideRoofs}
                onToggleRoofs={() => setHideRoofs((v) => !v)}
                timeOfDay={timeOfDay}
                onToggleTimeOfDay={() => setTimeOfDay((t) => (t === 'night' ? 'day' : 'night'))}
                autoRotate={autoRotate}
                onToggleAutoRotate={() => setAutoRotate((v) => !v)}
                onAllOn={handleAllOn}
                onAllOff={handleAllOff}
              />
            </div>

            {/* Individual App-Style Rooms & Switch Panel (Same Everywhere) */}
            <ControlPanel
              devices={demoDevices}
              floorNames={floorLayers.map((l) => l.name)}
              selectedDeviceId={selectedDeviceId}
              liveMode={false}
              floorFilter={floorFilter}
              onFloorFilterChange={(f) => {
                setFloorFilter(f);
                if (typeof f === 'number') setViewMode(`floor:${f}` as ViewMode);
              }}
              embeddedInHero={true}
              onSelectDevice={setSelectedDeviceId}
              onToggleDevice={handleToggleDemoDevice}
              onSetLevel={handleSetDemoLevel}
            />
          </div>

          {/* Right Column: Clean Login Card + Value Highlights */}
          <div className="xl:col-span-3 flex flex-col justify-between gap-3">
            <div className="luxury-glass rounded-2xl p-4 sm:p-5 border border-gold-400/25 shadow-2xl space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300 shrink-0">
                  <Home className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg text-stone-100 leading-tight truncate">
                    Open My Smart Home
                  </h3>
                  <p className="text-[11px] text-stone-400 truncate">
                    Demo: <code className="text-gold-300">customer1</code> /{' '}
                    <code className="text-gold-300">0000</code>
                  </p>
                </div>
              </div>

              <form onSubmit={handleOpenHome} className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-stone-300 mb-1">
                    Username or Home Link
                  </label>
                  <input
                    type="text"
                    value={homeInput}
                    onChange={(e) => {
                      setHomeInput(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="e.g. customer1"
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-stone-500 outline-none focus:border-gold-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-stone-300 mb-1">
                    Password <span className="text-stone-500">(default: 0000)</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-stone-500 absolute left-3.5 top-2.5" />
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="0000"
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-stone-500 outline-none focus:border-gold-400"
                    />
                  </div>
                </div>

                {errorMsg && !hasPinPrompt && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || !homeInput.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gold-400 hover:bg-gold-300 disabled:opacity-45 text-slate-950 font-semibold text-sm transition"
                >
                  {loading ? 'Opening Home…' : 'Log In & Open 3D Home'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                <span className="text-stone-400">Local Hub?</span>
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-200 font-medium transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In to Hub
                </button>
              </div>
            </div>

            {/* Compact Value Highlights */}
            <div className="luxury-glass rounded-2xl p-3.5 border border-white/10 space-y-2.5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-sm font-serif text-gold-300">$0/mo</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Cloud Fees</p>
                </div>
                <div className="p-2 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-sm font-serif text-emerald-300">Offline</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Local Wi-Fi</p>
                </div>
                <div className="p-2 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-sm font-serif text-sky-300">2D → 3D</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Auto BOQ</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="/cad/"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-stone-200 transition"
                >
                  <PenTool className="w-3.5 h-3.5 text-gold-300" />
                  CAD Studio
                </a>
                <a
                  href={apkHref}
                  download={localApkExists ? 'aura-smart-home.apk' : undefined}
                  target={localApkExists ? undefined : '_blank'}
                  rel={localApkExists ? undefined : 'noopener noreferrer'}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  APK
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Compact 3-Step Architecture Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-4">
          <div className="luxury-glass rounded-2xl p-4 border border-white/10 flex items-center gap-3.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-100">01 · Draw 2D CAD &amp; Auto-Quote</p>
              <p className="text-[11px] text-stone-400">Multi-story walls, roofs &amp; instant BOQ.</p>
            </div>
          </div>

          <div className="luxury-glass rounded-2xl p-4 border border-white/10 flex items-center gap-3.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-100">02 · Zero-Lock Local Hub</p>
              <p className="text-[11px] text-stone-400">Zigbee &amp; Wi-Fi switches on Pi / Mini PC.</p>
            </div>
          </div>

          <div className="luxury-glass rounded-2xl p-4 border border-white/10 flex items-center gap-3.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
              <Wifi className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-100">03 · Offline Wi-Fi + Global 3D</p>
              <p className="text-[11px] text-stone-400">Native Android APK &amp; encrypted tunnel.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
