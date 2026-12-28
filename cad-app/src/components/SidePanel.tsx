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
  CadUnitSystem,
  DeviceElement,
  FloorZoneElement,
  LineElement,
  PoleElement,
  RectElement,
  RoofPointElement,
  VehicleElement,
} from '../types';
import { CAR_COLOR_PRESETS, VEHICLE_SPECS } from '../../../shared/carBuilder';
import {
  feetToMeters,
  formatCompactScale,
  formatLength,
  formatSignedLength,
  fromDisplayValue,
  getDisplayUnits,
  GRID_PRESETS_FEET,
  GRID_PRESETS_METERS,
  toDisplayValue,
  unitSuffix,
} from '../utils/units';
import { extractClosedLoops } from '../utils/cadGeometry';
import { estimateRoofHorizontalRun } from '../../../shared/roofGeometryBuilder';

interface SidePanelProps {
  project: BlueprintProject;
  setProject: React.Dispatch<React.SetStateAction<BlueprintProject>>;
  selectedIds: string[];
  onDeleteSelected: () => void;
  onMoveSelectedToLayer: (layerId: string) => void;
  onCopySelectedToLayer: (layerId: string) => void;
  onUploadImage: (file: File) => void;
  drawingStairCutForId?: string | null;
  onToggleDrawStairCut?: (stairId: string | null) => void;
  drawingStairTopSlabForId?: string | null;
  onToggleDrawStairTopSlab?: (stairId: string | null) => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  project,
  setProject,
  selectedIds,
  onDeleteSelected,
  onMoveSelectedToLayer,
  onCopySelectedToLayer,
  onUploadImage,
  drawingStairCutForId,
  onToggleDrawStairCut,
  drawingStairTopSlabForId,
  onToggleDrawStairTopSlab,
}) => {
  const unit = getDisplayUnits(project);
  const uSuffix = unitSuffix(unit);
  const coordStep = unit === 'feet' ? 0.5 : 0.25;
  const singleId = selectedIds.length === 1 ? selectedIds[0] : null;
  const selectedLine = singleId ? project.lines.find((l) => l.id === singleId) : undefined;
  const selectedRect = singleId ? project.rects.find((r) => r.id === singleId) : undefined;
  const selectedPole = singleId ? (project.poles || []).find((p) => p.id === singleId) : undefined;
  const selectedCar = singleId ? (project.cars || []).find((c) => c.id === singleId) : undefined;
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

  const updateCar = (id: string, patch: Partial<VehicleElement>) => {
    setProject((p) => ({
      ...p,
      cars: (p.cars || []).map((car) => (car.id === id ? { ...car, ...patch } : car)),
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
        cars: (p.cars || []).filter((car) => !targetLayerIds.has(car.layerId)),
        roofPoints: (p.roofPoints || []).filter((rp) => !targetLayerIds.has(rp.layerId)),
        floorZones: (p.floorZones || []).filter((fz) => !targetLayerIds.has(fz.layerId)),
        devices: p.devices.filter((d) => !targetLayerIds.has(d.layerId)),
      };
    });
  };

  return (
    <aside className="w-full md:w-[335px] h-full bg-[#111520] md:border-l border-slate-800 flex flex-col overflow-hidden text-xs">
      {/* 1. PINNED SELECTED OBJECT EDITOR (Single or Multi-Select!) */}
      {(isMulti || (singleId && (selectedLine || selectedRect || selectedPole || selectedCar || selectedRoofPoint || selectedFloorZone || selectedDevice))) && (
        <div className="p-4 border-b border-amber-500/30 bg-[#181c2b] space-y-3 shrink-0 max-h-[46vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wider text-amber-300">
              {isMulti
                ? `Selected: ${selectedIds.length} items`
                : `Edit ${selectedLine?.kind || selectedRect?.kind || (selectedPole ? 'pole' : selectedCar ? '2015 Honda Grace' : selectedRoofPoint ? 'roof point' : selectedFloorZone ? 'split floor %' : selectedDevice?.kind)}`}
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
              {(() => {
                const idSet = new Set(selectedIds);
                const selWallCount = project.lines.filter((l) => idSet.has(l.id) && l.kind === 'wall').length;
                const selPoleCount = (project.poles || []).filter((p) => idSet.has(p.id)).length;
                if (selWallCount === 0 && selPoleCount === 0) return null;
                return (
                  <div className="p-2 rounded-lg bg-teal-500/10 border border-teal-400/30 space-y-1.5">
                    <div className="text-[11px] font-semibold text-teal-300">
                      Roof Gap Fill ({selWallCount} walls, {selPoleCount} poles)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setProject((p) => ({
                            ...p,
                            lines: p.lines.map((l) =>
                              idSet.has(l.id) && l.kind === 'wall'
                                ? { ...l, wallHeightMode: 'to_roof' }
                                : l
                            ),
                            poles: (p.poles || []).map((pole) =>
                              idSet.has(pole.id) ? { ...pole, poleHeightMode: 'to_roof' } : pole
                            ),
                          }))
                        }
                        className="py-1.5 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-[11px]"
                      >
                        Fill All to Roof
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProject((p) => ({
                            ...p,
                            lines: p.lines.map((l) =>
                              idSet.has(l.id) && l.kind === 'wall'
                                ? { ...l, wallHeightMode: 'default' }
                                : l
                            ),
                            poles: (p.poles || []).map((pole) =>
                              idSet.has(pole.id) ? { ...pole, poleHeightMode: 'default' } : pole
                            ),
                          }))
                        }
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px]"
                      >
                        Reset Default
                      </button>
                    </div>
                  </div>
                );
              })()}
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
                    <option value="roller_door">Roller Door</option>
                    <option value="window">Window</option>
                    <option value="wall_opening">Wall Opening</option>
                    <option value="glass">Glass Wall</option>
                    <option value="balcony">Balcony Edge</option>
                    <option value="fence">Fence</option>
                    <option value="sliding_gate">Sliding Gate</option>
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
                    [`X1 (${uSuffix})`, 'x1'],
                    [`Y1 (${uSuffix})`, 'y1'],
                    [`X2 (${uSuffix})`, 'x2'],
                    [`Y2 (${uSuffix})`, 'y2'],
                  ] as const
                ).map(([lbl, key]) => (
                  <div key={key}>
                    <span className="text-[10px] text-slate-400 block">{lbl}</span>
                    <input
                      type="number"
                      step={coordStep}
                      value={toDisplayValue(selectedLine[key], unit, 2)}
                      onChange={(e) =>
                        updateLine(selectedLine.id, {
                          [key]: fromDisplayValue(Number(e.target.value), unit),
                        })
                      }
                      className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-300 font-mono">
                Length:{' '}
                {formatLength(
                  Math.hypot(selectedLine.x2 - selectedLine.x1, selectedLine.y2 - selectedLine.y1),
                  unit,
                  2
                )}
              </p>

              {selectedLine.kind === 'wall' && (() => {
                const wMode = selectedLine.wallHeightMode ?? 'default';
                const wMeters = selectedLine.wallHeightMeters ?? 1.2192;
                return (
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-200">Wall Height</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateLine(selectedLine.id, {
                              wallHeightMode: 'default',
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                            wMode === 'default'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          Default ({formatLength(2.85, unit, 2)})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLine(selectedLine.id, {
                              wallHeightMode: 'custom',
                              wallHeightMeters: selectedLine.wallHeightMeters ?? 1.2192,
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                            wMode === 'custom'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          Custom
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLine(selectedLine.id, {
                              wallHeightMode: 'to_roof',
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                            wMode === 'to_roof'
                              ? 'bg-teal-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          Fill to Roof
                        </button>
                      </div>
                    </div>
                    {wMode === 'to_roof' && (
                      <p className="text-[10px] text-teal-300">
                        Extends wall upward until it touches the roof slope above (no gap).
                      </p>
                    )}
                    {wMode === 'custom' && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">
                          Height ({uSuffix}):
                        </span>
                        <input
                          type="number"
                          step={coordStep}
                          min={0.5}
                          value={toDisplayValue(wMeters, unit, 2)}
                          onChange={(e) => {
                            const nextM = Math.max(
                              0.15,
                              fromDisplayValue(Number(e.target.value) || 0.5, unit)
                            );
                            updateLine(selectedLine.id, {
                              wallHeightMode: 'custom',
                              wallHeightMeters: Number(nextM.toFixed(4)),
                            });
                          }}
                          className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {selectedLine.kind === 'wall_opening' && (() => {
                const bMode = selectedLine.openingBottomMode ?? 'custom';
                const tMode = selectedLine.openingTopMode ?? 'custom';
                const bMeters = bMode === 'floor' ? 0 : (selectedLine.openingBottomMeters ?? 0.9144);
                const tMeters = selectedLine.openingTopMeters ?? 2.1336;
                return (
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-orange-500/35 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-orange-300">
                        Wall Opening Limits (No Glass)
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {bMode === 'floor' ? 'Bottom' : formatLength(bMeters, unit, 1)} →{' '}
                        {tMode === 'wall_top' ? 'Wall Top' : formatLength(tMeters, unit, 1)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">Lower Limit</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(selectedLine.id, {
                                openingBottomMode: 'floor',
                                openingBottomMeters: 0,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                              bMode === 'floor'
                                ? 'bg-orange-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Bottom (0)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(selectedLine.id, {
                                openingBottomMode: 'custom',
                                openingBottomMeters:
                                  (selectedLine.openingBottomMeters ?? 0) > 0.04
                                    ? selectedLine.openingBottomMeters
                                    : 0.9144,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                              bMode === 'custom'
                                ? 'bg-orange-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Custom Height
                          </button>
                        </div>
                      </div>
                      {bMode === 'custom' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">
                            Bottom Height ({uSuffix}):
                          </span>
                          <input
                            type="number"
                            step={coordStep}
                            min={0}
                            value={toDisplayValue(bMeters, unit, 2)}
                            onChange={(e) => {
                              const nextM = Math.max(
                                0,
                                fromDisplayValue(Number(e.target.value) || 0, unit)
                              );
                              updateLine(selectedLine.id, {
                                openingBottomMode: 'custom',
                                openingBottomMeters: Number(nextM.toFixed(4)),
                              });
                            }}
                            className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">Higher Limit</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(selectedLine.id, {
                                openingTopMode: 'custom',
                                openingTopMeters:
                                  selectedLine.openingTopMeters ?? 2.1336,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                              tMode === 'custom'
                                ? 'bg-orange-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Custom Height
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(selectedLine.id, {
                                openingTopMode: 'wall_top',
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                              tMode === 'wall_top'
                                ? 'bg-orange-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            Upper Limit of Wall
                          </button>
                        </div>
                      </div>
                      {tMode === 'custom' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">
                            Top Height ({uSuffix}):
                          </span>
                          <input
                            type="number"
                            step={coordStep}
                            min={0.1}
                            value={toDisplayValue(tMeters, unit, 2)}
                            onChange={(e) => {
                              const nextM = Math.max(
                                0.1,
                                fromDisplayValue(Number(e.target.value) || 0.5, unit)
                              );
                              updateLine(selectedLine.id, {
                                openingTopMode: 'custom',
                                openingTopMeters: Number(nextM.toFixed(4)),
                              });
                            }}
                            className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {selectedLine.kind === 'window' && (
                <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-400/30 space-y-1.5">
                  <div className="text-[11px] font-semibold text-sky-300">Window Height</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLine(selectedLine.id, { windowStyle: 'half' })}
                      className={`py-1.5 rounded text-[11px] font-semibold transition ${
                        (selectedLine.windowStyle ?? 'half') === 'half'
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Half (Normal)
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLine(selectedLine.id, { windowStyle: 'full' })}
                      className={`py-1.5 rounded text-[11px] font-semibold transition ${
                        selectedLine.windowStyle === 'full'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Full (To Floor)
                    </button>
                  </div>
                </div>
              )}

              {selectedLine.kind === 'roller_door' && (
                <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-400/30 space-y-2">
                  <div className="text-[11px] font-semibold text-blue-300">Roller Shutter Position</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['closed', 'half', 'open'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateLine(selectedLine.id, { rollerState: st })}
                        className={`py-1.5 rounded text-[11px] font-semibold transition ${
                          (selectedLine.rollerState ?? 'half') === st
                            ? 'bg-blue-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        {st === 'closed' ? 'Closed' : st === 'open' ? 'Open' : 'Half'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateLine(selectedLine.id, {
                        swingDir: (selectedLine.swingDir ?? 1) === 1 ? -1 : 1,
                      })
                    }
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
                  >
                    <FlipVertical className="w-3.5 h-3.5 text-blue-300" />
                    Flip Shutter Drum Side
                  </button>
                </div>
              )}

              {selectedLine.kind === 'sliding_gate' && (
                <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-400/30 space-y-2">
                  <div className="text-[11px] font-semibold text-emerald-300">Gate &amp; Both Side Poles</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLine(selectedLine.id, { gateStyle: 'sliding' })}
                      className={`py-1.5 rounded text-[11px] font-semibold transition ${
                        (selectedLine.gateStyle ?? 'sliding') === 'sliding'
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Sliding Gate
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLine(selectedLine.id, { gateStyle: 'swing' })}
                      className={`py-1.5 rounded text-[11px] font-semibold transition ${
                        selectedLine.gateStyle === 'swing'
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Swing Gate
                    </button>
                  </div>

                  <div>
                    <div className="text-[10px] text-amber-200 mb-1">Side Poles Shape &amp; Size</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateLine(selectedLine.id, { gatePoleShape: 'square' })}
                        className={`py-1 rounded text-[11px] font-semibold ${
                          (selectedLine.gatePoleShape ?? 'square') === 'square'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        Square
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLine(selectedLine.id, { gatePoleShape: 'round' })}
                        className={`py-1 rounded text-[11px] font-semibold ${
                          selectedLine.gatePoleShape === 'round'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        Round
                      </button>
                      <input
                        type="number"
                        step={coordStep}
                        min={0.16}
                        max={0.65}
                        value={toDisplayValue(selectedLine.gatePoleSize ?? 0.28, unit, 2)}
                        onChange={(e) => {
                          const nextM = Math.max(
                            0.16,
                            Math.min(0.65, fromDisplayValue(Number(e.target.value) || 0.28, unit))
                          );
                          updateLine(selectedLine.id, { gatePoleSize: Number(nextM.toFixed(4)) });
                        }}
                        className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                        title={`Pole width (${unitSuffix(unit)})`}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-slate-300 mb-1">Gate Open Position</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['closed', 'half', 'open'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateLine(selectedLine.id, { gateOpenState: st })}
                          className={`py-1 rounded text-[11px] font-semibold ${
                            (selectedLine.gateOpenState ?? 'half') === st
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                          }`}
                        >
                          {st === 'closed' ? 'Closed' : st === 'open' ? 'Open' : 'Half'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    {(selectedLine.gateStyle ?? 'sliding') === 'sliding' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateLine(selectedLine.id, {
                            hingeSide: selectedLine.hingeSide === 'end' ? 'start' : 'end',
                          })
                        }
                        className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px]"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-emerald-300" />
                        Slide: {selectedLine.hingeSide === 'end' ? 'End' : 'Start'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateLine(selectedLine.id, {
                          swingDir: (selectedLine.swingDir ?? 1) === 1 ? -1 : 1,
                        })
                      }
                      className={`flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] ${
                        selectedLine.gateStyle === 'swing' ? 'col-span-2' : ''
                      }`}
                    >
                      <FlipVertical className="w-3 h-3 text-sky-300" />
                      Flip Track / Open Side
                    </button>
                  </div>
                </div>
              )}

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
                    [`X (${uSuffix})`, 'x'],
                    [`Y (${uSuffix})`, 'y'],
                    [`W (${uSuffix})`, 'w'],
                    [`H (${uSuffix})`, 'h'],
                  ] as const
                ).map(([lbl, key]) => (
                  <div key={key}>
                    <span className="text-[10px] text-slate-400 block">{lbl}</span>
                    <input
                      type="number"
                      step={coordStep}
                      value={toDisplayValue(selectedRect[key], unit, 2)}
                      onChange={(e) =>
                        updateRect(selectedRect.id, {
                          [key]: fromDisplayValue(Number(e.target.value), unit),
                        })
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

                  <label className="flex items-center gap-2 text-slate-300 pt-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedRect.cutOpeningAbove ?? true}
                      onChange={(e) => {
                        if (!e.target.checked && drawingStairCutForId === selectedRect.id) {
                          onToggleDrawStairCut?.(null);
                        }
                        updateRect(selectedRect.id, { cutOpeningAbove: e.target.checked });
                      }}
                    />
                    Cut stairwell opening &amp; glass railing
                  </label>

                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-rose-300">
                        Opening &amp; Balcony Cut Area
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onToggleDrawStairCut?.(null);
                            updateRect(selectedRect.id, { cutRect: undefined });
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                            !selectedRect.cutRect
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          Full Stair
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const sr = selectedRect;
                            const nextCut = sr.cutRect ?? {
                              x: sr.x,
                              y: sr.y,
                              w: sr.w,
                              h: Number((sr.h * 0.7).toFixed(3)),
                            };
                            updateRect(sr.id, {
                              cutOpeningAbove: true,
                              cutRect: nextCut,
                            });
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                            selectedRect.cutRect
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          Custom Cut
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        updateRect(selectedRect.id, { cutOpeningAbove: true });
                        onToggleDrawStairCut?.(
                          drawingStairCutForId === selectedRect.id ? null : selectedRect.id
                        );
                      }}
                      className={`w-full py-1.5 px-2 rounded-md text-[11px] font-semibold border transition ${
                        drawingStairCutForId === selectedRect.id
                          ? 'bg-rose-500 text-white border-rose-300 animate-pulse'
                          : 'bg-slate-900 hover:bg-slate-800 text-rose-200 border-rose-500/40'
                      }`}
                    >
                      {drawingStairCutForId === selectedRect.id
                        ? 'Drawing Cut Area... (Click/Drag on Grid)'
                        : 'Mark Cut Area Manually on Grid'}
                    </button>

                    {selectedRect.cutRect && (
                      <>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              [`Cut X (${uSuffix})`, 'x'],
                              [`Cut Y (${uSuffix})`, 'y'],
                              [`Cut W (${uSuffix})`, 'w'],
                              [`Cut H (${uSuffix})`, 'h'],
                            ] as const
                          ).map(([lbl, key]) => (
                            <div key={key}>
                              <span className="text-[9px] text-slate-400 block">{lbl}</span>
                              <input
                                type="number"
                                step={coordStep}
                                value={toDisplayValue(selectedRect.cutRect![key], unit, 2)}
                                onChange={(e) => {
                                  const nextVal = fromDisplayValue(Number(e.target.value), unit);
                                  updateRect(selectedRect.id, {
                                    cutOpeningAbove: true,
                                    cutRect: {
                                      ...selectedRect.cutRect!,
                                      [key]:
                                        key === 'w' || key === 'h'
                                          ? Math.max(0.15, nextVal)
                                          : nextVal,
                                    },
                                  });
                                }}
                                className="w-full px-1 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[10.5px]"
                              />
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Floor cutout &amp; 3D glass railing follow ONLY this marked Cut Area (drag the rose corner dots on the grid to resize).
                        </p>
                      </>
                    )}
                  </div>

                  {/* Optional Concrete Slab over Staircase Balcony Top */}
                  <div className="border-t border-slate-800/80 pt-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-sky-300">
                        Balcony Top Slab (Over Stair)
                      </span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedRect.topSlab?.enabled)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            if (!checked) onToggleDrawStairTopSlab?.(null);
                            updateRect(selectedRect.id, {
                              topSlab: {
                                enabled: checked,
                                heightMeters: selectedRect.topSlab?.heightMeters ?? 2.85,
                                ...(selectedRect.topSlab?.rect ? { rect: selectedRect.topSlab.rect } : {}),
                              },
                            });
                          }}
                          className="accent-sky-400"
                        />
                        <span>{selectedRect.topSlab?.enabled ? 'Added' : 'Add Slab'}</span>
                      </label>
                    </div>

                    {selectedRect.topSlab?.enabled && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] text-slate-400">Slab Height:</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateRect(selectedRect.id, {
                                  topSlab: {
                                    ...selectedRect.topSlab!,
                                    enabled: true,
                                    heightMeters: 0.95,
                                  },
                                })
                              }
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                Math.abs((selectedRect.topSlab.heightMeters ?? 2.85) - 0.95) < 0.05
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Railing Top ({formatLength(0.95, unit, 2)})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateRect(selectedRect.id, {
                                  topSlab: {
                                    ...selectedRect.topSlab!,
                                    enabled: true,
                                    heightMeters: 2.85,
                                  },
                                })
                              }
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                Math.abs((selectedRect.topSlab.heightMeters ?? 2.85) - 2.85) < 0.05
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Ceiling Top ({formatLength(2.85, unit, 2)})
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">
                            Custom Height ({uSuffix}):
                          </span>
                          <input
                            type="number"
                            step={coordStep}
                            min={0.5}
                            value={toDisplayValue(selectedRect.topSlab.heightMeters ?? 2.85, unit, 2)}
                            onChange={(e) => {
                              const nextM = Math.max(
                                0.15,
                                fromDisplayValue(Number(e.target.value) || 0.95, unit)
                              );
                              updateRect(selectedRect.id, {
                                topSlab: {
                                  ...selectedRect.topSlab!,
                                  enabled: true,
                                  heightMeters: Number(nextM.toFixed(4)),
                                },
                              });
                            }}
                            className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[10px] text-slate-400">Slab Area:</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onToggleDrawStairTopSlab?.(null);
                                updateRect(selectedRect.id, {
                                  topSlab: {
                                    enabled: true,
                                    heightMeters: selectedRect.topSlab?.heightMeters ?? 2.85,
                                  },
                                });
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                !selectedRect.topSlab.rect
                                  ? 'bg-sky-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Match Cut Area
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const sr = selectedRect;
                                const baseRect = sr.cutRect ?? {
                                  x: sr.x,
                                  y: sr.y,
                                  w: sr.w,
                                  h: sr.h,
                                };
                                updateRect(sr.id, {
                                  topSlab: {
                                    enabled: true,
                                    heightMeters: sr.topSlab?.heightMeters ?? 2.85,
                                    rect: sr.topSlab?.rect ?? { ...baseRect },
                                  },
                                });
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                selectedRect.topSlab.rect
                                  ? 'bg-sky-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              Custom Box
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onToggleDrawStairTopSlab?.(
                              drawingStairTopSlabForId === selectedRect.id ? null : selectedRect.id
                            )
                          }
                          className={`w-full py-1.5 px-2 rounded-md text-[11px] font-semibold border transition ${
                            drawingStairTopSlabForId === selectedRect.id
                              ? 'bg-sky-500 text-slate-950 border-sky-300 animate-pulse'
                              : 'bg-slate-900 hover:bg-slate-800 text-sky-200 border-sky-500/40'
                          }`}
                        >
                          {drawingStairTopSlabForId === selectedRect.id
                            ? 'Drawing Top Slab... (Click/Drag on Grid)'
                            : 'Mark Slab Area Manually on Grid'}
                        </button>

                        {selectedRect.topSlab.rect && (
                          <>
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  [`Slab X (${uSuffix})`, 'x'],
                                  [`Slab Y (${uSuffix})`, 'y'],
                                  [`Slab W (${uSuffix})`, 'w'],
                                  [`Slab H (${uSuffix})`, 'h'],
                                ] as const
                              ).map(([lbl, key]) => (
                                <div key={key}>
                                  <span className="text-[9px] text-slate-400 block">{lbl}</span>
                                  <input
                                    type="number"
                                    step={coordStep}
                                    value={toDisplayValue(selectedRect.topSlab!.rect![key], unit, 2)}
                                    onChange={(e) => {
                                      const nextVal = fromDisplayValue(Number(e.target.value), unit);
                                      updateRect(selectedRect.id, {
                                        topSlab: {
                                          ...selectedRect.topSlab!,
                                          enabled: true,
                                          rect: {
                                            ...selectedRect.topSlab!.rect!,
                                            [key]:
                                              key === 'w' || key === 'h'
                                                ? Math.max(0.15, nextVal)
                                                : nextVal,
                                          },
                                        },
                                      });
                                    }}
                                    className="w-full px-1 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[10.5px]"
                                  />
                                </div>
                              ))}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              Drag the sky-blue corner dots on the grid to resize, or click Match Cut Area.
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedRect.kind === 'roof_slope' && (
                <div className="space-y-2">
                  <label className="text-[11px] text-slate-400 block">
                    Roof Peak Height ({uSuffix}): {formatLength(selectedRect.peakHeight ?? 2.2, unit, 1)}
                  </label>
                  <input
                    type="range"
                    min={unit === 'feet' ? 1.5 : 0.5}
                    max={unit === 'feet' ? 15 : 4.5}
                    step={unit === 'feet' ? 0.5 : 0.1}
                    value={toDisplayValue(selectedRect.peakHeight ?? 2.2, unit, 1)}
                    onChange={(e) =>
                      updateRect(selectedRect.id, {
                        peakHeight: fromDisplayValue(Number(e.target.value), unit),
                      })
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
                  <span className="text-[10px] text-slate-400 block">Size ({uSuffix})</span>
                  <input
                    type="number"
                    step={unit === 'feet' ? 0.1 : 0.05}
                    min={unit === 'feet' ? 0.25 : 0.1}
                    max={unit === 'feet' ? 6 : 2}
                    value={toDisplayValue(selectedPole.size, unit, 2)}
                    onChange={(e) =>
                      updatePole(selectedPole.id, {
                        size: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">X ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedPole.x, unit, 2)}
                    onChange={(e) =>
                      updatePole(selectedPole.id, {
                        x: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Y ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedPole.y, unit, 2)}
                    onChange={(e) =>
                      updatePole(selectedPole.id, {
                        y: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 mb-1">Pole Height</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePole(selectedPole.id, { poleHeightMode: 'default' })}
                    className={`py-1.5 rounded text-[10.5px] font-semibold transition ${
                      (selectedPole.poleHeightMode ?? 'default') === 'default'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    Default
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePole(selectedPole.id, {
                        poleHeightMode: 'custom',
                        poleHeightMeters: selectedPole.poleHeightMeters ?? 1.524,
                      })
                    }
                    className={`py-1.5 rounded text-[10.5px] font-semibold transition ${
                      selectedPole.poleHeightMode === 'custom'
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    Custom
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePole(selectedPole.id, { poleHeightMode: 'to_roof' })}
                    className={`py-1.5 rounded text-[10.5px] font-semibold transition ${
                      selectedPole.poleHeightMode === 'to_roof'
                        ? 'bg-teal-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    Fill to Roof
                  </button>
                </div>
                {selectedPole.poleHeightMode === 'custom' && (
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">
                      Height ({uSuffix}):
                    </span>
                    <input
                      type="number"
                      step={coordStep}
                      min={0.5}
                      value={toDisplayValue(selectedPole.poleHeightMeters ?? 1.524, unit, 2)}
                      onChange={(e) => {
                        const nextM = Math.max(
                          0.15,
                          fromDisplayValue(Number(e.target.value) || 0.5, unit)
                        );
                        updatePole(selectedPole.id, {
                          poleHeightMode: 'custom',
                          poleHeightMeters: Number(nextM.toFixed(4)),
                        });
                      }}
                      className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                    />
                  </div>
                )}
                {selectedPole.poleHeightMode === 'to_roof' && (
                  <p className="text-[10px] text-teal-300 mt-1">
                    Extends pole up until it reaches the roof underside above.
                  </p>
                )}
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

          {/* CAR / VEHICLE EDITOR */}
          {selectedCar && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Car Model</span>
                  <select
                    value={selectedCar.model}
                    onChange={(e) =>
                      updateCar(selectedCar.id, {
                        model: e.target.value as VehicleElement['model'],
                      })
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="honda_grace_2015">2015 Honda Grace</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Floor Layer</span>
                  <select
                    value={selectedCar.layerId}
                    onChange={(e) => updateCar(selectedCar.id, { layerId: e.target.value })}
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {project.layers
                      .filter((l) => l.kind === 'floor')
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="px-2 py-1.5 rounded bg-slate-900/70 border border-slate-700/80 flex items-center justify-between text-[10.5px] text-slate-300">
                <span>Real Size:</span>
                <span className="font-mono text-sky-300">
                  {formatLength(VEHICLE_SPECS[selectedCar.model]?.lengthM ?? 4.44, unit, 2)} ×{' '}
                  {formatLength(VEHICLE_SPECS[selectedCar.model]?.widthM ?? 1.695, unit, 2)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                  <span>Heading / Rotation</span>
                  <span className="font-mono text-sky-300">{Math.round(selectedCar.rotationDeg || 0)}°</span>
                </div>
                <div className="grid grid-cols-4 gap-1 mb-1.5">
                  {[
                    { deg: 0, lbl: '0° →' },
                    { deg: 90, lbl: '90° ↓' },
                    { deg: 180, lbl: '180° ←' },
                    { deg: 270, lbl: '270° ↑' },
                  ].map((d) => (
                    <button
                      key={d.deg}
                      type="button"
                      onClick={() => updateCar(selectedCar.id, { rotationDeg: d.deg })}
                      className={`py-1 rounded text-[10px] font-semibold transition ${
                        Math.round(selectedCar.rotationDeg || 0) === d.deg
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {d.lbl}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={355}
                    step={5}
                    value={((selectedCar.rotationDeg || 0) % 360 + 360) % 360}
                    onChange={(e) =>
                      updateCar(selectedCar.id, { rotationDeg: Number(e.target.value) })
                    }
                    className="flex-1 accent-sky-400 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    max={359}
                    step={5}
                    value={Math.round(((selectedCar.rotationDeg || 0) % 360 + 360) % 360)}
                    onChange={(e) =>
                      updateCar(selectedCar.id, {
                        rotationDeg: ((Number(e.target.value) || 0) % 360 + 360) % 360,
                      })
                    }
                    className="w-14 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px] text-center"
                  />
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Paint Color</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CAR_COLOR_PRESETS.map((preset) => {
                    const active =
                      (selectedCar.color || VEHICLE_SPECS.honda_grace_2015.defaultColor).toLowerCase() ===
                      preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        title={preset.name}
                        onClick={() => updateCar(selectedCar.id, { color: preset.hex })}
                        className={`w-5 h-5 rounded-full border-2 transition ${
                          active ? 'border-sky-400 scale-110' : 'border-slate-600'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    );
                  })}
                  <input
                    type="color"
                    value={selectedCar.color || VEHICLE_SPECS.honda_grace_2015.defaultColor}
                    onChange={(e) => updateCar(selectedCar.id, { color: e.target.value })}
                    title="Custom car paint color"
                    className="w-6 h-5 rounded bg-transparent border border-slate-700 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 block">Center X ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedCar.x, unit, 2)}
                    onChange={(e) =>
                      updateCar(selectedCar.id, {
                        x: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Center Y ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedCar.y, unit, 2)}
                    onChange={(e) =>
                      updateCar(selectedCar.id, {
                        y: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">Label (optional)</label>
                <input
                  type="text"
                  value={selectedCar.label ?? ''}
                  placeholder="2015 Honda Grace"
                  onChange={(e) => updateCar(selectedCar.id, { label: e.target.value })}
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
                  <span className="text-[10px] text-slate-400 block">X ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedRoofPoint.x, unit, 2)}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, {
                        x: fromDisplayValue(Number(e.target.value), unit),
                      })
                    }
                    className="w-full px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono text-[11px]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Y ({uSuffix})</span>
                  <input
                    type="number"
                    step={coordStep}
                    value={toDisplayValue(selectedRoofPoint.y, unit, 2)}
                    onChange={(e) =>
                      updateRoofPoint(selectedRoofPoint.id, {
                        y: fromDisplayValue(Number(e.target.value), unit),
                      })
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
                      Wall Height: {pct}% ({formatLength(wallH, unit, 2)})
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Floor shifts{' '}
                      <span className="font-semibold text-white">
                        {offset > 0.01
                          ? `${formatSignedLength(offset, unit, 2)} UP`
                          : offset < -0.01
                          ? `${formatLength(offset, unit, 2)} DOWN`
                          : `${formatLength(0, unit, 2)} (Flat)`}
                      </span>{' '}
                      so ceiling stays aligned at {formatLength(WALL_HEIGHT, unit, 2)}.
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
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Grid className="w-3.5 h-3.5 text-sky-400" /> Grid Layer
          </span>
          <div className="flex items-center gap-2">
            <span className="text-sky-300 font-mono text-[11px]">
              {formatCompactScale(project.gridSizeMeters, unit)} / cell
            </span>
            <div className="flex items-center rounded-md bg-slate-900 border border-slate-700 p-0.5 text-[10px] font-semibold">
              {(['feet', 'meters'] as const).map((targetUnit: CadUnitSystem) => (
                <button
                  key={targetUnit}
                  type="button"
                  onClick={() => {
                    if (unit === targetUnit) return;
                    const idx = (unit === 'feet' ? GRID_PRESETS_FEET : GRID_PRESETS_METERS).findIndex(
                      (v) => Math.abs((unit === 'feet' ? feetToMeters(v) : v) - project.gridSizeMeters) < 0.02
                    );
                    const targetPresets = targetUnit === 'feet' ? GRID_PRESETS_FEET : GRID_PRESETS_METERS;
                    const clampedIdx = idx >= 0 ? Math.min(idx, targetPresets.length - 1) : (targetUnit === 'feet' ? 2 : 1);
                    const nextGrid =
                      targetUnit === 'feet'
                        ? feetToMeters(GRID_PRESETS_FEET[clampedIdx])
                        : GRID_PRESETS_METERS[clampedIdx];
                    setProject((p) => ({
                      ...p,
                      displayUnits: targetUnit,
                      gridSizeMeters: nextGrid,
                    }));
                  }}
                  className={`px-1.5 py-0.5 rounded transition ${
                    unit === targetUnit
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title={`Switch modeling scale to ${targetUnit}`}
                >
                  {targetUnit === 'feet' ? 'ft' : 'm'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={`grid gap-1.5 ${unit === 'feet' ? 'grid-cols-5' : 'grid-cols-4'}`}>
          {(unit === 'feet' ? GRID_PRESETS_FEET : GRID_PRESETS_METERS).map((preset) => {
            const metersVal = unit === 'feet' ? feetToMeters(preset) : preset;
            const active = Math.abs(project.gridSizeMeters - metersVal) < 0.015;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setProject((p) => ({ ...p, gridSizeMeters: metersVal }))}
                className={`py-1.5 rounded-md font-mono text-[10.5px] ${
                  active
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {preset}
                {uSuffix}
              </button>
            );
          })}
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
                  {formatLength(18 * project.referenceImage.scale, unit, 1)} wide)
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
                <span className="text-[10px] text-slate-400">Offset X ({uSuffix})</span>
                <input
                  type="number"
                  step={coordStep}
                  value={toDisplayValue(project.referenceImage.x, unit, 2)}
                  onChange={(e) =>
                    setProject((p) =>
                      p.referenceImage
                        ? {
                            ...p,
                            referenceImage: {
                              ...p.referenceImage,
                              x: fromDisplayValue(Number(e.target.value), unit),
                            },
                          }
                        : p
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400">Offset Y ({uSuffix})</span>
                <input
                  type="number"
                  step={coordStep}
                  value={toDisplayValue(project.referenceImage.y, unit, 2)}
                  onChange={(e) =>
                    setProject((p) =>
                      p.referenceImage
                        ? {
                            ...p,
                            referenceImage: {
                              ...p.referenceImage,
                              y: fromDisplayValue(Number(e.target.value), unit),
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
                          Floor • Elev: {formatLength(floor.elevationMeters, unit, 1)}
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

                        {/* Roof Height & Pitch Angle (Auto vs Custom Angle / Low / Peak) */}
                        {(() => {
                          const rEdges = project.lines.filter(
                            (l) => l.layerId === roof.id && l.kind === 'roof_ridge'
                          );
                          const rHps = (project.roofPoints || []).filter(
                            (hp) => hp.layerId === roof.id
                          );
                          const rSlopes = project.rects.filter(
                            (r) => r.layerId === roof.id && r.kind === 'roof_slope'
                          );
                          const defLow = stackOrder === 1 ? 2.65 : stackOrder === 2 ? 3.15 : 3.55;
                          const defHigh = stackOrder === 1 ? 4.85 : stackOrder === 2 ? 4.05 : 5.65;
                          const curLow =
                            roof.roofHeightMode === 'custom'
                              ? (roof.roofLowMeters ?? defLow)
                              : defLow;
                          const curHigh =
                            roof.roofHeightMode === 'custom'
                              ? (roof.roofHighMeters ?? defHigh)
                              : defHigh;
                          const runM = estimateRoofHorizontalRun(
                            extractClosedLoops(rEdges),
                            rSlopes,
                            rHps
                          );
                          const curAngleDeg = Number(
                            (
                              (Math.atan(Math.max(0, curHigh - curLow) / Math.max(0.4, runM)) *
                                180) /
                              Math.PI
                            ).toFixed(1)
                          );

                          const applyAngleDeg = (degVal: number) => {
                            const clampedDeg = Math.max(0, Math.min(60, degVal));
                            const rise = runM * Math.tan((clampedDeg * Math.PI) / 180);
                            const nextLow =
                              roof.roofHeightMode === 'custom'
                                ? (roof.roofLowMeters ?? defLow)
                                : defLow;
                            const nextHigh = Number((nextLow + rise).toFixed(4));
                            setProject((p) => ({
                              ...p,
                              layers: p.layers.map((l) =>
                                l.id === roof.id
                                  ? {
                                      ...l,
                                      roofHeightMode: 'custom',
                                      roofLowMeters: Number(nextLow.toFixed(4)),
                                      roofHighMeters: nextHigh,
                                    }
                                  : l
                              ),
                            }));
                          };

                          return (
                            <div
                              className="mt-2 pt-1.5 border-t border-slate-800/80 space-y-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[10px] text-pink-200 font-medium">
                                  Height &amp; Angle{' '}
                                  <span className="text-amber-300 font-mono">({curAngleDeg}°)</span>
                                </span>
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setProject((p) => ({
                                        ...p,
                                        layers: p.layers.map((l) =>
                                          l.id === roof.id ? { ...l, roofHeightMode: 'auto' } : l
                                        ),
                                      }))
                                    }
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                                      (roof.roofHeightMode ?? 'auto') === 'auto'
                                        ? 'bg-pink-400 text-slate-950'
                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                                  >
                                    Auto
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProject((p) => ({
                                        ...p,
                                        layers: p.layers.map((l) =>
                                          l.id === roof.id
                                            ? {
                                                ...l,
                                                roofHeightMode: 'custom',
                                                roofLowMeters: l.roofLowMeters ?? defLow,
                                                roofHighMeters: l.roofHighMeters ?? defHigh,
                                              }
                                            : l
                                        ),
                                      }));
                                    }}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                                      roof.roofHeightMode === 'custom'
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                                  >
                                    Custom
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[9.5px] text-slate-400 w-11 shrink-0">
                                  Angle (°)
                                </span>
                                <input
                                  type="range"
                                  min={0}
                                  max={60}
                                  step={0.5}
                                  value={curAngleDeg}
                                  onChange={(e) => applyAngleDeg(Number(e.target.value))}
                                  className="flex-1 accent-amber-400 h-1"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={60}
                                  step={1}
                                  value={curAngleDeg}
                                  onChange={(e) => applyAngleDeg(Number(e.target.value) || 0)}
                                  className="w-12 px-1 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-200 font-mono text-[10px] text-center"
                                />
                              </div>

                              {roof.roofHeightMode === 'custom' && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <div>
                                    <span className="text-[9.5px] text-slate-400 block">
                                      Lowest ({uSuffix})
                                    </span>
                                    <input
                                      type="number"
                                      step={coordStep}
                                      min={0.5}
                                      value={toDisplayValue(roof.roofLowMeters ?? defLow, unit, 2)}
                                      onChange={(e) => {
                                        const nextLow = Math.max(
                                          0.15,
                                          fromDisplayValue(Number(e.target.value) || 0.5, unit)
                                        );
                                        setProject((p) => ({
                                          ...p,
                                          layers: p.layers.map((l) =>
                                            l.id === roof.id
                                              ? {
                                                  ...l,
                                                  roofHeightMode: 'custom',
                                                  roofLowMeters: Number(nextLow.toFixed(4)),
                                                  roofHighMeters: Math.max(
                                                    Number(nextLow.toFixed(4)),
                                                    l.roofHighMeters ?? defHigh
                                                  ),
                                                }
                                              : l
                                          ),
                                        }));
                                      }}
                                      className="w-full px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10.5px]"
                                    />
                                  </div>
                                  <div>
                                    <span className="text-[9.5px] text-slate-400 block">
                                      Peak ({uSuffix})
                                    </span>
                                    <input
                                      type="number"
                                      step={coordStep}
                                      min={0.5}
                                      value={toDisplayValue(roof.roofHighMeters ?? defHigh, unit, 2)}
                                      onChange={(e) => {
                                        const nextHigh = Math.max(
                                          0.15,
                                          fromDisplayValue(Number(e.target.value) || 0.5, unit)
                                        );
                                        setProject((p) => ({
                                          ...p,
                                          layers: p.layers.map((l) =>
                                            l.id === roof.id
                                              ? {
                                                  ...l,
                                                  roofHeightMode: 'custom',
                                                  roofHighMeters: Number(
                                                    Math.max(
                                                      nextHigh,
                                                      l.roofLowMeters ?? 0.15
                                                    ).toFixed(4)
                                                  ),
                                                }
                                              : l
                                          ),
                                        }));
                                      }}
                                      className="w-full px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10.5px]"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}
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
