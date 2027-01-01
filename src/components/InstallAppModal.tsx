import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Link2,
  Lock,
  RefreshCw,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import { ConnectionMode, ConnectionStatus } from '../types';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  homeName: string;
  customerSlug: string | null;
  localHubUrl?: string;
  remoteHubUrl?: string;
  connectionStatus: ConnectionStatus;
  connectionMode: ConnectionMode;
  deferredPrompt: BeforeInstallPromptEvent | null;
  onClearPrompt: () => void;
  onLinkHome: (slugOrUrl: string, pin?: string) => Promise<boolean>;
}

function getLocalPiHttpUrl(localHubUrl?: string, customerSlug?: string | null): string | null {
  if (!localHubUrl) return null;
  try {
    const normalized = localHubUrl
      .replace(/^ws:\/\//i, 'http://')
      .replace(/^wss:\/\//i, 'https://');
    const u = new URL(normalized);
    const params = customerSlug ? `/?home=${encodeURIComponent(customerSlug)}&app=1` : '/?app=1';
    return `${u.origin}${params}`;
  } catch {
    return null;
  }
}

const GITHUB_APK_RELEASE_URL =
  'https://github.com/Kanishka-danthanarayana/SMART_HOME/releases/download/android-latest/aura-smart-home.apk';
const GITHUB_RELEASES_PAGE =
  'https://github.com/Kanishka-danthanarayana/SMART_HOME/releases/tag/android-latest';

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  homeName,
  customerSlug,
  localHubUrl,
  remoteHubUrl,
  connectionStatus,
  connectionMode,
  deferredPrompt,
  onClearPrompt,
  onLinkHome,
}) => {
  const [linkInput, setLinkInput] = useState(customerSlug || '');
  const [pinInput, setPinInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);

  const isNativeShell =
    window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && !window.location.port);

  React.useEffect(() => {
    if (!isOpen || isNativeShell) {
      setApkAvailable(false);
      return;
    }
    fetch('/downloads/aura-smart-home.apk', { method: 'HEAD' })
      .then((r) => {
        const ct = r.headers.get('content-type') || '';
        setApkAvailable(r.ok && !ct.includes('text/html'));
      })
      .catch(() => setApkAvailable(false));
  }, [isOpen, isNativeShell]);

  if (!isOpen) return null;
  const shareUrl = `${window.location.origin}${
    customerSlug ? `/?home=${encodeURIComponent(customerSlug)}&app=1` : '/?app=1'
  }`;
  const localHttpBackup = getLocalPiHttpUrl(localHubUrl, customerSlug);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      onClearPrompt();
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    setLinking(true);
    setLinkMsg(null);
    const ok = await onLinkHome(linkInput.trim(), pinInput.trim() || undefined);
    setLinking(false);
    setLinkMsg(
      ok
        ? 'Home connected & saved for offline use!'
        : 'PIN required or project unreachable — enter PIN if locked.'
    );
    if (ok) {
      setTimeout(() => onClose(), 800);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm">
      <div className="luxury-glass rounded-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden border border-gold-400/25">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gold-400/15 border border-gold-400/35 flex items-center justify-center text-gold-300">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg text-stone-100">Install &amp; Offline Access</h2>
              <p className="text-[11px] text-stone-400">
                {homeName} •{' '}
                {connectionStatus === 'connected'
                  ? connectionMode === 'local'
                    ? 'Connected via Local Wi-Fi'
                    : 'Connected via Internet'
                  : 'Offline 3D Cached'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Native Android App Install / 1-Tap Update */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/15 to-sky-500/10 border border-emerald-400/30 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-200 flex items-center gap-1.5 text-sm">
                <Download className="w-4 h-4" />{' '}
                {isNativeShell ? 'Update Android App (.apk)' : 'Full Android Smart Home App (.apk)'}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                {isNativeShell ? 'Latest Build' : 'Auto Wi-Fi + 4G'}
              </span>
            </div>
            <p className="text-stone-300 leading-relaxed">
              {isNativeShell ? (
                <>
                  Tap <strong className="text-white">Update App Now</strong> to download the latest{' '}
                  <code>.apk</code> directly over your current app (keeps your home &amp; login), or refresh cached 3D blueprints.
                </>
              ) : (
                <>
                  Install the full app on Android to operate{' '}
                  <strong className="text-white">without internet on home Wi-Fi</strong> and
                  automatically switch to <strong className="text-white">Internet (4G/5G)</strong>{' '}
                  when away.
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {apkAvailable ? (
                <a
                  href="/downloads/aura-smart-home.apk"
                  download="aura-smart-home.apk"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition"
                >
                  <Download className="w-3.5 h-3.5" />{' '}
                  {isNativeShell ? 'Update App Now (.apk)' : 'Download Android App (.apk)'}
                </a>
              ) : (
                <a
                  href={GITHUB_APK_RELEASE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition"
                >
                  <Download className="w-3.5 h-3.5" />{' '}
                  {isNativeShell ? 'Update App Now (.apk)' : 'Download Android App (.apk)'}
                </a>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-stone-100 font-semibold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reload App
              </button>
              {!isNativeShell && deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gold-400 hover:bg-gold-300 text-slate-950 font-semibold transition"
                >
                  <Smartphone className="w-3.5 h-3.5" /> Install Offline App Now
                </button>
              )}
            </div>
            {!apkAvailable && (
              <p className="text-[11px] text-stone-300/90 leading-relaxed">
                Downloads the latest Android <code>.apk</code> from your GitHub Release (
                <a
                  href={GITHUB_RELEASES_PAGE}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-emerald-300"
                >
                  view build status
                </a>
                ).
                {!isNativeShell &&
                  ' After installing, open the app and paste your Home Link below once to cache your 3D house offline.'}
              </p>
            )}
            {!isNativeShell && !deferredPrompt && (
              <p className="text-[11px] text-stone-400">
                iPhone / Safari: tap <strong>Share → Add to Home Screen</strong> to install the
                offline-cached app.
              </p>
            )}
          </div>

          {/* Switch / Link Customer Home Code (especially useful inside Android APK) */}
          <form
            onSubmit={handleLinkSubmit}
            className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5"
          >
            <h3 className="font-semibold text-stone-200 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-gold-300" /> Load Customer Project Link / Code
            </h3>
            <p className="text-[11px] text-stone-400">
              Paste your home URL (or project ID such as <code className="text-gold-300">silva-villa</code>)
              to download &amp; cache your 3D house for offline use.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://.../?home=silva-villa or silva-villa"
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white outline-none focus:border-gold-400"
              />
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN (if set)"
                  className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-black/40 border border-white/10 text-white outline-none focus:border-gold-400"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                disabled={linking || !linkInput.trim()}
                className="px-3.5 py-2 rounded-lg bg-gold-400 hover:bg-gold-300 disabled:opacity-40 text-slate-950 font-semibold"
              >
                {linking ? 'Loading...' : 'Load & Cache Home'}
              </button>
              {linkMsg && <span className="text-[11px] text-emerald-300">{linkMsg}</span>}
            </div>
          </form>

          {/* Local Wi-Fi vs Internet Endpoint Info */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <h3 className="font-semibold text-stone-200">Dual Connection Routes</h3>
            <div className="flex items-center justify-between text-[11px] py-1 border-b border-white/5">
              <span className="text-stone-400 flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-emerald-300" /> Local Wi-Fi (No Internet)
              </span>
              <code className="text-emerald-200 truncate max-w-[230px]">
                {localHubUrl || 'Not configured'}
              </code>
            </div>
            <div className="flex items-center justify-between text-[11px] py-1">
              <span className="text-stone-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-300" /> Remote Internet (Away)
              </span>
              <code className="text-sky-200 truncate max-w-[230px]">
                {remoteHubUrl || 'Not configured'}
              </code>
            </div>

            {localHttpBackup && window.location.protocol === 'https:' && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                <span className="text-[11px] text-amber-200/90">
                  Home internet down &amp; using browser? Open Local Pi directly:
                </span>
                <a
                  href={localHttpBackup}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-semibold"
                >
                  Open Local Wi-Fi
                </a>
              </div>
            )}
          </div>

          {!isNativeShell && (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/30 border border-white/10">
              <span className="text-[11px] text-stone-400 truncate">{shareUrl}</span>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-stone-200 font-medium"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
