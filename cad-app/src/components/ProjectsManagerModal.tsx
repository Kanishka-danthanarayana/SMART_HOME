import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FolderKanban,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { BlueprintProject } from '../types';

const ADMIN_TOKEN_STORAGE_KEY = 'aura_studio_admin_token';

export interface ProjectSummary {
  slug: string;
  username?: string;
  customerName: string;
  homeName: string;
  localHubUrl: string;
  remoteHubUrl: string;
  hasPin: boolean;
  updatedAt: number;
}

interface ProjectsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: BlueprintProject;
  buildAiBlueprint: () => Record<string, unknown>;
  onLoadProject: (loaded: BlueprintProject) => void;
}

function toSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function getCustomerAppBaseUrl(): string {
  const { protocol, hostname, port, origin, pathname } = window.location;
  if (pathname.startsWith('/cad')) return origin;
  if (port === '5174') return `${protocol}//${hostname}:5173`;
  return origin;
}

export const ProjectsManagerModal: React.FC<ProjectsManagerModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  buildAiBlueprint,
  onLoadProject,
}) => {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [adminToken, setAdminToken] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  // Active customer form state
  const [editingSlug, setEditingSlug] = useState<string>('');
  const [slugInput, setSlugInput] = useState<string>('');
  const [usernameInput, setUsernameInput] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [homeName, setHomeName] = useState<string>(currentProject.projectName || 'Customer Smart Home');
  const [localHubUrl, setLocalHubUrl] = useState<string>('ws://192.168.1.50:3000/ws');
  const [remoteHubUrl, setRemoteHubUrl] = useState<string>('');
  const [hubToken, setHubToken] = useState<string>('');
  const [pin, setPin] = useState<string>('0000');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, adminToken);
    } catch {
      // ignore
    }
  }, [adminToken]);

  useEffect(() => {
    if (isOpen && !editingSlug) {
      setHomeName(currentProject.projectName || 'Customer Smart Home');
      if (!slugInput && currentProject.projectName && currentProject.projectName !== 'Customer Home Blueprint') {
        setSlugInput(toSlug(currentProject.projectName));
      }
      if (!usernameInput) {
        const used = new Set(projects.map((p) => (p.username || '').toLowerCase()).filter(Boolean));
        let idx = 1;
        while (used.has(`customer${idx}`)) idx++;
        setUsernameInput(`customer${idx}`);
      }
    }
  }, [isOpen, currentProject.projectName, editingSlug, slugInput, usernameInput, projects]);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken.trim()) h['X-Admin-Token'] = adminToken.trim();
    return h;
  }, [adminToken]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/projects', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || `HTTP ${res.status}` });
        setLoading(false);
        return;
      }
      setProjects(Array.isArray(data.projects) ? data.projects : []);
    } catch {
      setStatusMsg({
        kind: 'err',
        text: 'Project API unavailable here (run via Cloudflare Pages or `npm run server`).',
      });
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    if (isOpen) {
      fetchProjects();
    }
  }, [isOpen, fetchProjects]);

  if (!isOpen) return null;

  const customerBase = getCustomerAppBaseUrl();
  const effectiveSlug = toSlug(slugInput || homeName || customerName);
  const generatedCustomerLink = effectiveSlug
    ? `${customerBase}/?home=${encodeURIComponent(effectiveSlug)}&app=1`
    : '';
  const generatedDownloadLink = effectiveSlug
    ? `${customerBase}/?home=${encodeURIComponent(effectiveSlug)}&app=1&download=1`
    : '';

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleSaveCustomerProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = toSlug(slugInput || homeName || customerName);
    if (!cleanSlug) {
      setStatusMsg({ kind: 'err', text: 'Enter a Project ID / Slug (e.g. silva-villa).' });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    try {
      // Keep Cloudflare D1 row comfortably under 1 MB by stripping oversized background photo dataUrls
      const safeCadProject: BlueprintProject = {
        ...currentProject,
        projectName: homeName.trim() || currentProject.projectName,
        referenceImage:
          currentProject.referenceImage &&
          currentProject.referenceImage.dataUrl.length > 180_000
            ? { ...currentProject.referenceImage, dataUrl: '' }
            : currentProject.referenceImage,
      };

      const aiBlueprint = buildAiBlueprint();
      aiBlueprint.projectName = homeName.trim() || currentProject.projectName;

      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          slug: cleanSlug,
          username: usernameInput.trim().toLowerCase(),
          customerName: customerName.trim() || cleanSlug,
          homeName: homeName.trim() || cleanSlug,
          localHubUrl: localHubUrl.trim(),
          remoteHubUrl: remoteHubUrl.trim(),
          hubToken: hubToken.trim(),
          pin: pin.trim() || (editingSlug ? '' : '0000'),
          cadProject: safeCadProject,
          aiBlueprint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Failed to save customer project' });
      } else {
        setEditingSlug(cleanSlug);
        setSlugInput(cleanSlug);
        setStatusMsg({
          kind: 'ok',
          text: `Saved "${homeName || cleanSlug}" live! Customer link is ready below.`,
        });
        await fetchProjects();
      }
    } catch {
      setStatusMsg({ kind: 'err', text: 'Network error saving project.' });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadForEdit = async (slug: string) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(slug)}?admin=1`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Could not load project' });
        return;
      }
      setEditingSlug(data.slug);
      setSlugInput(data.slug);
      setUsernameInput(data.username || '');
      setCustomerName(data.customerName || '');
      setHomeName(data.homeName || '');
      setLocalHubUrl(data.localHubUrl || 'ws://192.168.1.50:3000/ws');
      setRemoteHubUrl(data.remoteHubUrl || '');
      setHubToken('');
      setPin('');
      if (data.cadProject && Array.isArray(data.cadProject.layers)) {
        onLoadProject(data.cadProject as BlueprintProject);
      }
      setStatusMsg({
        kind: 'ok',
        text: `Loaded "${data.homeName || slug}" into the CAD editor. Edit & click Update anytime.`,
      });
    } catch {
      setStatusMsg({ kind: 'err', text: 'Failed to load customer project.' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async (slug: string) => {
    if (!confirm(`Delete customer project "${slug}" permanently?`)) return;
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        if (editingSlug === slug) setEditingSlug('');
        setStatusMsg({ kind: 'ok', text: `Deleted "${slug}".` });
        await fetchProjects();
      }
    } catch {
      setStatusMsg({ kind: 'err', text: 'Delete failed.' });
    }
  };

  const handleExportAllBackup = async () => {
    try {
      const res = await fetch('/api/backup', {
        headers: { ...authHeaders(), 'X-Include-Secrets': '1' },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Backup export failed' });
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aura_all_customers_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({
        kind: 'ok',
        text: `Downloaded local backup (${data.projects?.length || 0} customer projects).`,
      });
    } catch {
      setStatusMsg({ kind: 'err', text: 'Could not export backup.' });
    }
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Backup restore failed' });
        return;
      }
      setStatusMsg({ kind: 'ok', text: `Restored ${data.restored || 0} customer projects!` });
      await fetchProjects();
    } catch {
      setStatusMsg({ kind: 'err', text: 'Invalid backup JSON file.' });
    }
  };

  const filtered = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.slug.toLowerCase().includes(q) ||
      p.customerName.toLowerCase().includes(q) ||
      p.homeName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-5xl max-h-[92dvh] rounded-2xl bg-[#111520] border border-slate-700/80 shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#0d1017]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-base text-white">
                Customer Projects &amp; Live App Publisher
              </h2>
              <p className="text-[11px] text-slate-400">
                Create customer homes, assign Local Wi-Fi + Internet Tunnel URLs, update live anytime, and keep local backups.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              <input
                type="password"
                value={adminToken}
                onChange={(e) => setAdminToken(e.target.value)}
                placeholder="Admin Key (if set)"
                className="w-36 pl-7 pr-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="button"
              onClick={handleExportAllBackup}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium flex items-center gap-1.5 text-emerald-300"
              title="Download full offline JSON backup of all customer projects"
            >
              <Download className="w-3.5 h-3.5" /> Backup All
            </button>
            <label
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium flex items-center gap-1.5 text-sky-300 cursor-pointer"
              title="Restore/merge projects from a local backup JSON file"
            >
              <Upload className="w-3.5 h-3.5" /> Restore
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleRestoreBackup(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`px-5 py-2 text-xs border-b ${
              statusMsg.kind === 'ok'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* Left: Save / Update Current CAD Project */}
          <form
            onSubmit={handleSaveCustomerProject}
            className="lg:col-span-5 p-5 border-b lg:border-b-0 lg:border-r border-slate-800 space-y-3.5 overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                {editingSlug ? `Editing: ${editingSlug}` : 'Publish Current CAD Project'}
              </h3>
              {editingSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSlug('');
                    setSlugInput('');
                    setCustomerName('');
                    setPin('');
                  }}
                  className="text-[11px] text-sky-300 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Save as New Customer
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Home Display Name</label>
                <input
                  type="text"
                  value={homeName}
                  onChange={(e) => {
                    setHomeName(e.target.value);
                    if (!editingSlug) setSlugInput(toSlug(e.target.value));
                  }}
                  placeholder="Silva Villa"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Customer Name / Phone</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Mr. Silva (+94...)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Project Slug / ID</label>
                <input
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(toSlug(e.target.value))}
                  placeholder="silva-villa-8421"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-amber-200 outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Username</label>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value.toLowerCase().replace(/[^a-z0-9._-]+/g, ''))}
                  placeholder="customer1"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-sky-200 outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-slate-400" /> Password (default 0000)
                </label>
                <input
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={editingSlug ? 'Keep existing (or type new)' : '0000'}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5 text-xs">
              <p className="text-[11px] font-semibold text-slate-300">
                Home Assistant Hub Endpoints (Intel N100 Mini PC / Raspberry Pi 5)
              </p>
              <div>
                <label className="text-[11px] text-emerald-300 block mb-1 flex items-center gap-1">
                  <Wifi className="w-3 h-3" /> Local Wi-Fi IP / WS (Works Without Internet)
                </label>
                <input
                  type="text"
                  value={localHubUrl}
                  onChange={(e) => setLocalHubUrl(e.target.value)}
                  placeholder="ws://192.168.1.50:3000/ws"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-emerald-200 outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[11px] text-sky-300 block mb-1 flex items-center gap-1">
                  <Cloud className="w-3 h-3" /> Remote Internet Tunnel WSS (Works When Away)
                </label>
                <input
                  type="text"
                  value={remoteHubUrl}
                  onChange={(e) => setRemoteHubUrl(e.target.value)}
                  placeholder="wss://h-silva.yourdomain.com/ws"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-sky-200 outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Server-Side Hub Secret (Optional — never sent to browsers)
                </label>
                <input
                  type="password"
                  value={hubToken}
                  onChange={(e) => setHubToken(e.target.value)}
                  placeholder="Stored securely on server only"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-slate-200 outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-semibold text-xs transition"
            >
              {saving
                ? 'Saving...'
                : editingSlug
                ? 'Update Customer Project Live'
                : 'Save & Generate Customer Link'}
            </button>

            {generatedCustomerLink && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2 text-[11px]">
                <p className="font-semibold text-emerald-300">Customer Links Ready:</p>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 truncate bg-black/40 px-2 py-1 rounded text-emerald-200">
                    {generatedDownloadLink}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText('dl', generatedDownloadLink)}
                    className="px-2 py-1 rounded bg-emerald-500 text-slate-950 font-semibold shrink-0 flex items-center gap-1"
                  >
                    {copiedKey === 'dl' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Download Link
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('app', generatedCustomerLink)}
                    className="text-sky-300 hover:underline flex items-center gap-1"
                  >
                    {copiedKey === 'app' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy App Link
                  </button>
                  <a
                    href={generatedCustomerLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-300 hover:underline flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> Open Customer App
                  </a>
                </div>
              </div>
            )}
          </form>

          {/* Right: Customer Directory */}
          <div className="lg:col-span-7 p-5 flex flex-col min-h-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customers by name, home, or slug..."
                className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={fetchProjects}
                disabled={loading}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Refresh customer list"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filtered.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-800 text-slate-400 text-xs">
                  {loading
                    ? 'Loading customer projects...'
                    : statusMsg?.kind === 'err'
                    ? 'Enter your Admin Key in the top-right box to view saved cloud projects.'
                    : 'No customer projects saved yet. Fill the form on the left and click Save to publish Customer 1.'}
                </div>
              ) : (
                filtered.map((item) => {
                  const link = `${customerBase}/?home=${encodeURIComponent(item.slug)}&app=1&download=1`;
                  return (
                    <div
                      key={item.slug}
                      className={`p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        editingSlug === item.slug
                          ? 'bg-amber-400/10 border-amber-400/40'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-white truncate">
                            {item.homeName || item.slug}
                          </span>
                          <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                            {item.slug}
                          </code>
                          {item.username && (
                            <code className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/25">
                              @{item.username}
                            </code>
                          )}
                          {item.hasPin && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" /> PIN
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">
                          {item.customerName || 'Customer'} • Updated{' '}
                          {item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '—'}
                        </p>
                        <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 font-mono">
                          {item.localHubUrl && <span className="text-emerald-300">LAN: {item.localHubUrl}</span>}
                          {item.remoteHubUrl && <span className="text-sky-300">WSS: {item.remoteHubUrl}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadForEdit(item.slug)}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 text-[11px] font-medium flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(item.slug, link)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-[11px] font-medium flex items-center gap-1"
                        >
                          {copiedKey === item.slug ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Link
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(item.slug)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
