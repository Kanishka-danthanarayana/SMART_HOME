import React, { useEffect, useRef, useState } from 'react';
import {
  MousePointer,
  PenTool,
  DoorOpen,
  AppWindow,
  PanelTop,
  Footprints,
  Fence,
  Columns,
  Triangle,
  Home,
  Lightbulb,
  Fan,
  Snowflake,
  Tv,
  Sparkles,
  Undo2,
  Download,
  Copy,
  Upload,
  Check,
  Trash2,
  Save,
  Eraser,
  ClipboardPaste,
  Hand,
  Square,
  MapPin,
  Box,
  Scissors,
  ArrowUpDown,
  SlidersHorizontal,
  X,
  FolderKanban,
  Layers,
  FileSpreadsheet,
  ScanLine,
  Blinds,
  MoveHorizontal,
  Car,
} from 'lucide-react';
import { CadCanvas } from './components/CadCanvas';
import { CadHome3DView } from './components/CadHome3DView';
import { SidePanel } from './components/SidePanel';
import { ProjectsManagerModal } from './components/ProjectsManagerModal';
import { QuotationModal } from './components/QuotationModal';
import {
  feetToMeters,
  formatLength,
  formatSignedLength,
  fromDisplayValue,
  getDisplayUnits,
  POLE_PRESETS_FEET,
  POLE_PRESETS_METERS,
  toDisplayValue,
  unitSuffix,
} from './utils/units';
import {
  CAR_COLOR_PRESETS,
  VEHICLE_SPECS,
  VehicleModelId,
} from '../../shared/carBuilder';
import {
  BlueprintProject,
  DeviceElement,
  FloorZoneElement,
  LineElement,
  PoleElement,
  RectElement,
  RoofPointElement,
  ToolType,
  VehicleElement,
} from './types';

const STORAGE_KEY = 'aura_cad_blueprint_v1';

const INITIAL_PROJECT: BlueprintProject = {
  projectName: 'Customer Home Blueprint',
  displayUnits: 'feet',
  gridSizeMeters: feetToMeters(1),
  autoStraighten: true,
  snapToGrid: true,
  layers: [
    { id: 'ground', name: 'Ground Floor', kind: 'floor', elevationMeters: 0, visible: true, opacity: 1 },
    { id: 'floor-1', name: '1st Floor', kind: 'floor', elevationMeters: 3.0, visible: true, opacity: 0.5 },
    {
      id: 'roof',
      name: 'Roof 1',
      kind: 'roof',
      parentLayerId: 'floor-1',
      roofOrder: 1,
      elevationMeters: 5.7,
      visible: true,
      opacity: 0.7,
    },
  ],
  activeLayerId: 'ground',
  referenceImage: null,
  lines: [],
  rects: [],
  devices: [],
};

