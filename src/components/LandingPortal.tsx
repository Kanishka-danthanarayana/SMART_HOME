import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Cpu,
  Download,
  Home,
  Layers,
  Lock,
  LogIn,
  PenTool,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';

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

  const isNativeShell =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port));

  useEffect(() => {
    document.title = 'AURA Smart Home — 3D Digital Twin & Automation';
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

  const apkHref = localApkExists ? '/downloads/aura-smart-home.apk' : GITHUB_APK_RELEASE_URL;

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#050609] text-stone-100">
      {/* Subtle Ambient Champagne & Obsidian Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(232,199,135,0.12),transparent_50%),radial-gradient(circle_at_82%_78%,rgba(56,189,248,0.07),transparent_46%)]" />

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#e8c787]/15 bg-[#08090e]/85 backdrop-blur-2xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center text-[#07080d] font-serif font-bold text-lg shadow-[0_0_24px_rgba(229,184,105,0.35)]">
              A
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-xl tracking-wide text-stone-100 leading-none truncate">
                AURA Smart Home
              </h1>
              <p className="text-[11px] text-stone-400 mt-0.5 truncate">
                3D Digital Twin &amp; Offline Home Automation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onTryDemo}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-stone-200 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-300" />
              Try 3D Demo
            </button>
            <a
              href="/cad/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-stone-200 transition"
            >
              <PenTool className="w-3.5 h-3.5 text-gold-300" />
              <span className="hidden sm:inline">CAD Studio</span>
              <span className="sm:hidden">CAD</span>
            </a>
            {!isNativeShell && (
              <a
                href="/studio/"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-gold-400/15 border border-white/10 hover:border-gold-400/35 text-xs font-medium text-gold-200 transition"
              >
                <Building2 className="w-3.5 h-3.5 text-gold-300" />
                <span><span className="hidden md:inline">Installer </span>Studio</span>
              </a>
            )}
            <a
              href={apkHref}
              download={localApkExists ? 'aura-smart-home.apk' : undefined}
              target={localApkExists ? undefined : '_blank'}
              rel={localApkExists ? undefined : 'noopener noreferrer'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Get Android App</span>
              <span className="sm:hidden">APK</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-12 sm:space-y-16">
        {/* Hero + Customer Portal Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-400/10 border border-gold-400/25 text-[11px] font-medium text-gold-200">
              <Wifi className="w-3.5 h-3.5 text-emerald-300" />
              <span>Works Offline on Home Wi-Fi • Encrypted Remote Access Away</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-5xl text-stone-100 leading-[1.1] tracking-tight">
              Your Real Home, Rebuilt as an{' '}
              <span className="text-[#f3d48a]">
                Interactive 3D Smart App
              </span>
              .
            </h2>

            <p className="text-sm sm:text-base text-stone-300/90 leading-relaxed max-w-2xl">
              Every wall, roof slope, staircase, garage roller door, and light switch is modeled
              from your exact floor plan. Tap lights directly inside your 3D house with zero
              monthly cloud bills — even if home internet goes down.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onTryDemo}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-gold-300 to-gold-500 hover:from-gold-200 hover:to-gold-400 text-[#07080d] font-semibold text-sm shadow-[0_0_28px_rgba(229,184,105,0.28)] transition"
              >
                <Sparkles className="w-4 h-4" />
                Explore Live 3D Demo
              </button>

              <a
                href={apkHref}
                download={localApkExists ? 'aura-smart-home.apk' : undefined}
                target={localApkExists ? undefined : '_blank'}
                rel={localApkExists ? undefined : 'noopener noreferrer'}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 font-semibold text-sm transition"
              >
                <Download className="w-4 h-4" />
                Download Android App (.apk)
              </a>

              <a
                href="/cad/"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-stone-200 font-medium text-sm transition"
              >
                <PenTool className="w-4 h-4 text-gold-300" />
                Open 2D CAD Studio
              </a>
            </div>
          </div>

          {/* Right: Customer Home Code Launcher */}
          <div className="lg:col-span-5">
            <div className="luxury-glass rounded-2xl p-5 sm:p-6 border border-gold-400/25 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl text-stone-100 leading-tight">
                    Open My Smart Home
                  </h3>
                  <p className="text-xs text-stone-400">
                    Log in with your customer username (e.g. <code>customer1</code>) and password.
                  </p>
                </div>
              </div>

              <form onSubmit={handleOpenHome} className="space-y-3">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-stone-500 outline-none focus:border-gold-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-stone-300 mb-1">
                    Password <span className="text-stone-500">(default: 0000)</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-stone-500 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="0000"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-stone-500 outline-none focus:border-gold-400"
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

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                <span className="text-stone-400">Connected to a Hub?</span>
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
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="luxury-glass rounded-2xl p-5 border border-white/10 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/30 flex items-center justify-center text-gold-300">
              <Building2 className="w-4 h-4" />
            </div>
            <h3 className="font-serif text-lg text-stone-100">Custom 3D Floor Plan</h3>
            <p className="text-xs text-stone-400 leading-relaxed">
              Multi-story walls, sloped roofs, balcony cutouts, roller doors, and sliding gates built
              precisely to your architectural measurements in feet or meters.
            </p>
          </div>

          <div className="luxury-glass rounded-2xl p-5 border border-white/10 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-serif text-lg text-stone-100">Zero Monthly Cloud Fees</h3>
            <p className="text-xs text-stone-400 leading-relaxed">
              Runs locally inside your home on Zigbee or local Wi-Fi hardware with full offline
              reliability — no mandatory subscription fees or vendor lock-in.
            </p>
          </div>

          <div className="luxury-glass rounded-2xl p-5 border border-white/10 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
              <Smartphone className="w-4 h-4" />
            </div>
            <h3 className="font-serif text-lg text-stone-100">Native APK &amp; Web App</h3>
            <p className="text-xs text-stone-400 leading-relaxed">
              Install directly on Android or iPhone, stay signed in automatically, and switch between
              home Wi-Fi and remote 4G/5G tunnel access effortlessly.
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section className="luxury-glass rounded-2xl p-6 sm:p-8 border border-white/10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h3 className="font-serif text-2xl text-stone-100">From Floor Plan to Live Control</h3>
              <p className="text-xs sm:text-sm text-stone-400 mt-1">
                One integrated workflow for homeowners, architects, and smart-home installers.
              </p>
            </div>
            <a
              href="/cad/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-400/15 hover:bg-gold-400/25 border border-gold-400/35 text-xs font-semibold text-gold-200 transition self-start sm:self-auto"
            >
              Launch Designer Studio <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-black/35 border border-white/[0.07] space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-300">
                <Layers className="w-3.5 h-3.5" /> 01 · Draw &amp; Quote
              </span>
              <p className="text-sm font-medium text-stone-100">Model in 2D CAD Studio</p>
              <p className="text-xs text-stone-400">
                Trace your floor plan, place smart switches, and generate an instant itemized BOQ.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/35 border border-white/[0.07] space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <Cpu className="w-3.5 h-3.5" /> 02 · Install &amp; Map
              </span>
              <p className="text-sm font-medium text-stone-100">Pair Switches to Hub</p>
              <p className="text-xs text-stone-400">
                Connect Zigbee 3.0 or local Wi-Fi switches cleanly to Home Assistant and map rooms.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/35 border border-white/[0.07] space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                <Wifi className="w-3.5 h-3.5" /> 03 · Control Anywhere
              </span>
              <p className="text-sm font-medium text-stone-100">3D Phone App Control</p>
              <p className="text-xs text-stone-400">
                Open your personal home link on phone, install offline, and toggle scenes in 3D.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
