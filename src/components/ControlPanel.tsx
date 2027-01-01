import React, { useState } from 'react';
import {
  Fan,
  Lightbulb,
  Link2,
  Power,
  Snowflake,
  Sparkles,
  Tv,
  ChevronUp,
  ChevronDown,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { FloorLevel, SmartDevice } from '../types';

interface ControlPanelProps {
  devices: SmartDevice[];
  floorNames?: string[];
  selectedDeviceId: string | null;
  liveMode?: boolean;
  pairConfigMode?: boolean;
  floorFilter?: 'all' | FloorLevel;
  onFloorFilterChange?: (next: 'all' | FloorLevel) => void;
  embeddedInHero?: boolean;
  onSelectDevice: (id: string) => void;
  onToggleDevice: (id: string) => void;
  onSetLevel: (id: string, level: number) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  devices,
  floorNames = ['Ground Floor', '1st Floor', '2nd Floor'],
  selectedDeviceId,
  liveMode = false,
  pairConfigMode = false,
  floorFilter: controlledFloorFilter,
  onFloorFilterChange,
  embeddedInHero = false,
  onSelectDevice,
  onToggleDevice,
}) => {
  const [internalFloorFilter, setInternalFloorFilter] = useState<'all' | FloorLevel>('all');
  const [mobileExpanded, setMobileExpanded] = useState(embeddedInHero);
  const floorFilter = controlledFloorFilter ?? internalFloorFilter;
  const setFloorFilter = (next: 'all' | FloorLevel) => {
    setInternalFloorFilter(next);
    if (onFloorFilterChange) onFloorFilterChange(next);
  };

  const filteredDevices = devices.filter((d) =>
    floorFilter === 'all' ? true : d.floor === floorFilter
  );

  // Group by room
  const roomsMap = new Map<string, SmartDevice[]>();
  filteredDevices.forEach((d) => {
    const floorName = floorNames[d.floor] || `Floor ${d.floor}`;
    const key = `${floorName.replace(/\s*Floor$/i, '')} • ${d.room}`;
    if (!roomsMap.has(key)) roomsMap.set(key, []);
    roomsMap.get(key)!.push(d);
  });

  const getIcon = (dev: SmartDevice) => {
    if (dev.syncState === 'pending') {
      return <Loader2 className="w-4 h-4 animate-spin text-amber-300" />;
    }
    if (dev.type === 'fan')
      return <Fan className={`w-4 h-4 ${dev.on ? 'animate-spin text-violet-300' : 'text-stone-500'}`} />;
    if (dev.type === 'ac')
      return <Snowflake className={`w-4 h-4 ${dev.on ? 'text-sky-300' : 'text-stone-500'}`} />;
    if (dev.type === 'tv')
      return <Tv className={`w-4 h-4 ${dev.on ? 'text-rose-300' : 'text-stone-500'}`} />;
    if (dev.type === 'strip')
      return <Sparkles className={`w-4 h-4 ${dev.on ? 'text-gold-300' : 'text-stone-500'}`} />;
    return <Lightbulb className={`w-4 h-4 ${dev.on ? 'text-gold-300' : 'text-stone-500'}`} />;
  };

  const renderStatusLabel = (dev: SmartDevice) => {
    if (dev.installationStatus === 'proposed' && liveMode) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-700/60 text-slate-300 border border-slate-600/50">
          Proposed
        </span>
      );
    }
    if (dev.syncState === 'pending') {
      return <span className="text-[11px] text-amber-300">Pending…</span>;
    }
    if (dev.syncState === 'failed') {
      return (
        <span
          className="inline-flex items-center gap-1 text-[10px] text-rose-300"
          title={dev.lastError || 'Command failed'}
        >
          <AlertTriangle className="w-3 h-3" /> Failed
        </span>
      );
    }
    if (dev.syncState === 'unavailable') {
      return <span className="text-[10px] text-rose-300/90">Unavailable</span>;
    }
    return (
      <span className="text-[11px] text-stone-400">
        {dev.on ? 'On' : 'Off'}
        {dev.installationStatus === 'proposed' ? ' • Design' : ''}
      </span>
    );
  };

  return (
    <aside
      className={`luxury-glass rounded-2xl flex flex-col shrink-0 transition-all duration-300 ${
        embeddedInHero
          ? mobileExpanded
            ? 'h-[340px] lg:h-[510px]'
            : 'h-[62px] lg:h-[510px]'
          : mobileExpanded
          ? 'h-[52dvh] md:h-full'
          : 'h-[62px] md:h-full'
      } ${embeddedInHero ? 'w-full lg:w-[270px] xl:w-[295px]' : 'w-full md:w-[320px]'} overflow-hidden`}
    >
      {/* Mobile Drawer Handle */}
      <button
        type="button"
        onClick={() => setMobileExpanded((v) => !v)}
        className={`${embeddedInHero ? 'lg:hidden' : 'md:hidden'} flex items-center justify-between px-5 py-3.5 w-full text-left shrink-0`}
      >
        <div>
          <p className="font-serif text-lg text-stone-100 leading-none">Rooms</p>
          <p className="text-[11px] text-stone-400 mt-1">
            {devices.filter((d) => d.on).length} active
          </p>
        </div>
        <div className="p-1.5 rounded-full bg-white/5 text-gold-300">
          {mobileExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </div>
      </button>

      {/* Desktop Header */}
      <div className={`${embeddedInHero ? 'hidden lg:flex' : 'hidden md:flex'} items-center justify-between px-5 pt-4 pb-3 border-b border-white/[0.06] shrink-0`}>
        <h2 className="font-serif text-2xl text-stone-100 tracking-wide">Rooms</h2>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-gold-400/10 text-gold-300 border border-gold-400/20">
          {devices.filter((d) => d.on).length} Active
        </span>
      </div>

      {/* Minimal Floor Filter */}
      <div className="flex flex-wrap gap-1.5 px-4 py-2.5 border-b border-white/[0.05]">
        {(
          [
            { id: 'all', label: 'All' },
            ...floorNames.map((name, idx) => ({
              id: idx as FloorLevel,
              label: name.replace(/\s*Floor$/i, ''),
            })),
          ] as const
        ).map((tab) => (
          <button
            key={String(tab.id)}
            type="button"
            onClick={() => setFloorFilter(tab.id)}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
              floorFilter === tab.id
                ? 'bg-gold-400/20 text-gold-300 border border-gold-400/40'
                : 'bg-white/[0.03] text-stone-400 hover:text-stone-200 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Clean Room Cards */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
        {Array.from(roomsMap.entries()).map(([roomTitle, roomDevices]) => (
          <div key={roomTitle} className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-medium px-1">
              {roomTitle}
            </p>

            <div className="space-y-2">
              {roomDevices.map((dev) => {
                const isSelected = selectedDeviceId === dev.id;
                const isProposedBlocked =
                  !pairConfigMode && liveMode && dev.installationStatus === 'proposed';
                const isPaired = Boolean(dev.entityId);
                return (
                  <div
                    key={dev.id}
                    onClick={() => (pairConfigMode ? onToggleDevice(dev.id) : onSelectDevice(dev.id))}
                    className={`rounded-xl p-3.5 cursor-pointer ${
                      dev.on ? 'luxury-card-active' : 'luxury-card'
                    } ${isSelected ? 'ring-1 ring-gold-300/50' : ''} ${
                      isProposedBlocked ? 'opacity-70' : ''
                    } ${pairConfigMode ? 'hover:border-emerald-400/50' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            dev.on ? 'bg-gold-400/20' : 'bg-white/[0.04]'
                          }`}
                        >
                          {getIcon(dev)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-stone-100 truncate">
                            {dev.name}
                          </p>
                          {pairConfigMode ? (
                            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-mono truncate max-w-[140px] ${
                                  isPaired
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                    : 'bg-amber-400/15 text-amber-200 border border-amber-400/35'
                                }`}
                              >
                                {isPaired ? dev.entityId : 'Tap to Pair'}
                              </span>
                            </div>
                          ) : (
                            <div className="mt-0.5">{renderStatusLabel(dev)}</div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!pairConfigMode && (dev.syncState === 'pending' || isProposedBlocked)}
                        title={
                          pairConfigMode
                            ? `Configure & pair ${dev.name}`
                            : isProposedBlocked
                            ? 'Proposed device — not physically installed yet'
                            : `Toggle ${dev.name}`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleDevice(dev.id);
                        }}
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                          pairConfigMode
                            ? isPaired
                              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/35'
                              : 'bg-gold-400/20 text-gold-200 border border-gold-400/45 hover:bg-gold-400/35'
                            : dev.syncState === 'failed' || dev.syncState === 'unavailable'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                            : dev.on
                            ? 'bg-gold-400 text-[#090a0f] shadow-[0_0_18px_rgba(232,199,135,0.45)]'
                            : 'bg-white/[0.07] text-stone-400 hover:bg-white/15 hover:text-white'
                        }`}
                        aria-label={pairConfigMode ? `Configure ${dev.name}` : `Toggle ${dev.name}`}
                      >
                        {pairConfigMode ? <Link2 className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
