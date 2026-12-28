import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Fan,
  Home,
  Layers,
  Lightbulb,
  Moon,
  PenTool,
  Power,
  PowerOff,
  RotateCw,
  Share2,
  Snowflake,
  Sparkles,
  Sun,
  Tv,
  Download,
} from 'lucide-react';
import { LineElement, RectElement, RoofPointElement } from '../types';
import {
  buildContinuousWallRuns,
  buildRoofLayerGeometry,
  CadBlueprintExport,
  ContinuousWallRun,
  getBlueprintBounds,
  getFloorOffsetAtPoint,
  getFloorSplitZones,
  getMinFloorOffsetForSegment,
  mergeCollinearSegments,
  Point2D,
  resolveStaircasePlans,
  SlabPolygon,
  splitWallByOpenings,
  splitWallRunsByFloorZones,
} from '../utils/cadGeometry';
import { buildLandscapedGarden } from '../../../shared/gardenBuilder';
import {
  createFloorLightmap,
  FloorLightmapHandle,
  LightSeg2D,
  patchMaterialWithFloorLightmap,
  RoomLightSource,
} from '../../../shared/roomLightOcclusion';
import {
  computeWallTopProfile,
  extractRoofTriangles,
  extractSlabCeilingTriangles,
  getRoofCeilingAtXZ,
  getRoofTrianglesForFloor,
  minTopYInSpan,
  RoofTri3D,
  thickenRoofPositions,
} from '../../../shared/roofWallClipper';
import {
  createArchitecturalMaterials,
  createNaturalSkyDome,
  createSkyEnvironmentTexture,
} from '../../../shared/realisticMaterials';
import { addGateWithPoles3D, addRollerDoor3D } from '../../../shared/gateAndRollerBuilder';
import { addCar3D } from '../../../shared/carBuilder';
import { resolveRoofLayerHeights, UpperFloorCoverageInfo } from '../../../shared/roofGeometryBuilder';

interface RuntimeDevice {
  id: string;
  name: string;
  room: string;
  floor: number;
  kind: 'bulb' | 'fan' | 'ac' | 'tv' | 'strip';
  on: boolean;
  x: number;
  z: number;
}

interface DeviceVisual {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  pointLight?: THREE.PointLight;
  lightStrength?: number;
  fanBlades?: THREE.Group;
  fanSpeed: number;
  ringMat: THREE.MeshBasicMaterial;
}

interface RoofLayerRuntime {
  group: THREE.Group;
  parentFloorIndex: number;
  roofOrder: number;
}

interface CadHome3DViewProps {
  blueprint: CadBlueprintExport;
  onBackTo2D: () => void;
  onExportJson: () => void;
}

const STORY_HEIGHT = 3.0;
const WALL_HEIGHT = 2.85;
const SLAB_THICKNESS = 0.16;