export function App() {
  const [project, setProject] = useState<BlueprintProject>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: BlueprintProject = JSON.parse(saved);
        // Seamlessly migrate any legacy orphan roof layer into a roof sub-layer of the top floor
        const floors = parsed.layers.filter((l) => l.kind === 'floor');
        const topFloorId = floors[floors.length - 1]?.id || 'ground';
        let nextOrder = 1;
        parsed.layers = parsed.layers.map((l) =>
          l.kind === 'roof' && !l.parentLayerId
            ? { ...l, parentLayerId: topFloorId, roofOrder: l.roofOrder ?? nextOrder++ }
            : l
        );
        return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_PROJECT;
  });

  const [history, setHistory] = useState<BlueprintProject[]>([]);
  const [studioMode, setStudioMode] = useState<'2d' | '3d'>('2d');
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>('wall');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [defaultStairDir, setDefaultStairDir] =
    useState<NonNullable<RectElement['direction']>>('up_north');
  const [defaultStairConnection, setDefaultStairConnection] =
    useState<NonNullable<RectElement['floorConnection']>>('going_up');
  const [defaultStairLink, setDefaultStairLink] = useState<string>('');
  const [defaultStairCutAbove, setDefaultStairCutAbove] = useState(true);
  const [defaultPoleShape, setDefaultPoleShape] = useState<PoleElement['shape']>('square');
  const [defaultPoleSize, setDefaultPoleSize] = useState(0.25);
  const [defaultPoleHeightMode, setDefaultPoleHeightMode] = useState<'default' | 'custom' | 'to_roof'>('default');
  const [defaultPoleHeightMeters, setDefaultPoleHeightMeters] = useState(1.524);
  const [defaultCarModel, setDefaultCarModel] = useState<VehicleModelId>('honda_grace_2015');
  const [defaultCarRotationDeg, setDefaultCarRotationDeg] = useState(0);
  const [defaultCarColor, setDefaultCarColor] = useState<string>(VEHICLE_SPECS.honda_grace_2015.defaultColor);
  const [defaultRoofPointLevel, setDefaultRoofPointLevel] = useState(1);
  const [defaultWallHeightMode, setDefaultWallHeightMode] = useState<'default' | 'custom' | 'to_roof'>('default');
  const [defaultWallHeightMeters, setDefaultWallHeightMeters] = useState(1.2192);
  const [defaultOpeningBottomMode, setDefaultOpeningBottomMode] = useState<'floor' | 'custom'>('custom');
  const [defaultOpeningBottomMeters, setDefaultOpeningBottomMeters] = useState(0.9144);
  const [defaultOpeningTopMode, setDefaultOpeningTopMode] = useState<'wall_top' | 'custom'>('custom');
  const [defaultOpeningTopMeters, setDefaultOpeningTopMeters] = useState(2.1336);
  const [defaultWindowStyle, setDefaultWindowStyle] = useState<'half' | 'full'>('half');
  const [defaultRollerState, setDefaultRollerState] = useState<'closed' | 'half' | 'open'>('half');
  const [defaultGateStyle, setDefaultGateStyle] = useState<'sliding' | 'swing'>('sliding');
  const [defaultGatePoleShape, setDefaultGatePoleShape] = useState<'square' | 'round'>('square');
  const [defaultGatePoleSize, setDefaultGatePoleSize] = useState(0.28);
  const [defaultGateOpenState, setDefaultGateOpenState] = useState<'closed' | 'half' | 'open'>('half');
  const [drawingStairCutForId, setDrawingStairCutForId] = useState<string | null>(null);
  const [drawingStairTopSlabForId, setDrawingStairTopSlabForId] = useState<string | null>(null);
  const [pendingFloorZonePoints, setPendingFloorZonePoints] = useState<Array<{ x: number; y: number }> | null>(null);
  const [pendingFloorZonePercent, setPendingFloorZonePercent] = useState<number>(50);
  const [pendingFloorZoneLabel, setPendingFloorZoneLabel] = useState<string>('');
  const [clipboard, setClipboard] = useState<{
    lines: LineElement[];
    rects: RectElement[];
    poles: PoleElement[];
    cars: VehicleElement[];
    roofPoints: RoofPointElement[];
    floorZones: FloorZoneElement[];
    devices: DeviceElement[];
  } | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const lastSyncUpdatedAtRef = useRef<number>(0);
  const suppressNextPushRef = useRef<boolean>(false);
  const latestProjectRef = useRef<BlueprintProject>(project);
  latestProjectRef.current = project;
  const embeddedModeRef = useRef<boolean>(false);
  const hasLoadedFromParentRef = useRef<boolean>(false);
  const suppressNextDirtyRef = useRef<boolean>(false);

  const buildCompactAiBlueprint = (proj: BlueprintProject) => ({
    schema: 'aura-2d-cad-v1',
    projectName: proj.projectName,
    units: 'meters',
    displayUnits: getDisplayUnits(proj),
    coordinateSystem: {
      x: 'left-to-right',
      y: 'top-to-bottom (front-to-back)',
    },
    gridSizeMeters: proj.gridSizeMeters,
    layers: proj.layers.map((l) => ({
      id: l.id,
      name: l.name,
      kind: l.kind,
      elevationMeters: l.elevationMeters,
      ...(l.kind === 'roof'
        ? {
            parentFloorId: l.parentLayerId,
            roofOrder: l.roofOrder ?? 1,
            ...(l.roofHeightMode === 'custom'
              ? {
                  roofHeightMode: 'custom' as const,
                  roofLowMeters: l.roofLowMeters,
                  roofHighMeters: l.roofHighMeters,
                }
              : {}),
          }
        : {}),
    })),
    walls: proj.lines.filter((l) => l.kind === 'wall'),
    windows: proj.lines.filter((l) => l.kind === 'window'),
    wallOpenings: proj.lines.filter((l) => l.kind === 'wall_opening'),
    doors: proj.lines.filter((l) => l.kind === 'door'),
    rollerDoors: proj.lines.filter((l) => l.kind === 'roller_door'),
    glassWalls: proj.lines.filter((l) => l.kind === 'glass'),
    fences: proj.lines.filter((l) => l.kind === 'fence'),
    slidingGates: proj.lines.filter((l) => l.kind === 'sliding_gate'),
    balconyEdges: proj.lines.filter((l) => l.kind === 'balcony'),
    floorSlabs: proj.lines.filter((l) => l.kind === 'floor_slab'),
    floorCuts: proj.lines.filter((l) => l.kind === 'floor_cut'),
    floorZones: proj.floorZones || [],
    balconies: proj.rects.filter((r) => r.kind === 'balcony'),
    poles: proj.poles || [],
    cars: proj.cars || [],
    staircases: proj.rects.filter((r) => r.kind === 'staircase'),
    roof: {
      slopes: proj.rects.filter((r) => r.kind === 'roof_slope'),
      edgesAndRidges: proj.lines.filter((l) => l.kind === 'roof_ridge'),
      heightPoints: proj.roofPoints || [],
    },
    smartDevices: proj.devices,
  });

  useEffect(() => {
    if (window.parent !== window) {
      if (!hasLoadedFromParentRef.current) return;
      if (suppressNextPushRef.current) {
        suppressNextPushRef.current = false;
        return;
      }
      const timer = window.setTimeout(() => {
        window.parent.postMessage(
          {
            type: 'aura-cad-autosave',
            project,
            aiBlueprint: buildCompactAiBlueprint(project),
          },
          '*'
        );
      }, 650);
      return () => window.clearTimeout(timer);
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore quota errors for huge images
    }
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }
    if (
      project.lines.length === 0 &&
      project.rects.length === 0 &&
      (project.poles || []).length === 0 &&
      (project.cars || []).length === 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      const now = Date.now();
      lastSyncUpdatedAtRef.current = now;
      fetch('/api/sync/cad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updatedAt: now,
          data: { project, aiBlueprint: buildCompactAiBlueprint(project) },
        }),
      }).catch(() => {
        // ignore if static build
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Load PC design on fresh phone browsers (or push PC design if server has none yet)
  useEffect(() => {
    if (window.parent !== window) return;
    let active = true;
    const syncInitial = async () => {
      try {
        const res = await fetch('/api/sync/cad');
        if (!res.ok || !active) return;
        const json = await res.json();
        const serverProj = json?.data?.project as BlueprintProject | undefined;
        const localHasDrawings = project.lines.length > 0 || project.rects.length > 0;
        const serverHasDrawings =
          Boolean(serverProj) &&
          ((serverProj?.lines?.length || 0) > 0 || (serverProj?.rects?.length || 0) > 0);
        if (serverHasDrawings && !localHasDrawings && serverProj) {
          suppressNextPushRef.current = true;
          lastSyncUpdatedAtRef.current = json.updatedAt || Date.now();
          setProject(serverProj);
          setClipboardNotice('Synced PC Blueprint');
          setTimeout(() => setClipboardNotice(null), 2000);
        } else if (localHasDrawings && (json.empty || !serverHasDrawings)) {
          const now = Date.now();
          lastSyncUpdatedAtRef.current = now;
          fetch('/api/sync/cad', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              updatedAt: now,
              data: { project, aiBlueprint: buildCompactAiBlueprint(project) },
            }),
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    };
    syncInitial();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Desktop App iframe bridge: load exact project & answer snapshot requests directly
  useEffect(() => {
    if (window.parent === window) return;
    embeddedModeRef.current = true;

    const handleMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'aura-load-project' && msg.project) {
        const incoming = msg.project as BlueprintProject;
        const normalized: BlueprintProject = {
          ...INITIAL_PROJECT,
          ...incoming,
          layers:
            Array.isArray(incoming.layers) && incoming.layers.length > 0
              ? incoming.layers
              : INITIAL_PROJECT.layers,
          activeLayerId:
            incoming.activeLayerId ||
            (Array.isArray(incoming.layers) && incoming.layers[0]?.id) ||
            INITIAL_PROJECT.activeLayerId,
          lines: Array.isArray(incoming.lines) ? incoming.lines : [],
          rects: Array.isArray(incoming.rects) ? incoming.rects : [],
          poles: Array.isArray(incoming.poles) ? incoming.poles : [],
          roofPoints: Array.isArray(incoming.roofPoints) ? incoming.roofPoints : [],
          floorZones: Array.isArray(incoming.floorZones) ? incoming.floorZones : [],
          devices: Array.isArray(incoming.devices) ? incoming.devices : [],
        };
        suppressNextDirtyRef.current = true;
        suppressNextPushRef.current = true;
        hasLoadedFromParentRef.current = true;
        setHistory([]);
        setSelectedIds([]);
        setProject(normalized);
      } else if (msg.type === 'aura-request-snapshot') {
        const cur = latestProjectRef.current;
        window.parent.postMessage(
          {
            type: 'aura-cad-snapshot',
            requestId: msg.requestId,
            project: cur,
            aiBlueprint: buildCompactAiBlueprint(cur),
          },
          '*'
        );
      }
    };

    window.addEventListener('message', handleMessage);
    window.parent.postMessage({ type: 'aura-cad-ready' }, '*');
    return () => window.removeEventListener('message', handleMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Notify Desktop shell when the open project changes so it can show "Unsaved changes"
  useEffect(() => {
    if (!embeddedModeRef.current || window.parent === window) return;
    if (suppressNextDirtyRef.current) {
      suppressNextDirtyRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      window.parent.postMessage(
        {
          type: 'aura-cad-changed',
          projectName: project.projectName,
          wallCount: project.lines.filter((l) => l.kind === 'wall').length,
          deviceCount: project.devices.length,
        },
        '*'
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [project]);

  const pushHistory = (snapshot: BlueprintProject) => {
    setHistory((h) => [...h.slice(-24), snapshot]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setProject(prev);
  };

  const handleAddLine = (line: Omit<LineElement, 'id'>) => {
    pushHistory(project);
    const id = `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProject((p) => ({ ...p, lines: [...p.lines, { ...line, id }] }));
  };

  const handleUpdateLine = (id: string, patch: Partial<LineElement>) => {
    setProject((p) => ({
      ...p,
      lines: p.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const handleAddRect = (rect: Omit<RectElement, 'id'>) => {
    pushHistory(project);
    const id = `rect-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProject((p) => ({ ...p, rects: [...p.rects, { ...rect, id }] }));
  };

  const handleUpdateRect = (id: string, patch: Partial<RectElement>) => {
    setProject((p) => ({
      ...p,
      rects: p.rects.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleAddDevice = (dev: Omit<DeviceElement, 'id'>) => {
    pushHistory(project);
    const id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    setProject((p) => ({
      ...p,
      devices: [
        ...p.devices,
        {
          ...dev,
          id,
          deviceId: dev.deviceId || id,
          installationStatus: dev.installationStatus || 'proposed',
        },
      ],
    }));
    setSelectedIds([id]);
  };

  const handleAddPole = (pole: Omit<PoleElement, 'id'>) => {
    pushHistory(project);
    const id = `pole-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProject((p) => ({ ...p, poles: [...(p.poles || []), { ...pole, id }] }));
    setSelectedIds([id]);
  };

  const handleAddCar = (car: Omit<VehicleElement, 'id'>) => {
    pushHistory(project);
    const id = `car-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProject((p) => ({ ...p, cars: [...(p.cars || []), { ...car, id }] }));
    setSelectedIds([id]);
  };

  const handleUpdateCar = (id: string, patch: Partial<VehicleElement>) => {
    setProject((p) => ({
      ...p,
      cars: (p.cars || []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleAddRoofPoint = (pt: Omit<RoofPointElement, 'id'>) => {
    pushHistory(project);
    const id = `rpoint-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProject((p) => ({ ...p, roofPoints: [...(p.roofPoints || []), { ...pt, id }] }));
    setSelectedIds([id]);
  };

  const handleCompleteFloorZone = (points: Array<{ x: number; y: number }>) => {
    if (points.length < 3) return;
    setPendingFloorZonePoints(points);
    setPendingFloorZonePercent(50);
    setPendingFloorZoneLabel('');
  };

  const confirmPendingFloorZone = () => {
    if (!pendingFloorZonePoints || pendingFloorZonePoints.length < 3) return;
    const pct = Math.max(10, Math.min(400, Number(pendingFloorZonePercent) || 100));
    pushHistory(project);
    const id = `fzone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newZone: FloorZoneElement = {
      id,
      layerId: project.activeLayerId,
      points: pendingFloorZonePoints,
      wallHeightPercent: pct,
      label: pendingFloorZoneLabel.trim() || undefined,
    };
    setProject((p) => ({ ...p, floorZones: [...(p.floorZones || []), newZone] }));
    setSelectedIds([id]);
    setPendingFloorZonePoints(null);
  };

  const handleMoveDevice = (id: string, x: number, y: number) => {
    setProject((p) => ({
      ...p,
      devices: p.devices.map((d) => (d.id === id ? { ...d, x, y } : d)),
    }));
  };

  const handleMoveMultiple = (
    ids: string[],
    dx: number,
    dy: number,
    origins: {
      lines: Record<string, { x1: number; y1: number; x2: number; y2: number }>;
      rects: Record<
        string,
        {
          x: number;
          y: number;
          cutRect?: { x: number; y: number; w: number; h: number };
          topSlabRect?: { x: number; y: number; w: number; h: number };
        }
      >;
      poles: Record<string, { x: number; y: number }>;
      cars?: Record<string, { x: number; y: number }>;
      roofPoints: Record<string, { x: number; y: number }>;
      floorZones: Record<string, Array<{ x: number; y: number }>>;
      devices: Record<string, { x: number; y: number }>;
    }
  ) => {
    const idSet = new Set(ids);
    const r = (n: number) => Number(n.toFixed(3));
    setProject((p) => ({
      ...p,
      lines: p.lines.map((l) =>
        idSet.has(l.id) && origins.lines[l.id]
          ? {
              ...l,
              x1: r(origins.lines[l.id].x1 + dx),
              y1: r(origins.lines[l.id].y1 + dy),
              x2: r(origins.lines[l.id].x2 + dx),
              y2: r(origins.lines[l.id].y2 + dy),
            }
          : l
      ),
      rects: p.rects.map((rect) => {
        const orig = origins.rects[rect.id];
        if (!idSet.has(rect.id) || !orig) return rect;
        return {
          ...rect,
          x: r(orig.x + dx),
          y: r(orig.y + dy),
          ...(orig.cutRect
            ? {
                cutRect: {
                  ...orig.cutRect,
                  x: r(orig.cutRect.x + dx),
                  y: r(orig.cutRect.y + dy),
                },
              }
            : {}),
          ...(orig.topSlabRect && rect.topSlab
            ? {
                topSlab: {
                  ...rect.topSlab,
                  rect: {
                    ...orig.topSlabRect,
                    x: r(orig.topSlabRect.x + dx),
                    y: r(orig.topSlabRect.y + dy),
                  },
                },
              }
            : {}),
        };
      }),
      poles: (p.poles || []).map((pole) =>
        idSet.has(pole.id) && origins.poles[pole.id]
          ? { ...pole, x: r(origins.poles[pole.id].x + dx), y: r(origins.poles[pole.id].y + dy) }
          : pole
      ),
      cars: (p.cars || []).map((car) =>
        idSet.has(car.id) && origins.cars?.[car.id]
          ? { ...car, x: r(origins.cars[car.id].x + dx), y: r(origins.cars[car.id].y + dy) }
          : car
      ),
      roofPoints: (p.roofPoints || []).map((rp) =>
        idSet.has(rp.id) && origins.roofPoints[rp.id]
          ? { ...rp, x: r(origins.roofPoints[rp.id].x + dx), y: r(origins.roofPoints[rp.id].y + dy) }
          : rp
      ),
      floorZones: (p.floorZones || []).map((fz) =>
        idSet.has(fz.id) && origins.floorZones[fz.id]
          ? {
              ...fz,
              points: origins.floorZones[fz.id].map((pt) => ({
                x: r(pt.x + dx),
                y: r(pt.y + dy),
              })),
            }
          : fz
      ),
      devices: p.devices.map((d) =>
        idSet.has(d.id) && origins.devices[d.id]
          ? { ...d, x: r(origins.devices[d.id].x + dx), y: r(origins.devices[d.id].y + dy) }
          : d
      ),
    }));
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    pushHistory(project);
    const idSet = new Set(selectedIds);
    setProject((p) => ({
      ...p,
      lines: p.lines.filter((l) => !idSet.has(l.id)),
      rects: p.rects.filter((r) => !idSet.has(r.id)),
      poles: (p.poles || []).filter((pole) => !idSet.has(pole.id)),
      cars: (p.cars || []).filter((car) => !idSet.has(car.id)),
      roofPoints: (p.roofPoints || []).filter((rp) => !idSet.has(rp.id)),
      floorZones: (p.floorZones || []).filter((fz) => !idSet.has(fz.id)),
      devices: p.devices.filter((d) => !idSet.has(d.id)),
    }));
    setSelectedIds([]);
  };

  const handleMoveSelectedToLayer = (targetLayerId: string) => {
    if (selectedIds.length === 0) return;
    pushHistory(project);
    const idSet = new Set(selectedIds);
    setProject((p) => ({
      ...p,
      lines: p.lines.map((l) => (idSet.has(l.id) ? { ...l, layerId: targetLayerId } : l)),
      rects: p.rects.map((r) => (idSet.has(r.id) ? { ...r, layerId: targetLayerId } : r)),
      poles: (p.poles || []).map((pole) =>
        idSet.has(pole.id) ? { ...pole, layerId: targetLayerId } : pole
      ),
      cars: (p.cars || []).map((car) =>
        idSet.has(car.id) ? { ...car, layerId: targetLayerId } : car
      ),
      roofPoints: (p.roofPoints || []).map((rp) =>
        idSet.has(rp.id) ? { ...rp, layerId: targetLayerId } : rp
      ),
      floorZones: (p.floorZones || []).map((fz) =>
        idSet.has(fz.id) ? { ...fz, layerId: targetLayerId } : fz
      ),
      devices: p.devices.map((d) => (idSet.has(d.id) ? { ...d, layerId: targetLayerId } : d)),
      activeLayerId: targetLayerId,
    }));
  };

  const handleCopySelectedToLayer = (targetLayerId: string) => {
    if (selectedIds.length === 0) return;
    pushHistory(project);
    const idSet = new Set(selectedIds);
    const suffix = Math.random().toString(36).slice(2, 6);
    const newIds: string[] = [];

    const copiedLines = project.lines
      .filter((l) => idSet.has(l.id))
      .map((l, idx) => {
        const id = `line-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...l, id, layerId: targetLayerId };
      });
    const copiedRects = project.rects
      .filter((r) => idSet.has(r.id))
      .map((r, idx) => {
        const id = `rect-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...r, id, layerId: targetLayerId };
      });
    const copiedPoles = (project.poles || [])
      .filter((pole) => idSet.has(pole.id))
      .map((pole, idx) => {
        const id = `pole-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...pole, id, layerId: targetLayerId };
      });
    const copiedCars = (project.cars || [])
      .filter((car) => idSet.has(car.id))
      .map((car, idx) => {
        const id = `car-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...car, id, layerId: targetLayerId };
      });
    const copiedRoofPoints = (project.roofPoints || [])
      .filter((rp) => idSet.has(rp.id))
      .map((rp, idx) => {
        const id = `rpoint-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...rp, id, layerId: targetLayerId };
      });
    const copiedFloorZones = (project.floorZones || [])
      .filter((fz) => idSet.has(fz.id))
      .map((fz, idx) => {
        const id = `fzone-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...fz, id, layerId: targetLayerId };
      });
    const copiedDevices = project.devices
      .filter((d) => idSet.has(d.id))
      .map((d, idx) => {
        const id = `dev-${Date.now()}-${idx}-${suffix}`;
        newIds.push(id);
        return { ...d, id, layerId: targetLayerId };
      });

    setProject((p) => ({
      ...p,
      lines: [...p.lines, ...copiedLines],
      rects: [...p.rects, ...copiedRects],
      poles: [...(p.poles || []), ...copiedPoles],
      cars: [...(p.cars || []), ...copiedCars],
      roofPoints: [...(p.roofPoints || []), ...copiedRoofPoints],
      floorZones: [...(p.floorZones || []), ...copiedFloorZones],
      devices: [...p.devices, ...copiedDevices],
      activeLayerId: targetLayerId,
    }));
    setSelectedIds(newIds);
  };

  const handleCopySelection = () => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const lines = project.lines.filter((l) => idSet.has(l.id));
    const rects = project.rects.filter((r) => idSet.has(r.id));
    const poles = (project.poles || []).filter((p) => idSet.has(p.id));
    const cars = (project.cars || []).filter((c) => idSet.has(c.id));
    const roofPoints = (project.roofPoints || []).filter((rp) => idSet.has(rp.id));
    const floorZones = (project.floorZones || []).filter((fz) => idSet.has(fz.id));
    const devices = project.devices.filter((d) => idSet.has(d.id));
    const count =
      lines.length +
      rects.length +
      poles.length +
      cars.length +
      roofPoints.length +
      floorZones.length +
      devices.length;
    if (count === 0) return;
    setClipboard({ lines, rects, poles, cars, roofPoints, floorZones, devices });
    setClipboardNotice(`Copied ${count} item${count > 1 ? 's' : ''}`);
    setTimeout(() => setClipboardNotice(null), 1800);
  };

  const handlePasteToActiveLayer = () => {
    if (!clipboard) return;
    pushHistory(project);
    const suffix = Math.random().toString(36).slice(2, 6);
    const targetLayerId = project.activeLayerId;
    const newIds: string[] = [];

    const pastedLines = clipboard.lines.map((l, idx) => {
      const id = `line-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...l, id, layerId: targetLayerId };
    });
    const pastedRects = clipboard.rects.map((r, idx) => {
      const id = `rect-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...r, id, layerId: targetLayerId };
    });
    const pastedPoles = clipboard.poles.map((pole, idx) => {
      const id = `pole-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...pole, id, layerId: targetLayerId };
    });
    const pastedCars = (clipboard.cars || []).map((car, idx) => {
      const id = `car-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...car, id, layerId: targetLayerId };
    });
    const pastedRoofPoints = clipboard.roofPoints.map((rp, idx) => {
      const id = `rpoint-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...rp, id, layerId: targetLayerId };
    });
    const pastedFloorZones = (clipboard.floorZones || []).map((fz, idx) => {
      const id = `fzone-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...fz, id, layerId: targetLayerId };
    });
    const pastedDevices = clipboard.devices.map((d, idx) => {
      const id = `dev-${Date.now()}-${idx}-${suffix}`;
      newIds.push(id);
      return { ...d, id, layerId: targetLayerId };
    });

    setProject((p) => ({
      ...p,
      lines: [...p.lines, ...pastedLines],
      rects: [...p.rects, ...pastedRects],
      poles: [...(p.poles || []), ...pastedPoles],
      cars: [...(p.cars || []), ...pastedCars],
      roofPoints: [...(p.roofPoints || []), ...pastedRoofPoints],
      floorZones: [...(p.floorZones || []), ...pastedFloorZones],
      devices: [...p.devices, ...pastedDevices],
    }));
    setSelectedIds(newIds);
    const targetName = project.layers.find((l) => l.id === targetLayerId)?.name || 'layer';
    setClipboardNotice(`Pasted ${newIds.length} to ${targetName}`);
    setTimeout(() => setClipboardNotice(null), 2000);
  };

  const handleErasePoint = (id: string) => {
    pushHistory(project);
    setProject((p) => ({
      ...p,
      lines: p.lines.filter((l) => l.id !== id),
      rects: p.rects.filter((r) => r.id !== id),
      poles: (p.poles || []).filter((pole) => pole.id !== id),
      cars: (p.cars || []).filter((car) => car.id !== id),
      roofPoints: (p.roofPoints || []).filter((rp) => rp.id !== id),
      floorZones: (p.floorZones || []).filter((fz) => fz.id !== id),
      devices: p.devices.filter((d) => d.id !== id),
    }));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  // Clips a line segment against an eraser rectangle, returning 0, 1, or 2 remaining line pieces
  const subtractBoxFromLine = (l: LineElement, box: { x: number; y: number; w: number; h: number }): LineElement[] => {
    if (l.layerId !== project.activeLayerId) return [l];
    const xMin = box.x;
    const xMax = box.x + box.w;
    const yMin = box.y;
    const yMax = box.y + box.h;
    const dx = l.x2 - l.x1;
    const dy = l.y2 - l.y1;

    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [l.x1 - xMin, xMax - l.x1, l.y1 - yMin, yMax - l.y1];

    for (let i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-9) {
        if (q[i] < 0) return [l]; // Parallel & outside
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return [l];
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return [l];
          if (t < t1) t1 = t;
        }
      }
    }

    if (t0 >= t1) return [l]; // No overlap

    const pieces: LineElement[] = [];
    const round = (n: number) => Number(n.toFixed(3));
    if (t0 > 0.02) {
      pieces.push({
        ...l,
        id: `${l.id}-a-${Math.random().toString(36).slice(2, 5)}`,
        x2: round(l.x1 + t0 * dx),
        y2: round(l.y1 + t0 * dy),
      });
    }
    if (t1 < 0.98) {
      pieces.push({
        ...l,
        id: `${l.id}-b-${Math.random().toString(36).slice(2, 5)}`,
        x1: round(l.x1 + t1 * dx),
        y1: round(l.y1 + t1 * dy),
      });
    }
    return pieces;
  };

  // Subtracts an eraser box from a rectangle (balcony / roof_slope), returning remaining non-overlapping strips
  const subtractBoxFromRect = (r: RectElement, box: { x: number; y: number; w: number; h: number }): RectElement[] => {
    if (r.layerId !== project.activeLayerId) return [r];
    const ix1 = Math.max(r.x, box.x);
    const iy1 = Math.max(r.y, box.y);
    const ix2 = Math.min(r.x + r.w, box.x + box.w);
    const iy2 = Math.min(r.y + r.h, box.y + box.h);

    if (ix1 >= ix2 - 0.01 || iy1 >= iy2 - 0.01) return [r]; // No overlap

    if (r.kind === 'staircase') return []; // Staircase erased as a whole unit

    const out: RectElement[] = [];
    const round = (n: number) => Number(n.toFixed(3));
    const rx2 = r.x + r.w;
    const ry2 = r.y + r.h;

    // Top strip
    if (iy1 - r.y > 0.05) {
      out.push({ ...r, id: `${r.id}-t-${Math.random().toString(36).slice(2, 5)}`, h: round(iy1 - r.y) });
    }
    // Bottom strip
    if (ry2 - iy2 > 0.05) {
      out.push({ ...r, id: `${r.id}-b-${Math.random().toString(36).slice(2, 5)}`, y: round(iy2), h: round(ry2 - iy2) });
    }
    // Left strip (between iy1 and iy2)
    if (ix1 - r.x > 0.05) {
      out.push({
        ...r,
        id: `${r.id}-l-${Math.random().toString(36).slice(2, 5)}`,
        y: round(iy1),
        w: round(ix1 - r.x),
        h: round(iy2 - iy1),
      });
    }
    // Right strip (between iy1 and iy2)
    if (rx2 - ix2 > 0.05) {
      out.push({
        ...r,
        id: `${r.id}-r-${Math.random().toString(36).slice(2, 5)}`,
        x: round(ix2),
        y: round(iy1),
        w: round(rx2 - ix2),
        h: round(iy2 - iy1),
      });
    }
    return out;
  };

  const handleEraseBox = (box: { x: number; y: number; w: number; h: number }) => {
    pushHistory(project);
    setProject((p) => ({
      ...p,
      lines: p.lines.flatMap((l) => subtractBoxFromLine(l, box)),
      rects: p.rects.flatMap((r) => subtractBoxFromRect(r, box)),
      poles: (p.poles || []).filter(
        (pole) =>
          pole.layerId !== p.activeLayerId ||
          pole.x < box.x ||
          pole.x > box.x + box.w ||
          pole.y < box.y ||
          pole.y > box.y + box.h
      ),
      cars: (p.cars || []).filter(
        (car) =>
          car.layerId !== p.activeLayerId ||
          car.x < box.x ||
          car.x > box.x + box.w ||
          car.y < box.y ||
          car.y > box.y + box.h
      ),
      roofPoints: (p.roofPoints || []).filter(
        (rp) =>
          rp.layerId !== p.activeLayerId ||
          rp.x < box.x ||
          rp.x > box.x + box.w ||
          rp.y < box.y ||
          rp.y > box.y + box.h
      ),
      floorZones: (p.floorZones || []).filter(
        (fz) =>
          fz.layerId !== p.activeLayerId ||
          fz.points.every(
            (pt) => pt.x < box.x || pt.x > box.x + box.w || pt.y < box.y || pt.y > box.y + box.h
          )
      ),
      devices: p.devices.filter(
        (d) =>
          d.layerId !== p.activeLayerId ||
          d.x < box.x ||
          d.x > box.x + box.w ||
          d.y < box.y ||
          d.y > box.y + box.h
      ),
    }));
  };

  // Delete, Ctrl+Z, Ctrl+S, Ctrl+C, Ctrl+V shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inInput = document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT';
      if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput) {
        handleDeleteSelected();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !inInput) {
        e.preventDefault();
        handleCopySelection();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !inInput) {
        e.preventDefault();
        handlePasteToActiveLayer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleUploadImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setProject((p) => ({
        ...p,
        referenceImage: {
          dataUrl: String(reader.result),
          name: file.name,
          visible: true,
          opacity: 0.45,
          x: 0,
          y: 0,
          scale: 1.0,
          rotationDeg: 0,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  // Compact AI-Ready JSON (excludes heavy base64 image!)
  const buildAiBlueprint = () => ({
    schema: 'aura-2d-cad-v1',
    projectName: project.projectName,
    units: 'meters',
    displayUnits: getDisplayUnits(project),
    coordinateSystem: {
      x: 'left-to-right',
      y: 'top-to-bottom (front-to-back)',
    },
    gridSizeMeters: project.gridSizeMeters,
    layers: project.layers.map((l) => ({
      id: l.id,
      name: l.name,
      kind: l.kind,
      elevationMeters: l.elevationMeters,
      ...(l.kind === 'roof'
        ? {
            parentFloorId: l.parentLayerId,
            roofOrder: l.roofOrder ?? 1,
            ...(l.roofHeightMode === 'custom'
              ? {
                  roofHeightMode: 'custom' as const,
                  roofLowMeters: l.roofLowMeters,
                  roofHighMeters: l.roofHighMeters,
                }
              : {}),
            stackNote:
              (l.roofOrder ?? 1) === 1
                ? `Builds directly at ceiling level of floor "${
                    project.layers.find((f) => f.id === l.parentLayerId)?.name || l.parentLayerId
                  }"`
                : `Stacks on top of Roof ${(l.roofOrder ?? 2) - 1} of floor "${
                    project.layers.find((f) => f.id === l.parentLayerId)?.name || l.parentLayerId
                  }"`,
          }
        : {}),
    })),
    walls: project.lines.filter((l) => l.kind === 'wall'),
    windows: project.lines.filter((l) => l.kind === 'window'),
    wallOpenings: project.lines.filter((l) => l.kind === 'wall_opening'),
    doors: project.lines.filter((l) => l.kind === 'door'),
    rollerDoors: project.lines.filter((l) => l.kind === 'roller_door'),
    glassWalls: project.lines.filter((l) => l.kind === 'glass'),
    fences: project.lines.filter((l) => l.kind === 'fence'),
    slidingGates: project.lines.filter((l) => l.kind === 'sliding_gate'),
    balconyEdges: project.lines.filter((l) => l.kind === 'balcony'),
    floorSlabs: project.lines.filter((l) => l.kind === 'floor_slab'),
    floorCuts: project.lines.filter((l) => l.kind === 'floor_cut'),
    floorZones: project.floorZones || [],
    balconies: project.rects.filter((r) => r.kind === 'balcony'),
    poles: project.poles || [],
    cars: project.cars || [],
    staircases: project.rects.filter((r) => r.kind === 'staircase'),
    roof: {
      heightRule:
        'Within each roof layer, level 1 is the highest peak. Higher numbers (2, 3, 4...) step progressively downward. Points with the same number share the exact same elevation.',
      slopes: project.rects.filter((r) => r.kind === 'roof_slope'),
      edgesAndRidges: project.lines.filter((l) => l.kind === 'roof_ridge'),
      heightPoints: project.roofPoints || [],
    },
    smartDevices: project.devices,
  });

  const handleSaveProject = () => {
    if (window.parent !== window && hasLoadedFromParentRef.current) {
      window.parent.postMessage(
        {
          type: 'aura-cad-save-now',
          project,
          aiBlueprint: buildCompactAiBlueprint(project),
        },
        '*'
      );
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      } catch {
        // ignore storage quota errors
      }
    }
    // Also download full editable project backup (includes referenceImage & layer opacity)
    const fullProject = {
      schema: 'aura-2d-cad-project-v1',
      ...project,
    };
    const json = JSON.stringify(fullProject, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.projectName.toLowerCase().replace(/\s+/g, '_')}_project.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleExportJson = () => {
    const json = JSON.stringify(buildAiBlueprint(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.projectName.toLowerCase().replace(/\s+/g, '_')}_blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAiJson = async () => {
    const json = JSON.stringify(buildAiBlueprint(), null, 2);
    await navigator.clipboard.writeText(
      `Generate the 3D smart home model from this exact 2D CAD blueprint:\n\`\`\`json\n${json}\n\`\`\``
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (data.layers && (data.walls || data.lines)) {
          const mergedLines: LineElement[] = data.lines || [
            ...(data.walls || []),
            ...(data.windows || []),
            ...(data.wallOpenings || []),
            ...(data.doors || []),
            ...(data.rollerDoors || []),
            ...(data.glassWalls || []),
            ...(data.fences || []),
            ...(data.slidingGates || []),
            ...(data.balconyEdges || []),
            ...(data.floorSlabs || []),
            ...(data.floorCuts || []),
            ...(data.roof?.ridges || []),
          ];
          const mergedRects: RectElement[] = data.rects || [
            ...(data.balconies || []),
            ...(data.staircases || []),
            ...(data.roof?.slopes || []),
          ];
          setProject((p) => ({
            ...p,
            projectName: data.projectName || p.projectName,
            displayUnits: data.displayUnits || p.displayUnits || 'feet',
            gridSizeMeters: data.gridSizeMeters || p.gridSizeMeters,
            autoStraighten: data.autoStraighten ?? p.autoStraighten,
            snapToGrid: data.snapToGrid ?? p.snapToGrid,
            layers: data.layers.map((l: any) => ({
              ...l,
              visible: l.visible ?? true,
              opacity: l.opacity ?? 1,
            })),
            activeLayerId: data.activeLayerId || data.layers[0]?.id || p.activeLayerId,
            referenceImage: data.referenceImage !== undefined ? data.referenceImage : p.referenceImage,
            lines: mergedLines,
            rects: mergedRects,
            poles: data.poles || [],
            cars: data.cars || [],
            roofPoints: data.roof?.heightPoints || data.roofPoints || [],
            floorZones: data.floorZones || [],
            devices: data.smartDevices || data.devices || [],
          }));
        }
      } catch {
        alert('Invalid blueprint JSON file');
      }
    };
    reader.readAsText(file);
  };

  const toolGroups: {
    title: string;
    tools: { id: ToolType; label: string; icon: React.FC<{ className?: string }>; color: string }[];
  }[] = [
    {
      title: 'Edit',
      tools: [
        { id: 'select', label: 'Select', icon: MousePointer, color: 'text-slate-200' },
        { id: 'pan', label: 'Move Grid', icon: Hand, color: 'text-sky-300' },
        { id: 'eraser', label: 'Eraser', icon: Eraser, color: 'text-rose-400' },
      ],
    },
    {
      title: 'Structure',
      tools: [
        { id: 'wall', label: 'Wall Pen', icon: PenTool, color: 'text-slate-100' },
        { id: 'door', label: 'Door', icon: DoorOpen, color: 'text-amber-400' },
        { id: 'roller_door', label: 'Roller Door', icon: Blinds, color: 'text-blue-400' },
        { id: 'window', label: 'Window', icon: AppWindow, color: 'text-sky-400' },
        { id: 'wall_opening', label: 'Opening', icon: ScanLine, color: 'text-orange-400' },
        { id: 'glass', label: 'Glass Wall', icon: PanelTop, color: 'text-teal-400' },
        { id: 'staircase', label: 'Staircase', icon: Footprints, color: 'text-violet-400' },
        { id: 'balcony', label: 'Balcony', icon: Columns, color: 'text-amber-300' },
        { id: 'floor_slab', label: 'Add Slab', icon: Layers, color: 'text-amber-400' },
        { id: 'floor_cut', label: 'Floor Cut', icon: Scissors, color: 'text-rose-400' },
        { id: 'floor_level', label: 'Split Level %', icon: ArrowUpDown, color: 'text-teal-300' },
        { id: 'pole', label: 'Pole', icon: Square, color: 'text-amber-200' },
        { id: 'fence', label: 'Fence', icon: Fence, color: 'text-lime-400' },
        { id: 'sliding_gate', label: 'Sliding Gate', icon: MoveHorizontal, color: 'text-emerald-400' },
        { id: 'car', label: 'Car (Grace)', icon: Car, color: 'text-sky-300' },
      ],
    },
    {
      title: 'Roof',
      tools: [
        { id: 'roof_ridge', label: 'Roof Pen', icon: Triangle, color: 'text-pink-300' },
        { id: 'roof_point', label: 'Roof Point', icon: MapPin, color: 'text-amber-300' },
        { id: 'roof_slope', label: 'Roof Area', icon: Home, color: 'text-pink-400' },
      ],
    },
    {
      title: 'Smart Devices',
      tools: [
        { id: 'device_bulb', label: 'Bulb', icon: Lightbulb, color: 'text-amber-300' },
        { id: 'device_fan', label: 'Fan', icon: Fan, color: 'text-violet-300' },
        { id: 'device_ac', label: 'AC', icon: Snowflake, color: 'text-sky-300' },
        { id: 'device_tv', label: 'TV', icon: Tv, color: 'text-rose-400' },
        { id: 'device_strip', label: 'LED Strip', icon: Sparkles, color: 'text-orange-400' },
      ],
    },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-[#0d1017] text-slate-100">
      {/* Top Header */}
      <header className="px-3 md:px-4 py-2 border-b border-slate-800 bg-[#111520] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-400 text-slate-950 font-bold flex items-center justify-center text-sm">
              2D
            </div>
            <div className="min-w-0">
              <input
                type="text"
                value={project.projectName}
                onChange={(e) => setProject((p) => ({ ...p, projectName: e.target.value }))}
                className="bg-transparent font-semibold text-sm text-white outline-none border-b border-transparent focus:border-amber-400 w-40 sm:w-52 truncate"
              />
              <p className="text-[11px] text-slate-400 truncate">
                Active:{' '}
                <span className="text-amber-300 font-medium">
                  {project.layers.find((l) => l.id === project.activeLayerId)?.name}
                </span>
              </p>
            </div>
          </div>

          {studioMode === '2d' && (
            <button
              type="button"
              onClick={() => setMobileInspectorOpen((v) => !v)}
              className="md:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-amber-300 shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Layers{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {clipboardNotice && (
            <span className="shrink-0 text-[11px] px-2.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 font-medium">
              {clipboardNotice}
            </span>
          )}

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleCopySelection}
              className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-medium"
              title="Copy selected items (Ctrl+C)"
            >
              <Copy className="w-3.5 h-3.5" /> Copy ({selectedIds.length})
            </button>
          )}

          {clipboard && (
            <button
              type="button"
              onClick={handlePasteToActiveLayer}
              className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold"
              title="Paste copied items to current Active Layer (Ctrl+V)"
            >
              <ClipboardPaste className="w-3.5 h-3.5" /> Paste
            </button>
          )}

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Undo</span>
          </button>

          <label className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-400" /> <span className="hidden sm:inline">Import</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportJson(file);
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setQuoteModalOpen(true)}
            className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold"
            title="Generate Equipment List (BOM) & Customer Quotation"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Quote</span>
          </button>

          <button
            type="button"
            onClick={() => setProjectsModalOpen(true)}
            className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-xs font-semibold"
            title="Create, Edit, Update & Backup Customer Projects"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Customers</span>
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold"
            title="Save full editable CAD project (Ctrl+S)"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {savedNotice ? 'Saved!' : 'Save'}
          </button>

          <button
            type="button"
            onClick={handleCopyAiJson}
            className="shrink-0 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 text-xs font-medium"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy AI'}
          </button>

          <button
            type="button"
            onClick={() => setStudioMode((m) => (m === '2d' ? '3d' : '2d'))}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              studioMode === '3d'
                ? 'bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                : 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950'
            }`}
            title="Automatically generate and render the full interactive 3D Smart Home model"
          >
            {studioMode === '3d' ? <PenTool className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
            {studioMode === '3d' ? 'Back to 2D' : '3D View'}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (confirm('Clear all drawn elements?')) {
                pushHistory(project);
                setProject((p) => ({
                  ...p,
                  lines: [],
                  rects: [],
                  poles: [],
                  cars: [],
                  roofPoints: [],
                  floorZones: [],
                  devices: [],
                }));
              }
            }}
            className="shrink-0 p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
            title="Clear Drawing"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace: 3D Generated Smart Home OR 2D CAD Editor */}
      {studioMode === '3d' ? (
        <CadHome3DView
          blueprint={buildAiBlueprint()}
          onBackTo2D={() => setStudioMode('2d')}
          onExportJson={handleExportJson}
        />
      ) : (
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative">
        {/* Desktop Left CAD Tool Rail */}
        <nav className="hidden md:block w-[104px] bg-[#111520] border-r border-slate-800 p-2 overflow-y-auto space-y-3 shrink-0">
          {toolGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 px-1 font-semibold">
                {group.title}
              </p>
              <div className="grid grid-cols-1 gap-1">
                {group.tools.map((t) => {
                  const Icon = t.icon;
                  const active = activeTool === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTool(t.id)}
                      className={`flex items-center gap-2 px-2 py-2 rounded-lg text-[11px] font-medium transition text-left ${
                        active
                          ? 'bg-amber-400 text-slate-950 font-semibold shadow'
                          : 'bg-slate-900/60 hover:bg-slate-800 text-slate-300'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : t.color}`} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Center 2D CAD Canvas */}
        <main className="flex-1 min-w-0 min-h-0 relative">
          {/* Floating Roof Height Point Bar — shown ONLY when Roof Point tool is active */}
          {activeTool === 'roof_point' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] overflow-x-auto no-scrollbar flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-pink-400/50 shadow-xl text-xs backdrop-blur">
              <span className="shrink-0 text-pink-300 font-semibold mr-1">
                Roof Level (1=Peak):
              </span>
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDefaultRoofPointLevel(lvl)}
                  className={`w-7 h-7 rounded font-bold transition ${
                    defaultRoofPointLevel === lvl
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
                value={defaultRoofPointLevel}
                onChange={(e) =>
                  setDefaultRoofPointLevel(Math.max(1, Number(e.target.value)))
                }
                className="w-12 px-1.5 py-1 rounded bg-slate-800 border border-slate-700 text-white font-mono text-center"
              />
            </div>
          )}

          {/* Floating Pole Bar — shown ONLY when Pole tool is active */}
          {activeTool === 'pole' && (() => {
            const unit = getDisplayUnits(project);
            const uSuffix = unitSuffix(unit);
            const sizes = unit === 'feet' ? POLE_PRESETS_FEET : POLE_PRESETS_METERS;
            const step = unit === 'feet' ? 0.5 : 0.1;
            return (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[95%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-amber-400/50 shadow-xl text-xs backdrop-blur">
              <span className="text-amber-300 font-semibold">Pole Type:</span>
              <button
                type="button"
                onClick={() => setDefaultPoleShape('square')}
                className={`px-2 py-1 rounded font-semibold transition ${
                  defaultPoleShape === 'square'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                ■ Square
              </button>
              <button
                type="button"
                onClick={() => setDefaultPoleShape('round')}
                className={`px-2 py-1 rounded font-semibold transition ${
                  defaultPoleShape === 'round'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                ● Round
              </button>
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              <span className="text-slate-400">Size:</span>
              {sizes.map((sz) => {
                const metersVal = unit === 'feet' ? feetToMeters(sz) : sz;
                const active = Math.abs(defaultPoleSize - metersVal) < 0.015;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setDefaultPoleSize(metersVal)}
                    className={`px-1.5 py-1 rounded font-mono text-[11px] transition ${
                      active
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {sz}
                    {uSuffix}
                  </button>
                );
              })}
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              <span className="text-teal-300 font-semibold whitespace-nowrap">Height:</span>
              <button
                type="button"
                onClick={() => setDefaultPoleHeightMode('default')}
                className={`px-2 py-1 rounded font-semibold transition whitespace-nowrap ${
                  defaultPoleHeightMode === 'default'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Default
              </button>
              <button
                type="button"
                onClick={() => setDefaultPoleHeightMode('custom')}
                className={`px-2 py-1 rounded font-semibold transition whitespace-nowrap ${
                  defaultPoleHeightMode === 'custom'
                    ? 'bg-amber-300 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Custom
              </button>
              {defaultPoleHeightMode === 'custom' && (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step={step}
                    min={0.5}
                    value={toDisplayValue(defaultPoleHeightMeters, unit, 2)}
                    onChange={(e) => {
                      const m = Math.max(0.15, fromDisplayValue(Number(e.target.value) || 0.5, unit));
                      setDefaultPoleHeightMeters(Number(m.toFixed(4)));
                    }}
                    className="w-16 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-white font-mono text-[11px]"
                  />
                  <span className="text-slate-400 text-[11px]">{uSuffix}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setDefaultPoleHeightMode('to_roof')}
                className={`px-2 py-1 rounded font-semibold transition whitespace-nowrap ${
                  defaultPoleHeightMode === 'to_roof'
                    ? 'bg-teal-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Fill to Roof
              </button>
            </div>
            );
          })()}

          {/* Floating Staircase Bar — shown ONLY when Staircase tool is active */}
          {activeTool === 'staircase' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-violet-400/50 shadow-xl text-xs backdrop-blur">
              <button
                type="button"
                onClick={() => setDefaultStairConnection('going_up')}
                className={`px-2 py-1 rounded font-semibold transition ${
                  defaultStairConnection === 'going_up'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Goes UP ↑
              </button>
              <button
                type="button"
                onClick={() => setDefaultStairConnection('going_down')}
                className={`px-2 py-1 rounded font-semibold transition ${
                  defaultStairConnection === 'going_down'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Goes DOWN ↓
              </button>
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              <span className="text-violet-300 font-semibold">UP Dir:</span>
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
                  onClick={() => setDefaultStairDir(d.id)}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultStairDir === d.id
                      ? 'bg-violet-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              <span className="text-amber-300 font-semibold">Link:</span>
              {['', 'A', 'B', 'C', 'D'].map((ltr) => (
                <button
                  key={ltr || 'none'}
                  type="button"
                  onClick={() => setDefaultStairLink(ltr)}
                  className={`px-1.5 py-1 rounded font-bold transition ${
                    defaultStairLink === ltr
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {ltr || 'None'}
                </button>
              ))}
              <input
                type="text"
                maxLength={4}
                placeholder="ID"
                value={defaultStairLink}
                onChange={(e) => setDefaultStairLink(e.target.value.toUpperCase())}
                className="w-10 px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-200 font-bold text-center uppercase"
              />
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultStairCutAbove}
                  onChange={(e) => setDefaultStairCutAbove(e.target.checked)}
                />
                Cut Opening Above
              </label>
            </div>
          )}

          {/* Floating Split Floor Level % Bar — shown ONLY when Split Level % tool is active */}
          {activeTool === 'floor_level' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-teal-400/50 shadow-xl text-[11px] sm:text-xs backdrop-blur">
              <ArrowUpDown className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span className="text-teal-200 font-medium">
                Tap corners around an area, then tap the <strong className="text-white">first point</strong> (or Close button) to set Wall Height %.
              </span>
            </div>
          )}

          {/* Floating Roller Door Bar — shown ONLY when Roller Door tool is active */}
          {activeTool === 'roller_door' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-blue-400/50 shadow-xl text-xs backdrop-blur">
              <span className="text-blue-300 font-semibold">Roller Shutter:</span>
              {(['closed', 'half', 'open'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDefaultRollerState(st)}
                  className={`px-2.5 py-1 rounded font-semibold transition ${
                    defaultRollerState === st
                      ? 'bg-blue-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {st === 'closed' ? 'Closed' : st === 'open' ? 'Open' : 'Half Open'}
                </button>
              ))}
            </div>
          )}

          {/* Floating Sliding Gate Bar (always includes Both Side Poles) */}
          {activeTool === 'sliding_gate' && (() => {
            const unit = getDisplayUnits(project);
            const presets = unit === 'feet' ? POLE_PRESETS_FEET : POLE_PRESETS_METERS;
            return (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[95%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-emerald-400/50 shadow-xl text-xs backdrop-blur">
                <span className="text-emerald-300 font-semibold">Gate:</span>
                <button
                  type="button"
                  onClick={() => setDefaultGateStyle('sliding')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultGateStyle === 'sliding'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Sliding
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultGateStyle('swing')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultGateStyle === 'swing'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Swing
                </button>
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <span className="text-amber-200 font-semibold">Both Side Poles:</span>
                <button
                  type="button"
                  onClick={() => setDefaultGatePoleShape('square')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultGatePoleShape === 'square'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Square
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultGatePoleShape('round')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultGatePoleShape === 'round'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Round
                </button>
                {presets.slice(1, 4).map((sz) => {
                  const metersVal = unit === 'feet' ? feetToMeters(sz) : sz;
                  const active = Math.abs(defaultGatePoleSize - metersVal) < 0.02;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setDefaultGatePoleSize(Number(metersVal.toFixed(4)))}
                      className={`px-1.5 py-1 rounded font-mono text-[11px] transition ${
                        active
                          ? 'bg-amber-300 text-slate-950 font-bold'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {sz}
                      {unitSuffix(unit)}
                    </button>
                  );
                })}
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                {(['closed', 'half', 'open'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDefaultGateOpenState(st)}
                    className={`px-2 py-1 rounded font-semibold transition ${
                      defaultGateOpenState === st
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {st === 'closed' ? 'Closed' : st === 'open' ? 'Open' : 'Half'}
                  </button>
                ))}
              </div>
            );
          })()}

          {/* Floating Window Height Bar — shown ONLY when Window tool is active */}
          {activeTool === 'window' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-sky-400/50 shadow-xl text-xs backdrop-blur">
              <span className="text-sky-300 font-semibold">Window Type:</span>
              <button
                type="button"
                onClick={() => setDefaultWindowStyle('half')}
                className={`px-2.5 py-1 rounded font-semibold transition ${
                  defaultWindowStyle === 'half'
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Half (Sill)
              </button>
              <button
                type="button"
                onClick={() => setDefaultWindowStyle('full')}
                className={`px-2.5 py-1 rounded font-semibold transition ${
                  defaultWindowStyle === 'full'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Full (To Floor)
              </button>
            </div>
          )}

          {/* Floating Wall Pen Height Bar — shown ONLY when Wall Pen tool is active */}
          {activeTool === 'wall' && (() => {
            const unit = getDisplayUnits(project);
            const uSuffix = unitSuffix(unit);
            const step = unit === 'feet' ? 0.5 : 0.1;
            return (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-slate-500/50 shadow-xl text-xs backdrop-blur">
                <span className="text-slate-200 font-semibold">Wall Height:</span>
                <button
                  type="button"
                  onClick={() => setDefaultWallHeightMode('default')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultWallHeightMode === 'default'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Default ({formatLength(2.85, unit, 2)})
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultWallHeightMode('custom')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultWallHeightMode === 'custom'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Custom
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultWallHeightMode('to_roof')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultWallHeightMode === 'to_roof'
                      ? 'bg-teal-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Fill to Roof
                </button>
                {defaultWallHeightMode === 'custom' && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={step}
                      min={0.5}
                      value={toDisplayValue(defaultWallHeightMeters, unit, 2)}
                      onChange={(e) => {
                        const m = Math.max(0.15, fromDisplayValue(Number(e.target.value) || 0.5, unit));
                        setDefaultWallHeightMeters(Number(m.toFixed(4)));
                      }}
                      className="w-16 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-white font-mono text-[11px]"
                    />
                    <span className="text-slate-400 text-[11px]">{uSuffix}</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Floating Wall Opening Bar — shown ONLY when Wall Opening tool is active */}
          {activeTool === 'wall_opening' && (() => {
            const unit = getDisplayUnits(project);
            const uSuffix = unitSuffix(unit);
            const step = unit === 'feet' ? 0.5 : 0.1;
            return (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[95%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-orange-400/50 shadow-xl text-xs backdrop-blur">
                <span className="text-orange-300 font-semibold">Lower Limit:</span>
                <button
                  type="button"
                  onClick={() => setDefaultOpeningBottomMode('floor')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultOpeningBottomMode === 'floor'
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Bottom (0)
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultOpeningBottomMode('custom')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultOpeningBottomMode === 'custom'
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Custom
                </button>
                {defaultOpeningBottomMode === 'custom' && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={step}
                      min={0}
                      value={toDisplayValue(defaultOpeningBottomMeters, unit, 2)}
                      onChange={(e) => {
                        const m = Math.max(0, fromDisplayValue(Number(e.target.value) || 0, unit));
                        setDefaultOpeningBottomMeters(Number(m.toFixed(4)));
                      }}
                      className="w-16 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-white font-mono text-[11px]"
                    />
                    <span className="text-slate-400 text-[11px]">{uSuffix}</span>
                  </div>
                )}

                <div className="w-px h-4 bg-slate-700 mx-0.5" />

                <span className="text-orange-300 font-semibold">Higher Limit:</span>
                <button
                  type="button"
                  onClick={() => setDefaultOpeningTopMode('custom')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultOpeningTopMode === 'custom'
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Custom
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultOpeningTopMode('wall_top')}
                  className={`px-2 py-1 rounded font-semibold transition ${
                    defaultOpeningTopMode === 'wall_top'
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Upper Limit of Wall
                </button>
                {defaultOpeningTopMode === 'custom' && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={step}
                      min={0.1}
                      value={toDisplayValue(defaultOpeningTopMeters, unit, 2)}
                      onChange={(e) => {
                        const m = Math.max(0.1, fromDisplayValue(Number(e.target.value) || 0.5, unit));
                        setDefaultOpeningTopMeters(Number(m.toFixed(4)));
                      }}
                      className="w-16 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-white font-mono text-[11px]"
                    />
                    <span className="text-slate-400 text-[11px]">{uSuffix}</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Floating Car Bar — shown ONLY when Car tool is active */}
          {activeTool === 'car' && (() => {
            const unit = getDisplayUnits(project);
            const spec = VEHICLE_SPECS[defaultCarModel] || VEHICLE_SPECS.honda_grace_2015;
            return (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[95%] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-sky-400/50 shadow-xl text-xs backdrop-blur">
                <span className="text-sky-300 font-semibold whitespace-nowrap">Car:</span>
                <select
                  value={defaultCarModel}
                  onChange={(e) => setDefaultCarModel(e.target.value as VehicleModelId)}
                  className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white font-semibold"
                >
                  <option value="honda_grace_2015">2015 Honda Grace</option>
                </select>
                <span className="text-[11px] font-mono text-slate-300 whitespace-nowrap">
                  ({formatLength(spec.lengthM, unit, 1)} × {formatLength(spec.widthM, unit, 1)})
                </span>
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <span className="text-slate-400 whitespace-nowrap">Heading:</span>
                {[
                  { deg: 0, lbl: '0° →' },
                  { deg: 90, lbl: '90° ↓' },
                  { deg: 180, lbl: '180° ←' },
                  { deg: 270, lbl: '270° ↑' },
                ].map((d) => (
                  <button
                    key={d.deg}
                    type="button"
                    onClick={() => setDefaultCarRotationDeg(d.deg)}
                    className={`px-2 py-1 rounded font-semibold transition ${
                      defaultCarRotationDeg === d.deg
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {d.lbl}
                  </button>
                ))}
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <span className="text-slate-400 whitespace-nowrap">Color:</span>
                {CAR_COLOR_PRESETS.map((preset) => {
                  const active = defaultCarColor.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.name}
                      onClick={() => setDefaultCarColor(preset.hex)}
                      className={`w-4 h-4 rounded-full border-2 transition ${
                        active ? 'border-sky-400 scale-110' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
              </div>
            );
          })()}

          {/* Floating Draw Stair Cut Area Bar */}
          {drawingStairCutForId && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-rose-400/60 shadow-xl text-[11px] sm:text-xs backdrop-blur">
              <Scissors className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <span className="text-rose-100 font-medium">
                Drag a rectangle over the staircase to mark the exact <strong className="text-white">Cut Opening &amp; Balcony Railing</strong> area.
              </span>
              <button
                type="button"
                onClick={() => setDrawingStairCutForId(null)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
              >
                Cancel
              </button>
            </div>
          )}

          <CadCanvas
            project={project}
            activeTool={activeTool}
            selectedIds={selectedIds}
            onSelectIds={(ids) => {
              setSelectedIds(ids);
              if (drawingStairCutForId && !ids.includes(drawingStairCutForId)) {
                setDrawingStairCutForId(null);
              }
            }}
            onAddLine={handleAddLine}
            onUpdateLine={handleUpdateLine}
            onAddRect={handleAddRect}
            onUpdateRect={handleUpdateRect}
            onAddPole={handleAddPole}
            onAddCar={handleAddCar}
            onUpdateCar={handleUpdateCar}
            onAddRoofPoint={handleAddRoofPoint}
            onCompleteFloorZone={handleCompleteFloorZone}
            onAddDevice={handleAddDevice}
            onMoveDevice={handleMoveDevice}
            onMoveMultiple={handleMoveMultiple}
            onErasePoint={handleErasePoint}
            onEraseBox={handleEraseBox}
            defaultStairDir={defaultStairDir}
            defaultStairConnection={defaultStairConnection}
            defaultStairLink={defaultStairLink}
            defaultStairCutAbove={defaultStairCutAbove}
            defaultPoleShape={defaultPoleShape}
            defaultPoleSize={defaultPoleSize}
            defaultPoleHeightMode={defaultPoleHeightMode}
            defaultPoleHeightMeters={defaultPoleHeightMeters}
            defaultCarModel={defaultCarModel}
            defaultCarRotationDeg={defaultCarRotationDeg}
            defaultCarColor={defaultCarColor}
            defaultRoofPointLevel={defaultRoofPointLevel}
            defaultWallHeightMode={defaultWallHeightMode}
            defaultWallHeightMeters={defaultWallHeightMeters}
            defaultOpeningBottomMode={defaultOpeningBottomMode}
            defaultOpeningBottomMeters={defaultOpeningBottomMeters}
            defaultOpeningTopMode={defaultOpeningTopMode}
            defaultOpeningTopMeters={defaultOpeningTopMeters}
            defaultWindowStyle={defaultWindowStyle}
            defaultRollerState={defaultRollerState}
            defaultGateStyle={defaultGateStyle}
            defaultGatePoleShape={defaultGatePoleShape}
            defaultGatePoleSize={defaultGatePoleSize}
            defaultGateOpenState={defaultGateOpenState}
            drawingStairCutForId={drawingStairCutForId}
            onFinishDrawStairCut={() => setDrawingStairCutForId(null)}
            drawingStairTopSlabForId={drawingStairTopSlabForId}
            onFinishDrawStairTopSlab={() => setDrawingStairTopSlabForId(null)}
          />
        </main>

        {/* Mobile Bottom Scrollable Tool Dock */}
        <nav className="md:hidden flex items-center gap-1.5 px-2.5 py-2 bg-[#111520] border-t border-slate-800 overflow-x-auto no-scrollbar shrink-0">
          {toolGroups.flatMap((g) => g.tools).map((t) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTool(t.id)}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 font-semibold shadow'
                    : 'bg-slate-900/70 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : t.color}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Right Properties & Layers Panel */}
        <div className="hidden md:block h-full shrink-0">
          <SidePanel
            project={project}
            setProject={setProject}
            selectedIds={selectedIds}
            onDeleteSelected={handleDeleteSelected}
            onMoveSelectedToLayer={handleMoveSelectedToLayer}
            onCopySelectedToLayer={handleCopySelectedToLayer}
            onUploadImage={handleUploadImage}
            drawingStairCutForId={drawingStairCutForId}
            onToggleDrawStairCut={(id) => {
              setDrawingStairCutForId(id);
              if (id) {
                setDrawingStairTopSlabForId(null);
                setActiveTool('select');
              }
            }}
            drawingStairTopSlabForId={drawingStairTopSlabForId}
            onToggleDrawStairTopSlab={(id) => {
              setDrawingStairTopSlabForId(id);
              if (id) {
                setDrawingStairCutForId(null);
                setActiveTool('select');
              }
            }}
          />
        </div>

        {/* Mobile Slide-Over Inspector & Layers Drawer */}
        {mobileInspectorOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex justify-end">
            <div className="w-[88vw] max-w-[360px] h-full flex flex-col bg-[#111520] border-l border-slate-700 shadow-2xl">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 shrink-0">
                <span className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                  Properties, Grid & Layers
                </span>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <SidePanel
                  project={project}
                  setProject={setProject}
                  selectedIds={selectedIds}
                  onDeleteSelected={handleDeleteSelected}
                  onMoveSelectedToLayer={handleMoveSelectedToLayer}
                  onCopySelectedToLayer={handleCopySelectedToLayer}
                  onUploadImage={handleUploadImage}
                  drawingStairCutForId={drawingStairCutForId}
                  onToggleDrawStairCut={(id) => {
                    setDrawingStairCutForId(id);
                    if (id) {
                      setDrawingStairTopSlabForId(null);
                      setActiveTool('select');
                      setMobileInspectorOpen(false);
                    }
                  }}
                  drawingStairTopSlabForId={drawingStairTopSlabForId}
                  onToggleDrawStairTopSlab={(id) => {
                    setDrawingStairTopSlabForId(id);
                    if (id) {
                      setDrawingStairCutForId(null);
                      setActiveTool('select');
                      setMobileInspectorOpen(false);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Split Floor Wall Height % Modal */}
      {pendingFloorZonePoints && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111520] border border-teal-400/50 shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-400/20 border border-teal-400/40 flex items-center justify-center text-teal-300">
                <ArrowUpDown className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Set Split Floor Wall Height %</h3>
                <p className="text-[11px] text-slate-400">
                  Relative to normal full wall height (2.85m = 100%)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[50, 75, 100, 125, 150, 200].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setPendingFloorZonePercent(pct)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                    pendingFloorZonePercent === pct
                      ? 'bg-teal-400 text-slate-950 border-teal-300'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  <div>{pct}% Walls</div>
                  <div className="text-[10px] font-normal opacity-80">
                    {pct < 100
                      ? `Floor ↑ +${100 - pct}%`
                      : pct > 100
                      ? `Floor ↓ -${pct - 100}%`
                      : 'Flat 0%'}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Custom Wall Height %
                </label>
                <input
                  type="number"
                  min={10}
                  max={400}
                  step={5}
                  value={pendingFloorZonePercent}
                  onChange={(e) =>
                    setPendingFloorZonePercent(
                      Math.max(10, Math.min(400, Number(e.target.value) || 100))
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmPendingFloorZone();
                  }}
                  autoFocus
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Zone Label (optional)
                </label>
                <input
                  type="text"
                  value={pendingFloorZoneLabel}
                  placeholder="e.g. Sunken Lounge"
                  onChange={(e) => setPendingFloorZoneLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmPendingFloorZone();
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm"
                />
              </div>
            </div>

            {(() => {
              const unit = getDisplayUnits(project);
              const WALL_HEIGHT = 2.85;
              const pct = Math.max(10, Math.min(400, Number(pendingFloorZonePercent) || 100));
              const offset = WALL_HEIGHT * (1 - pct / 100);
              const wallH = WALL_HEIGHT * (pct / 100);
              return (
                <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
                  Selected floor slab moves{' '}
                  <strong className="text-teal-300">
                    {offset > 0.01
                      ? `UP ${formatSignedLength(offset, unit, 2)}`
                      : offset < -0.01
                      ? `DOWN ${formatLength(offset, unit, 2)}`
                      : `${formatLength(0, unit, 2)} (Flat)`}
                  </strong>
                  , walls inside build <strong className="text-white">{formatLength(wallH, unit, 2)}</strong> tall,
                  and ceiling alignment remains at {formatLength(WALL_HEIGHT, unit, 2)}.
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingFloorZonePoints(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPendingFloorZone}
                className="px-4 py-2 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 text-xs font-bold"
              >
                Apply Split Level
              </button>
            </div>
          </div>
        </div>
      )}

      <ProjectsManagerModal
        isOpen={projectsModalOpen}
        onClose={() => setProjectsModalOpen(false)}
        currentProject={project}
        buildAiBlueprint={buildAiBlueprint}
        onLoadProject={(loaded) => {
          pushHistory(project);
          setProject(loaded);
          setSelectedIds([]);
        }}
      />

      <QuotationModal
        isOpen={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        project={project}
      />
    </div>
  );
}

export default App;
