import React from 'react';
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Plus,
  Trash2,
  ArrowLeftRight,
  FlipVertical,
  Grid,
} from 'lucide-react';
import {
  BlueprintProject,
  CadLayer,
  DeviceElement,
  FloorZoneElement,
  LineElement,
  PoleElement,
  RectElement,
  RoofPointElement,
} from '../types';

interface SidePanelProps {
  project: BlueprintProject;
  setProject: React.Dispatch<React.SetStateAction<BlueprintProject>>;
  selectedIds: string[];
  onDeleteSelected: () => void;
  onMoveSelectedToLayer: (layerId: string) => void;
  onCopySelectedToLayer: (layerId: string) => void;
  onUploadImage: (file: File) => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  project,
  setProject,
  selectedIds,
  onDeleteSelected,
  onMoveSelectedToLayer,
  onCopySelectedToLayer,
  onUploadImage,
}) => {
  const singleId = selectedIds.length === 1 ? selectedIds[0] : null;
  const selectedLine = singleId ? project.lines.find((l) => l.id === singleId) : undefined;
  const selectedRect = singleId ? project.rects.find((r) => r.id === singleId) : undefined;
  const selectedPole = singleId ? (project.poles || []).find((p) => p.id === singleId) : undefined;
  const selectedRoofPoint = singleId
    ? (project.roofPoints || []).find((rp) => rp.id === singleId)
    : undefined;
  const selectedFloorZone = singleId
    ? (project.floorZones || []).find((fz) => fz.id === singleId)
    : undefined;
  const selectedDevice = singleId ? project.devices.find((d) => d.id === singleId) : undefined;
  const isMulti = selectedIds.length > 1;

  const updateLine = (id: string, patch: Partial<LineElement>) => {
    setProject((p) => ({
      ...p,
      lines: p.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const updateRect = (id: string, patch: Partial<RectElement>) => {
    setProject((p) => ({
      ...p,
      rects: p.rects.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const updateDevice = (id: string, patch: Partial<DeviceElement>) => {
    setProject((p) => ({
      ...p,
      devices: p.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const updatePole = (id: string, patch: Partial<PoleElement>) => {
    setProject((p) => ({
      ...p,
      poles: (p.poles || []).map((pole) => (pole.id === id ? { ...pole, ...patch } : pole)),
    }));
  };

  const updateRoofPoint = (id: string, patch: Partial<RoofPointElement>) => {
    setProject((p) => ({
      ...p,
      roofPoints: (p.roofPoints || []).map((rp) => (rp.id === id ? { ...rp, ...patch } : rp)),
    }));
  };

  const updateFloorZone = (id: string, patch: Partial<FloorZoneElement>) => {
    setProject((p) => ({
      ...p,
      floorZones: (p.floorZones || []).map((fz) => (fz.id === id ? { ...fz, ...patch } : fz)),
    }));
  };

  const addFloorLayer = () => {
    const existingFloors = project.layers.filter((l) => l.kind === 'floor');
    const maxElev = existingFloors.reduce((m, l) => Math.max(m, l.elevationMeters), -3.0);
    const nextElev = existingFloors.length === 0 ? 0 : maxElev + 3.0;
    const floorNum = Math.max(0, Math.round(nextElev / 3.0));
    const ordinal =
      floorNum === 0
        ? 'Ground'
        : floorNum === 1
        ? '1st'
        : floorNum === 2
        ? '2nd'
        : floorNum === 3
        ? '3rd'
        : `${floorNum}th`;
    const newLayer: CadLayer = {
      id: `layer-floor-${Date.now()}`,
      name: `${ordinal} Floor`,
      kind: 'floor',
      elevationMeters: nextElev,
      visible: true,
      opacity: 1,
    };
    setProject((p) => ({
      ...p,
      layers: [...p.layers, newLayer],
      activeLayerId: newLayer.id,
    }));
  };

  const addRoofSubLayer = (parentFloor: CadLayer) => {
    const existingRoofs = project.layers.filter(
      (l) => l.kind === 'roof' && l.parentLayerId === parentFloor.id
    );
    const nextOrder = existingRoofs.length + 1;
    const newRoof: CadLayer = {
      id: `layer-roof-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `Roof ${nextOrder}`,
      kind: 'roof',
      parentLayerId: parentFloor.id,
      roofOrder: nextOrder,
      elevationMeters: Number((parentFloor.elevationMeters + 2.7 + (nextOrder - 1) * 1.5).toFixed(2)),
      visible: true,
      opacity: 0.75,
    };

    setProject((p) => {
      // Insert right after the parent floor and its existing roof sub-layers
      const next = [...p.layers];
      let insertIdx = next.findIndex((l) => l.id === parentFloor.id) + 1;
      while (
        insertIdx < next.length &&
        next[insertIdx].kind === 'roof' &&
        next[insertIdx].parentLayerId === parentFloor.id
      ) {
        insertIdx++;
      }
      next.splice(insertIdx, 0, newRoof);
      return { ...p, layers: next, activeLayerId: newRoof.id };
    });
  };

  const deleteLayer = (layer: CadLayer) => {
    const floorLayers = project.layers.filter((l) => l.kind === 'floor');
    if (layer.kind === 'floor' && floorLayers.length <= 1) {
      alert('At least one floor layer must remain in the project.');
      return;
    }

    // If deleting a floor, also remove its child roof sub-layers
    const childRoofIds =
      layer.kind === 'floor'
        ? project.layers
            .filter((l) => l.kind === 'roof' && l.parentLayerId === layer.id)
            .map((l) => l.id)
        : [];
    const targetLayerIds = new Set([layer.id, ...childRoofIds]);

    const itemCount =
      project.lines.filter((l) => targetLayerIds.has(l.layerId)).length +
      project.rects.filter((r) => targetLayerIds.has(r.layerId)).length +
      (project.poles || []).filter((p) => targetLayerIds.has(p.layerId)).length +
      (project.roofPoints || []).filter((rp) => targetLayerIds.has(rp.layerId)).length +
      project.devices.filter((d) => targetLayerIds.has(d.layerId)).length;

    const subNote =
      childRoofIds.length > 0 ? ` (including ${childRoofIds.length} roof sub-layer(s))` : '';
    const ok = window.confirm(
      `Delete "${layer.name}"${subNote}${
        itemCount > 0 ? ` and ${itemCount} component(s) drawn on it` : ''
      }?`
    );
    if (!ok) return;

    setProject((p) => {
      let remaining = p.layers.filter((l) => !targetLayerIds.has(l.id));
      // Re-number roofOrder cleanly for the parent floor if a roof sub-layer was deleted
      if (layer.kind === 'roof' && layer.parentLayerId) {
        let order = 1;
        remaining = remaining.map((l) =>
          l.kind === 'roof' && l.parentLayerId === layer.parentLayerId
            ? { ...l, roofOrder: order++ }
            : l
        );
      }
      const nextActive = targetLayerIds.has(p.activeLayerId)
        ? remaining[0]?.id || ''
        : p.activeLayerId;
      return {
        ...p,
        layers: remaining,
        activeLayerId: nextActive,
        lines: p.lines.filter((l) => !targetLayerIds.has(l.layerId)),
        rects: p.rects.filter((r) => !targetLayerIds.has(r.layerId)),
        poles: (p.poles || []).filter((pole) => !targetLayerIds.has(pole.layerId)),
        roofPoints: (p.roofPoints || []).filter((rp) => !targetLayerIds.has(rp.layerId)),
        floorZones: (p.floorZones || []).filter((fz) => !targetLayerIds.has(fz.layerId)),
        devices: p.devices.filter((d) => !targetLayerIds.has(d.layerId)),
      };
    });
  };

  return (
    <aside className="w-full md:w-[335px] h-full bg-[#111520] md:border-l border-slate-800 flex flex-col overflow-hidden text-xs">
      {/* 1. PINNED SELECTED OBJECT EDITOR (Single or Multi-Select!) */}
      {(isMulti || (singleId && (selectedLine || selectedRect || selectedPole || selectedRoofPoint || selectedFloorZone || selectedDevice))) && (
        <div className="p-4 border-b border-amber-500/30 bg-[#181c2b] space-y-3 shrink-0 max-h-[46vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wider text-amber-300">
              {isMulti
                ? `Selected: ${selectedIds.length} items`
                : `Edit ${selectedLine?.kind || selectedRect?.kind || (selectedPole ? 'pole' : selectedRoofPoint ? 'roof point' : selectedFloorZone ? 'split floor %' : selectedDevice?.kind)}`}
            </span>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="flex items-center gap-1 px-2 py-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
            >
              <Trash2 className="w-3.5 h-3.5" /> {isMulti ? 'Delete All' : 'Delete'}
            </button>
          </div>

          {isMulti && (
            <div className="space-y-2">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  Move All Selected to Layer
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) onMoveSelectedToLayer(e.target.value);
                  }}
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="" disabled>
                    Choose target layer...
                  </option>
                  {project.layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      Move to {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  Duplicate All Selected to Layer
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      onCopySelectedToLayer(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="" disabled>
                    Copy to another floor...
                  </option>
                  {project.layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      Copy to {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-400">
                Tip: Press Ctrl+C to copy, switch layer below, then Ctrl+V to paste.
              </p>
            </div>
          )}

          {/* Quick Copy to Another Layer even when 1 item is selected */}
          {!isMulti && (
            <div>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    onCopySelectedToLayer(e.target.value);
                    e.target.value = '';
                  }
                }}
                className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-200"
              >
                <option value="" disabled>
                  + Copy this item to another layer...
                </option>
                {project.layers.map((l) => (
                  <option key={l.id} value={l.id}>
                    Copy to {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* LINE EDITOR (Walls, Doors, Windows, Glass, Fences, Roof Ridges) */}
          {selectedLine && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Component Type</label>
                  <select
                    value={selectedLine.kind}
                    onChange={(e) =>
                      updateLine(selectedLine.id, {
                        kind: e.target.value as LineElement['kind'],
                      })
                    }
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="wall">Wall</option>
                    <option value="door">Door</option>
                    <option value="window">Window</option>
                    <option value="glass">Glass Wall</option>
                    <option value="balcony">Balcony Edge</option>
                    <option value="fence">Fence</option>
                    <option value="roof_ridge">Roof Ridge</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Layer</label>
                  <select
                    value={selectedLine.layerId}
                    onChange={(e) => updateLine(selectedLine.id, { layerId: e.target.value })}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {project.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['X1', 'x1'],
                    ['Y1', 'y1'],
                    ['X2', 'x2'],
                    ['Y2', 'y2'],
                  ] as const
                ).map(([lbl, key]) => (
                  <div key={key}>
                    <span className="text-[10px] text-slate-400 block">{lbl}</span>
                    <input
                      type="number"
                      step={0.25}
                      value={selectedLine[key]}
                      onChange={(e) =>
                        updateLine(selectedLine.id, { [key]: Number(e.target.value) })
                      }
                      className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-300 font-mono">
                Length:{' '}
                {Math.hypot(
                  selectedLine.x2 - selectedLine.x1,
                  selectedLine.y2 - selectedLine.y1
                ).toFixed(2)}
                m
              </p>

              {(selectedLine.kind === 'door' || selectedLine.kind === 'window') && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(selectedLine.id, {
                        hingeSide: selectedLine.hingeSide === 'end' ? 'start' : 'end',
                      })
                    }
                    className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300" />
                    Hinge: {selectedLine.hingeSide === 'end' ? 'End' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(selectedLine.id, {
                        swingDir: (selectedLine.swingDir ?? 1) === 1 ? -1 : 1,
                      })
                    }
                    className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <FlipVertical className="w-3.5 h-3.5 text-sky-300" />
                    Flip Open Side
                  </button>
                </div>
              )}
            </div>
          )}

          {/* RECT EDITOR (Staircases, Balconies, Roof Areas) */}
          {selectedRect && (
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Layer</label>
                <select
                  value={selectedRect.layerId}
                  onChange={(e) => updateRect(selectedRect.id, { layerId: e.target.value })}
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  {project.layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['X', 'x'],
                    ['Y', 'y'],
                    ['W', 'w'],
                    ['H', 'h'],
                  ] as const
                ).map(([lbl, key]) => (
                  <div key={key}>
                    <span className="text-[10px] text-slate-400 block">{lbl}</span>
                    <input
                      type="number"
                      step={0.25}
                      value={selectedRect[key]}
                      onChange={(e) =>
                        updateRect(selectedRect.id, { [key]: Number(e.target.value) })
                      }
                      className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                    />
                  </div>
                ))}
              </div>

              {selectedRect.kind === 'staircase' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Connection on This Floor
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateRect(selectedRect.id, { floorConnection: 'going_up' })
                        }
                        className={`py-1.5 px-2 rounded font-medium text-[11px] ${
                          (selectedRect.floorConnection ?? 'going_up') === 'going_up'
                            ? 'bg-emerald-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Touches & Goes UP ↑
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateRect(selectedRect.id, { floorConnection: 'going_down' })
                        }
                        className={`py-1.5 px-2 rounded font-medium text-[11px] ${
                          selectedRect.floorConnection === 'going_down'
                            ? 'bg-cyan-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Touches & Goes DOWN ↓
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Staircase UP Direction
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'up_north', label: '↑ N' },
                          { id: 'up_south', label: '↓ S' },
                          { id: 'up_east', label: '→ E' },
                          { id: 'up_west', label: '← W' },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => updateRect(selectedRect.id, { direction: d.id })}
                          className={`py-1.5 rounded font-medium ${
                            selectedRect.direction === d.id
                              ? 'bg-violet-500 text-white'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-amber-300 font-medium block mb-1">
                      Stair Link Letter (Match Same Staircase)
                    </label>
                    <div className="flex items-center gap-1">
                      {['', 'A', 'B', 'C', 'D'].map((ltr) => (
                        <button
                          key={ltr || 'none'}
                          type="button"
                          onClick={() =>
                            updateRect(selectedRect.id, { stairLink: ltr || undefined })
                          }
                          className={`px-2 py-1 rounded font-bold text-[11px] ${
                            (selectedRect.stairLink || '') === ltr
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {ltr || 'None'}
                        </button>
                      ))}
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="e.g. A"
                        value={selectedRect.stairLink ?? ''}
                        onChange={(e) =>
                          updateRect(selectedRect.id, {
                            stairLink: e.target.value.toUpperCase() || undefined,
                          })
                        }
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-amber-200 font-bold text-center uppercase"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Give the same letter (e.g. <b>A</b>) to connected stair flights or upper/lower floor endings of the same staircase.
                    </p>
                  </div>

                  <p className="text-[10px] text-emerald-300">
                    Floor Pin: drag the green/cyan <b>FLOOR PIN</b> dot on the staircase to the exact end touching this floor.
                  </p>

                  <label className="flex items-center gap-2 text-slate-300 pt-0.5">
                    <input
                      type="checkbox"
                      checked={selectedRect.cutOpeningAbove ?? true}
                      onChange={(e) =>
                        updateRect(selectedRect.id, { cutOpeningAbove: e.target.checked })
                      }
                    />
                    Cut stairwell opening on floor above
                  </label>
                </div>
              )}

              {selectedRect.kind === 'roof_slope' && (
                <div className="space-y-2">
                  <label className="text-[11px] text-slate-400 block">
                    Roof Peak Height (m): {selectedRect.peakHeight ?? 2.2}m
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={4.5}
                    step={0.1}
                    value={selectedRect.peakHeight ?? 2.2}
                    onChange={(e) =>
                      updateRect(selectedRect.id, { peakHeight: Number(e.target.value) })
                    }
                    className="w-full accent-pink-400"
                  />
                </div>
              )}

              {selectedRect.kind === 'balcony' && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Balcony / Veranda Label
                  </label>
                  <input
                    type="text"
                    value={selectedRect.label ?? ''}
                    placeholder="Front Veranda"
                    onChange={(e) => updateRect(selectedRect.id, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* POLE / PILLAR EDITOR */}
          {selectedPole && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Shape</label>
                  <select
                    value={selectedPole.shape}
                    onChange={(e) =>
                      updatePole(selectedPole.id, {
                        shape: e.target.value as PoleElement['shape'],
                      })
                    }
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="square">Square Column</option>
                    <option value="round">Round Pillar</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Layer</label>
                  <select
                    value={selectedPole.layerId}
                    onChange={(e) => updatePole(selectedPole.id, { layerId: e.target.value })}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {project.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 block">Size (m)</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0.1}
                    max={2}
                    value={selectedPole.size}
                    onChange={(e) =>
                      updatePole(selectedPole.id, { size: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">X (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={selectedPole.x}
                    onChange={(e) =>
                      updatePole(selectedPole.id, { x: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Y (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={selectedPole.y}
                    onChange={(e) =>
                      updatePole(selectedPole.id, { y: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Label (optional)</label>
                <input
                  type="text"
                  value={selectedPole.label ?? ''}
                  placeholder="Veranda Pillar"
                  onChange={(e) => updatePole(selectedPole.id, { label: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>
          )}

          {/* ROOF HEIGHT POINT EDITOR */}
          {selectedRoofPoint && (
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  Height Level (1 = Highest Peak; 2, 3, 4... = Lower)
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateRoofPoint(selectedRoofPoint.id, { level: lvl })}
                      className={`flex-1 py-1.5 rounded font-bold transition ${
                        selectedRoofPoint.level === lvl
                          ? 'bg-pink-500 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={selectedRoofPoint.level}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, {
                        level: Math.max(1, Number(e.target.value)),
                      })
                    }
                    className="w-12 px-1.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-center"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 block">Layer</span>
                  <select
                    value={selectedRoofPoint.layerId}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, { layerId: e.target.value })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[11px]"
                  >
                    {project.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">X (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={selectedRoofPoint.x}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, { x: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Y (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={selectedRoofPoint.y}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, { y: Number(e.target.value) })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Label (optional)</label>
                <input
                  type="text"
                  value={selectedRoofPoint.label ?? ''}
                  placeholder="Ridge Peak / Corner Eave"
                  onChange={(e) =>
                    updateRoofPoint(selectedRoofPoint.id, { label: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>
          )}

          {/* SPLIT FLOOR LEVEL % EDITOR */}
          {selectedFloorZone && (
            <div className="space-y-2.5">
              {(() => {
                const WALL_HEIGHT = 2.85;
                const pct = selectedFloorZone.wallHeightPercent;
                const offset = WALL_HEIGHT * (1 - pct / 100);
                const wallH = WALL_HEIGHT * (pct / 100);
                return (
                  <div className="p-2 rounded bg-teal-500/10 border border-teal-500/30 text-[11px] text-teal-200 space-y-1">
                    <div className="font-semibold text-teal-300">
                      Wall Height: {pct}% ({wallH.toFixed(2)}m)
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Floor shifts{' '}
                      <span className="font-semibold text-white">
                        {offset > 0.01
                          ? `+${offset.toFixed(2)}m UP`
                          : offset < -0.01
                          ? `${offset.toFixed(2)}m DOWN`
                          : '0.00m (Flat)'}
                      </span>{' '}
                      so ceiling stays aligned at {WALL_HEIGHT.toFixed(2)}m.
                    </div>
                  </div>
                );
              })()}
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">
                  Quick Wall Height %
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {[50, 75, 100, 125, 150, 200].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        updateFloorZone(selectedFloorZone.id, { wallHeightPercent: preset })
                      }
                      className={`py-1 rounded text-[11px] font-semibold transition ${
                        selectedFloorZone.wallHeightPercent === preset
                          ? 'bg-teal-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Wall %</label>
                  <input
                    type="number"
                    min={10}
                    max={400}
                    step={5}
                    value={selectedFloorZone.wallHeightPercent}
                    onChange={(e) =>
                      updateFloorZone(selectedFloorZone.id, {
                        wallHeightPercent: Math.max(10, Math.min(400, Number(e.target.value) || 100)),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Layer</label>
                  <select
                    value={selectedFloorZone.layerId}
                    onChange={(e) =>
                      updateFloorZone(selectedFloorZone.id, { layerId: e.target.value })
                    }
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {project.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Label (optional)</label>
                <input
                  type="text"
                  value={selectedFloorZone.label ?? ''}
                  placeholder="Raised Mezzanine / Sunken Living"
                  onChange={(e) =>
                    updateFloorZone(selectedFloorZone.id, { label: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>
          )}

          {/* DEVICE EDITOR */}
          {selectedDevice && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Name</label>
                  <input
                    type="text"
                    value={selectedDevice.name}
                    onChange={(e) => updateDevice(selectedDevice.id, { name: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Layer</label>
                  <select
                    value={selectedDevice.layerId}
                    onChange={(e) => updateDevice(selectedDevice.id, { layerId: e.target.value })}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {project.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Room</label>
                  <input
                    type="text"
                    value={selectedDevice.room}
                    onChange={(e) => updateDevice(selectedDevice.id, { room: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Status</label>
                  <select
                    value={selectedDevice.installationStatus || 'proposed'}
                    onChange={(e) =>
                      updateDevice(selectedDevice.id, {
                        installationStatus: e.target.value as 'proposed' | 'installed',
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="proposed">Proposed (Quote)</option>
                    <option value="installed">Installed (Live)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">HA Entity ID</label>
                  <input
                    type="text"
                    placeholder="light.living_main"
                    value={selectedDevice.entityId || ''}
                    onChange={(e) =>
                      updateDevice(selectedDevice.id, { entityId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-sky-200"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Zigbee / Ref</label>
                  <input
                    type="text"
                    value={selectedDevice.zigbeeTopic}
                    onChange={(e) =>
                      updateDevice(selectedDevice.id, { zigbeeTopic: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-500 font-mono truncate">
                Device ID: {selectedDevice.deviceId || selectedDevice.id}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Scrollable Settings & Layers */}
      <div className="flex-1 overflow-y-auto">
      {/* 2. GRID & DRAWING SETTINGS */}
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Grid className="w-3.5 h-3.5 text-sky-400" /> Grid Layer
          </span>
          <span className="text-sky-300 font-mono">{project.gridSizeMeters}m / cell</span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[0.25, 0.5, 1.0, 2.0].map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => setProject((p) => ({ ...p, gridSizeMeters: size }))}
              className={`py-1.5 rounded-md font-mono text-[11px] ${
                project.gridSizeMeters === size
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {size}m
            </button>
          ))}
        </div>

        <div className="flex gap-3 pt-1">
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={project.autoStraighten}
              onChange={(e) =>
                setProject((p) => ({ ...p, autoStraighten: e.target.checked }))
              }
            />
            Auto-Straighten
          </label>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={project.snapToGrid}
              onChange={(e) =>
                setProject((p) => ({ ...p, snapToGrid: e.target.checked }))
              }
            />
            Snap Grid
          </label>
        </div>
      </div>

      {/* 3. BACKGROUND PLAN PICTURE LAYER */}
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Background Plan Photo
          </span>
          {project.referenceImage && (
            <button
              type="button"
              onClick={() =>
                setProject((p) =>
                  p.referenceImage
                    ? {
                        ...p,
                        referenceImage: {
                          ...p.referenceImage,
                          visible: !p.referenceImage.visible,
                        },
                      }
                    : p
                )
              }
              className="text-slate-300 hover:text-white"
            >
              {project.referenceImage.visible ? (
                <Eye className="w-4 h-4 text-emerald-400" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-500" />
              )}
            </button>
          )}
        </div>

        <label className="block w-full text-center py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-medium cursor-pointer transition">
          {project.referenceImage ? 'Replace Plan Image' : '+ Upload Plan Picture'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImage(file);
            }}
          />
        </label>

        {project.referenceImage && (
          <div className="space-y-2 pt-1">
            <div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Transparency</span>
                <span>{Math.round(project.referenceImage.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={project.referenceImage.opacity}
                onChange={(e) =>
                  setProject((p) =>
                    p.referenceImage
                      ? {
                          ...p,
                          referenceImage: {
                            ...p.referenceImage,
                            opacity: Number(e.target.value),
                          },
                        }
                      : p
                  )
                }
                className="w-full accent-emerald-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Image Scale</span>
                <span>
                  {project.referenceImage.scale.toFixed(2)}x (
                  {(18 * project.referenceImage.scale).toFixed(1)}m wide)
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={6.0}
                step={0.05}
                value={project.referenceImage.scale}
                onChange={(e) =>
                  setProject((p) =>
                    p.referenceImage
                      ? {
                          ...p,
                          referenceImage: {
                            ...p.referenceImage,
                            scale: Number(e.target.value),
                          },
                        }
                      : p
                  )
                }
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-400">Offset X (m)</span>
                <input
                  type="number"
                  step={0.25}
                  value={project.referenceImage.x}
                  onChange={(e) =>
                    setProject((p) =>
                      p.referenceImage
                        ? {
                            ...p,
                            referenceImage: {
                              ...p.referenceImage,
                              x: Number(e.target.value),
                            },
                          }
                        : p
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400">Offset Y (m)</span>
                <input
                  type="number"
                  step={0.25}
                  value={project.referenceImage.y}
                  onChange={(e) =>
                    setProject((p) =>
                      p.referenceImage
                        ? {
                            ...p,
                            referenceImage: {
                              ...p.referenceImage,
                              y: Number(e.target.value),
                            },
                          }
                        : p
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Rotate Photo</span>
                <span>{project.referenceImage.rotationDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={project.referenceImage.rotationDeg}
                onChange={(e) =>
                  setProject((p) =>
                    p.referenceImage
                      ? {
                          ...p,
                          referenceImage: {
                            ...p.referenceImage,
                            rotationDeg: Number(e.target.value),
                          },
                        }
                      : p
                  )
                }
                className="w-full accent-emerald-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. FLOORS & ROOF LAYERS */}
      <div className="p-4 space-y-3 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-amber-400" /> Floors & Roof Sub-Layers
          </span>
          <button
            type="button"
            onClick={addFloorLayer}
            className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30"
          >
            <Plus className="w-3 h-3" /> Add Floor
          </button>
        </div>

        <div className="space-y-2">
          {project.layers
            .filter((l) => l.kind === 'floor')
            .map((floor) => {
              const isFloorActive = floor.id === project.activeLayerId;
              const childRoofs = project.layers.filter(
                (r) => r.kind === 'roof' && r.parentLayerId === floor.id
              );

              return (
                <div key={floor.id} className="space-y-1.5">
                  {/* Parent Floor Card */}
                  <div
                    onClick={() => setProject((p) => ({ ...p, activeLayerId: floor.id }))}
                    className={`p-2.5 rounded-xl border cursor-pointer transition ${
                      isFloorActive
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-100 truncate">{floor.name}</p>
                        <p className="text-[10px] text-slate-400">
                          Floor • Elev: {floor.elevationMeters}m
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addRoofSubLayer(floor);
                          }}
                          className="flex items-center gap-0.5 px-1.5 py-1 rounded bg-pink-500/15 hover:bg-pink-500/25 text-pink-300 border border-pink-500/30 text-[10px] font-medium"
                          title={`Add stacked roof sub-layer to ${floor.name}`}
                        >
                          <Plus className="w-2.5 h-2.5" /> Roof
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProject((p) => ({
                              ...p,
                              layers: p.layers.map((l) =>
                                l.id === floor.id ? { ...l, visible: !l.visible } : l
                              ),
                            }));
                          }}
                          className="p-1.5 rounded hover:bg-slate-800"
                          title="Toggle visibility"
                        >
                          {floor.visible ? (
                            <Eye className="w-4 h-4 text-sky-400" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-slate-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteLayer(floor);
                          }}
                          className="p-1.5 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300"
                          title={`Delete ${floor.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      className="mt-2 flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[10px] text-slate-400 w-14">Opacity</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={floor.opacity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setProject((p) => ({
                            ...p,
                            layers: p.layers.map((l) =>
                              l.id === floor.id ? { ...l, opacity: val } : l
                            ),
                          }));
                        }}
                        className="flex-1 accent-amber-400 h-1"
                      />
                      <span className="text-[10px] text-slate-300 w-8 text-right">
                        {Math.round(floor.opacity * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Nested Stacked Roof Sub-Layers under this Floor */}
                  {childRoofs.map((roof, rIdx) => {
                    const isRoofActive = roof.id === project.activeLayerId;
                    const stackOrder = roof.roofOrder ?? rIdx + 1;
                    const stackLabel =
                      stackOrder === 1
                        ? `On ${floor.name} roof level`
                        : `Stacked on top of Roof ${stackOrder - 1}`;
                    return (
                      <div
                        key={roof.id}
                        onClick={() => setProject((p) => ({ ...p, activeLayerId: roof.id }))}
                        className={`ml-4 p-2 rounded-xl border cursor-pointer transition ${
                          isRoofActive
                            ? 'bg-pink-500/15 border-pink-400/60'
                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-pink-200 truncate">
                              ↳ {roof.name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              #{stackOrder} • {stackLabel}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setProject((p) => ({
                                  ...p,
                                  layers: p.layers.map((l) =>
                                    l.id === roof.id ? { ...l, visible: !l.visible } : l
                                  ),
                                }));
                              }}
                              className="p-1 rounded hover:bg-slate-800"
                              title="Toggle visibility"
                            >
                              {roof.visible ? (
                                <Eye className="w-3.5 h-3.5 text-sky-400" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteLayer(roof);
                              }}
                              className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300"
                              title={`Delete ${roof.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div
                          className="mt-1.5 flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[10px] text-slate-400 w-14">Opacity</span>
                          <input
                            type="range"
                            min={0.1}
                            max={1}
                            step={0.05}
                            value={roof.opacity}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setProject((p) => ({
                                ...p,
                                layers: p.layers.map((l) =>
                                  l.id === roof.id ? { ...l, opacity: val } : l
                                ),
                              }));
                            }}
                            className="flex-1 accent-pink-400 h-1"
                          />
                          <span className="text-[10px] text-slate-300 w-8 text-right">
                            {Math.round(roof.opacity * 100)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
        </div>
      </div>
      </div>
    </aside>
  );
};