export const CadHome3DView: React.FC<CadHome3DViewProps> = ({
  blueprint,
  onBackTo2D,
  onExportJson,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const floorLayers = useMemo(
    () =>
      [...blueprint.layers]
        .filter((l) => l.kind === 'floor')
        .sort((a, b) => a.elevationMeters - b.elevationMeters),
    [blueprint]
  );

  const [devices, setDevices] = useState<RuntimeDevice[]>([]);
  const [viewMode, setViewMode] = useState<string>('all');
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>('night');
  const [autoRotate, setAutoRotate] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [lastEvent, setLastEvent] = useState<string>('Generated 3D Model from Live 2D Blueprint');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  // Sync devices from blueprint when entering 3D view or blueprint changes
  useEffect(() => {
    const floorMap = new Map<string, number>();
    floorLayers.forEach((l, idx) => floorMap.set(l.id, idx));

    const mapped: RuntimeDevice[] = (blueprint.smartDevices || []).map((sd, idx) => ({
      id: sd.id || `dev-${idx}`,
      name: sd.name || `Smart ${sd.kind.toUpperCase()}`,
      room: sd.room || floorLayers[floorMap.get(sd.layerId) ?? 0]?.name || 'Room',
      floor: floorMap.get(sd.layerId) ?? 0,
      kind: sd.kind,
      on: sd.kind === 'bulb' || sd.kind === 'strip',
      x: sd.x,
      z: sd.y,
    }));
    setDevices(mapped);
  }, [blueprint, floorLayers]);

  const toggleDevice = (id: string) => {
    setDevices((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const nextOn = !d.on;
        setLastEvent(`${d.name} turned ${nextOn ? 'ON' : 'OFF'}`);
        return { ...d, on: nextOn };
      })
    );
  };

  const applyScene = (sceneType: 'evening' | 'night' | 'showcase' | 'all_off') => {
    setDevices((prev) =>
      prev.map((d) => {
        if (sceneType === 'all_off') return { ...d, on: false };
        if (sceneType === 'showcase') return { ...d, on: true };
        if (sceneType === 'evening') {
          return { ...d, on: d.kind === 'bulb' || d.kind === 'strip' || d.kind === 'tv' };
        }
        return { ...d, on: d.kind === 'ac' || d.kind === 'strip' };
      })
    );
    const labelMap = {
      evening: 'Evening Scene',
      night: 'Night Scene',
      showcase: 'All Lights Showcase',
      all_off: 'All Devices Off',
    };
    setLastEvent(`${labelMap[sceneType]} Activated`);
  };

  const buildCustomerAppUrl = (customerOnly = false) => {
    const json = JSON.stringify(blueprint);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    const suffix = customerOnly ? '&app=1' : '';
    if (window.location.pathname.startsWith('/cad')) {
      return `${window.location.origin}/#cad=${encoded}${suffix}`;
    }
    const targetHost = window.location.hostname || 'localhost';
    return `${window.location.protocol}//${targetHost}:5173/#cad=${encoded}${suffix}`;
  };

  const openInCustomerApp = () => {
    try {
      window.open(buildCustomerAppUrl(false), '_blank');
    } catch {
      onExportJson();
    }
  };

  const copyCustomerAppLink = async () => {
    try {
      const url = buildCustomerAppUrl(true);
      await navigator.clipboard.writeText(url);
      setLastEvent('Copied Standalone Customer App Link!');
    } catch {
      openInCustomerApp();
    }
  };

  const propsRef = useRef({
    devices,
    viewMode,
    timeOfDay,
    autoRotate,
    selectedDeviceId,
    onToggleDevice: toggleDevice,
    onSelectDevice: setSelectedDeviceId,
  });
  propsRef.current = {
    devices,
    viewMode,
    timeOfDay,
    autoRotate,
    selectedDeviceId,
    onToggleDevice: toggleDevice,
    onSelectDevice: setSelectedDeviceId,
  };

  const floorGroupsRef = useRef<THREE.Group[]>([]);
  const roofLayersRef = useRef<RoofLayerRuntime[]>([]);
  const deviceVisualsRef = useRef<Map<string, DeviceVisual>>(new Map());
  const floorLightmapsRef = useRef<Array<FloorLightmapHandle>>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    floorGroupsRef.current = [];
    roofLayersRef.current = [];
    floorLightmapsRef.current = [];

    const bounds = getBlueprintBounds(blueprint);
    const numFloors = Math.max(1, floorLayers.length);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1220');
    scene.fog = new THREE.FogExp2('#0b1220', 0.0082);

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const initAspect = initW / initH;
    const initFov = initAspect < 1 ? Math.min(64, 40 / Math.max(0.62, initAspect)) : 40;
    const camera = new THREE.PerspectiveCamera(initFov, initAspect, 0.1, 180);
    const camDist = Math.max(18, bounds.span * 1.38);
    camera.position.set(
      bounds.cx + camDist * 0.56,
      Math.max(18, numFloors * 4.5 + camDist * 0.45),
      bounds.cz + camDist * 0.96
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const skyEnvRt = createSkyEnvironmentTexture(THREE, renderer);
    scene.environment = skyEnvRt.texture;
    scene.environmentIntensity = 0.2;

    const skyDome = createNaturalSkyDome(THREE);
    skyDome.group.position.set(bounds.cx, 0, bounds.cz);
    scene.add(skyDome.group);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 8;
    controls.maxDistance = Math.max(55, bounds.span * 3);
    controls.target.set(bounds.cx, Math.max(2.0, numFloors * 1.35), bounds.cz);

    const hemiLight = new THREE.HemisphereLight('#c8e2ff', '#161412', 0.22);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight('#c9dbf7', 0.24);
    dirLight.position.set(bounds.cx + 22, 22, bounds.cz + 18);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(4096, 4096);
    dirLight.shadow.bias = -0.00025;
    dirLight.shadow.normalBias = 0.018;
    const d = Math.max(20, bounds.span * 0.92);
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 90;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight('#b8d4f5', 0.16);
    rimLight.position.set(bounds.cx - 18, 14, bounds.cz - 16);
    scene.add(rimLight);

    const floorSplitZonesList = floorLayers.map((fl) =>
      getFloorSplitZones(blueprint, fl.id, WALL_HEIGHT)
    );
    const groundSplitZones = floorSplitZonesList[0] || [];
    const allFloorSlabs = floorSplitZonesList.flatMap((zones) =>
      zones.flatMap((z) => [...z.interior, ...z.outdoor])
    );
    const garden = buildLandscapedGarden(THREE, {
      bounds,
      groundSplitZones,
      allFloorSlabs,
      slabThickness: SLAB_THICKNESS,
      maxAnisotropy: maxAniso,
    });
    scene.add(garden.group);

    const dayBg = new THREE.Color('#dce8f4');
    const nightBg = new THREE.Color('#0b1220');
    const daySun = new THREE.Color('#fff0d6');
    const nightSun = new THREE.Color('#c9dbf7');
    const dayHemiSky = new THREE.Color('#c8e2ff');
    const nightHemiSky = new THREE.Color('#88a8d8');
    const dayHemiGround = new THREE.Color('#6e6a59');
    const nightHemiGround = new THREE.Color('#161412');

    const archMats = createArchitecturalMaterials(THREE, maxAniso);
    const {
      floorMat,
      balconyMat,
      woodMat,
      wallMat,
      wallTrimMat,
      glassMat,
      goldMat,
      fenceMat,
      steelCurtainMat,
      roofMaterials,
    } = archMats;

    const addSlab = (
      parent: THREE.Group,
      slab: SlabPolygon,
      mat: THREE.Material,
      thickness = SLAB_THICKNESS,
      topY = 0
    ) => {
      if (slab.outline.length < 3) return;
      const shape = new THREE.Shape();
      slab.outline.forEach((pt: Point2D, idx: number) => {
        if (idx === 0) shape.moveTo(pt.x, -pt.y);
        else shape.lineTo(pt.x, -pt.y);
      });
      shape.closePath();

      if (slab.holes) {
        slab.holes.forEach((hole) => {
          if (hole.length < 3) return;
          const path = new THREE.Path();
          hole.forEach((pt, idx) => {
            if (idx === 0) path.moveTo(pt.x, -pt.y);
            else path.lineTo(pt.x, -pt.y);
          });
          path.closePath();
          shape.holes.push(path);
        });
      }

      const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = topY - thickness;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      parent.add(mesh);
    };

    const addSegmentBox = (
      parent: THREE.Group,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      height: number,
      thickness: number,
      centerY: number,
      mat: THREE.Material,
      castShadow = true
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 0.02) return;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, thickness), mat);
      mesh.position.set((x1 + x2) / 2, centerY, (y1 + y2) / 2);
      mesh.rotation.y = -Math.atan2(dy, dx);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };

    const addBeam3DWithMat = (
      parent: THREE.Group,
      p1: [number, number, number],
      p2: [number, number, number],
      width: number,
      height: number,
      mat: THREE.Material
    ) => {
      const v1 = new THREE.Vector3(...p1);
      const v2 = new THREE.Vector3(...p2);
      const dist = v1.distanceTo(v2);
      if (dist < 0.02) return;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(width, height, dist), mat);
      beam.position.copy(v1).add(v2).multiplyScalar(0.5);
      beam.lookAt(v2);
      parent.add(beam);
    };

    const addContinuousWallMesh = (
      parent: THREE.Group,
      run: ContinuousWallRun,
      yBase = 0,
      wallTopY = WALL_HEIGHT,
      mat: THREE.Material = wallMat,
      floorRoofTris: RoofTri3D[] = []
    ) => {
      const L = run.length;
      if (L < 0.05) return;
      const topProfile = computeWallTopProfile(
        floorRoofTris,
        run.x1,
        run.y1,
        run.x2,
        run.y2,
        yBase,
        wallTopY,
        !!run.fillToRoof
      );
      const availH = Math.max(0.3, wallTopY - yBase);
      const baseDoorH = Math.min(yBase + 2.1, wallTopY - Math.min(0.25, availH * 0.16));
      const shape = new THREE.Shape();

      const validDoors = run.doors
        .map(([ds, de]) => ({
          ds,
          de,
          h: Math.min(baseDoorH, minTopYInSpan(topProfile, ds, de) - 0.06),
        }))
        .filter((d) => d.h > yBase + 0.35);

      const interiorHoles: Array<{ s: number; e: number; bottomY: number; topY: number }> = [];
      const topNotches: Array<{ s: number; e: number; y: number }> = [];

      const winSill = yBase + Math.min(0.9, availH * 0.32);
      const winHead = Math.min(
        wallTopY - Math.min(0.18, availH * 0.12),
        yBase + Math.min(2.3, availH * 0.86)
      );
      run.windows.forEach(([ws, we]) => {
        const s = Math.max(0.02, ws);
        const e = Math.min(L - 0.02, we);
        const clippedHead = Math.min(winHead, minTopYInSpan(topProfile, s, e) - 0.08);
        if (e - s > 0.05 && clippedHead - winSill > 0.15) {
          interiorHoles.push({ s, e, bottomY: winSill, topY: clippedHead });
        }
      });

      (run.fullWindows || []).forEach(([ws, we]) => {
        const h = Math.min(winHead, minTopYInSpan(topProfile, ws, we) - 0.06);
        if (we - ws > 0.05 && h > yBase + 0.15) {
          validDoors.push({ ds: ws, de: we, h });
        }
      });

      const baseRollerH = Math.min(yBase + 2.4, wallTopY - Math.min(0.2, availH * 0.14));
      (run.rollerDoors || []).forEach(([rs, re]) => {
        const h = Math.min(baseRollerH, minTopYInSpan(topProfile, rs, re) - 0.06);
        if (re - rs > 0.05 && h > yBase + 0.45) {
          validDoors.push({ ds: rs, de: re, h });
        }
      });

      (run.openings || []).forEach((op) => {
        const localTopMax = minTopYInSpan(topProfile, op.s, op.e);
        const reachesTop = op.topMode === 'wall_top' || yBase + op.topOffset >= localTopMax - 0.04;
        const startsAtFloor = op.bottomMode === 'floor' || op.bottomOffset <= 0.04;

        if (startsAtFloor && !reachesTop) {
          const h = Math.min(yBase + op.topOffset, localTopMax - 0.04);
          if (h > yBase + 0.08) validDoors.push({ ds: op.s, de: op.e, h });
        } else if (!startsAtFloor && reachesTop) {
          const ny = Math.max(yBase + 0.04, Math.min(yBase + op.bottomOffset, localTopMax - 0.05));
          topNotches.push({ s: op.s, e: op.e, y: ny });
        } else if (!startsAtFloor && !reachesTop) {
          const s = Math.max(0.02, op.s);
          const e = Math.min(L - 0.02, op.e);
          const bY = yBase + op.bottomOffset;
          const tY = Math.min(yBase + op.topOffset, minTopYInSpan(topProfile, s, e) - 0.04);
          if (e - s > 0.05 && tY - bY > 0.06) {
            interiorHoles.push({ s, e, bottomY: bY, topY: tY });
          }
        }
      });

      validDoors.sort((a, b) => a.ds - b.ds);

      const firstStartsAtZero = validDoors.length > 0 && validDoors[0].ds <= 0.02;
      let endsAtL = false;

      if (firstStartsAtZero) shape.moveTo(0, validDoors[0].h);
      else shape.moveTo(0, yBase);

      validDoors.forEach(({ ds, de, h: doorH }, idx) => {
        const reachesEnd = de >= L - 0.02;
        if (idx === 0 && firstStartsAtZero) {
          if (reachesEnd) {
            shape.lineTo(L, doorH);
            endsAtL = true;
          } else {
            shape.lineTo(de, doorH);
            shape.lineTo(de, yBase);
          }
        } else {
          shape.lineTo(ds, yBase);
          shape.lineTo(ds, doorH);
          if (reachesEnd) {
            shape.lineTo(L, doorH);
            endsAtL = true;
          } else {
            shape.lineTo(de, doorH);
            shape.lineTo(de, yBase);
          }
        }
      });

      const sampleTopAt = (pos: number): number => {
        for (let i = 0; i < topProfile.length - 1; i++) {
          const a = topProfile[i];
          const b = topProfile[i + 1];
          if (pos <= b.s + 1e-4 || i === topProfile.length - 2) {
            const span = Math.max(1e-5, b.s - a.s);
            const t = Math.max(0, Math.min(1, (pos - a.s) / span));
            return a.y + (b.y - a.y) * t;
          }
        }
        return topProfile[topProfile.length - 1]?.y ?? wallTopY;
      };

      topNotches.sort((a, b) => a.s - b.s);
      let finalTopProfile = topProfile;
      if (topNotches.length > 0) {
        const built: Array<{ s: number; y: number }> = [];
        let cursor = 0;
        for (const nt of topNotches) {
          const ns = Math.max(0, Math.min(L, nt.s));
          const ne = Math.max(ns, Math.min(L, nt.e));
          if (ne - ns < 0.04) continue;
          if (ns > cursor + 0.01) {
            if (built.length === 0) built.push({ s: cursor, y: sampleTopAt(cursor) });
            for (const pt of topProfile) {
              if (pt.s > cursor + 0.005 && pt.s < ns - 0.005) built.push(pt);
            }
          }
          const leftH = sampleTopAt(ns);
          if (ns > 0.01 && leftH > nt.y + 0.02) built.push({ s: ns, y: leftH });
          built.push({ s: ns, y: nt.y });
          built.push({ s: ne, y: nt.y });
          const rightH = sampleTopAt(ne);
          if (ne < L - 0.01 && rightH > nt.y + 0.02) built.push({ s: ne, y: rightH });
          cursor = Math.max(cursor, ne);
        }
        if (cursor < L - 0.01) {
          for (const pt of topProfile) {
            if (pt.s > cursor + 0.005 && pt.s < L - 0.005) built.push(pt);
          }
          built.push({ s: L, y: sampleTopAt(L) });
        }
        if (built.length >= 2) finalTopProfile = built;
      }

      if (!endsAtL) shape.lineTo(L, yBase);
      for (let i = finalTopProfile.length - 1; i >= 0; i--) {
        shape.lineTo(finalTopProfile[i].s, finalTopProfile[i].y);
      }
      shape.closePath();

      interiorHoles.forEach(({ s, e, bottomY, topY }) => {
        const hole = new THREE.Path();
        hole.moveTo(s, bottomY);
        hole.lineTo(e, bottomY);
        hole.lineTo(e, topY);
        hole.lineTo(s, topY);
        hole.closePath();
        shape.holes.push(hole);
      });

      const thickness = 0.15;
      const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
      geo.translate(-L / 2, 0, -thickness / 2);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((run.x1 + run.x2) / 2, 0, (run.y1 + run.y2) / 2);
      mesh.rotation.y = -Math.atan2(run.y2 - run.y1, run.x2 - run.x1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);

      const hasRoofOverWallSpan = (sx1: number, sz1: number, sx2: number, sz2: number, topY: number) => {
        if (floorRoofTris.length === 0) return false;
        const checks = [0.15, 0.5, 0.85];
        return checks.some((f) => {
          const cx = sx1 + (sx2 - sx1) * f;
          const cz = sz1 + (sz2 - sz1) * f;
          const ceil = getRoofCeilingAtXZ(floorRoofTris, cx, cz, yBase, topY + 0.25);
          return ceil !== null && Math.abs(ceil - topY) < 0.25;
        });
      };

      if (finalTopProfile.length === 2 && Math.abs(finalTopProfile[0].y - finalTopProfile[1].y) < 0.01 && topNotches.length === 0) {
        if (!run.fillToRoof && !hasRoofOverWallSpan(run.x1, run.y1, run.x2, run.y2, finalTopProfile[0].y)) {
          addSegmentBox(parent, run.x1, run.y1, run.x2, run.y2, 0.04, 0.16, finalTopProfile[0].y, wallTrimMat, false);
        }
      } else {
        const ux = run.x2 - run.x1;
        const uz = run.y2 - run.y1;
        for (let i = 0; i < finalTopProfile.length - 1; i++) {
          const a = finalTopProfile[i];
          const b = finalTopProfile[i + 1];
          if (b.s - a.s < 0.02) continue;
          const midS = (a.s + b.s) / 2;
          if (topNotches.some((nt) => midS >= nt.s && midS <= nt.e)) continue;
          const fA = a.s / L;
          const fB = b.s / L;
          const sx1 = run.x1 + ux * fA;
          const sz1 = run.y1 + uz * fA;
          const sx2 = run.x1 + ux * fB;
          const sz2 = run.y1 + uz * fB;
          const midY = (a.y + b.y) / 2;
          if (run.fillToRoof || hasRoofOverWallSpan(sx1, sz1, sx2, sz2, midY)) continue;
          addBeam3DWithMat(
            parent,
            [sx1, a.y, sz1],
            [sx2, b.y, sz2],
            0.16,
            0.04,
            wallTrimMat
          );
        }
      }
    };

    const addBeam3D = (
      parent: THREE.Group,
      p1: [number, number, number],
      p2: [number, number, number],
      size = 0.055
    ) => {
      const v1 = new THREE.Vector3(...p1);
      const v2 = new THREE.Vector3(...p2);
      const dist = v1.distanceTo(v2);
      if (dist < 0.02) return;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(size, size, dist), goldMat);
      beam.position.copy(v1).add(v2).multiplyScalar(0.5);
      beam.lookAt(v2);
      parent.add(beam);
    };

    const floorIdToIndex = new Map<string, number>();
    floorLayers.forEach((fl, idx) => floorIdToIndex.set(fl.id, idx));

    const renderStairFlights = (
      parent: THREE.Group,
      st: RectElement,
      isBalustradeOnly: boolean,
      leaveTopOpen: boolean,
      yStart = 0,
      yEnd = STORY_HEIGHT
    ) => {
      const dir = st.direction || 'up_north';
      const isVertical = dir === 'up_north' || dir === 'up_south';
      const runLength = isVertical ? st.h : st.w;
      const width = isVertical ? st.w : st.h;

      if (isBalustradeOnly) {
        const railH = 0.92;
        if (!(leaveTopOpen && dir === 'up_north')) {
          addSegmentBox(parent, st.x, st.y, st.x + st.w, st.y, railH, 0.05, railH / 2, glassMat, false);
          addSegmentBox(parent, st.x, st.y, st.x + st.w, st.y, 0.04, 0.07, railH, goldMat, false);
        }
        if (!(leaveTopOpen && dir === 'up_south')) {
          addSegmentBox(parent, st.x, st.y + st.h, st.x + st.w, st.y + st.h, railH, 0.05, railH / 2, glassMat, false);
          addSegmentBox(parent, st.x, st.y + st.h, st.x + st.w, st.y + st.h, 0.04, 0.07, railH, goldMat, false);
        }
        if (!(leaveTopOpen && dir === 'up_west')) {
          addSegmentBox(parent, st.x, st.y, st.x, st.y + st.h, railH, 0.05, railH / 2, glassMat, false);
          addSegmentBox(parent, st.x, st.y, st.x, st.y + st.h, 0.04, 0.07, railH, goldMat, false);
        }
        if (!(leaveTopOpen && dir === 'up_east')) {
          addSegmentBox(parent, st.x + st.w, st.y, st.x + st.w, st.y + st.h, railH, 0.05, railH / 2, glassMat, false);
          addSegmentBox(parent, st.x + st.w, st.y, st.x + st.w, st.y + st.h, 0.04, 0.07, railH, goldMat, false);
        }
        return;
      }

      const riseSpan = Math.max(0.15, yEnd - yStart);
      const steps = Math.max(3, Math.min(Math.round(runLength * 3.5), Math.max(3, Math.round(riseSpan / 0.17))));
      const treadDepth = (runLength / steps) * 0.88;
      for (let i = 0; i < steps; i++) {
        const frac = (i + 0.5) / steps;
        const stepY = yStart + (i + 1) * (riseSpan / (steps + 0.4));
        let cx = st.x + st.w / 2;
        let cz = st.y + st.h / 2;
        let boxW = width * 0.92;
        let boxD = treadDepth;

        if (dir === 'up_north') cz = st.y + st.h - frac * st.h;
        else if (dir === 'up_south') cz = st.y + frac * st.h;
        else if (dir === 'up_west') {
          cx = st.x + st.w - frac * st.w;
          boxW = treadDepth;
          boxD = width * 0.92;
        } else if (dir === 'up_east') {
          cx = st.x + frac * st.w;
          boxW = treadDepth;
          boxD = width * 0.92;
        }

        const tread = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.08, boxD), woodMat);
        tread.position.set(cx, stepY, cz);
        tread.castShadow = true;
        tread.receiveShadow = true;
        parent.add(tread);
      }

      const lowS = yStart;
      const highS = Math.max(yStart + 0.1, yEnd - 0.08);
      if (isVertical) {
        addBeam3D(parent, [st.x + 0.04, dir === 'up_north' ? highS : lowS, st.y], [st.x + 0.04, dir === 'up_north' ? lowS : highS, st.y + st.h], 0.035);
        addBeam3D(parent, [st.x + st.w - 0.04, dir === 'up_north' ? highS : lowS, st.y], [st.x + st.w - 0.04, dir === 'up_north' ? lowS : highS, st.y + st.h], 0.035);
      } else {
        addBeam3D(parent, [st.x, dir === 'up_west' ? highS : lowS, st.y + 0.04], [st.x + st.w, dir === 'up_west' ? lowS : highS, st.y + 0.04], 0.035);
        addBeam3D(parent, [st.x, dir === 'up_west' ? highS : lowS, st.y + st.h - 0.04], [st.x + st.w, dir === 'up_west' ? lowS : highS, st.y + st.h - 0.04], 0.035);
      }
    };

    const roofLayers = blueprint.layers
      .filter((l) => l.kind === 'roof')
      .sort((a, b) => (a.roofOrder ?? 1) - (b.roofOrder ?? 1));
    const floorHasContent = floorLayers.map((fl) => {
      const hasGeom =
        blueprint.walls.some((w) => w.layerId === fl.id) ||
        blueprint.windows.some((w) => w.layerId === fl.id) ||
        (blueprint.wallOpenings || []).some((o) => o.layerId === fl.id) ||
        blueprint.doors.some((d) => d.layerId === fl.id) ||
        (blueprint.rollerDoors || []).some((d) => d.layerId === fl.id) ||
        blueprint.glassWalls.some((g) => g.layerId === fl.id) ||
        blueprint.balconyEdges.some((b) => b.layerId === fl.id) ||
        (blueprint.balconies || []).some((b) => b.layerId === fl.id) ||
        (blueprint.floorSlabs || []).some((s) => s.layerId === fl.id) ||
        blueprint.staircases.some((s) => s.layerId === fl.id) ||
        (blueprint.poles || []).some((p) => p.layerId === fl.id) ||
        (blueprint.cars || []).some((c) => c.layerId === fl.id) ||
        (blueprint.fences || []).some((f) => f.layerId === fl.id) ||
        (blueprint.slidingGates || []).some((g) => g.layerId === fl.id);
      const hasRoofs = roofLayers.some(
        (rl) =>
          rl.parentFloorId === fl.id &&
          (blueprint.roof.edgesAndRidges.some((e) => e.layerId === rl.id) ||
            (blueprint.roof.slopes || []).some((r) => r.layerId === rl.id))
      );
      return hasGeom || hasRoofs;
    });
    const upperFloorCoverage: UpperFloorCoverageInfo[] = floorLayers.map((fl, idx) => {
      const wallsLen = blueprint.walls
        .filter((w) => w.layerId === fl.id && w.wallHeightMode !== 'custom')
        .reduce((acc, w) => acc + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
      const balconyLen = blueprint.balconyEdges
        .filter((b) => b.layerId === fl.id)
        .reduce((acc, b) => acc + Math.hypot(b.x2 - b.x1, b.y2 - b.y1), 0);
      const zones = floorSplitZonesList[idx] || [];
      const slabs = zones.flatMap((z) => [...z.interior, ...z.outdoor]);
      return { wallsLen, balconyLen, slabs };
    });
    const topFloorIdx = Math.max(0, floorHasContent.lastIndexOf(true));

    interface PreparedRoofLayer {
      parentIdx: number;
      order: number;
      mat: THREE.Material;
      geometries: Float32Array[];
      beams: Array<{ seg: [number, number, number, number, number, number]; thickness: number }>;
    }
    const preparedRoofs: PreparedRoofLayer[] = [];
    const allWorldRoofTris: RoofTri3D[] = [];

    roofLayers.forEach((rl) => {
      const parentIdx = floorIdToIndex.get(rl.parentFloorId || '') ?? topFloorIdx;
      const order = rl.roofOrder ?? 1;
      const edges = blueprint.roof.edgesAndRidges.filter((e) => e.layerId === rl.id);
      const hps = blueprint.roof.heightPoints.filter((hp) => hp.layerId === rl.id);
      const slopeRects = (blueprint.roof.slopes || []).filter((r) => r.layerId === rl.id);
      if (edges.length === 0 && slopeRects.length === 0) return;

      const siblingCount = roofLayers.filter(
        (x) => (floorIdToIndex.get(x.parentFloorId || '') ?? topFloorIdx) === parentIdx
      ).length;
      const roofBoxes = [
        ...edges.map((e) => ({
          minX: Math.min(e.x1, e.x2),
          maxX: Math.max(e.x1, e.x2),
          minY: Math.min(e.y1, e.y2),
          maxY: Math.max(e.y1, e.y2),
        })),
        ...slopeRects.map((sr) => ({
          minX: sr.x,
          maxX: sr.x + sr.w,
          minY: sr.y,
          maxY: sr.y + sr.h,
        })),
      ];
      const { lowY, highY } = resolveRoofLayerHeights(
        rl,
        siblingCount,
        roofBoxes,
        upperFloorCoverage.slice(parentIdx + 1)
      );

      const item: PreparedRoofLayer = {
        parentIdx,
        order,
        mat: roofMaterials[Math.min(order - 1, roofMaterials.length - 1)],
        geometries: [],
        beams: [],
      };
      const parentWorldY = parentIdx * STORY_HEIGHT;

      if (edges.length > 0) {
        const { positions, ridgeBeams } = buildRoofLayerGeometry(edges, hps, lowY, highY);
        if (positions.length > 0) {
          item.geometries.push(positions);
          allWorldRoofTris.push(...extractRoofTriangles(positions, parentIdx, parentWorldY));
        }
        ridgeBeams.forEach((seg) => {
          item.beams.push({ seg, thickness: order >= 3 ? 0.06 : 0.045 });
        });
      }

      slopeRects.forEach((sr) => {
        const rEdges: LineElement[] = [
          { id: `${sr.id}-1`, layerId: rl.id, kind: 'roof_ridge', x1: sr.x, y1: sr.y, x2: sr.x + sr.w, y2: sr.y },
          { id: `${sr.id}-2`, layerId: rl.id, kind: 'roof_ridge', x1: sr.x + sr.w, y1: sr.y, x2: sr.x + sr.w, y2: sr.y + sr.h },
          { id: `${sr.id}-3`, layerId: rl.id, kind: 'roof_ridge', x1: sr.x + sr.w, y1: sr.y + sr.h, x2: sr.x, y2: sr.y + sr.h },
          { id: `${sr.id}-4`, layerId: rl.id, kind: 'roof_ridge', x1: sr.x, y1: sr.y + sr.h, x2: sr.x, y2: sr.y },
        ];
        const autoHps: RoofPointElement[] =
          hps.length > 0
            ? hps
            : [
                { id: `${sr.id}-c`, layerId: rl.id, x: sr.x + sr.w / 2, y: sr.y + sr.h / 2, level: 1 },
                { id: `${sr.id}-p1`, layerId: rl.id, x: sr.x, y: sr.y, level: 2 },
                { id: `${sr.id}-p2`, layerId: rl.id, x: sr.x + sr.w, y: sr.y, level: 2 },
                { id: `${sr.id}-p3`, layerId: rl.id, x: sr.x + sr.w, y: sr.y + sr.h, level: 2 },
                { id: `${sr.id}-p4`, layerId: rl.id, x: sr.x, y: sr.y + sr.h, level: 2 },
              ];
        const { positions, ridgeBeams } = buildRoofLayerGeometry(rEdges, autoHps, lowY, highY);
        if (positions.length > 0) {
          item.geometries.push(positions);
          allWorldRoofTris.push(...extractRoofTriangles(positions, parentIdx, parentWorldY));
        }
        ridgeBeams.forEach((seg) => item.beams.push({ seg, thickness: 0.05 }));
      });

      preparedRoofs.push(item);
    });

    // Lowered split-level slabs on upper floors act as ceilings clipping any walls below them
    floorSplitZonesList.forEach((zones, uIdx) => {
      if (uIdx === 0) return;
      zones.forEach((sz) => {
        if (sz.floorOffsetY < -0.02) {
          const worldUnderside = uIdx * STORY_HEIGHT + sz.floorOffsetY - SLAB_THICKNESS;
          [...sz.interior, ...sz.outdoor].forEach((slab) => {
            allWorldRoofTris.push(...extractSlabCeilingTriangles(THREE, slab, worldUnderside));
          });
        }
      });
    });

    const floorSlabMats: THREE.Material[] = [];

    floorLayers.forEach((layer, floorIndex) => {
      const group = new THREE.Group();
      group.position.set(0, floorIndex * STORY_HEIGHT, 0);
      scene.add(group);
      floorGroupsRef.current.push(group);

      const floorRoofTris = getRoofTrianglesForFloor(
        allWorldRoofTris,
        floorIndex,
        STORY_HEIGHT,
        WALL_HEIGHT
      );

      const layerWalls = blueprint.walls.filter((w) => w.layerId === layer.id);
      const layerWindows = blueprint.windows.filter((w) => w.layerId === layer.id);
      const layerOpenings = (blueprint.wallOpenings || []).filter((o) => o.layerId === layer.id);
      const layerDoors = blueprint.doors.filter((d) => d.layerId === layer.id);
      const layerRollerDoors = (blueprint.rollerDoors || []).filter((d) => d.layerId === layer.id);
      const layerGlass = blueprint.glassWalls.filter((g) => g.layerId === layer.id);
      const layerGates = (blueprint.slidingGates || []).filter((g) => g.layerId === layer.id);

      const layerFullWindows = layerWindows.filter((w) => w.windowStyle === 'full');
      const solidWallParts = layerWalls.flatMap((w) =>
        splitWallByOpenings(w, [...layerDoors, ...layerRollerDoors, ...layerGlass, ...layerOpenings, ...layerFullWindows, ...layerGates])
      );
      const floorBlockers: LightSeg2D[] = [
        ...solidWallParts.map((s) => ({ ...s, transmission: 0 })),
        ...layerDoors.map((d) => ({ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, transmission: 0.06 })),
        ...layerRollerDoors.map((d) => ({
          x1: d.x1,
          y1: d.y1,
          x2: d.x2,
          y2: d.y2,
          transmission: d.rollerState === 'closed' ? 0.04 : d.rollerState === 'open' ? 0.7 : 0.35,
        })),
        ...layerGlass.map((g) => ({ x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2, transmission: 0.42 })),
        ...layerFullWindows.map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, transmission: 0.42 })),
        ...layerOpenings.map((o) => ({ x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, transmission: 0.85 })),
        ...layerGates.map((g) => ({ x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2, transmission: 0.75 })),
      ];
      const lmHandle = createFloorLightmap(THREE, bounds, floorBlockers, 96);
      floorLightmapsRef.current.push(lmHandle);

      const lFloorMat = patchMaterialWithFloorLightmap(floorMat.clone(), lmHandle.texture, lmHandle.boundsVec4, 0);
      floorSlabMats[floorIndex] = lFloorMat;
      const lBalconyMat = patchMaterialWithFloorLightmap(balconyMat.clone(), lmHandle.texture, lmHandle.boundsVec4, 0);
      const lWoodMat = patchMaterialWithFloorLightmap(woodMat.clone(), lmHandle.texture, lmHandle.boundsVec4, 0);
      const lWallMat = patchMaterialWithFloorLightmap(wallMat.clone(), lmHandle.texture, lmHandle.boundsVec4, 0.09);

      const splitZones = floorSplitZonesList[floorIndex] || [];
      const layerFloorZones = (blueprint.floorZones || []).filter((z) => z.layerId === layer.id);
      const footprintSlabs = splitZones.flatMap((sz) => [...sz.interior, ...sz.outdoor]);

      splitZones.forEach((sz) => {
        sz.interior.forEach((slab) =>
          addSlab(group, slab, lFloorMat, SLAB_THICKNESS, sz.floorOffsetY)
        );
        sz.outdoor.forEach((slab) =>
          addSlab(group, slab, lBalconyMat, 0.13, sz.floorOffsetY - 0.01)
        );
        sz.risers.forEach((rs) => {
          const riserH = rs.yTop - rs.yBottom;
          if (riserH > 0.02) {
            addSegmentBox(
              group,
              rs.x1,
              rs.y1,
              rs.x2,
              rs.y2,
              riserH,
              0.16,
              rs.yBottom + riserH / 2,
              lBalconyMat,
              true
            );
          }
        });
      });

      const rawRuns = buildContinuousWallRuns(
        layerWalls,
        layerWindows,
        layerDoors,
        layerGlass,
        0.15,
        layerOpenings,
        layerRollerDoors,
        layerGates
      );
      splitWallRunsByFloorZones(rawRuns, layerFloorZones, footprintSlabs, WALL_HEIGHT).forEach((seg) => {
        addContinuousWallMesh(group, seg.run, seg.yBase, seg.wallTopY, lWallMat, floorRoofTris);
      });

      layerWindows.forEach((win) => {
        const yBase = getMinFloorOffsetForSegment(
          layerFloorZones,
          footprintSlabs,
          win.x1,
          win.y1,
          win.x2,
          win.y2,
          WALL_HEIGHT
        );
        const wLen = Math.hypot(win.x2 - win.x1, win.y2 - win.y1);
        const roofCap = minTopYInSpan(
          computeWallTopProfile(floorRoofTris, win.x1, win.y1, win.x2, win.y2, yBase, WALL_HEIGHT),
          0,
          wLen
        );
        const availH = Math.max(0.3, WALL_HEIGHT - yBase);
        const isFullWindow = win.windowStyle === 'full';
        const winSill = isFullWindow ? yBase : yBase + Math.min(0.9, availH * 0.32);
        const winHead = Math.min(
          roofCap - 0.08,
          WALL_HEIGHT - Math.min(0.18, availH * 0.12),
          yBase + Math.min(2.3, availH * 0.86)
        );
        if (winHead - winSill > 0.15) {
          const winH = winHead - winSill;
          addSegmentBox(group, win.x1, win.y1, win.x2, win.y2, winH, 0.06, winSill + winH / 2, glassMat, false);
          addSegmentBox(group, win.x1, win.y1, win.x2, win.y2, 0.04, 0.17, winSill + (isFullWindow ? 0.02 : 0.01), goldMat, false);
          addSegmentBox(group, win.x1, win.y1, win.x2, win.y2, 0.04, 0.17, winHead - 0.01, goldMat, false);
        }
      });

      layerDoors.forEach((door) => {
        const yBase = getMinFloorOffsetForSegment(
          layerFloorZones,
          footprintSlabs,
          door.x1,
          door.y1,
          door.x2,
          door.y2,
          WALL_HEIGHT
        );
        const dLen = Math.hypot(door.x2 - door.x1, door.y2 - door.y1);
        const roofCap = minTopYInSpan(
          computeWallTopProfile(floorRoofTris, door.x1, door.y1, door.x2, door.y2, yBase, WALL_HEIGHT),
          0,
          dLen
        );
        const availH = Math.max(0.3, WALL_HEIGHT - yBase);
        const doorH = Math.max(
          0.45,
          Math.min(2.1, availH - Math.min(0.25, availH * 0.16), roofCap - 0.06 - yBase)
        );
        addSegmentBox(group, door.x1, door.y1, door.x2, door.y2, 0.05, 0.17, yBase + doorH, goldMat, false);
        const dx = door.x2 - door.x1;
        const dy = door.y2 - door.y1;
        const doorWidth = Math.hypot(dx, dy);
        if (doorWidth > 0.1) {
          const hx = door.hingeSide === 'end' ? door.x2 : door.x1;
          const hy = door.hingeSide === 'end' ? door.y2 : door.y1;
          const baseAngle = -Math.atan2(
            door.hingeSide === 'end' ? -dy : dy,
            door.hingeSide === 'end' ? -dx : dx
          );
          const pivot = new THREE.Group();
          pivot.position.set(hx, yBase, hy);
          // Three.js rotation.y rotates +X toward -Z, opposite to 2D Y-down CW angles
          pivot.rotation.y = baseAngle - (door.swingDir || 1) * (Math.PI / 4);
          const leafH = Math.max(0.4, doorH - 0.04);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.94, leafH, 0.05), lWoodMat);
          leaf.position.set((doorWidth * 0.94) / 2, leafH / 2, 0);
          leaf.castShadow = true;
          pivot.add(leaf);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.09), goldMat);
          handle.position.set(doorWidth * 0.82, Math.min(1.0, doorH * 0.48), 0);
          pivot.add(handle);
          group.add(pivot);
        }
      });

      const gateRollerMats = {
        wallMat: lWallMat,
        wallTrimMat,
        goldMat,
        fenceMat,
        woodMat: lWoodMat,
        steelCurtainMat,
      };

      layerRollerDoors.forEach((rd) => {
        const yBase = getMinFloorOffsetForSegment(
          layerFloorZones,
          footprintSlabs,
          rd.x1,
          rd.y1,
          rd.x2,
          rd.y2,
          WALL_HEIGHT
        );
        const rLen = Math.hypot(rd.x2 - rd.x1, rd.y2 - rd.y1);
        const roofCap = minTopYInSpan(
          computeWallTopProfile(floorRoofTris, rd.x1, rd.y1, rd.x2, rd.y2, yBase, WALL_HEIGHT),
          0,
          rLen
        );
        const availH = Math.max(0.35, WALL_HEIGHT - yBase);
        const doorH = Math.max(
          0.55,
          Math.min(2.4, availH - Math.min(0.2, availH * 0.14), roofCap - 0.06 - yBase)
        );
        addRollerDoor3D(
          THREE,
          group,
          {
            x1: rd.x1,
            y1: rd.y1,
            x2: rd.x2,
            y2: rd.y2,
            yBase,
            doorH,
            rollerState: rd.rollerState,
            swingDir: rd.swingDir,
          },
          gateRollerMats
        );
      });

      blueprint.glassWalls
        .filter((g) => g.layerId === layer.id)
        .forEach((gw) => {
          const yBase = getMinFloorOffsetForSegment(
            layerFloorZones,
            footprintSlabs,
            gw.x1,
            gw.y1,
            gw.x2,
            gw.y2,
            WALL_HEIGHT
          );
          const gwLen = Math.hypot(gw.x2 - gw.x1, gw.y2 - gw.y1);
          const gwProfile = computeWallTopProfile(
            floorRoofTris,
            gw.x1,
            gw.y1,
            gw.x2,
            gw.y2,
            yBase,
            WALL_HEIGHT
          );
          if (gwLen > 0.05 && gwProfile.some((p) => p.y < WALL_HEIGHT - 0.01)) {
            const shape = new THREE.Shape();
            shape.moveTo(0, yBase);
            shape.lineTo(gwLen, yBase);
            for (let i = gwProfile.length - 1; i >= 0; i--) {
              shape.lineTo(gwProfile[i].s, gwProfile[i].y);
            }
            shape.closePath();
            const gGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
            gGeo.translate(-gwLen / 2, 0, -0.03);
            const gMesh = new THREE.Mesh(gGeo, glassMat);
            gMesh.position.set((gw.x1 + gw.x2) / 2, 0, (gw.y1 + gw.y2) / 2);
            gMesh.rotation.y = -Math.atan2(gw.y2 - gw.y1, gw.x2 - gw.x1);
            group.add(gMesh);
            addSegmentBox(group, gw.x1, gw.y1, gw.x2, gw.y2, 0.05, 0.12, yBase + 0.025, goldMat, false);
            const ux = gw.x2 - gw.x1;
            const uz = gw.y2 - gw.y1;
            for (let i = 0; i < gwProfile.length - 1; i++) {
              const a = gwProfile[i];
              const b = gwProfile[i + 1];
              if (b.s - a.s < 0.02) continue;
              const fA = a.s / gwLen;
              const fB = b.s / gwLen;
              addBeam3DWithMat(
                group,
                [gw.x1 + ux * fA, a.y, gw.y1 + uz * fA],
                [gw.x1 + ux * fB, b.y, gw.y1 + uz * fB],
                0.12,
                0.05,
                goldMat
              );
            }
          } else {
            const gwH = Math.max(0.3, WALL_HEIGHT - yBase);
            addSegmentBox(group, gw.x1, gw.y1, gw.x2, gw.y2, gwH, 0.06, yBase + gwH / 2, glassMat, false);
            addSegmentBox(group, gw.x1, gw.y1, gw.x2, gw.y2, 0.05, 0.12, yBase + 0.025, goldMat, false);
            addSegmentBox(group, gw.x1, gw.y1, gw.x2, gw.y2, 0.05, 0.12, WALL_HEIGHT, goldMat, false);
          }
        });

      mergeCollinearSegments(blueprint.balconyEdges.filter((b) => b.layerId === layer.id)).forEach((be) => {
        const yBase = getMinFloorOffsetForSegment(
          layerFloorZones,
          footprintSlabs,
          be.x1,
          be.y1,
          be.x2,
          be.y2,
          WALL_HEIGHT
        );
        const railH = 0.95;
        addSegmentBox(group, be.x1, be.y1, be.x2, be.y2, railH, 0.05, yBase + railH / 2, glassMat, false);
        addSegmentBox(group, be.x1, be.y1, be.x2, be.y2, 0.045, 0.08, yBase + railH, goldMat, false);
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, railH + 0.02, 0.06), goldMat);
        p1.position.set(be.x1, yBase + railH / 2, be.y1);
        group.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, railH + 0.02, 0.06), goldMat);
        p2.position.set(be.x2, yBase + railH / 2, be.y2);
        group.add(p2);
      });

      (blueprint.fences || [])
        .filter((f) => f.layerId === layer.id)
        .flatMap((fe) => splitWallByOpenings(fe, layerGates))
        .forEach((fe) => {
          const yBase = getMinFloorOffsetForSegment(
            layerFloorZones,
            footprintSlabs,
            fe.x1,
            fe.y1,
            fe.x2,
            fe.y2,
            WALL_HEIGHT
          );
          const fh = 1.35;
          for (let rail = 0.35; rail <= 1.25; rail += 0.3) {
            addSegmentBox(group, fe.x1, fe.y1, fe.x2, fe.y2, 0.08, 0.05, yBase + rail, fenceMat, true);
          }
          const len = Math.hypot(fe.x2 - fe.x1, fe.y2 - fe.y1);
          const count = Math.max(1, Math.round(len / 2.0));
          for (let k = 0; k <= count; k++) {
            const t = k / count;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, fh, 0.09), goldMat);
            post.position.set(fe.x1 + (fe.x2 - fe.x1) * t, yBase + fh / 2, fe.y1 + (fe.y2 - fe.y1) * t);
            group.add(post);
          }
        });

      layerGates.forEach((gt) => {
        const yBase = getMinFloorOffsetForSegment(
          layerFloorZones,
          footprintSlabs,
          gt.x1,
          gt.y1,
          gt.x2,
          gt.y2,
          WALL_HEIGHT
        );
        addGateWithPoles3D(
          THREE,
          group,
          {
            x1: gt.x1,
            y1: gt.y1,
            x2: gt.x2,
            y2: gt.y2,
            yBase,
            gateStyle: gt.gateStyle,
            gatePoleShape: gt.gatePoleShape,
            gatePoleSize: gt.gatePoleSize,
            gateOpenState: gt.gateOpenState,
            hingeSide: gt.hingeSide,
            swingDir: gt.swingDir,
          },
          gateRollerMats
        );
      });

      (blueprint.poles || [])
        .filter((p) => p.layerId === layer.id)
        .forEach((pole) => {
          const yBase = getFloorOffsetAtPoint(layerFloorZones, pole.x, pole.y, WALL_HEIGHT);
          const size = pole.size ?? 0.25;
          const reachRoof = pole.poleHeightMode === 'to_roof';
          const isCustomPoleH = pole.poleHeightMode === 'custom' && pole.poleHeightMeters != null;
          const customTopY = isCustomPoleH
            ? yBase + Math.max(0.15, Number(pole.poleHeightMeters))
            : WALL_HEIGHT;
          const maxCeilQuery = reachRoof ? 30 : isCustomPoleH ? customTopY + 0.5 : WALL_HEIGHT;
          const sampleCeil = (px: number, py: number) =>
            getRoofCeilingAtXZ(floorRoofTris, px, py, yBase, maxCeilQuery);
          const rOff = Math.min(size * 0.42, 0.25);
          const samples = reachRoof
            ? [
                sampleCeil(pole.x, pole.y),
                sampleCeil(pole.x - rOff, pole.y - rOff),
                sampleCeil(pole.x + rOff, pole.y - rOff),
                sampleCeil(pole.x - rOff, pole.y + rOff),
                sampleCeil(pole.x + rOff, pole.y + rOff),
              ].filter((v): v is number => v !== null)
            : [sampleCeil(pole.x, pole.y)].filter((v): v is number => v !== null);
          const roofCeiling = samples.length > 0 ? Math.min(...samples) : null;
          const baseTargetY = isCustomPoleH ? customTopY : WALL_HEIGHT;
          const poleTopY =
            roofCeiling !== null
              ? reachRoof
                ? Math.max(yBase + 0.25, roofCeiling - 0.055)
                : Math.min(baseTargetY, Math.max(yBase + 0.15, roofCeiling - 0.055))
              : baseTargetY;
          const poleH = Math.max(0.25, poleTopY - yBase);
          const mesh =
            pole.shape === 'round'
              ? new THREE.Mesh(new THREE.CylinderGeometry(size / 2, size / 2, poleH, 20), goldMat)
              : new THREE.Mesh(new THREE.BoxGeometry(size, poleH, size), goldMat);
          mesh.position.set(pole.x, yBase + poleH / 2, pole.y);
          mesh.castShadow = true;
          group.add(mesh);
        });

      (blueprint.cars || [])
        .filter((c) => c.layerId === layer.id)
        .forEach((car) => {
          const yBase = getFloorOffsetAtPoint(layerFloorZones, car.x, car.y, WALL_HEIGHT);
          addCar3D(THREE, group, {
            x: car.x,
            y: car.y,
            yBase,
            rotationDeg: car.rotationDeg ?? 0,
            model: car.model,
            color: car.color,
          });
        });
    });

    const stairPlans = resolveStaircasePlans(blueprint, STORY_HEIGHT);
    stairPlans.flights.forEach((f) => {
      const parent = floorGroupsRef.current[f.floorIndex];
      if (parent) renderStairFlights(parent, f.rect, false, false, f.yStart, f.yEnd);
    });
    stairPlans.landings.forEach((ld) => {
      const parent = floorGroupsRef.current[ld.floorIndex];
      if (!parent) return;
      const landingMesh = new THREE.Mesh(new THREE.BoxGeometry(ld.w, 0.12, ld.h), woodMat);
      landingMesh.position.set(ld.x + ld.w / 2, ld.elevationY, ld.y + ld.h / 2);
      landingMesh.castShadow = true;
      landingMesh.receiveShadow = true;
      parent.add(landingMesh);
    });
    stairPlans.balustrades.forEach((b) => {
      const parent = floorGroupsRef.current[b.floorIndex];
      if (parent) renderStairFlights(parent, b.rect, true, true);
    });
    stairPlans.topSlabs.forEach((ts) => {
      let parent = floorGroupsRef.current[ts.floorIndex];
      let mat = floorSlabMats[ts.floorIndex] ?? floorMat;
      let slabTopY = ts.topY;
      if (!parent && ts.floorIndex > 0 && floorGroupsRef.current[ts.floorIndex - 1]) {
        parent = floorGroupsRef.current[ts.floorIndex - 1];
        mat = floorSlabMats[ts.floorIndex - 1] ?? floorMat;
        slabTopY = ts.topY + STORY_HEIGHT;
      }
      if (!parent) return;
      addSlab(
        parent,
        {
          outline: [
            { x: ts.x, y: ts.y },
            { x: ts.x + ts.w, y: ts.y },
            { x: ts.x + ts.w, y: ts.y + ts.h },
            { x: ts.x, y: ts.y + ts.h },
          ],
        },
        mat,
        0.14,
        slabTopY
      );
    });

    preparedRoofs.forEach((item) => {
      const roofGroup = new THREE.Group();
      roofGroup.position.set(0, item.parentIdx * STORY_HEIGHT, 0);
      item.geometries.forEach((positions) => {
        const solid = thickenRoofPositions(positions, 0.095);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(solid.positions, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(solid.uvs, 2));
        geo.computeVertexNormals();
        const roofMesh = new THREE.Mesh(geo, item.mat);
        roofMesh.castShadow = true;
        roofMesh.receiveShadow = true;
        roofGroup.add(roofMesh);
      });
      item.beams.forEach(({ seg: [x1, y1, z1, x2, y2, z2], thickness }) => {
        addBeam3D(roofGroup, [x1, y1, z1], [x2, y2, z2], Math.max(0.055, thickness));
      });
      scene.add(roofGroup);
      roofLayersRef.current.push({
        group: roofGroup,
        parentFloorIndex: item.parentIdx,
        roofOrder: item.order,
      });
    });

    const raycaster = new THREE.Raycaster();
    const downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos.x = e.clientX;
      downPos.y = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(mouse, camera);
      const clickables: THREE.Object3D[] = [];
      deviceVisualsRef.current.forEach((v) => clickables.push(v.group));
      const hits = raycaster.intersectObjects(clickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.deviceId) obj = obj.parent;
        if (obj?.userData.deviceId) {
          const id = obj.userData.deviceId as string;
          propsRef.current.onSelectDevice(id);
          propsRef.current.onToggleDevice(id);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let animId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const { viewMode: vm, timeOfDay: tod, autoRotate: ar, devices: devs, selectedDeviceId: selId } = propsRef.current;

      const isDay = tod === 'day';
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(isDay ? dayBg : nightBg, 0.08);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(isDay ? dayBg : nightBg, 0.08);
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, isDay ? 0.0046 : 0.0082, 0.08);
      }
      skyDome.updateTimeOfDay(isDay);
      garden.updateTimeOfDay(isDay);
      hemiLight.color.lerp(isDay ? dayHemiSky : nightHemiSky, 0.08);
      hemiLight.groundColor.lerp(isDay ? dayHemiGround : nightHemiGround, 0.08);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, isDay ? 0.85 : 0.22, 0.08);
      dirLight.color.lerp(isDay ? daySun : nightSun, 0.08);
      dirLight.intensity = THREE.MathUtils.lerp(dirLight.intensity, isDay ? 2.15 : 0.24, 0.08);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, isDay ? 0.38 : 0.16, 0.08);
      scene.environmentIntensity = THREE.MathUtils.lerp(scene.environmentIntensity, isDay ? 0.88 : 0.2, 0.08);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, isDay ? 1.04 : 1.08, 0.08);

      controls.autoRotate = ar;
      controls.autoRotateSpeed = 0.7;
      controls.update();

      const isoIdx = vm.startsWith('floor:') ? Number(vm.slice(6)) : null;
      const targetYs = floorGroupsRef.current.map((_, idx) =>
        vm === 'exploded' ? idx * 4.4 : idx * STORY_HEIGHT
      );

      floorGroupsRef.current.forEach((fg, idx) => {
        fg.position.y = THREE.MathUtils.lerp(fg.position.y, targetYs[idx] ?? idx * STORY_HEIGHT, 0.09);
        fg.visible = isoIdx === null || idx === isoIdx;
      });

      const showRoofs = vm === 'all' || vm === 'exploded';
      roofLayersRef.current.forEach((rl) => {
        const parentTargetY = targetYs[rl.parentFloorIndex] ?? 0;
        const explodeLift =
          vm === 'exploded' ? (rl.parentFloorIndex < topFloorIdx ? 1.35 : 0.8 + rl.roofOrder * 0.9) : 0;
        rl.group.position.y = THREE.MathUtils.lerp(rl.group.position.y, parentTargetY + explodeLift, 0.09);
        rl.group.visible = showRoofs;
      });

      const perFloorLights: RoomLightSource[][] = floorLightmapsRef.current.map(() => []);

      devs.forEach((dev) => {
        const vis = deviceVisualsRef.current.get(dev.id);
        if (!vis) return;
        const isSelected = selId === dev.id;
        vis.ringMat.opacity = isSelected ? 0.85 + 0.15 * Math.sin(elapsed * 5) : dev.on ? 0.82 : 0.14;

        if (dev.kind === 'bulb' || dev.kind === 'strip') {
          const targetStrength = dev.on ? 1.0 : 0;
          vis.lightStrength = THREE.MathUtils.lerp(vis.lightStrength ?? targetStrength, targetStrength, 0.14);
          vis.bulbMat.color.lerp(new THREE.Color(dev.on ? '#fff8dc' : '#383e48'), 0.16);
          vis.bulbMat.emissiveIntensity = THREE.MathUtils.lerp(
            vis.bulbMat.emissiveIntensity,
            dev.on ? (isDay ? 5.8 : 3.8) : 0.0,
            0.16
          );
          vis.haloMat.opacity = THREE.MathUtils.lerp(
            vis.haloMat.opacity,
            dev.on ? (isDay ? 0.82 : 0.58) : 0.0,
            0.16
          );
          const bucket = perFloorLights[dev.floor];
          if (bucket && vis.lightStrength > 0.01) {
            bucket.push({
              x: dev.x,
              z: dev.z,
              intensity: vis.lightStrength * (isDay ? 1.45 : 1.15) * (dev.kind === 'strip' ? 0.92 : 1.05),
              radius: dev.kind === 'strip' ? 7.8 : 9.2,
            });
          }
        } else if (dev.kind === 'fan') {
          vis.fanSpeed = THREE.MathUtils.lerp(vis.fanSpeed, dev.on ? 9.5 : 0, 0.05);
          if (vis.fanBlades) vis.fanBlades.rotation.y += vis.fanSpeed * dt;
          vis.bulbMat.color.lerp(new THREE.Color(dev.on ? '#c4b5fd' : '#363b47'), 0.14);
          vis.bulbMat.emissiveIntensity = THREE.MathUtils.lerp(vis.bulbMat.emissiveIntensity, dev.on ? 2.8 : 0.0, 0.14);
        } else {
          vis.bulbMat.color.lerp(
            new THREE.Color(
              dev.kind === 'ac'
                ? dev.on ? '#7dd3fc' : '#334155'
                : dev.on ? '#bae6fd' : '#11161f'
            ),
            0.14
          );
          vis.bulbMat.emissiveIntensity = THREE.MathUtils.lerp(vis.bulbMat.emissiveIntensity, dev.on ? 3.2 : 0.0, 0.14);
          vis.haloMat.opacity = THREE.MathUtils.lerp(
            vis.haloMat.opacity,
            dev.on ? 0.42 + 0.08 * Math.sin(elapsed * 3) : 0,
            0.14
          );
        }
      });

      floorLightmapsRef.current.forEach((lm, fIdx) => {
        lm.updateLights(perFloorLights[fIdx] || []);
      });

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || container.clientWidth === 0 || container.clientHeight === 0) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      const aspect = w / h;
      camera.fov = aspect < 1 ? Math.min(64, 40 / Math.max(0.62, aspect)) : 40;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      garden.dispose();
      skyDome.dispose();
      archMats.dispose();
      skyEnvRt.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, [blueprint, floorLayers]);

  // Sync device meshes
  useEffect(() => {
    if (floorGroupsRef.current.length === 0) return;
    deviceVisualsRef.current.forEach((v) => v.group.parent?.remove(v.group));
    deviceVisualsRef.current.clear();

    devices.forEach((dev) => {
      const parent = floorGroupsRef.current[dev.floor] ?? floorGroupsRef.current[0];
      if (!parent) return;

      const group = new THREE.Group();
      const yPos = dev.kind === 'tv' ? 1.15 : dev.kind === 'ac' ? 2.15 : dev.kind === 'strip' ? 2.25 : 2.35;
      group.position.set(dev.x, yPos, dev.z);
      group.userData = { deviceId: dev.id };

      const ringColor =
        dev.kind === 'ac' ? '#38bdf8' : dev.kind === 'fan' ? '#a78bfa' : dev.kind === 'tv' ? '#fb7185' : '#f0cb78';
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.32, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -yPos + 0.08;
      group.add(ring);

      let bulbMat: THREE.MeshStandardMaterial;
      let haloMat: THREE.MeshBasicMaterial;
      let pointLight: THREE.PointLight | undefined;
      let fanBlades: THREE.Group | undefined;

      if (dev.kind === 'fan') {
        bulbMat = new THREE.MeshStandardMaterial({
          color: dev.on ? '#c4b5fd' : '#363b47',
          emissive: '#8b5cf6',
          emissiveIntensity: dev.on ? 2.8 : 0,
        });
        haloMat = new THREE.MeshBasicMaterial({ color: '#8b5cf6', transparent: true, opacity: 0 });
        group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16), bulbMat));
        fanBlades = new THREE.Group();
        const bladeMat = new THREE.MeshStandardMaterial({ color: '#e2e0da', metalness: 0.6, roughness: 0.3 });
        for (let i = 0; i < 3; i++) {
          const p = new THREE.Group();
          p.rotation.y = (i * Math.PI * 2) / 3;
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.13), bladeMat);
          b.position.x = 0.5;
          p.add(b);
          fanBlades.add(p);
        }
        group.add(fanBlades);
      } else if (dev.kind === 'ac') {
        bulbMat = new THREE.MeshStandardMaterial({
          color: dev.on ? '#7dd3fc' : '#334155',
          emissive: '#0ea5e9',
          emissiveIntensity: dev.on ? 3.2 : 0,
        });
        haloMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0, side: THREE.DoubleSide });
        group.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.92), new THREE.MeshStandardMaterial({ color: '#e2e8f0' })));
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.72), bulbMat);
        led.position.y = -0.1;
        group.add(led);
      } else if (dev.kind === 'tv') {
        bulbMat = new THREE.MeshStandardMaterial({
          color: dev.on ? '#bae6fd' : '#11161f',
          emissive: '#38bdf8',
          emissiveIntensity: dev.on ? 2.6 : 0,
          roughness: 0.15,
        });
        haloMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0, side: THREE.DoubleSide });
        group.add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 0.06), new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7 })));
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.6), bulbMat);
        screen.position.z = 0.035;
        group.add(screen);
      } else if (dev.kind === 'strip') {
        bulbMat = new THREE.MeshStandardMaterial({
          color: dev.on ? '#fff8dc' : '#383e48',
          emissive: '#ffaa1d',
          emissiveIntensity: dev.on ? 4.8 : 0,
          roughness: 0.2,
        });
        haloMat = new THREE.MeshBasicMaterial({
          color: '#ffd066',
          transparent: true,
          opacity: dev.on ? 0.62 : 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const channel = new THREE.Mesh(
          new THREE.BoxGeometry(1.16, 0.03, 0.12),
          new THREE.MeshStandardMaterial({ color: '#2b2e35', metalness: 0.72, roughness: 0.3 })
        );
        channel.position.y = 0.03;
        group.add(channel);
        group.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.055, 0.08), bulbMat));
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), haloMat);
        glow.rotation.x = Math.PI / 2;
        glow.position.y = -0.04;
        glow.raycast = () => {};
        group.add(glow);
      } else {
        // Sleek recessed architectural downlight
        bulbMat = new THREE.MeshStandardMaterial({
          color: dev.on ? '#fff8dc' : '#383e48',
          emissive: '#ffaa1d',
          emissiveIntensity: dev.on ? 5.2 : 0,
          roughness: 0.18,
        });
        haloMat = new THREE.MeshBasicMaterial({
          color: '#ffd066',
          transparent: true,
          opacity: dev.on ? 0.76 : 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const trim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.185, 0.04, 24),
          new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.78, roughness: 0.28 })
        );
        trim.position.y = 0.025;
        group.add(trim);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.032, 24), bulbMat);
        lens.position.y = 0.008;
        group.add(lens);
        const glow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), haloMat);
        glow.rotation.x = Math.PI / 2;
        glow.position.y = -0.02;
        glow.raycast = () => {};
        group.add(glow);
      }

      const initStrength = (dev.kind === 'bulb' || dev.kind === 'strip') && dev.on ? 1.0 : 0;
      parent.add(group);
      deviceVisualsRef.current.set(dev.id, {
        group,
        bulbMat,
        haloMat,
        pointLight,
        lightStrength: initStrength,
        fanBlades,
        fanSpeed: 0,
        ringMat,
      });
    });

    const perFloorInit: RoomLightSource[][] = floorLightmapsRef.current.map(() => []);
    devices.forEach((dev) => {
      if ((dev.kind === 'bulb' || dev.kind === 'strip') && dev.on) {
        const bucket = perFloorInit[dev.floor];
        if (bucket) {
          bucket.push({
            x: dev.x,
            z: dev.z,
            intensity: dev.kind === 'strip' ? 0.95 : 1.15,
            radius: dev.kind === 'strip' ? 7.5 : 8.8,
          });
        }
      }
    });
    floorLightmapsRef.current.forEach((lm, fIdx) => {
      lm.updateLights(perFloorInit[fIdx] || []);
    });
  }, [devices]);

  const getDeviceIcon = (kind: RuntimeDevice['kind'], on: boolean) => {
    if (kind === 'fan') return <Fan className={`w-4 h-4 ${on ? 'animate-spin text-violet-300' : 'text-slate-500'}`} />;
    if (kind === 'ac') return <Snowflake className={`w-4 h-4 ${on ? 'text-sky-300' : 'text-slate-500'}`} />;
    if (kind === 'tv') return <Tv className={`w-4 h-4 ${on ? 'text-rose-300' : 'text-slate-500'}`} />;
    if (kind === 'strip') return <Sparkles className={`w-4 h-4 ${on ? 'text-amber-300' : 'text-slate-500'}`} />;
    return <Lightbulb className={`w-4 h-4 ${on ? 'text-amber-300' : 'text-slate-500'}`} />;
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-2 md:p-3 gap-2 md:gap-3 bg-[#07090f]">
      {/* 3D Viewport */}
      <div className="relative flex-1 min-h-0 rounded-2xl overflow-hidden border border-slate-800 bg-[#0b0e17] shadow-2xl">
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

        {/* Top Bar */}
        <div className="pointer-events-none absolute top-2.5 md:top-3 left-2.5 md:left-3 right-2.5 md:right-3 flex flex-wrap items-center justify-between gap-2">
          <div className="px-2.5 md:px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-md text-[11px] text-slate-200 flex items-center gap-2 max-w-[180px] sm:max-w-md whitespace-nowrap overflow-hidden">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="truncate">{lastEvent}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2">
            <button
              type="button"
              onClick={onBackTo2D}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium whitespace-nowrap"
            >
              <PenTool className="w-3.5 h-3.5 text-amber-300" /> <span className="hidden sm:inline">Edit in </span>2D
            </button>
            <button
              type="button"
              onClick={copyCustomerAppLink}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold whitespace-nowrap"
              title="Copy a direct standalone Customer App link for this exact house"
            >
              <Share2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Customer Link</span>
            </button>
            <button
              type="button"
              onClick={openInCustomerApp}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold whitespace-nowrap"
              title="Open this generated 3D home inside the Customer Smart Home App"
            >
              <ExternalLink className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Open in </span>3D App
            </button>
          </div>
        </div>

        {/* Bottom Controls: Dynamic Floors + Scenes */}
        <div className="absolute bottom-2.5 md:bottom-3 left-2.5 md:left-3 right-2.5 md:right-3 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-1.5 md:gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-slate-900/85 border border-slate-700/80 backdrop-blur-md overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                viewMode === 'all' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> All ({floorLayers.length}F)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('exploded')}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                viewMode === 'exploded' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Exploded
            </button>
            {floorLayers.map((fl, idx) => (
              <button
                key={fl.id}
                type="button"
                onClick={() => setViewMode(`floor:${idx}`)}
                className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                  viewMode === `floor:${idx}`
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Home className="w-3 h-3" /> {fl.name}
              </button>
            ))}
            <div className="w-px h-4 bg-slate-700 mx-0.5 shrink-0" />
            <button
              type="button"
              onClick={() => setTimeOfDay((t) => (t === 'night' ? 'day' : 'night'))}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                timeOfDay === 'day'
                  ? 'bg-sky-400/20 text-sky-200 border border-sky-400/40'
                  : 'bg-indigo-500/15 text-indigo-200 border border-indigo-400/30'
              }`}
              title="Switch between Daytime Sunlight and Nighttime Ambient"
            >
              {timeOfDay === 'day' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>Daytime</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                  <span>Nighttime</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                autoRotate ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30' : 'text-slate-400 hover:bg-white/10'
              }`}
              title="Toggle Auto-Rotate"
            >
              <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 p-1 rounded-xl bg-slate-900/85 border border-slate-700/80 backdrop-blur-md overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => applyScene('evening')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 text-[11px] font-medium"
            >
              <Sparkles className="w-3 h-3" /> Evening
            </button>
            <button
              type="button"
              onClick={() => applyScene('night')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-[11px] font-medium"
            >
              <Moon className="w-3 h-3 text-sky-300" /> Night
            </button>
            <button
              type="button"
              onClick={() => applyScene('showcase')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-[11px] font-medium"
            >
              <Sun className="w-3 h-3 text-amber-300" /> Showcase
            </button>
            <button
              type="button"
              onClick={() => applyScene('all_off')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-medium"
            >
              <PowerOff className="w-3 h-3" /> All Off
            </button>
          </div>
        </div>
      </div>

      {/* Right / Mobile Collapsible Interactive Smart Control Panel */}
      <aside
        className={`w-full md:w-72 rounded-2xl border border-slate-800 bg-[#111520] flex flex-col overflow-hidden transition-all duration-300 shrink-0 ${
          mobilePanelOpen ? 'h-[48dvh]' : 'h-[58px]'
        } md:h-full`}
      >
        <div
          onClick={() => setMobilePanelOpen((v) => !v)}
          className="px-4 py-3 border-b border-slate-800 flex items-center justify-between cursor-pointer md:cursor-default shrink-0"
        >
          <div>
            <h2 className="text-sm font-semibold text-white">3D Smart Devices</h2>
            <p className="text-[11px] text-slate-400">
              {floorLayers.length} Floors • {blueprint.walls.length} Walls • {devices.length} Devices
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExportJson();
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
              title="Download Blueprint JSON"
            >
              <Download className="w-4 h-4" />
            </button>
            <span className="md:hidden p-1.5 rounded-lg bg-slate-800 text-amber-300">
              {mobilePanelOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {devices.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-center space-y-2">
              <p className="text-xs text-slate-300 font-medium">No smart devices placed yet</p>
              <p className="text-[11px] text-slate-400">
                Switch to <span className="text-amber-300">2D Editor</span> and place Bulbs, Fans, AC, TV, or LED Strips to control them live in 3D.
              </p>
              <button
                type="button"
                onClick={onBackTo2D}
                className="w-full py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 text-xs font-medium"
              >
                Place Devices in 2D
              </button>
            </div>
          ) : (
            devices.map((dev) => (
              <div
                key={dev.id}
                onClick={() => setSelectedDeviceId(dev.id)}
                className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                  dev.on
                    ? 'bg-amber-400/10 border-amber-400/35'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${dev.on ? 'bg-amber-400/20' : 'bg-slate-800'}`}>
                    {getDeviceIcon(dev.kind, dev.on)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{dev.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {floorLayers[dev.floor]?.name || `Floor ${dev.floor}`} • {dev.room}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleDevice(dev.id);
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                    dev.on ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
