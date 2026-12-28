import React, { useEffect, useRef, useState } from 'react';
import {
  BlueprintProject,
  DeviceElement,
  LineElement,
  PoleElement,
  RectElement,
  RoofPointElement,
  ToolType,
  VehicleElement,
  VehicleModelId,
} from '../types';
import { VEHICLE_SPECS } from '../../../shared/carBuilder';
import { extractClosedLoops, getAllStairLPaths } from '../utils/cadGeometry';
import { formatCompactScale, formatLength, getDisplayUnits } from '../utils/units';

interface CadCanvasProps {
  project: BlueprintProject;
  activeTool: ToolType;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onAddLine: (line: Omit<LineElement, 'id'>) => void;
  onUpdateLine: (id: string, patch: Partial<LineElement>) => void;
  onAddRect: (rect: Omit<RectElement, 'id'>) => void;
  onUpdateRect: (id: string, patch: Partial<RectElement>) => void;
  onAddPole: (pole: Omit<PoleElement, 'id'>) => void;
  onAddCar: (car: Omit<VehicleElement, 'id'>) => void;
  onUpdateCar: (id: string, patch: Partial<VehicleElement>) => void;
  onAddRoofPoint: (pt: Omit<RoofPointElement, 'id'>) => void;
  onCompleteFloorZone: (points: Array<{ x: number; y: number }>) => void;
  onAddDevice: (dev: Omit<DeviceElement, 'id'>) => void;
  onMoveDevice: (id: string, x: number, y: number) => void;
  onMoveMultiple: (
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
  ) => void;
  onErasePoint: (id: string) => void;
  onEraseBox: (box: { x: number; y: number; w: number; h: number }) => void;
  defaultStairDir: NonNullable<RectElement['direction']>;
  defaultStairConnection: NonNullable<RectElement['floorConnection']>;
  defaultStairLink: string;
  defaultStairCutAbove: boolean;
  defaultPoleShape: PoleElement['shape'];
  defaultPoleSize: number;
  defaultPoleHeightMode?: 'default' | 'custom' | 'to_roof';
  defaultPoleHeightMeters?: number;
  defaultCarModel?: VehicleModelId;
  defaultCarRotationDeg?: number;
  defaultCarColor?: string;
  defaultRoofPointLevel: number;
  defaultWallHeightMode?: 'default' | 'custom' | 'to_roof';
  defaultWallHeightMeters?: number;
  defaultOpeningBottomMode?: 'floor' | 'custom';
  defaultOpeningBottomMeters?: number;
  defaultOpeningTopMode?: 'wall_top' | 'custom';
  defaultOpeningTopMeters?: number;
  defaultWindowStyle?: 'half' | 'full';
  defaultRollerState?: 'closed' | 'half' | 'open';
  defaultGateStyle?: 'sliding' | 'swing';
  defaultGatePoleShape?: 'square' | 'round';
  defaultGatePoleSize?: number;
  defaultGateOpenState?: 'closed' | 'half' | 'open';
  drawingStairCutForId?: string | null;
  onFinishDrawStairCut?: () => void;
  drawingStairTopSlabForId?: string | null;
  onFinishDrawStairTopSlab?: () => void;
}

const PX_PER_METER = 44;

type DragAction =
  | { kind: 'device'; id: string }
  | { kind: 'car_rotate'; id: string }
  | { kind: 'line_p1'; id: string }
  | { kind: 'line_p2'; id: string }
  | { kind: 'rect_br'; id: string; orig: { x: number; y: number } }
  | { kind: 'cut_nw'; id: string; se: { x: number; y: number } }
  | { kind: 'cut_se'; id: string; nw: { x: number; y: number } }
  | { kind: 'slab_nw'; id: string; se: { x: number; y: number } }
  | { kind: 'slab_se'; id: string; nw: { x: number; y: number } }
  | { kind: 'stair_pin'; id: string }
  | {
      kind: 'group_move';
      ids: string[];
      startWorld: { x: number; y: number };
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
      };
    };

