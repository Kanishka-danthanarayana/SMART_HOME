import React from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Lightbulb,
  Moon,
  PowerOff,
  RotateCw,
  Sun,
} from 'lucide-react';
import { ViewMode } from '../types';

export interface FloorTabItem {
  id: string;
  name: string;
}

interface SceneControlsBarProps {
  floorLayers: FloorTabItem[];
  viewMode: ViewMode;
  onSelectViewMode: (vm: ViewMode) => void;
  hideRoofs: boolean;
  onToggleRoofs: () => void;
  timeOfDay: 'day' | 'night';
  onToggleTimeOfDay: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onAllOn: () => void;
  onAllOff: () => void;
}

export const SceneControlsBar: React.FC<SceneControlsBarProps> = ({
  floorLayers,
  viewMode,
  onSelectViewMode,
  hideRoofs,
  onToggleRoofs,
  timeOfDay,
  onToggleTimeOfDay,
  autoRotate,
  onToggleAutoRotate,
  onAllOn,
  onAllOff,
}) => {
  return (
    <div className="shrink-0 bg-[#0a0c14]/95 border-t border-gold-400/20 px-2.5 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onSelectViewMode('all')}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
            viewMode === 'all'
              ? 'bg-gold-400 text-[#090a0f]'
              : 'bg-white/[0.06] text-stone-300 hover:bg-white/10'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => onSelectViewMode('exploded')}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
            viewMode === 'exploded'
              ? 'bg-gold-400 text-[#090a0f]'
              : 'bg-white/[0.06] text-stone-300 hover:bg-white/10'
          }`}
        >
          <Layers className="w-3 h-3" /> Explode
        </button>
        {floorLayers.map((fl, idx) => {
          const vm = `floor:${idx}` as ViewMode;
          return (
            <button
              key={fl.id}
              type="button"
              onClick={() => onSelectViewMode(vm)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                viewMode === vm
                  ? 'bg-gold-400 text-[#090a0f]'
                  : 'bg-white/[0.06] text-stone-200 hover:bg-white/10'
              }`}
            >
              {fl.name.replace(/\s*Floor$/i, '')}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onToggleRoofs}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
            !hideRoofs
              ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
              : 'bg-white/[0.05] text-stone-400 hover:bg-white/10'
          }`}
          title="Show or hide roof slabs"
        >
          {hideRoofs ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          <span>Roof</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={onToggleTimeOfDay}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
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
          onClick={onAllOn}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gold-400/20 hover:bg-gold-400/35 text-gold-200 border border-gold-400/35 text-[11px] font-semibold transition"
        >
          <Lightbulb className="w-3 h-3" /> All On
        </button>
        <button
          type="button"
          onClick={onAllOff}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/30 text-[11px] font-semibold transition"
        >
          <PowerOff className="w-3 h-3" /> Off
        </button>
        <button
          type="button"
          onClick={onToggleAutoRotate}
          className={`p-1.5 rounded-lg transition ${
            autoRotate
              ? 'bg-gold-400/20 text-gold-300'
              : 'bg-white/[0.05] text-stone-400 hover:bg-white/10'
          }`}
          title="Auto Rotate"
          aria-label="Toggle Auto Rotate"
        >
          <RotateCw
            className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`}
            style={{ animationDuration: '6s' }}
          />
        </button>
      </div>
    </div>
  );
};
