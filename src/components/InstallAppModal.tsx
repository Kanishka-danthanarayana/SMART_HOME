import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Smartphone,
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
  connectionStatus: ConnectionStatus;
  connectionMode: ConnectionMode;
  deferredPrompt: BeforeInstallPromptEvent | null;
  onClearPrompt: () => void;
}

const GITHUB_APK_RELEASE_URL =
  'https://github.com/Kanishka-danthanarayana/SMART_HOME/releases/download/android-latest/aura-smart-home.apk';

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  homeName,
  customerSlug,
  connectionStatus,
  connectionMode,
  deferredPrompt,
  onClearPrompt,
}) => {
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

  const apkHref = apkAvailable ? '/downloads/aura-smart-home.apk' : GITHUB_APK_RELEASE_URL;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm">
      <div className="luxury-glass rounded-2xl w-full max-w-md overflow-hidden border border-gold-400/25">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg text-stone-100 truncate">
                {isNativeShell ? 'Update AURA App' : 'Get / Update App'}
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                {homeName} •{' '}
                {connectionStatus === 'connected'
                  ? connectionMode === 'local'
                    ? 'Local Wi-Fi'
                    : 'Internet'
                  : '3D Ready'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-stone-300 leading-relaxed">
            Tap <strong className="text-white">Update App (.apk)</strong> to download the latest Android update directly over your app, or tap <strong className="text-white">Reload App</strong> to refresh switches &amp; 3D changes.
          </p>

          <div className="flex flex-col gap-2.5 pt-1">
            <a
              href={apkHref}
              {...(apkAvailable ? { download: 'aura-smart-home.apk' } : { target: '_blank', rel: 'noopener noreferrer' })}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
            >
              <Download className="w-4 h-4" />
              {isNativeShell ? 'Update App Now (.apk)' : 'Download / Update App (.apk)'}
            </a>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-stone-100 font-semibold text-xs flex items-center justify-center gap-2 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reload App &amp; Switches
            </button>

            {!isNativeShell && deferredPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="w-full py-2.5 px-4 rounded-xl bg-gold-400 hover:bg-gold-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition"
              >
                <Smartphone className="w-3.5 h-3.5" /> Install Web App
              </button>
            )}
          </div>

          {!isNativeShell && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/10 pt-2">
              <span className="text-[11px] text-stone-400 truncate">{shareUrl}</span>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-stone-200 font-medium"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