export const CadCanvas: React.FC<CadCanvasProps> = ({
  project,
  activeTool,
  selectedIds,
  onSelectIds,
  onAddLine,
  onUpdateLine,
  onAddRect,
  onUpdateRect,
  onAddPole,
  onAddCar,
  onUpdateCar,
  onAddRoofPoint,
  onCompleteFloorZone,
  onAddDevice,
  onMoveDevice,
  onMoveMultiple,
  onErasePoint,
  onEraseBox,
  defaultStairDir,
  defaultStairConnection,
  defaultStairLink,
  defaultStairCutAbove,
  defaultPoleShape,
  defaultPoleSize,
  defaultPoleHeightMode = 'default',
  defaultPoleHeightMeters = 1.524,
  defaultCarModel = 'honda_grace_2015',
  defaultCarRotationDeg = 0,
  defaultCarColor = '#eef1f5',
  defaultRoofPointLevel,
  defaultWallHeightMode = 'default',
  defaultWallHeightMeters = 1.2192,
  defaultOpeningBottomMode = 'custom',
  defaultOpeningBottomMeters = 0.9144,
  defaultOpeningTopMode = 'custom',
  defaultOpeningTopMeters = 2.1336,
  defaultWindowStyle = 'half',
  defaultRollerState = 'half',
  defaultGateStyle = 'sliding',
  defaultGatePoleShape = 'square',
  defaultGatePoleSize = 0.28,
  defaultGateOpenState = 'half',
  drawingStairCutForId,
  onFinishDrawStairCut,
  drawingStairTopSlabForId,
  onFinishDrawStairTopSlab,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const [cam, setCam] = useState({ x: 0, y: 0, zoom: 1.0 });
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number } | null>(null);
  const [imgVersion, setImgVersion] = useState(0);

  const [lineStart, setLineStart] = useState<{ x: number; y: number } | null>(null);
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  const [cutRectStart, setCutRectStart] = useState<{ x: number; y: number } | null>(null);
  const [slabRectStart, setSlabRectStart] = useState<{ x: number; y: number } | null>(null);
  const [zonePoints, setZonePoints] = useState<Array<{ x: number; y: number }>>([]);
  const [eraseStart, setEraseStart] = useState<{ x: number; y: number } | null>(null);
  const [eraseRawStart, setEraseRawStart] = useState<{ x: number; y: number } | null>(null);
  const [marqueeStart, setMarqueeStart] = useState<{ x: number; y: number } | null>(null);
  const [marqueeCurrent, setMarqueeCurrent] = useState<{ x: number; y: number } | null>(null);

  const dragActionRef = useRef<DragAction | null>(null);
  const isPanningRef = useRef(false);
  const panLastRef = useRef({ x: 0, y: 0 });
  const spaceDownRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; cx: number; cy: number } | null>(null);

  const selectedSet = new Set(selectedIds);
  const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;

  useEffect(() => {
    if (!project.referenceImage?.dataUrl) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      bgImgRef.current = img;
      setImgVersion((v) => v + 1);
    };
    img.src = project.referenceImage.dataUrl;
  }, [project.referenceImage?.dataUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = true;
      if (e.code === 'Escape') {
        setLineStart(null);
        setRectStart(null);
        setCutRectStart(null);
        setZonePoints([]);
        setMarqueeStart(null);
        setMarqueeCurrent(null);
        onFinishDrawStairCut?.();
        onSelectIds([]);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onSelectIds]);

  useEffect(() => {
    setLineStart(null);
    setRectStart(null);
    setZonePoints([]);
    setEraseStart(null);
    setEraseRawStart(null);
    setMarqueeStart(null);
    setMarqueeCurrent(null);
  }, [activeTool]);

  const screenToWorld = (sx: number, sy: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const wx = (sx - cx - cam.x) / (PX_PER_METER * cam.zoom);
    const wy = (sy - cy - cam.y) / (PX_PER_METER * cam.zoom);
    return { x: wx, y: wy };
  };

  const snapPoint = (
    raw: { x: number; y: number },
    anchor?: { x: number; y: number } | null,
    shiftHeld = false,
    excludeLineId?: string
  ) => {
    let x = raw.x;
    let y = raw.y;

    if (anchor && project.autoStraighten && !shiftHeld) {
      const dx = x - anchor.x;
      const dy = y - anchor.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.05) {
        const angle = Math.atan2(dy, dx);
        const step = Math.PI / 4;
        const snappedAngle = Math.round(angle / step) * step;
        x = anchor.x + Math.cos(snappedAngle) * dist;
        y = anchor.y + Math.sin(snappedAngle) * dist;
      }
    }

    const endpointSnapRadius = Math.min(0.22, Math.max(0.05, project.gridSizeMeters * 0.65));
    const activeLines = project.lines.filter(
      (l) => l.layerId === project.activeLayerId && l.id !== excludeLineId
    );
    let snappedToEndpoint = false;
    for (const l of activeLines) {
      for (const pt of [
        { x: l.x1, y: l.y1 },
        { x: l.x2, y: l.y2 },
      ]) {
        if (Math.hypot(x - pt.x, y - pt.y) < endpointSnapRadius) {
          x = pt.x;
          y = pt.y;
          snappedToEndpoint = true;
          break;
        }
      }
      if (snappedToEndpoint) break;
    }

    if (!snappedToEndpoint && project.snapToGrid) {
      const g = project.gridSizeMeters;
      x = Math.round(x / g) * g;
      y = Math.round(y / g) * g;
    }

    return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
  };

  const distPointToSegment = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  };

  const segmentIntersectsBox = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    box: { x: number; y: number; w: number; h: number }
  ) => {
    const xMin = box.x;
    const xMax = box.x + box.w;
    const yMin = box.y;
    const yMax = box.y + box.h;
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [x1 - xMin, xMax - x1, y1 - yMin, yMax - y1];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-9) {
        if (q[i] < 0) return false;
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  };

  const pointInPoly = (x: number, y: number, poly: Array<{ x: number; y: number }>) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y;
      const xj = poly[j].x, yj = poly[j].y;
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const getDefaultStairPin = (r: Pick<RectElement, 'x' | 'y' | 'w' | 'h' | 'direction' | 'floorConnection'>) => {
    const dir = r.direction ?? 'up_south';
    const goingDown = r.floorConnection === 'going_down';
    // When going_up, the bottom/start end touches this floor.
    // When going_down, the top/arrival end touches this floor.
    if (dir === 'up_north') {
      return { x: Number((r.x + r.w / 2).toFixed(3)), y: Number((goingDown ? r.y : r.y + r.h).toFixed(3)) };
    }
    if (dir === 'up_south') {
      return { x: Number((r.x + r.w / 2).toFixed(3)), y: Number((goingDown ? r.y + r.h : r.y).toFixed(3)) };
    }
    if (dir === 'up_east') {
      return { x: Number((goingDown ? r.x + r.w : r.x).toFixed(3)), y: Number((r.y + r.h / 2).toFixed(3)) };
    }
    return { x: Number((goingDown ? r.x : r.x + r.w).toFixed(3)), y: Number((r.y + r.h / 2).toFixed(3)) };
  };

  const hitTest = (
    wx: number,
    wy: number,
    isTouch = false
  ): {
    id: string;
    handle?: 'p1' | 'p2' | 'br' | 'stair_pin' | 'cut_nw' | 'cut_se' | 'slab_nw' | 'slab_se' | 'car_rotate';
  } | null => {
    const visibleLayerIds = new Set(project.layers.filter((l) => l.visible).map((l) => l.id));
    const handleRadius = (isTouch ? 0.58 : 0.35) / cam.zoom;

    // Check visible staircase Floor-Touch Pins first so they are always easy to grab and drag!
    for (let i = project.rects.length - 1; i >= 0; i--) {
      const r = project.rects[i];
      if (!visibleLayerIds.has(r.layerId) || r.kind !== 'staircase') continue;
      const pin = r.floorPin ?? getDefaultStairPin(r);
      if (Math.hypot(wx - pin.x, wy - pin.y) <= handleRadius) {
        return { id: r.id, handle: 'stair_pin' };
      }
    }

    if (singleSelectedId) {
      const selCar = (project.cars || []).find((c) => c.id === singleSelectedId);
      if (selCar) {
        const spec = VEHICLE_SPECS[selCar.model] || VEHICLE_SPECS.honda_grace_2015;
        const rad = ((selCar.rotationDeg || 0) * Math.PI) / 180;
        const rx = selCar.x + Math.cos(rad) * (spec.lengthM / 2 + 0.72);
        const ry = selCar.y + Math.sin(rad) * (spec.lengthM / 2 + 0.72);
        if (Math.hypot(wx - rx, wy - ry) <= handleRadius * 1.15) {
          return { id: selCar.id, handle: 'car_rotate' };
        }
      }
      const selLine = project.lines.find((l) => l.id === singleSelectedId);
      if (selLine) {
        if (Math.hypot(wx - selLine.x1, wy - selLine.y1) <= handleRadius)
          return { id: selLine.id, handle: 'p1' };
        if (Math.hypot(wx - selLine.x2, wy - selLine.y2) <= handleRadius)
          return { id: selLine.id, handle: 'p2' };
      }
      const selRect = project.rects.find((r) => r.id === singleSelectedId);
      if (selRect) {
        if (selRect.kind === 'staircase' && selRect.topSlab?.enabled && selRect.topSlab.rect) {
          const tr = selRect.topSlab.rect;
          if (Math.hypot(wx - tr.x, wy - tr.y) <= handleRadius)
            return { id: selRect.id, handle: 'slab_nw' };
          if (Math.hypot(wx - (tr.x + tr.w), wy - (tr.y + tr.h)) <= handleRadius)
            return { id: selRect.id, handle: 'slab_se' };
        }
        if (selRect.kind === 'staircase' && selRect.cutOpeningAbove !== false && selRect.cutRect) {
          const cr = selRect.cutRect;
          if (Math.hypot(wx - cr.x, wy - cr.y) <= handleRadius)
            return { id: selRect.id, handle: 'cut_nw' };
          if (Math.hypot(wx - (cr.x + cr.w), wy - (cr.y + cr.h)) <= handleRadius)
            return { id: selRect.id, handle: 'cut_se' };
        }
        if (Math.hypot(wx - (selRect.x + selRect.w), wy - (selRect.y + selRect.h)) <= handleRadius)
          return { id: selRect.id, handle: 'br' };
      }
    }

    for (let i = project.devices.length - 1; i >= 0; i--) {
      const d = project.devices[i];
      if (!visibleLayerIds.has(d.layerId)) continue;
      if (Math.hypot(wx - d.x, wy - d.y) < 0.45 / Math.max(0.7, cam.zoom)) return { id: d.id };
    }

    const roofPoints = project.roofPoints || [];
    for (let i = roofPoints.length - 1; i >= 0; i--) {
      const rp = roofPoints[i];
      if (!visibleLayerIds.has(rp.layerId)) continue;
      if (Math.hypot(wx - rp.x, wy - rp.y) < 0.45 / Math.max(0.7, cam.zoom)) return { id: rp.id };
    }

    const cars = project.cars || [];
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i];
      if (!visibleLayerIds.has(c.layerId)) continue;
      const spec = VEHICLE_SPECS[c.model] || VEHICLE_SPECS.honda_grace_2015;
      const rad = ((c.rotationDeg || 0) * Math.PI) / 180;
      const dx = wx - c.x;
      const dy = wy - c.y;
      const localX = dx * Math.cos(rad) + dy * Math.sin(rad);
      const localY = -dx * Math.sin(rad) + dy * Math.cos(rad);
      if (
        Math.abs(localX) <= spec.lengthM / 2 + 0.16 &&
        Math.abs(localY) <= spec.widthM / 2 + 0.18
      ) {
        return { id: c.id };
      }
    }

    const poles = project.poles || [];
    for (let i = poles.length - 1; i >= 0; i--) {
      const p = poles[i];
      if (!visibleLayerIds.has(p.layerId)) continue;
      if (Math.hypot(wx - p.x, wy - p.y) < Math.max(0.32, p.size)) return { id: p.id };
    }

    for (let i = project.rects.length - 1; i >= 0; i--) {
      const r = project.rects[i];
      if (!visibleLayerIds.has(r.layerId)) continue;
      if (r.kind === 'staircase' && r.layerId === project.activeLayerId) {
        if (wx >= r.x + 0.08 && wx <= r.x + r.w - 0.08 && wy >= r.y + 0.08 && wy <= r.y + r.h - 0.08) {
          return { id: r.id };
        }
      }
    }

    const linePriority = (l: LineElement) => {
      const activeBoost = l.layerId === project.activeLayerId ? 10 : 0;
      const typeBoost =
        l.kind === 'door' ||
        l.kind === 'roller_door' ||
        l.kind === 'window' ||
        l.kind === 'wall_opening' ||
        l.kind === 'sliding_gate'
          ? 5
          : l.kind === 'wall'
          ? 1
          : 3;
      return activeBoost + typeBoost;
    };
    const sortedLines = project.lines
      .filter((l) => visibleLayerIds.has(l.layerId))
      .sort((a, b) => linePriority(a) - linePriority(b));

    for (let i = sortedLines.length - 1; i >= 0; i--) {
      const l = sortedLines[i];
      if (distPointToSegment(wx, wy, l.x1, l.y1, l.x2, l.y2) < 0.32) {
        return { id: l.id };
      }
      if (l.kind === 'door') {
        const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
        const angle = Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
        const hingeAtEnd = l.hingeSide === 'end';
        const hx = hingeAtEnd ? l.x2 : l.x1;
        const hy = hingeAtEnd ? l.y2 : l.y1;
        const baseAngle = hingeAtEnd ? angle + Math.PI : angle;
        const openAngle = baseAngle + (l.swingDir ?? 1) * (Math.PI / 2);
        const lx = hx + Math.cos(openAngle) * len;
        const ly = hy + Math.sin(openAngle) * len;
        if (distPointToSegment(wx, wy, hx, hy, lx, ly) < 0.35) {
          return { id: l.id };
        }
      }
    }

    for (let i = project.rects.length - 1; i >= 0; i--) {
      const r = project.rects[i];
      if (!visibleLayerIds.has(r.layerId)) continue;
      if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) return { id: r.id };
    }

    const floorZones = project.floorZones || [];
    for (let i = floorZones.length - 1; i >= 0; i--) {
      const fz = floorZones[i];
      if (!visibleLayerIds.has(fz.layerId) || fz.points.length < 3) continue;
      if (pointInPoly(wx, wy, fz.points)) return { id: fz.id };
    }

    return null;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ppm = PX_PER_METER * cam.zoom;
    const cx = canvas.width / 2 + cam.x;
    const cy = canvas.height / 2 + cam.y;

    const wToS = (wx: number, wy: number) => ({
      x: cx + wx * ppm,
      y: cy + wy * ppm,
    });

    ctx.fillStyle = '#0d1017';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const refImg = project.referenceImage;
    if (refImg && refImg.visible && bgImgRef.current) {
      ctx.save();
      ctx.globalAlpha = refImg.opacity;
      const origin = wToS(refImg.x, refImg.y);
      ctx.translate(origin.x, origin.y);
      ctx.rotate((refImg.rotationDeg * Math.PI) / 180);
      const aspect = bgImgRef.current.height / Math.max(1, bgImgRef.current.width);
      const drawW = 18 * refImg.scale * ppm;
      const drawH = drawW * aspect;
      ctx.drawImage(bgImgRef.current, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // 2. INFINITE CONFIGURABLE GRID LAYER ON TOP (automatically coarsens when zoomed far out so it never disappears)
    const gMeters = project.gridSizeMeters;
    let stepPx = gMeters * ppm;
    let stepMultiplier = 1;
    while (stepPx < 8) {
      stepPx *= 4;
      stepMultiplier *= 4;
    }
    const startX = Math.floor((-cx) / stepPx) * stepPx + cx;
    const startY = Math.floor((-cy) / stepPx) * stepPx + cy;

    ctx.lineWidth = 1;
    for (let sx = startX; sx < canvas.width; sx += stepPx) {
      const gridIndex = Math.round((sx - cx) / stepPx) * stepMultiplier;
      ctx.strokeStyle =
        gridIndex % 4 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, canvas.height);
      ctx.stroke();
    }
    for (let sy = startY; sy < canvas.height; sy += stepPx) {
      const gridIndex = Math.round((sy - cy) / stepPx) * stepMultiplier;
      ctx.strokeStyle =
        gridIndex % 4 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(canvas.width, sy);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx, cy + 12);
    ctx.stroke();

    const drawHandle = (x: number, y: number, fill = '#fbbf24') => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    const drawLine = (l: LineElement, isPreview = false) => {
      const p1 = wToS(l.x1, l.y1);
      const p2 = wToS(l.x2, l.y2);
      const isSelected = selectedSet.has(l.id);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const lenPx = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);

      ctx.save();
      if (isPreview) ctx.setLineDash([6, 4]);

      if (l.kind === 'wall') {
        const isToRoof = l.wallHeightMode === 'to_roof';
        const isCustomH = l.wallHeightMode === 'custom' && l.wallHeightMeters != null;
        ctx.strokeStyle = isSelected
          ? '#f59e0b'
          : isToRoof
          ? '#5eead4'
          : isCustomH
          ? '#fde68a'
          : '#f1f5f9';
        ctx.lineWidth = Math.max(4, 0.16 * ppm);
        ctx.lineCap = 'square';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        if (!isPreview && (isCustomH || isToRoof) && lenPx > 26) {
          const hLbl = isToRoof
            ? 'TO ROOF'
            : `H: ${formatLength(l.wallHeightMeters!, getDisplayUnits(project), 1)}`;
          ctx.font = 'bold 8.5px sans-serif';
          const bw = Math.max(48, ctx.measureText(hLbl).width + 8);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2 + 12;
          ctx.fillStyle = isToRoof ? 'rgba(13, 148, 136, 0.9)' : 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(mx - bw / 2, my - 6.5, bw, 13);
          ctx.fillStyle = isToRoof ? '#ccfbf1' : '#fde68a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(hLbl, mx, my);
        }
      } else if (l.kind === 'glass') {
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#2dd4bf';
        ctx.lineWidth = Math.max(3, 0.1 * ppm);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      } else if (l.kind === 'fence') {
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#a3e635';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      } else if (l.kind === 'roller_door') {
        const lineW = Math.max(5, 0.18 * ppm);
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#60a5fa';
        ctx.lineWidth = lineW;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Dark ribbed shutter grooves & hood drum box on swingDir side
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (lenPx > 10) {
          const swing = l.swingDir ?? 1;
          const nx = (-dy / lenPx) * swing * 6;
          const ny = (dx / lenPx) * swing * 6;
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(p1.x + nx, p1.y + ny);
          ctx.lineTo(p2.x + nx, p2.y + ny);
          ctx.stroke();
        }

        if (!isPreview && lenPx > 28) {
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          const stTxt =
            l.rollerState === 'closed'
              ? 'ROLLER'
              : l.rollerState === 'open'
              ? 'ROLLER OPEN'
              : 'ROLLER 50%';
          ctx.font = 'bold 8px sans-serif';
          const tw = ctx.measureText(stTxt).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(mx - tw / 2 - 4, my - 17, tw + 8, 12);
          ctx.fillStyle = '#93c5fd';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(stTxt, mx, my - 11);
        }
      } else if (l.kind === 'sliding_gate') {
        const isSwing = l.gateStyle === 'swing';
        const swing = l.swingDir ?? 1;
        const ux = lenPx > 1 ? dx / lenPx : 1;
        const uy = lenPx > 1 ? dy / lenPx : 0;
        const nx = -uy * swing;
        const ny = ux * swing;

        if (isSwing) {
          // Double-leaf swing arcs
          const halfLen = lenPx * 0.48;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, halfLen, Math.min(angle, angle + swing * 1.15), Math.max(angle, angle + swing * 1.15));
          ctx.stroke();
          ctx.beginPath();
          const rev = angle + Math.PI;
          ctx.arc(p2.x, p2.y, halfLen, Math.min(rev, rev - swing * 1.15), Math.max(rev, rev - swing * 1.15));
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = isSelected ? '#f59e0b' : '#34d399';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(
            p1.x + Math.cos(angle + swing * 0.68) * halfLen,
            p1.y + Math.sin(angle + swing * 0.68) * halfLen
          );
          ctx.moveTo(p2.x, p2.y);
          ctx.lineTo(
            p2.x + Math.cos(rev - swing * 0.68) * halfLen,
            p2.y + Math.sin(rev - swing * 0.68) * halfLen
          );
          ctx.stroke();
        } else {
          // Sliding gate track + offset gate panel + slide direction arrow
          const slideDir = l.hingeSide === 'end' ? 1 : -1;
          const off = 5;
          const openFrac = l.gateOpenState === 'closed' ? 0 : l.gateOpenState === 'open' ? 0.85 : 0.45;
          const shift = slideDir * lenPx * openFrac;

          const gx1 = p1.x + nx * off + ux * shift;
          const gy1 = p1.y + ny * off + uy * shift;
          const gx2 = p2.x + nx * off + ux * shift;
          const gy2 = p2.y + ny * off + uy * shift;
          const anchor = slideDir > 0 ? p1 : p2;
          const tipX = slideDir > 0 ? gx2 : gx1;
          const tipY = slideDir > 0 ? gy2 : gy1;

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(anchor.x + nx * off, anchor.y + ny * off);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = isSelected ? '#f59e0b' : '#34d399';
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(gx1, gy1);
          ctx.lineTo(gx2, gy2);
          ctx.stroke();
        }

        // ALWAYS draw BOTH Side Gate Poles at p1 and p2
        const polePx = Math.max(7, (l.gatePoleSize ?? 0.28) * ppm);
        const isRoundPole = l.gatePoleShape === 'round';
        [p1, p2].forEach((pt) => {
          ctx.fillStyle = isSelected ? '#fbbf24' : '#e2e8f0';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          if (isRoundPole) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, polePx / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(pt.x - polePx / 2, pt.y - polePx / 2, polePx, polePx);
            ctx.strokeRect(pt.x - polePx / 2, pt.y - polePx / 2, polePx, polePx);
          }
        });

        if (!isPreview && lenPx > 28) {
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          const lbl = isSwing ? 'SWING GATE' : 'SLIDE GATE';
          ctx.font = 'bold 8px sans-serif';
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = 'rgba(6, 78, 59, 0.9)';
          ctx.fillRect(mx - tw / 2 - 4, my - 17, tw + 8, 12);
          ctx.fillStyle = '#6ee7b7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, mx, my - 11);
        }
      } else if (l.kind === 'balcony') {
        ctx.strokeStyle = isSelected ? '#ffffff' : '#d4a373';
        ctx.lineWidth = Math.max(3.5, 0.14 * ppm);
        ctx.lineCap = 'square';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      } else if (l.kind === 'roof_ridge') {
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#f472b6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      } else if (l.kind === 'floor_slab') {
        ctx.strokeStyle = isSelected ? '#ffffff' : '#f59e0b';
        ctx.lineWidth = isSelected ? 3.5 : 2.5;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (l.kind === 'floor_cut') {
        ctx.strokeStyle = isSelected ? '#ffffff' : '#fb7185';
        ctx.lineWidth = isSelected ? 3.5 : 2.5;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (l.kind === 'window') {
        const isFullWin = l.windowStyle === 'full';
        ctx.strokeStyle = isSelected ? '#f59e0b' : isFullWin ? '#22d3ee' : '#38bdf8';
        ctx.lineWidth = Math.max(4, 0.14 * ppm);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        ctx.strokeStyle = isFullWin ? '#ecfeff' : '#0f172a';
        ctx.lineWidth = isFullWin ? 1.8 : 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        if (lenPx > 8) {
          const swing = l.swingDir ?? 1;
          const nx = -Math.sin(angle) * swing;
          const ny = Math.cos(angle) * swing;
          const hx = l.hingeSide === 'end' ? p2.x : p1.x;
          const hy = l.hingeSide === 'end' ? p2.y : p1.y;
          const mx = (p1.x + p2.x) / 2 + nx * 10;
          const my = (p1.y + p2.y) / 2 + ny * 10;
          ctx.strokeStyle = isFullWin ? '#67e8f9' : '#7dd3fc';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }
        if (isFullWin && lenPx > 22) {
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;
          ctx.font = 'bold 8px sans-serif';
          const tw = ctx.measureText('FULL').width;
          ctx.fillStyle = 'rgba(8, 51, 68, 0.9)';
          ctx.fillRect(midX - tw / 2 - 3, midY - 17, tw + 6, 11);
          ctx.fillStyle = '#67e8f9';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('FULL', midX, midY - 11.5);
        }
      } else if (l.kind === 'wall_opening') {
        const lineW = Math.max(5, 0.16 * ppm);
        // Clear cutout band over wall so the opening is visually unmistakable
        ctx.strokeStyle = '#0d1017';
        ctx.lineWidth = lineW;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const nx = lenPx > 1 ? (-dy / lenPx) * (lineW * 0.48) : 0;
        const ny = lenPx > 1 ? (dx / lenPx) * (lineW * 0.48) : 0;
        ctx.strokeStyle = isSelected ? '#ffffff' : '#fb923c';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(p1.x + nx, p1.y + ny);
        ctx.lineTo(p2.x + nx, p2.y + ny);
        ctx.moveTo(p1.x - nx, p1.y - ny);
        ctx.lineTo(p2.x - nx, p2.y - ny);
        ctx.stroke();
        ctx.setLineDash([]);

        // End jamb ticks
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(p1.x - nx * 1.2, p1.y - ny * 1.2);
        ctx.lineTo(p1.x + nx * 1.2, p1.y + ny * 1.2);
        ctx.moveTo(p2.x - nx * 1.2, p2.y - ny * 1.2);
        ctx.lineTo(p2.x + nx * 1.2, p2.y + ny * 1.2);
        ctx.stroke();

        if (!isPreview && lenPx > 28) {
          const u = getDisplayUnits(project);
          const bLbl =
            (l.openingBottomMode ?? 'custom') === 'floor'
              ? '0'
              : formatLength(l.openingBottomMeters ?? 0.9144, u, 1);
          const tLbl =
            (l.openingTopMode ?? 'custom') === 'wall_top'
              ? 'TOP'
              : formatLength(l.openingTopMeters ?? 2.1336, u, 1);
          const spanText = `OPEN ${bLbl}–${tLbl}`;
          ctx.font = 'bold 8.5px sans-serif';
          const bw = Math.max(58, ctx.measureText(spanText).width + 8);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2 + 13;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(mx - bw / 2, my - 6.5, bw, 13);
          ctx.fillStyle = '#fdba74';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spanText, mx, my);
        }
      } else if (l.kind === 'door') {
        const hingeAtEnd = l.hingeSide === 'end';
        const swing = l.swingDir ?? 1;
        const hx = hingeAtEnd ? p2.x : p1.x;
        const hy = hingeAtEnd ? p2.y : p1.y;
        const baseAngle = hingeAtEnd ? angle + Math.PI : angle;
        const openAngle = baseAngle + swing * (Math.PI / 2);

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = isSelected ? '#ffffff' : '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(openAngle) * lenPx, hy + Math.sin(openAngle) * lenPx);
        ctx.stroke();

        ctx.strokeStyle = isSelected ? 'rgba(255,255,255,0.85)' : 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(hx, hy, lenPx, baseAngle, openAngle, swing < 0);
        ctx.stroke();
      }

      if (isPreview || (isSelected && selectedIds.length === 1)) {
        const meters = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
        const unit = getDisplayUnits(project);
        const label = formatLength(meters, unit, 2);
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2 - 12;
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        const pillW = Math.max(54, ctx.measureText(label).width + 12);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(midX - pillW / 2, midY - 10, pillW, 18);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(label, midX, midY + 3);
      }

      if (isSelected && selectedIds.length === 1 && !isPreview) {
        drawHandle(p1.x, p1.y);
        drawHandle(p2.x, p2.y);
      }

      ctx.restore();
    };

    const drawRect = (r: RectElement, isPreview = false) => {
      const p1 = wToS(r.x, r.y);
      const wPx = r.w * ppm;
      const hPx = r.h * ppm;
      const isSelected = selectedSet.has(r.id);

      ctx.save();
      if (isPreview) ctx.setLineDash([6, 4]);

      if (r.kind === 'balcony') {
        ctx.fillStyle = 'rgba(212, 163, 115, 0.18)';
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#d4a373';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.fillRect(p1.x, p1.y, wPx, hPx);
        ctx.strokeRect(p1.x, p1.y, wPx, hPx);
        ctx.fillStyle = '#e7c697';
        ctx.font = '10px sans-serif';
        ctx.fillText(r.label || 'BALCONY / VERANDA', p1.x + 6, p1.y + 14);
      } else if (r.kind === 'roof_slope') {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.12)';
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#f472b6';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.fillRect(p1.x, p1.y, wPx, hPx);
        ctx.strokeRect(p1.x, p1.y, wPx, hPx);
        ctx.fillStyle = '#f9a8d4';
        ctx.font = '10px sans-serif';
        ctx.fillText(
          r.label || `ROOF (H: ${formatLength(r.peakHeight ?? 2.2, getDisplayUnits(project), 1)})`,
          p1.x + 6,
          p1.y + 14
        );
      } else if (r.kind === 'staircase') {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
        ctx.strokeStyle = isSelected ? '#f59e0b' : '#a78bfa';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.fillRect(p1.x, p1.y, wPx, hPx);
        ctx.strokeRect(p1.x, p1.y, wPx, hPx);

        const dir = r.direction ?? 'up_south';
        const conn = r.floorConnection ?? 'going_up';
        const horizontal = dir === 'up_east' || dir === 'up_west';
        const steps = Math.max(4, Math.round((horizontal ? r.w : r.h) * 3));
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
        ctx.lineWidth = 1;
        for (let i = 1; i < steps; i++) {
          ctx.beginPath();
          if (horizontal) {
            const sx = p1.x + (wPx * i) / steps;
            ctx.moveTo(sx, p1.y);
            ctx.lineTo(sx, p1.y + hPx);
          } else {
            const sy = p1.y + (hPx * i) / steps;
            ctx.moveTo(p1.x, sy);
            ctx.lineTo(p1.x + wPx, sy);
          }
          ctx.stroke();
        }

        const dirArrow =
          dir === 'up_north'
            ? '↑ UP'
            : dir === 'up_south'
            ? '↓ UP'
            : dir === 'up_east'
            ? '→ UP'
            : '← UP';
        const badgeText = `${r.stairLink ? `[${r.stairLink}] ` : ''}${conn === 'going_down' ? 'GOES DOWN' : 'GOES UP'} • ${dirArrow}`;
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const badgeW = Math.max(94, ctx.measureText(badgeText).width + 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.fillRect(p1.x + wPx / 2 - badgeW / 2, p1.y + hPx / 2 - 11, badgeW, 22);
        ctx.fillStyle = conn === 'going_down' ? '#67e8f9' : '#e9d5ff';
        ctx.fillText(badgeText, p1.x + wPx / 2, p1.y + hPx / 2);

        if (r.stairLink) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p1.x + 14, p1.y + 14, 11, 0, Math.PI * 2);
          ctx.fillStyle = '#f59e0b';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
          ctx.fillStyle = '#090d16';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(r.stairLink, p1.x + 14, p1.y + 14.5);
          ctx.restore();
        }

        // Draw draggable FLOOR-TOUCH PIN showing exact end connected to this floor!
        if (!isPreview) {
          const pinWorld = r.floorPin ?? getDefaultStairPin(r);
          const pinScreen = wToS(pinWorld.x, pinWorld.y);
          ctx.save();
          ctx.beginPath();
          ctx.arc(pinScreen.x, pinScreen.y, 8, 0, Math.PI * 2);
          ctx.fillStyle = conn === 'going_down' ? '#06b6d4' : '#10b981';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();

          const pinLabel = r.stairLink ? `PIN • ${r.stairLink}` : 'FLOOR PIN';
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(pinScreen.x - 32, pinScreen.y - 23, 64, 13);
          ctx.fillStyle = conn === 'going_down' ? '#67e8f9' : '#6ee7b7';
          ctx.font = 'bold 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pinLabel, pinScreen.x, pinScreen.y - 16.5);
          ctx.restore();
        }

        // Draw marked Stair Cut Opening + 3-sided Balcony/Glass Railing Box!
        if (!isPreview && r.cutOpeningAbove !== false && r.cutRect && r.cutRect.w > 0.05 && r.cutRect.h > 0.05) {
          const cr = r.cutRect;
          const cp1 = wToS(cr.x, cr.y);
          const cwPx = cr.w * ppm;
          const chPx = cr.h * ppm;
          ctx.save();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.20)';
          ctx.fillRect(cp1.x, cp1.y, cwPx, chPx);
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(cp1.x, cp1.y, cwPx, chPx);
          ctx.setLineDash([]);

          // Highlight the 3 railing sides in amber (open on the arrival side `dir`)
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          if (dir !== 'up_north') {
            ctx.moveTo(cp1.x, cp1.y);
            ctx.lineTo(cp1.x + cwPx, cp1.y);
          }
          if (dir !== 'up_south') {
            ctx.moveTo(cp1.x, cp1.y + chPx);
            ctx.lineTo(cp1.x + cwPx, cp1.y + chPx);
          }
          if (dir !== 'up_west') {
            ctx.moveTo(cp1.x, cp1.y);
            ctx.lineTo(cp1.x, cp1.y + chPx);
          }
          if (dir !== 'up_east') {
            ctx.moveTo(cp1.x + cwPx, cp1.y);
            ctx.lineTo(cp1.x + cwPx, cp1.y + chPx);
          }
          ctx.stroke();

          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(cp1.x + cwPx / 2 - 32, cp1.y + chPx - 16, 64, 13);
          ctx.fillStyle = '#fda4af';
          ctx.font = 'bold 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('CUT + RAIL', cp1.x + cwPx / 2, cp1.y + chPx - 9.5);
          ctx.restore();

          if (isSelected && selectedIds.length === 1) {
            drawHandle(cp1.x, cp1.y, '#fb7185');
            drawHandle(cp1.x + cwPx, cp1.y + chPx, '#fb7185');
          }
        }

        // Draw Top Slab over Staircase Balcony (when enabled)
        if (!isPreview && r.topSlab?.enabled) {
          const tr =
            r.topSlab.rect && r.topSlab.rect.w > 0.05 && r.topSlab.rect.h > 0.05
              ? r.topSlab.rect
              : r.cutOpeningAbove !== false && r.cutRect && r.cutRect.w > 0.05 && r.cutRect.h > 0.05
                ? r.cutRect
                : { x: r.x, y: r.y, w: r.w, h: r.h };
          const tp1 = wToS(tr.x, tr.y);
          const twPx = tr.w * ppm;
          const thPx = tr.h * ppm;
          ctx.save();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.fillRect(tp1.x, tp1.y, twPx, thPx);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(tp1.x, tp1.y, twPx, thPx);
          ctx.setLineDash([]);

          const slabLabel = `SLAB @ ${formatLength(r.topSlab.heightMeters ?? 2.85, getDisplayUnits(project), 1)}`;
          ctx.font = 'bold 8.5px sans-serif';
          const slW = Math.max(66, ctx.measureText(slabLabel).width + 10);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.fillRect(tp1.x + twPx / 2 - slW / 2, tp1.y + 3, slW, 13);
          ctx.fillStyle = '#7dd3fc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(slabLabel, tp1.x + twPx / 2, tp1.y + 9.5);
          ctx.restore();

          if (r.topSlab.rect && isSelected && selectedIds.length === 1) {
            drawHandle(tp1.x, tp1.y, '#38bdf8');
            drawHandle(tp1.x + twPx, tp1.y + thPx, '#38bdf8');
          }
        }
      }

      if (isSelected && selectedIds.length === 1 && !isPreview) {
        drawHandle(p1.x + wPx, p1.y + hPx);
      }

      ctx.restore();
    };

    const drawDevice = (d: DeviceElement) => {
      const pt = wToS(d.x, d.y);
      const isSelected = selectedSet.has(d.id);
      const colors: Record<DeviceElement['kind'], string> = {
        bulb: '#fbbf24',
        fan: '#a78bfa',
        ac: '#38bdf8',
        tv: '#f43f5e',
        strip: '#fb923c',
      };
      const shortLabels: Record<DeviceElement['kind'], string> = {
        bulb: 'B',
        fan: 'F',
        ac: 'AC',
        tv: 'TV',
        strip: 'LED',
      };

      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeStyle = isSelected ? '#ffffff' : colors[d.kind];
      ctx.stroke();

      ctx.fillStyle = colors[d.kind];
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortLabels[d.kind], pt.x, pt.y);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px sans-serif';
      ctx.fillText(d.name, pt.x, pt.y + 21);
      ctx.restore();
    };

    const drawPole = (p: PoleElement) => {
      const pt = wToS(p.x, p.y);
      const isSelected = selectedSet.has(p.id);
      const isToRoof = p.poleHeightMode === 'to_roof';
      const isCustomPole = p.poleHeightMode === 'custom' && p.poleHeightMeters != null;
      const sizePx = Math.max(10, p.size * ppm);

      ctx.save();
      ctx.fillStyle = isSelected
        ? '#ffffff'
        : isToRoof
        ? '#5eead4'
        : isCustomPole
        ? '#fde68a'
        : '#f0cb78';
      ctx.strokeStyle = isSelected
        ? '#38bdf8'
        : isToRoof
        ? '#0f766e'
        : isCustomPole
        ? '#b45309'
        : '#0f172a';
      ctx.lineWidth = isSelected || isToRoof || isCustomPole ? 2.5 : 1.5;

      if (p.shape === 'round') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, sizePx / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(pt.x - sizePx / 2, pt.y - sizePx / 2, sizePx, sizePx);
        ctx.strokeRect(pt.x - sizePx / 2, pt.y - sizePx / 2, sizePx, sizePx);
      }

      if (isToRoof || isCustomPole) {
        const badgeTxt = isToRoof
          ? 'ROOF'
          : `H:${formatLength(p.poleHeightMeters!, getDisplayUnits(project), 1)}`;
        ctx.font = 'bold 7.5px sans-serif';
        const bw = Math.max(30, ctx.measureText(badgeTxt).width + 6);
        ctx.fillStyle = isToRoof ? 'rgba(13, 148, 136, 0.9)' : 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(pt.x - bw / 2, pt.y - sizePx / 2 - 14, bw, 11);
        ctx.fillStyle = isToRoof ? '#ccfbf1' : '#fde68a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeTxt, pt.x, pt.y - sizePx / 2 - 8.5);
      }

      if (p.label) {
        ctx.fillStyle = '#fde68a';
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, pt.x, pt.y + sizePx / 2 + 11);
      }
      ctx.restore();
    };

    const drawCar = (
      c: Pick<VehicleElement, 'id' | 'model' | 'x' | 'y' | 'rotationDeg' | 'color' | 'label'>,
      isPreview = false
    ) => {
      const spec = VEHICLE_SPECS[c.model] || VEHICLE_SPECS.honda_grace_2015;
      const pt = wToS(c.x, c.y);
      const isSelected = !isPreview && selectedSet.has(c.id);
      const rad = ((c.rotationDeg || 0) * Math.PI) / 180;
      const halfL = (spec.lengthM / 2) * ppm;
      const halfW = (spec.widthM / 2) * ppm;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(rad);
      if (isPreview) ctx.globalAlpha = 0.62;

      // Side mirrors
      ctx.fillStyle = c.color || spec.defaultColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(halfL * 0.22 - 4, side * halfW - (side < 0 ? 6 : 0), 8, 6, 2);
        ctx.fill();
        ctx.stroke();
      }

      // Main sedan footprint
      ctx.fillStyle = c.color || spec.defaultColor;
      ctx.strokeStyle = isSelected ? '#38bdf8' : '#1e293b';
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(-halfL, -halfW, halfL * 2, halfW * 2, Math.max(6, ppm * 0.22));
      ctx.fill();
      ctx.stroke();

      // Cabin greenhouse & windshield / rear fastback glass
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(
        -halfL * 0.56,
        -halfW * 0.76,
        halfL * 1.04,
        halfW * 1.52,
        Math.max(4, ppm * 0.14)
      );
      ctx.fill();

      // Painted roof cap inside greenhouse
      ctx.fillStyle = c.color || spec.defaultColor;
      ctx.beginPath();
      ctx.roundRect(
        -halfL * 0.34,
        -halfW * 0.66,
        halfL * 0.56,
        halfW * 1.32,
        Math.max(3, ppm * 0.1)
      );
      ctx.fill();

      // Front headlights (+X nose) & tail lamps (-X tail)
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(halfL - 5, -halfW * 0.74, 5, halfW * 0.34);
      ctx.fillRect(halfL - 5, halfW * 0.4, 5, halfW * 0.34);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-halfL, -halfW * 0.72, 4, halfW * 0.34);
      ctx.fillRect(-halfL, halfW * 0.38, 4, halfW * 0.34);

      // Forward direction chevron on hood
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(halfL * 0.58, -halfW * 0.28);
      ctx.lineTo(halfL * 0.78, 0);
      ctx.lineTo(halfL * 0.58, halfW * 0.28);
      ctx.stroke();

      // Selected dashed bounding highlight + front rotate handle
      if (isSelected) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-halfL - 4, -halfW - 4, halfL * 2 + 8, halfW * 2 + 8);
        ctx.setLineDash([]);

        if (selectedIds.length === 1) {
          const rhX = halfL + 0.72 * ppm;
          ctx.strokeStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(rhX, 0);
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(rhX, 0, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Label inside roof
      const paintLower = (c.color || spec.defaultColor).toLowerCase();
      const isDarkPaint =
        paintLower === '#1b1f26' ||
        paintLower === '#4b5360' ||
        paintLower === '#861d2b' ||
        paintLower === '#1e3c72';
      ctx.fillStyle = isDarkPaint ? '#f8fafc' : '#0f172a';
      ctx.font = `bold ${Math.max(8, Math.min(11, Math.round(ppm * 0.22)))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.label?.trim() || spec.shortLabel, -halfL * 0.06, 0);

      ctx.restore();
    };

    const drawRoofPoint = (rp: RoofPointElement) => {
      const pt = wToS(rp.x, rp.y);
      const isSelected = selectedSet.has(rp.id);
      const levelColors = ['#fbbf24', '#f472b6', '#a78bfa', '#38bdf8', '#34d399'];
      const color = levelColors[Math.max(0, (rp.level - 1) % levelColors.length)];

      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#ffffff' : color;
      ctx.fill();
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rp.level), pt.x, pt.y + 0.5);

      if (rp.label) {
        ctx.fillStyle = color;
        ctx.font = '9px sans-serif';
        ctx.fillText(rp.label, pt.x, pt.y + 20);
      }
      ctx.restore();
    };

    project.layers.forEach((layer) => {
      if (!layer.visible) return;
      ctx.save();
      ctx.globalAlpha = layer.opacity;

      project.rects.filter((r) => r.layerId === layer.id).forEach((r) => drawRect(r));

      // Fill any closed Add Slab polygons on this layer with warm amber hatch + ADD SLAB badge
      const floorSlabLines = project.lines.filter(
        (l) => l.layerId === layer.id && l.kind === 'floor_slab'
      );
      if (floorSlabLines.length >= 3) {
        const slabLoops = extractClosedLoops(floorSlabLines);
        slabLoops.forEach((loop) => {
          if (loop.length < 3) return;
          ctx.save();
          ctx.beginPath();
          loop.forEach((pt, idx) => {
            const sp = wToS(pt.x, pt.y);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.closePath();
          ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
          ctx.fill();

          const cx = loop.reduce((s, p) => s + p.x, 0) / loop.length;
          const cy = loop.reduce((s, p) => s + p.y, 0) / loop.length;
          const sc = wToS(cx, cy);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(sc.x - 34, sc.y - 9, 68, 18);
          ctx.fillStyle = '#fcd34d';
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('ADD SLAB', sc.x, sc.y);
          ctx.restore();
        });
      }

      // Fill any closed Floor Cut void loops on this layer with translucent coral hatch + OPEN VOID badge
      const floorCutLines = project.lines.filter(
        (l) => l.layerId === layer.id && l.kind === 'floor_cut'
      );
      if (floorCutLines.length >= 3) {
        const cutLoops = extractClosedLoops(floorCutLines);
        cutLoops.forEach((loop) => {
          if (loop.length < 3) return;
          ctx.save();
          ctx.beginPath();
          loop.forEach((pt, idx) => {
            const sp = wToS(pt.x, pt.y);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.closePath();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
          ctx.fill();

          const cx = loop.reduce((s, p) => s + p.x, 0) / loop.length;
          const cy = loop.reduce((s, p) => s + p.y, 0) / loop.length;
          const sc = wToS(cx, cy);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(sc.x - 34, sc.y - 9, 68, 18);
          ctx.fillStyle = '#fda4af';
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('OPEN VOID', sc.x, sc.y);
          ctx.restore();
        });
      }

      // Render Split Floor Level % zones for this layer
      (project.floorZones || [])
        .filter((fz) => fz.layerId === layer.id && fz.points.length >= 3)
        .forEach((fz) => {
          const isSel = selectedSet.has(fz.id);
          const pct = fz.wallHeightPercent;
          const isRaised = pct < 100;
          const isSunken = pct > 100;
          ctx.save();
          ctx.beginPath();
          fz.points.forEach((pt, idx) => {
            const sp = wToS(pt.x, pt.y);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.closePath();
          ctx.fillStyle = isRaised
            ? 'rgba(20, 184, 166, 0.22)'
            : isSunken
            ? 'rgba(56, 189, 248, 0.22)'
            : 'rgba(148, 163, 184, 0.14)';
          ctx.fill();
          ctx.strokeStyle = isSel
            ? '#fbbf24'
            : isRaised
            ? '#2dd4bf'
            : isSunken
            ? '#38bdf8'
            : '#94a3b8';
          ctx.lineWidth = isSel ? 2.5 : 1.75;
          ctx.setLineDash([6, 4]);
          ctx.stroke();

          const cx = fz.points.reduce((s, p) => s + p.x, 0) / fz.points.length;
          const cy = fz.points.reduce((s, p) => s + p.y, 0) / fz.points.length;
          const sc = wToS(cx, cy);
          const text = `${fz.label ? `${fz.label} • ` : ''}${pct}% WALL (${
            isRaised ? `↑+${100 - pct}%` : isSunken ? `↓-${pct - 100}%` : 'FLAT'
          })`;
          ctx.font = 'bold 10px sans-serif';
          const tw = Math.max(92, ctx.measureText(text).width + 14);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(sc.x - tw / 2, sc.y - 10, tw, 20);
          ctx.strokeStyle = isSel ? '#fbbf24' : isRaised ? '#2dd4bf' : '#38bdf8';
          ctx.setLineDash([]);
          ctx.lineWidth = 1;
          ctx.strokeRect(sc.x - tw / 2, sc.y - 10, tw, 20);
          ctx.fillStyle = isRaised ? '#99f6e4' : isSunken ? '#bae6fd' : '#e2e8f0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, sc.x, sc.y);
          ctx.restore();
        });

      project.lines
        .filter((l) => l.layerId === layer.id)
        .sort((a, b) => (a.kind === 'wall' ? 0 : 1) - (b.kind === 'wall' ? 0 : 1))
        .forEach((l) => drawLine(l));
      (project.poles || []).filter((p) => p.layerId === layer.id).forEach((p) => drawPole(p));
      (project.cars || []).filter((c) => c.layerId === layer.id).forEach((c) => drawCar(c));
      (project.roofPoints || []).filter((rp) => rp.layerId === layer.id).forEach((rp) => drawRoofPoint(rp));
      project.devices.filter((d) => d.layerId === layer.id).forEach((d) => drawDevice(d));

      ctx.restore();
    });

    // Draw Easiest-L link connectors across visible linked staircases
    const lPaths = getAllStairLPaths(project.rects, project.layers);
    lPaths.forEach((lp) => {
      const sp1 = wToS(lp.p1.x, lp.p1.y);
      const spC = wToS(lp.corner.x, lp.corner.y);
      const sp2 = wToS(lp.p2.x, lp.p2.y);

      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sp1.x, sp1.y);
      if (!lp.isSameBounds) ctx.lineTo(spC.x, spC.y);
      ctx.lineTo(sp2.x, sp2.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint & Corner dots
      [sp1, ...(lp.isSameBounds ? [] : [spC]), sp2].forEach((pt, idx) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, idx === 1 && !lp.isSameBounds ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      const lblPt = lp.isSameBounds
        ? { x: (sp1.x + sp2.x) / 2, y: (sp1.y + sp2.y) / 2 }
        : spC;
      const lbl = lp.isSameBounds ? `LINK ${lp.link} • SAME STAIR` : `LINK ${lp.link} • L-TURN`;
      ctx.font = 'bold 9.5px sans-serif';
      const bw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(lblPt.x - bw / 2, lblPt.y + 10, bw, 15);
      ctx.fillStyle = '#fcd34d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, lblPt.x, lblPt.y + 17.5);
      ctx.restore();
    });

    // Marquee selection box preview
    if (activeTool === 'select' && marqueeStart && marqueeCurrent) {
      const x = Math.min(marqueeStart.x, marqueeCurrent.x);
      const y = Math.min(marqueeStart.y, marqueeCurrent.y);
      const w = Math.abs(marqueeCurrent.x - marqueeStart.x);
      const h = Math.abs(marqueeCurrent.y - marqueeStart.y);
      const p1 = wToS(x, y);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(p1.x, p1.y, w * ppm, h * ppm);
      ctx.strokeRect(p1.x, p1.y, w * ppm, h * ppm);
      ctx.restore();
    }

    if (cursorWorld) {
      const activeAnchor =
        activeTool === 'floor_level' && zonePoints.length > 0
          ? zonePoints[zonePoints.length - 1]
          : lineStart;
      const snapped = snapPoint(cursorWorld, activeAnchor);
      if (drawingStairCutForId && cutRectStart) {
        const x = Math.min(cutRectStart.x, snapped.x);
        const y = Math.min(cutRectStart.y, snapped.y);
        const w = Math.abs(snapped.x - cutRectStart.x);
        const h = Math.abs(snapped.y - cutRectStart.y);
        const cp1 = wToS(x, y);
        ctx.save();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(cp1.x, cp1.y, w * ppm, h * ppm);
        ctx.strokeRect(cp1.x, cp1.y, w * ppm, h * ppm);
        ctx.restore();
      } else if (drawingStairTopSlabForId && slabRectStart) {
        const x = Math.min(slabRectStart.x, snapped.x);
        const y = Math.min(slabRectStart.y, snapped.y);
        const w = Math.abs(snapped.x - slabRectStart.x);
        const h = Math.abs(snapped.y - slabRectStart.y);
        const tp1 = wToS(x, y);
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(tp1.x, tp1.y, w * ppm, h * ppm);
        ctx.strokeRect(tp1.x, tp1.y, w * ppm, h * ppm);
        ctx.restore();
      } else if (activeTool === 'floor_level' && zonePoints.length > 0) {
        ctx.save();
        ctx.beginPath();
        zonePoints.forEach((pt, idx) => {
          const spPt = wToS(pt.x, pt.y);
          if (idx === 0) ctx.moveTo(spPt.x, spPt.y);
          else ctx.lineTo(spPt.x, spPt.y);
        });
        const spCur = wToS(snapped.x, snapped.y);
        ctx.lineTo(spCur.x, spCur.y);
        if (zonePoints.length >= 2) {
          const sp0 = wToS(zonePoints[0].x, zonePoints[0].y);
          ctx.lineTo(sp0.x, sp0.y);
          ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
          ctx.fill();
        }
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();

        zonePoints.forEach((pt, idx) => {
          const spPt = wToS(pt.x, pt.y);
          const nearClose =
            idx === 0 &&
            zonePoints.length >= 3 &&
            Math.hypot(snapped.x - pt.x, snapped.y - pt.y) < 0.35;
          ctx.fillStyle = nearClose ? '#34d399' : idx === 0 ? '#fbbf24' : '#2dd4bf';
          ctx.beginPath();
          ctx.arc(spPt.x, spPt.y, nearClose ? 7 : 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      } else if (activeTool === 'eraser' && eraseStart) {
        const x = Math.min(eraseStart.x, snapped.x);
        const y = Math.min(eraseStart.y, snapped.y);
        const w = Math.abs(snapped.x - eraseStart.x);
        const h = Math.abs(snapped.y - eraseStart.y);
        const p1 = wToS(x, y);
        ctx.save();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.fillRect(p1.x, p1.y, w * ppm, h * ppm);
        ctx.strokeRect(p1.x, p1.y, w * ppm, h * ppm);
        ctx.restore();
      } else if (
        lineStart &&
        [
          'wall',
          'window',
          'wall_opening',
          'door',
          'roller_door',
          'glass',
          'fence',
          'sliding_gate',
          'balcony',
          'floor_slab',
          'floor_cut',
          'roof_ridge',
        ].includes(activeTool)
      ) {
        drawLine(
          {
            id: 'preview',
            layerId: project.activeLayerId,
            kind: activeTool as LineElement['kind'],
            x1: lineStart.x,
            y1: lineStart.y,
            x2: snapped.x,
            y2: snapped.y,
            hingeSide: 'start',
            swingDir: 1,
            ...(activeTool === 'wall' && defaultWallHeightMode === 'custom'
              ? {
                  wallHeightMode: 'custom' as const,
                  wallHeightMeters: defaultWallHeightMeters,
                }
              : activeTool === 'wall' && defaultWallHeightMode === 'to_roof'
              ? { wallHeightMode: 'to_roof' as const }
              : {}),
            ...(activeTool === 'window' && defaultWindowStyle === 'full'
              ? { windowStyle: 'full' as const }
              : {}),
            ...(activeTool === 'roller_door' ? { rollerState: defaultRollerState } : {}),
            ...(activeTool === 'sliding_gate'
              ? {
                  gateStyle: defaultGateStyle,
                  gatePoleShape: defaultGatePoleShape,
                  gatePoleSize: defaultGatePoleSize,
                  gateOpenState: defaultGateOpenState,
                }
              : {}),
            ...(activeTool === 'wall_opening'
              ? {
                  openingBottomMode: defaultOpeningBottomMode,
                  openingBottomMeters: defaultOpeningBottomMeters,
                  openingTopMode: defaultOpeningTopMode,
                  openingTopMeters: defaultOpeningTopMeters,
                }
              : {}),
          },
          true
        );
      } else if (
        rectStart &&
        ['staircase', 'roof_slope'].includes(activeTool)
      ) {
        const x = Math.min(rectStart.x, snapped.x);
        const y = Math.min(rectStart.y, snapped.y);
        const w = Math.abs(snapped.x - rectStart.x);
        const h = Math.abs(snapped.y - rectStart.y);
        drawRect(
          {
            id: 'preview',
            layerId: project.activeLayerId,
            kind: activeTool as RectElement['kind'],
            x,
            y,
            w,
            h,
            direction: activeTool === 'staircase' ? defaultStairDir : undefined,
          },
          true
        );
      }

      if (activeTool === 'car' && !rectStart && !lineStart) {
        drawCar(
          {
            id: 'preview-car',
            model: defaultCarModel,
            x: snapped.x,
            y: snapped.y,
            rotationDeg: defaultCarRotationDeg,
            color: defaultCarColor,
          },
          true
        );
      }

      const sp = wToS(snapped.x, snapped.y);
      ctx.fillStyle = activeTool === 'eraser' ? '#fb7185' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [
    project,
    cam,
    cursorWorld,
    lineStart,
    rectStart,
    cutRectStart,
    drawingStairCutForId,
    slabRectStart,
    drawingStairTopSlabForId,
    zonePoints,
    eraseStart,
    marqueeStart,
    marqueeCurrent,
    activeTool,
    selectedIds,
    imgVersion,
    defaultWindowStyle,
    defaultRollerState,
    defaultGateStyle,
    defaultGatePoleShape,
    defaultGatePoleSize,
    defaultGateOpenState,
    defaultWallHeightMode,
    defaultPoleHeightMode,
    defaultPoleHeightMeters,
    defaultCarModel,
    defaultCarRotationDeg,
    defaultCarColor,
  ]);

  useEffect(() => {
    const onResize = () => setCam((c) => ({ ...c }));
    window.addEventListener('resize', onResize);
    const parent = canvasRef.current?.parentElement;
    const ro = parent ? new ResizeObserver(onResize) : null;
    if (parent && ro) ro.observe(parent);
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, []);

  const buildGroupOrigins = (ids: string[]) => {
    const idSet = new Set(ids);
    const lines: Record<string, { x1: number; y1: number; x2: number; y2: number }> = {};
    const rects: Record<
      string,
      {
        x: number;
        y: number;
        cutRect?: { x: number; y: number; w: number; h: number };
        topSlabRect?: { x: number; y: number; w: number; h: number };
      }
    > = {};
    const poles: Record<string, { x: number; y: number }> = {};
    const cars: Record<string, { x: number; y: number }> = {};
    const roofPoints: Record<string, { x: number; y: number }> = {};
    const floorZones: Record<string, Array<{ x: number; y: number }>> = {};
    const devices: Record<string, { x: number; y: number }> = {};

    project.lines.forEach((l) => {
      if (idSet.has(l.id)) lines[l.id] = { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2 };
    });
    project.rects.forEach((r) => {
      if (idSet.has(r.id)) {
        rects[r.id] = {
          x: r.x,
          y: r.y,
          ...(r.cutRect ? { cutRect: { ...r.cutRect } } : {}),
          ...(r.topSlab?.rect ? { topSlabRect: { ...r.topSlab.rect } } : {}),
        };
      }
    });
    (project.poles || []).forEach((p) => {
      if (idSet.has(p.id)) poles[p.id] = { x: p.x, y: p.y };
    });
    (project.cars || []).forEach((c) => {
      if (idSet.has(c.id)) cars[c.id] = { x: c.x, y: c.y };
    });
    (project.roofPoints || []).forEach((rp) => {
      if (idSet.has(rp.id)) roofPoints[rp.id] = { x: rp.x, y: rp.y };
    });
    (project.floorZones || []).forEach((fz) => {
      if (idSet.has(fz.id)) floorZones[fz.id] = fz.points.map((pt) => ({ ...pt }));
    });
    project.devices.forEach((d) => {
      if (idSet.has(d.id)) devices[d.id] = { x: d.x, y: d.y };
    });
    return { lines, rects, poles, cars, roofPoints, floorZones, devices };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (e.pointerType === 'touch') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          cx: (pts[0].x + pts[1].x) / 2,
          cy: (pts[0].y + pts[1].y) / 2,
        };
        isPanningRef.current = false;
        dragActionRef.current = null;
        setMarqueeStart(null);
        setMarqueeCurrent(null);
        setEraseStart(null);
        setEraseRawStart(null);
        return;
      }
    }

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (activeTool === 'pan' || e.button === 1 || e.button === 2 || spaceDownRef.current) {
      isPanningRef.current = true;
      panLastRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const rawWorld = screenToWorld(sx, sy, canvas);

    if (drawingStairCutForId) {
      const snappedCut = snapPoint(rawWorld, null, e.shiftKey);
      if (!cutRectStart) {
        setCutRectStart(snappedCut);
      } else {
        const x = Math.min(cutRectStart.x, snappedCut.x);
        const y = Math.min(cutRectStart.y, snappedCut.y);
        const w = Math.abs(snappedCut.x - cutRectStart.x);
        const h = Math.abs(snappedCut.y - cutRectStart.y);
        if (w >= 0.15 && h >= 0.15) {
          onUpdateRect(drawingStairCutForId, {
            cutOpeningAbove: true,
            cutRect: { x, y, w: Number(w.toFixed(4)), h: Number(h.toFixed(4)) },
          });
          setCutRectStart(null);
          onFinishDrawStairCut?.();
        }
      }
      return;
    }

    if (drawingStairTopSlabForId) {
      const snappedSlab = snapPoint(rawWorld, null, e.shiftKey);
      if (!slabRectStart) {
        setSlabRectStart(snappedSlab);
      } else {
        const x = Math.min(slabRectStart.x, snappedSlab.x);
        const y = Math.min(slabRectStart.y, snappedSlab.y);
        const w = Math.abs(snappedSlab.x - slabRectStart.x);
        const h = Math.abs(snappedSlab.y - slabRectStart.y);
        if (w >= 0.15 && h >= 0.15) {
          const targetStair = project.rects.find((item) => item.id === drawingStairTopSlabForId);
          onUpdateRect(drawingStairTopSlabForId, {
            topSlab: {
              enabled: true,
              heightMeters: targetStair?.topSlab?.heightMeters ?? 2.85,
              rect: { x, y, w: Number(w.toFixed(4)), h: Number(h.toFixed(4)) },
            },
          });
          setSlabRectStart(null);
          onFinishDrawStairTopSlab?.();
        }
      }
      return;
    }

    if (activeTool === 'eraser') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      setEraseStart(snapped);
      setEraseRawStart(rawWorld);
      return;
    }

    if (activeTool === 'select') {
      const hit = hitTest(rawWorld.x, rawWorld.y, e.pointerType === 'touch');

      if (!hit) {
        // Empty space click-drag -> Start Marquee Box Multi-Selection!
        if (!e.shiftKey) onSelectIds([]);
        setMarqueeStart(rawWorld);
        setMarqueeCurrent(rawWorld);
        return;
      }

      if (hit.handle === 'stair_pin') {
        onSelectIds([hit.id]);
        dragActionRef.current = { kind: 'stair_pin', id: hit.id };
        return;
      }
      if (hit.handle === 'car_rotate') {
        onSelectIds([hit.id]);
        dragActionRef.current = { kind: 'car_rotate', id: hit.id };
        return;
      }
      if (hit.handle === 'p1') {
        dragActionRef.current = { kind: 'line_p1', id: hit.id };
        return;
      }
      if (hit.handle === 'p2') {
        dragActionRef.current = { kind: 'line_p2', id: hit.id };
        return;
      }
      if (hit.handle === 'cut_nw') {
        const r = project.rects.find((item) => item.id === hit.id);
        if (r?.cutRect) {
          dragActionRef.current = {
            kind: 'cut_nw',
            id: hit.id,
            se: { x: r.cutRect.x + r.cutRect.w, y: r.cutRect.y + r.cutRect.h },
          };
        }
        return;
      }
      if (hit.handle === 'cut_se') {
        const r = project.rects.find((item) => item.id === hit.id);
        if (r?.cutRect) {
          dragActionRef.current = {
            kind: 'cut_se',
            id: hit.id,
            nw: { x: r.cutRect.x, y: r.cutRect.y },
          };
        }
        return;
      }
      if (hit.handle === 'slab_nw') {
        const r = project.rects.find((item) => item.id === hit.id);
        if (r?.topSlab?.rect) {
          dragActionRef.current = {
            kind: 'slab_nw',
            id: hit.id,
            se: { x: r.topSlab.rect.x + r.topSlab.rect.w, y: r.topSlab.rect.y + r.topSlab.rect.h },
          };
        }
        return;
      }
      if (hit.handle === 'slab_se') {
        const r = project.rects.find((item) => item.id === hit.id);
        if (r?.topSlab?.rect) {
          dragActionRef.current = {
            kind: 'slab_se',
            id: hit.id,
            nw: { x: r.topSlab.rect.x, y: r.topSlab.rect.y },
          };
        }
        return;
      }
      if (hit.handle === 'br') {
        const r = project.rects.find((item) => item.id === hit.id);
        if (r) dragActionRef.current = { kind: 'rect_br', id: hit.id, orig: { x: r.x, y: r.y } };
        return;
      }

      let nextSelectedIds: string[];
      if (e.shiftKey) {
        nextSelectedIds = selectedSet.has(hit.id)
          ? selectedIds.filter((id) => id !== hit.id)
          : [...selectedIds, hit.id];
        onSelectIds(nextSelectedIds);
        return;
      } else if (selectedSet.has(hit.id) && selectedIds.length > 1) {
        nextSelectedIds = selectedIds;
      } else {
        nextSelectedIds = [hit.id];
        onSelectIds(nextSelectedIds);
      }

      if (nextSelectedIds.length === 1 && project.devices.some((d) => d.id === hit.id)) {
        dragActionRef.current = { kind: 'device', id: hit.id };
        return;
      }

      dragActionRef.current = {
        kind: 'group_move',
        ids: nextSelectedIds,
        startWorld: snapPoint(rawWorld, null, e.shiftKey),
        origins: buildGroupOrigins(nextSelectedIds),
      };
      return;
    }

    const activeAnchor =
      activeTool === 'floor_level' && zonePoints.length > 0
        ? zonePoints[zonePoints.length - 1]
        : lineStart;
    const snapped = snapPoint(rawWorld, activeAnchor, e.shiftKey);

    if (activeTool === 'floor_level') {
      if (zonePoints.length >= 3) {
        const first = zonePoints[0];
        if (Math.hypot(snapped.x - first.x, snapped.y - first.y) < 0.35) {
          onCompleteFloorZone(zonePoints);
          setZonePoints([]);
          return;
        }
      }
      const last = zonePoints[zonePoints.length - 1];
      if (!last || Math.hypot(snapped.x - last.x, snapped.y - last.y) > 0.05) {
        setZonePoints((prev) => [...prev, snapped]);
      }
      return;
    }

    if (
      [
        'wall',
        'window',
        'wall_opening',
        'door',
        'roller_door',
        'glass',
        'fence',
        'sliding_gate',
        'balcony',
        'floor_slab',
        'floor_cut',
        'roof_ridge',
      ].includes(activeTool)
    ) {
      if (!lineStart) {
        setLineStart(snapped);
      } else {
        if (Math.hypot(snapped.x - lineStart.x, snapped.y - lineStart.y) > 0.05) {
          onAddLine({
            layerId: project.activeLayerId,
            kind: activeTool as LineElement['kind'],
            x1: lineStart.x,
            y1: lineStart.y,
            x2: snapped.x,
            y2: snapped.y,
            hingeSide: 'start',
            swingDir: 1,
            ...(activeTool === 'wall' && defaultWallHeightMode === 'custom'
              ? {
                  wallHeightMode: 'custom' as const,
                  wallHeightMeters: defaultWallHeightMeters,
                }
              : activeTool === 'wall' && defaultWallHeightMode === 'to_roof'
              ? { wallHeightMode: 'to_roof' as const }
              : {}),
            ...(activeTool === 'window' && defaultWindowStyle === 'full'
              ? { windowStyle: 'full' as const }
              : {}),
            ...(activeTool === 'roller_door' ? { rollerState: defaultRollerState } : {}),
            ...(activeTool === 'sliding_gate'
              ? {
                  gateStyle: defaultGateStyle,
                  gatePoleShape: defaultGatePoleShape,
                  gatePoleSize: defaultGatePoleSize,
                  gateOpenState: defaultGateOpenState,
                }
              : {}),
            ...(activeTool === 'wall_opening'
              ? {
                  openingBottomMode: defaultOpeningBottomMode,
                  openingBottomMeters:
                    defaultOpeningBottomMode === 'floor' ? 0 : defaultOpeningBottomMeters,
                  openingTopMode: defaultOpeningTopMode,
                  openingTopMeters: defaultOpeningTopMeters,
                }
              : {}),
          });
        }
        const closedLoop =
          (activeTool === 'floor_cut' || activeTool === 'floor_slab') &&
          project.lines.some(
            (l) =>
              l.layerId === project.activeLayerId &&
              l.kind === activeTool &&
              (Math.hypot(l.x1 - snapped.x, l.y1 - snapped.y) < 0.05 ||
                Math.hypot(l.x2 - snapped.x, l.y2 - snapped.y) < 0.05)
          );
        if (
          !closedLoop &&
          (activeTool === 'wall' ||
            activeTool === 'fence' ||
            activeTool === 'balcony' ||
            activeTool === 'floor_slab' ||
            activeTool === 'floor_cut' ||
            activeTool === 'roof_ridge')
        ) {
          setLineStart(snapped);
        } else {
          setLineStart(null);
        }
      }
      return;
    }

    if (['staircase', 'roof_slope'].includes(activeTool)) {
      if (!rectStart) {
        setRectStart(snapped);
      } else {
        const x = Math.min(rectStart.x, snapped.x);
        const y = Math.min(rectStart.y, snapped.y);
        const w = Math.abs(snapped.x - rectStart.x);
        const h = Math.abs(snapped.y - rectStart.y);
        if (w > 0.1 && h > 0.1) {
          const isStair = activeTool === 'staircase';
          const initialPin = isStair
            ? getDefaultStairPin({
                x,
                y,
                w,
                h,
                direction: defaultStairDir,
                floorConnection: defaultStairConnection,
              })
            : undefined;
          onAddRect({
            layerId: project.activeLayerId,
            kind: activeTool as RectElement['kind'],
            x,
            y,
            w,
            h,
            direction: isStair ? defaultStairDir : undefined,
            floorConnection: isStair ? defaultStairConnection : undefined,
            floorPin: initialPin,
            stairLink: isStair && defaultStairLink.trim() ? defaultStairLink.trim().toUpperCase() : undefined,
            cutOpeningAbove: isStair ? defaultStairCutAbove : undefined,
            peakHeight: activeTool === 'roof_slope' ? 2.2 : undefined,
          });
        }
        setRectStart(null);
      }
      return;
    }

    if (activeTool === 'roof_point') {
      onAddRoofPoint({
        layerId: project.activeLayerId,
        x: snapped.x,
        y: snapped.y,
        level: defaultRoofPointLevel,
      });
      return;
    }

    if (activeTool === 'pole') {
      onAddPole({
        layerId: project.activeLayerId,
        x: snapped.x,
        y: snapped.y,
        size: defaultPoleSize,
        shape: defaultPoleShape,
        ...(defaultPoleHeightMode === 'to_roof'
          ? { poleHeightMode: 'to_roof' as const }
          : defaultPoleHeightMode === 'custom'
          ? { poleHeightMode: 'custom' as const, poleHeightMeters: defaultPoleHeightMeters }
          : {}),
      });
      return;
    }

    if (activeTool === 'car') {
      onAddCar({
        layerId: project.activeLayerId,
        model: defaultCarModel,
        x: snapped.x,
        y: snapped.y,
        rotationDeg: defaultCarRotationDeg,
        color: defaultCarColor,
      });
      return;
    }

    if (activeTool.startsWith('device_')) {
      const kind = activeTool.replace('device_', '') as DeviceElement['kind'];
      const count = project.devices.filter((d) => d.kind === kind).length + 1;
      onAddDevice({
        layerId: project.activeLayerId,
        kind,
        x: snapped.x,
        y: snapped.y,
        name: `${kind.toUpperCase()} ${count}`,
        room: 'Room',
        zigbeeTopic: `zigbee2mqtt/${kind}_${count}`,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (e.pointerType === 'touch' && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size >= 2 && pinchRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const nx = (pts[0].x + pts[1].x) / 2;
        const ny = (pts[0].y + pts[1].y) / 2;
        const nd = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const prev = pinchRef.current;
        const rect = canvas.getBoundingClientRect();
        const factor = nd / Math.max(10, prev.dist);
        const dx = nx - prev.cx;
        const dy = ny - prev.cy;
        pinchRef.current = { dist: nd, cx: nx, cy: ny };
        setCam((c) => {
          const nextZoom = Math.max(0.12, Math.min(10.0, c.zoom * factor));
          const sx = nx - rect.left - canvas.width / 2;
          const sy = ny - rect.top - canvas.height / 2;
          const ratio = nextZoom / c.zoom;
          return {
            x: sx - (sx - (c.x + dx)) * ratio,
            y: sy - (sy - (c.y + dy)) * ratio,
            zoom: nextZoom,
          };
        });
        return;
      }
    }

    if (isPanningRef.current) {
      const dx = e.clientX - panLastRef.current.x;
      const dy = e.clientY - panLastRef.current.y;
      panLastRef.current = { x: e.clientX, y: e.clientY };
      setCam((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const rawWorld = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, canvas);
    setCursorWorld(rawWorld);

    if (activeTool === 'select' && marqueeStart) {
      setMarqueeCurrent(rawWorld);
      return;
    }

    const drag = dragActionRef.current;
    if (!drag) return;

    if (drag.kind === 'device') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      onMoveDevice(drag.id, snapped.x, snapped.y);
    } else if (drag.kind === 'car_rotate') {
      const car = (project.cars || []).find((c) => c.id === drag.id);
      if (car) {
        let deg = (Math.atan2(rawWorld.y - car.y, rawWorld.x - car.x) * 180) / Math.PI;
        if (!e.shiftKey) deg = Math.round(deg / 15) * 15;
        deg = ((Math.round(deg) % 360) + 360) % 360;
        onUpdateCar(drag.id, { rotationDeg: deg });
      }
    } else if (drag.kind === 'line_p1') {
      const line = project.lines.find((l) => l.id === drag.id);
      if (line) {
        const snapped = snapPoint(rawWorld, { x: line.x2, y: line.y2 }, e.shiftKey, drag.id);
        onUpdateLine(drag.id, { x1: snapped.x, y1: snapped.y });
      }
    } else if (drag.kind === 'line_p2') {
      const line = project.lines.find((l) => l.id === drag.id);
      if (line) {
        const snapped = snapPoint(rawWorld, { x: line.x1, y: line.y1 }, e.shiftKey, drag.id);
        onUpdateLine(drag.id, { x2: snapped.x, y2: snapped.y });
      }
    } else if (drag.kind === 'cut_nw') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const nx = Math.min(snapped.x, Number((drag.se.x - 0.15).toFixed(4)));
      const ny = Math.min(snapped.y, Number((drag.se.y - 0.15).toFixed(4)));
      onUpdateRect(drag.id, {
        cutOpeningAbove: true,
        cutRect: {
          x: nx,
          y: ny,
          w: Number((drag.se.x - nx).toFixed(4)),
          h: Number((drag.se.y - ny).toFixed(4)),
        },
      });
    } else if (drag.kind === 'cut_se') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.max(0.15, Number((snapped.x - drag.nw.x).toFixed(4)));
      const h = Math.max(0.15, Number((snapped.y - drag.nw.y).toFixed(4)));
      onUpdateRect(drag.id, {
        cutOpeningAbove: true,
        cutRect: { x: drag.nw.x, y: drag.nw.y, w, h },
      });
    } else if (drag.kind === 'slab_nw') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const nx = Math.min(snapped.x, Number((drag.se.x - 0.15).toFixed(4)));
      const ny = Math.min(snapped.y, Number((drag.se.y - 0.15).toFixed(4)));
      const targetStair = project.rects.find((item) => item.id === drag.id);
      onUpdateRect(drag.id, {
        topSlab: {
          enabled: true,
          heightMeters: targetStair?.topSlab?.heightMeters ?? 2.85,
          rect: {
            x: nx,
            y: ny,
            w: Number((drag.se.x - nx).toFixed(4)),
            h: Number((drag.se.y - ny).toFixed(4)),
          },
        },
      });
    } else if (drag.kind === 'slab_se') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.max(0.15, Number((snapped.x - drag.nw.x).toFixed(4)));
      const h = Math.max(0.15, Number((snapped.y - drag.nw.y).toFixed(4)));
      const targetStair = project.rects.find((item) => item.id === drag.id);
      onUpdateRect(drag.id, {
        topSlab: {
          enabled: true,
          heightMeters: targetStair?.topSlab?.heightMeters ?? 2.85,
          rect: { x: drag.nw.x, y: drag.nw.y, w, h },
        },
      });
    } else if (drag.kind === 'rect_br') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.max(0.25, Number((snapped.x - drag.orig.x).toFixed(3)));
      const h = Math.max(0.25, Number((snapped.y - drag.orig.y).toFixed(3)));
      onUpdateRect(drag.id, { w, h });
    } else if (drag.kind === 'stair_pin') {
      const r = project.rects.find((item) => item.id === drag.id);
      if (r) {
        // Clamp dragged Floor-Touch Pin cleanly to the staircase bounds (snapped to edges or grid)
        const snapped = snapPoint(rawWorld, null, e.shiftKey);
        const px = Number(Math.max(r.x, Math.min(r.x + r.w, snapped.x)).toFixed(3));
        const py = Number(Math.max(r.y, Math.min(r.y + r.h, snapped.y)).toFixed(3));
        onUpdateRect(drag.id, { floorPin: { x: px, y: py } });
      }
    } else if (drag.kind === 'group_move') {
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const dx = snapped.x - drag.startWorld.x;
      const dy = snapped.y - drag.startWorld.y;
      onMoveMultiple(drag.ids, dx, dy, drag.origins);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      } else {
        return;
      }
    }
    isPanningRef.current = false;
    dragActionRef.current = null;

    if (drawingStairCutForId && cutRectStart && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const rawWorld = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, canvasRef.current);
      const snappedCut = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.abs(snappedCut.x - cutRectStart.x);
      const h = Math.abs(snappedCut.y - cutRectStart.y);
      if (w >= 0.15 && h >= 0.15) {
        onUpdateRect(drawingStairCutForId, {
          cutOpeningAbove: true,
          cutRect: {
            x: Math.min(cutRectStart.x, snappedCut.x),
            y: Math.min(cutRectStart.y, snappedCut.y),
            w: Number(w.toFixed(4)),
            h: Number(h.toFixed(4)),
          },
        });
        setCutRectStart(null);
        onFinishDrawStairCut?.();
      }
      return;
    }

    if (drawingStairTopSlabForId && slabRectStart && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const rawWorld = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, canvasRef.current);
      const snappedSlab = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.abs(snappedSlab.x - slabRectStart.x);
      const h = Math.abs(snappedSlab.y - slabRectStart.y);
      if (w >= 0.15 && h >= 0.15) {
        const targetStair = project.rects.find((item) => item.id === drawingStairTopSlabForId);
        onUpdateRect(drawingStairTopSlabForId, {
          topSlab: {
            enabled: true,
            heightMeters: targetStair?.topSlab?.heightMeters ?? 2.85,
            rect: {
              x: Math.min(slabRectStart.x, snappedSlab.x),
              y: Math.min(slabRectStart.y, snappedSlab.y),
              w: Number(w.toFixed(4)),
              h: Number(h.toFixed(4)),
            },
          },
        });
        setSlabRectStart(null);
        onFinishDrawStairTopSlab?.();
      }
      return;
    }

    if (activeTool === 'select' && marqueeStart && marqueeCurrent) {
      const box = {
        x: Math.min(marqueeStart.x, marqueeCurrent.x),
        y: Math.min(marqueeStart.y, marqueeCurrent.y),
        w: Math.abs(marqueeCurrent.x - marqueeStart.x),
        h: Math.abs(marqueeCurrent.y - marqueeStart.y),
      };
      if (box.w > 0.08 || box.h > 0.08) {
        const visibleLayerIds = new Set(project.layers.filter((l) => l.visible).map((l) => l.id));
        const matched: string[] = e.shiftKey ? [...selectedIds] : [];
        const addIf = (id: string) => {
          if (!matched.includes(id)) matched.push(id);
        };

        project.lines.forEach((l) => {
          if (!visibleLayerIds.has(l.layerId)) return;
          if (segmentIntersectsBox(l.x1, l.y1, l.x2, l.y2, box)) addIf(l.id);
        });
        project.rects.forEach((r) => {
          if (!visibleLayerIds.has(r.layerId)) return;
          const overlaps =
            r.x <= box.x + box.w &&
            r.x + r.w >= box.x &&
            r.y <= box.y + box.h &&
            r.y + r.h >= box.y;
          if (overlaps) addIf(r.id);
        });
        (project.poles || []).forEach((p) => {
          if (!visibleLayerIds.has(p.layerId)) return;
          if (p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h) {
            addIf(p.id);
          }
        });
        (project.cars || []).forEach((c) => {
          if (!visibleLayerIds.has(c.layerId)) return;
          if (c.x >= box.x && c.x <= box.x + box.w && c.y >= box.y && c.y <= box.y + box.h) {
            addIf(c.id);
          }
        });
        (project.roofPoints || []).forEach((rp) => {
          if (!visibleLayerIds.has(rp.layerId)) return;
          if (rp.x >= box.x && rp.x <= box.x + box.w && rp.y >= box.y && rp.y <= box.y + box.h) {
            addIf(rp.id);
          }
        });
        (project.floorZones || []).forEach((fz) => {
          if (!visibleLayerIds.has(fz.layerId) || fz.points.length < 3) return;
          const anyIn = fz.points.some(
            (pt) => pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h
          );
          const anyEdgeHits = fz.points.some((pt, idx) => {
            const nxt = fz.points[(idx + 1) % fz.points.length];
            return segmentIntersectsBox(pt.x, pt.y, nxt.x, nxt.y, box);
          });
          if (anyIn || anyEdgeHits || pointInPoly(box.x + box.w / 2, box.y + box.h / 2, fz.points)) {
            addIf(fz.id);
          }
        });
        project.devices.forEach((d) => {
          if (!visibleLayerIds.has(d.layerId)) return;
          if (d.x >= box.x && d.x <= box.x + box.w && d.y >= box.y && d.y <= box.y + box.h) {
            addIf(d.id);
          }
        });
        onSelectIds(matched);
      }
      setMarqueeStart(null);
      setMarqueeCurrent(null);
      return;
    }

    if (activeTool === 'eraser' && eraseStart && eraseRawStart && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const rawWorld = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, canvasRef.current);
      const snapped = snapPoint(rawWorld, null, e.shiftKey);
      const w = Math.abs(snapped.x - eraseStart.x);
      const h = Math.abs(snapped.y - eraseStart.y);

      if (Math.hypot(rawWorld.x - eraseRawStart.x, rawWorld.y - eraseRawStart.y) < 0.2 || (w < 0.15 && h < 0.15)) {
        const hit = hitTest(rawWorld.x, rawWorld.y);
        if (hit) onErasePoint(hit.id);
      } else {
        onEraseBox({
          x: Math.min(eraseStart.x, snapped.x),
          y: Math.min(eraseStart.y, snapped.y),
          w,
          h,
        });
      }
      setEraseStart(null);
      setEraseRawStart(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCam((c) => {
      const nextZoom = Math.max(0.12, Math.min(10.0, c.zoom * factor));
      if (!canvas) return { ...c, zoom: nextZoom };
      // Zoom smoothly centered around cursor position
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left - canvas.width / 2;
      const sy = e.clientY - rect.top - canvas.height / 2;
      const ratio = nextZoom / c.zoom;
      return {
        x: sx - (sx - c.x) * ratio,
        y: sy - (sy - c.y) * ratio,
        zoom: nextZoom,
      };
    });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full block touch-none ${
          activeTool === 'pan'
            ? 'cursor-grab active:cursor-grabbing'
            : activeTool === 'select'
            ? 'cursor-default'
            : 'cursor-crosshair'
        }`}
      />
      {activeTool === 'floor_level' && zonePoints.length >= 3 && (
        <button
          type="button"
          onClick={() => {
            onCompleteFloorZone(zonePoints);
            setZonePoints([]);
          }}
          className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 text-xs font-bold shadow-xl"
        >
          ✓ Close Area & Set Wall %
        </button>
      )}
      {/* Bottom-Right Quick Zoom & Reset View Controls */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-slate-900/90 border border-slate-700/70 p-1 rounded-lg backdrop-blur text-xs">
        <button
          type="button"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.12, c.zoom * 0.8) }))}
          className="px-2 py-1 rounded hover:bg-slate-800 text-slate-200 font-bold"
          title="Zoom Out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => setCam({ x: 0, y: 0, zoom: 1.0 })}
          className="px-2 py-1 rounded hover:bg-slate-800 text-slate-300 font-mono text-[11px]"
          title="Reset Pan & Zoom to Center"
        >
          {Math.round(cam.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setCam((c) => ({ ...c, zoom: Math.min(10.0, c.zoom * 1.25) }))}
          className="px-2 py-1 rounded hover:bg-slate-800 text-slate-200 font-bold"
          title="Zoom In"
        >
          +
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-2 text-[11px] text-slate-300 bg-slate-900/85 border border-slate-700/60 px-2.5 py-1.5 rounded-lg backdrop-blur max-w-[calc(100%-150px)]">
        <span className="truncate">
          {(() => {
            const unit = getDisplayUnits(project);
            if (!cursorWorld) return `Grid: ${formatCompactScale(project.gridSizeMeters, unit)}`;
            const s = snapPoint(cursorWorld, lineStart);
            return `${formatLength(s.x, unit, 2)}, ${formatLength(s.y, unit, 2)}`;
          })()}
        </span>
        <span className="hidden sm:inline">•</span>
        <span className="hidden sm:inline">
          Grid: {formatCompactScale(project.gridSizeMeters, getDisplayUnits(project))}
        </span>
        <span className="hidden md:inline">•</span>
        <span className="hidden md:inline text-amber-300">
          {activeTool === 'pan'
            ? 'Move Grid: drag anywhere to pan freely'
            : activeTool === 'eraser'
            ? 'Eraser: tap item or drag box to erase parts'
            : 'Select: tap item or drag box (Pinch / Move Grid to pan)'}
        </span>
      </div>
    </div>
  );
};
