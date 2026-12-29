import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Cpu,
  Download,
  Home,
  Layers,
  Lightbulb,
  Lock,
  LogIn,
  Maximize2,
  Moon,
  PenTool,
  PowerOff,
  RotateCw,
  Sparkles,
  Sun,
  Wifi,
  Zap,
} from 'lucide-react';
import { LuxuryHome3D } from './LuxuryHome3D';
import { DEFAULT_HOME_CONFIG } from '../data/defaultHome';
import { SmartDevice, ViewMode } from '../types';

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

  // Interactive 3D Hero Showcase state (self-contained so visitors feel it immediately)
  const [demoDevices, setDemoDevices] = useState<SmartDevice[]>(() => DEFAULT_HOME_CONFIG.devices);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>('night');
  const [autoRotate, setAutoRotate] = useState(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [heroHint, setHeroHint] = useState('Drag 360° • Tap any light inside');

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
    setDemoDevices((prev) =>
      prev.map((d) => {
        if ((d.deviceId || d.id) !== deviceId) return d;
        const nextOn = !d.on;
        setHeroHint(`${d.name} → ${nextOn ? 'ON' : 'OFF'}`);
        return { ...d, on: nextOn };
      })
    );
  };

  const handleScenePreset = (preset: 'showcase' | 'evening' | 'off') => {
    if (preset === 'showcase') {
      setTimeOfDay('day');
      setViewMode('all');
      setDemoDevices((prev) =>
        prev.map((d) => ({ ...d, on: d.type === 'light' || d.type === 'strip' }))
      );
      setHeroHint('Showcase Daylight • Lights On');
    } else if (preset === 'evening') {
      setTimeOfDay('night');
      setDemoDevices((prev) => prev.map((d) => ({ ...d, on: true })));
      setHeroHint('Evening Glow • All Devices On');
    } else {
      setTimeOfDay('night');
      setDemoDevices((prev) => prev.map((d) => ({ ...d, on: false })));
      setHeroHint('All Devices Off');
    }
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
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center text-[#07080d] font-serif font-bold text-base sm:text-lg shadow-[0_0_22px_rgba(229,184,105,0.38)]">
              A
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-lg tracking-wide text-stone-100 leading-none truncate">
                AURA <span className="text-gold-300">3D</span>
              </h1>
              <p className="text-[10px] sm:text-[11px] text-stone-400 mt-0.5 truncate">
                Offline Smart Home Platform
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
              Full 3D Demo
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
      <main className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Punchy First-Look Headline Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-gold-400/10 border border-gold-400/30 text-[11px] font-medium text-gold-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Interactive 3D Sample — Drag &amp; Tap Lights Below</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl lg:text-5xl text-stone-100 leading-[1.08] tracking-tight">
              Any Floor Plan, Live in{' '}
              <span className="text-[#f3d48a]">Interactive 3D</span>.
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-stone-400 md:text-right max-w-md">
            Offline Home Wi-Fi control · Remote encrypted access ·{' '}
            <span className="text-emerald-300 font-semibold">$0/month cloud fees</span>
          </p>
        </div>

        {/* Hero Stage: Live 3D Villa (Left/Top) + Compact Customer Portal (Right) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Embedded Live Interactive 3D House */}
          <div className="lg:col-span-8 flex flex-col">
            <div className="relative flex-1 min-h-[320px] sm:min-h-[420px] lg:min-h-[470px] rounded-2xl overflow-hidden border border-gold-400/25 bg-[#07080d] shadow-[0_24px_80px_rgba(0,0,0,0.7)]">
              <LuxuryHome3D
                cadBlueprint={DEFAULT_HOME_CONFIG.cadBlueprint}
                devices={demoDevices}
                viewMode={viewMode}
                timeOfDay={timeOfDay}
                autoRotate={autoRotate}
                selectedDeviceId={selectedDeviceId}
                installerMode={false}
                activeInstallFloor={0}
                onToggleDevice={handleToggleDemoDevice}
                onSelectDevice={setSelectedDeviceId}
                onPlaceDevice={() => {}}
              />

              {/* Top HUD inside 3D Viewport */}
              <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <div className="px-3 py-1.5 rounded-full luxury-glass text-[11px] text-stone-200 flex items-center gap-2 max-w-[65%] truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
                  <span className="truncate">{heroHint}</span>
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5">
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full luxury-glass text-[11px] font-medium text-gold-200">
                    <Zap className="w-3 h-3 text-gold-300" />
                    {activeCount} On · {activeWatts} W
                  </span>
                  <button
                    type="button"
                    onClick={onTryDemo}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gold-400 hover:bg-gold-300 text-[#07080d] text-[11px] font-semibold shadow-lg transition"
                    title="Open Full Screen 3D Experience"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Full Screen</span>
                  </button>
                </div>
              </div>

              {/* Bottom Interactive Dock inside 3D Viewport */}
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl luxury-glass overflow-x-auto no-scrollbar max-w-full">
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                      viewMode === 'all'
                        ? 'bg-gold-400 text-[#090a0f] font-semibold'
                        : 'text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    <Building2 className="w-3 h-3" />
                    <span>3-Story</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('exploded')}
                    className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                      viewMode === 'exploded'
                        ? 'bg-gold-400 text-[#090a0f] font-semibold'
                        : 'text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>Explode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimeOfDay((t) => (t === 'night' ? 'day' : 'night'))}
                    className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                      timeOfDay === 'day'
                        ? 'bg-sky-400/20 text-sky-200 border border-sky-400/35'
                        : 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30'
                    }`}
                  >
                    {timeOfDay === 'day' ? (
                      <>
                        <Sun className="w-3 h-3 text-amber-300" />
                        <span>Day</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3 h-3 text-sky-300" />
                        <span>Night</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className={`shrink-0 p-1.5 rounded-lg text-[11px] transition ${
                      autoRotate
                        ? 'bg-gold-400/20 text-gold-300'
                        : 'text-stone-400 hover:bg-white/10'
                    }`}
                    title="Auto Rotate"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl luxury-glass">
                  <button
                    type="button"
                    onClick={() => handleScenePreset('evening')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gold-400/15 hover:bg-gold-400/30 text-gold-200 text-[11px] font-medium transition"
                  >
                    <Lightbulb className="w-3 h-3" /> All On
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScenePreset('showcase')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-stone-200 text-[11px] font-medium transition"
                  >
                    <Sun className="w-3 h-3 text-amber-300" /> Showcase
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScenePreset('off')}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-medium transition"
                  >
                    <PowerOff className="w-3 h-3" /> Off
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Login Card + Crisp Founder Proof */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-4">
            <div className="luxury-glass rounded-2xl p-5 border border-gold-400/25 shadow-2xl space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300">
                  <Home className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-lg text-stone-100 leading-tight">
                    Open My Smart Home
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Try demo login <code className="text-gold-300">customer1</code> /{' '}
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

            {/* Compact Value Highlights for LinkedIn / Clients */}
            <div className="luxury-glass rounded-2xl p-4 border border-white/10 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-base font-serif text-gold-300">$0/mo</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Cloud Fees</p>
                </div>
                <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-base font-serif text-emerald-300">Offline</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Local Wi-Fi</p>
                </div>
                <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-base font-serif text-sky-300">2D → 3D</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">Auto BOQ</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href="/cad/"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-stone-200 transition"
                >
                  <PenTool className="w-3.5 h-3.5 text-gold-300" />
                  Draw Plan in CAD
                </a>
                <a
                  href={apkHref}
                  download={localApkExists ? 'aura-smart-home.apk' : undefined}
                  target={localApkExists ? undefined : '_blank'}
                  rel={localApkExists ? undefined : 'noopener noreferrer'}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Android APK
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Minimal 3-Step Strip */}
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
