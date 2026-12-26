import type * as ThreeNS from 'three';

export interface GardenPoint2D {
  x: number;
  y: number;
}

export interface GardenSlabPolygon {
  outline: GardenPoint2D[];
  holes?: GardenPoint2D[][];
}

export interface GardenZone {
  floorOffsetY: number;
  interior: GardenSlabPolygon[];
  outdoor: GardenSlabPolygon[];
}

export interface GardenOptions {
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    cx: number;
    cz: number;
    span: number;
  };
  groundSplitZones: GardenZone[];
  allFloorSlabs?: GardenSlabPolygon[];
  slabThickness?: number;
  maxAnisotropy?: number;
}

export interface GardenController<TGroup = unknown> {
  group: TGroup;
  updateTimeOfDay: (isDay: boolean) => void;
  getSurfaceY: (x: number, z: number) => number;
  dispose: () => void;
}

function pointInPoly2D(x: number, y: number, poly: GardenPoint2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegDist2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-8) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function slabContains2D(slab: GardenSlabPolygon, x: number, y: number): boolean {
  if (slab.outline.length < 3 || !pointInPoly2D(x, y, slab.outline)) return false;
  if (slab.holes) {
    for (const h of slab.holes) {
      if (h.length >= 3 && pointInPoly2D(x, y, h)) return false;
    }
  }
  return true;
}

function minDistToPolyEdges(x: number, y: number, poly: GardenPoint2D[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = pointToSegDist2D(x, y, a.x, a.y, b.x, b.y);
    if (d < best) best = d;
  }
  return best;
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function makeCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  return canvas;
}

function makeNormalFromHeight(
  THREE: typeof ThreeNS,
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number
) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')?.getImageData(0, 0, w, h).data || null;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d');
  if (src && outCtx) {
    const img = outCtx.createImageData(w, h);
    const dst = img.data;
    const sample = (x: number, y: number) => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dX = (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) * strength;
        const dY = (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) * strength;
        const inv = 1 / Math.hypot(dX, dY, 1);
        const i = (y * w + x) * 4;
        dst[i] = Math.round(((-dX * inv) * 0.5 + 0.5) * 255);
        dst[i + 1] = Math.round(((-dY * inv) * 0.5 + 0.5) * 255);
        dst[i + 2] = Math.round(((inv) * 0.5 + 0.5) * 255);
        dst[i + 3] = 255;
      }
    }
    outCtx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crossed curved botanical leaf-sprig cluster geometry (3 intersecting alpha-cutout quads)
 * so tree canopies read as natural dappled foliage instead of solid cartoon spheres.
 */
function createLeafSprigClusterGeo(THREE: typeof ThreeNS) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vBase = 0;

  const pushCurvedQuad = (yaw: number, pitch: number, tilt: number, bend: number) => {
    const segs = 2;
    const m = new THREE.Matrix4();
    const e = new THREE.Euler(pitch, yaw, tilt, 'YXZ');
    m.makeRotationFromEuler(e);
    const v = new THREE.Vector3();

    for (let r = 0; r <= segs; r++) {
      const vt = r / segs;
      const y = (vt - 0.5) * 1.9;
      for (let c = 0; c <= segs; c++) {
        const ut = c / segs;
        const x = (ut - 0.5) * 1.9;
        const z = (ut - 0.5) * (ut - 0.5) * bend + (vt - 0.5) * (vt - 0.5) * bend * 0.6;
        v.set(x, y, z).applyMatrix4(m);
        positions.push(v.x, v.y, v.z);
        uvs.push(ut, vt);
      }
    }

    const rowW = segs + 1;
    for (let r = 0; r < segs; r++) {
      for (let c = 0; c < segs; c++) {
        const a = vBase + r * rowW + c;
        const b = a + 1;
        const c0 = a + rowW;
        const d = c0 + 1;
        indices.push(a, b, c0, b, d, c0);
      }
    }
    vBase += rowW * rowW;
  };

  pushCurvedQuad(0, 0.28, 0.12, 0.34);
  pushCurvedQuad(Math.PI / 3 + 0.18, -0.32, -0.22, -0.28);
  pushCurvedQuad((2 * Math.PI) / 3 - 0.14, 0.68, 0.28, 0.26);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Naturalistic architectural landscape generator shared by both 3D viewers:
 * - Seamless horizon meadow terrain (no floating square island)
 * - 512px blade-textured grass + normal map + dark stone perimeter edging
 * - Alpha-cutout botanical leaf-sprig trees, pine needle boughs, and pinnate palm fronds
 * - Furrowed bark trunks, scattered 3D grass tufts, natural stone walkway, and bollard lights
 */
export function buildLandscapedGarden<TThree extends { Group: new () => any }>(
  threeNs: TThree,
  options: GardenOptions
): GardenController<InstanceType<TThree['Group']>> {
  const THREE = threeNs as unknown as typeof ThreeNS;
  const {
    bounds,
    groundSplitZones,
    allFloorSlabs = [],
    slabThickness = 0.14,
    maxAnisotropy = 8,
  } = options;
  const aniso = Math.max(1, Math.min(8, maxAnisotropy || 1));
  const group = new threeNs.Group();

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const pad = Math.max(9.0, Math.min(13.0, bounds.span * 0.48));
  const gardenMinX = bounds.minX - pad;
  const gardenMaxX = bounds.maxX + pad;
  const gardenMinZ = bounds.minY - pad;
  const gardenMaxZ = bounds.maxY + pad;
  const gardenW = Math.max(24, gardenMaxX - gardenMinX);
  const gardenD = Math.max(24, gardenMaxZ - gardenMinZ);
  const startX = bounds.cx - gardenW / 2;
  const startZ = bounds.cz - gardenD / 2;

  const taggedSlabs: Array<{ slab: GardenSlabPolygon; offsetY: number }> = [];
  const anchors: Array<{ x: number; z: number; offsetY: number }> = [];
  let minOffsetY = 0;
  let maxOffsetY = 0;

  groundSplitZones.forEach((sz) => {
    minOffsetY = Math.min(minOffsetY, sz.floorOffsetY);
    maxOffsetY = Math.max(maxOffsetY, sz.floorOffsetY);
    const allZoneSlabs = [...sz.interior, ...sz.outdoor];
    allZoneSlabs.forEach((slab) => {
      taggedSlabs.push({ slab, offsetY: sz.floorOffsetY });
      const pts = slab.outline;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(1, Math.ceil(segLen / 0.55));
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          anchors.push({
            x: a.x + (b.x - a.x) * t,
            z: a.y + (b.y - a.y) * t,
            offsetY: sz.floorOffsetY,
          });
        }
      }
    });
  });

  const isGroundFlat = Math.abs(maxOffsetY - minOffsetY) < 0.03 && Math.abs(minOffsetY) < 0.03;

  const findSlabOffsetAt = (x: number, z: number): number | null => {
    for (const item of taggedSlabs) {
      if (slabContains2D(item.slab, x, z)) return item.offsetY;
    }
    return null;
  };

  const minDistToFootprint = (x: number, z: number): number => {
    if (taggedSlabs.length === 0) return 4;
    let best = Infinity;
    for (const item of taggedSlabs) {
      if (slabContains2D(item.slab, x, z)) return 0;
      const d = minDistToPolyEdges(x, z, item.slab.outline);
      if (d < best) best = d;
    }
    return best;
  };

  const minDistToAllHouseSlabs = (x: number, z: number): number => {
    let best = minDistToFootprint(x, z);
    for (const slab of allFloorSlabs) {
      if (slabContains2D(slab, x, z)) return 0;
      const d = minDistToPolyEdges(x, z, slab.outline);
      if (d < best) best = d;
    }
    return best;
  };

  const computeBlendedGroundOffset = (x: number, z: number): number => {
    if (isGroundFlat || anchors.length === 0) return minOffsetY;
    let wSum = 0;
    let ySum = 0;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dx = x - a.x;
      const dz = z - a.z;
      const d2 = dx * dx + dz * dz;
      const w = 1 / (d2 * Math.sqrt(d2 + 0.04) + 0.08);
      wSum += w;
      ySum += w * a.offsetY;
    }
    return wSum > 0 ? ySum / wSum : 0;
  };

  const getSurfaceY = (x: number, z: number): number => {
    const insideOffset = findSlabOffsetAt(x, z);
    if (insideOffset !== null) return insideOffset - slabThickness - 0.04;
    const baseOff = computeBlendedGroundOffset(x, z);
    const distOut = minDistToFootprint(x, z);
    const gentleRoll =
      Math.min(1, Math.max(0, (distOut - 1.1) / 2.2)) *
      (Math.sin(x * 0.4 + z * 0.25) * 0.045 + Math.cos(z * 0.34 - x * 0.2) * 0.032);
    return baseOff - 0.075 + gentleRoll;
  };

  // ================= 1. PROCEDURAL PBR TEXTURES =================
  // 512px Grass blade texture + height/normal map
  const grassCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#5f7647';
    ctx.fillRect(0, 0, s, s);
    const rand = seededRand(505);
    // Natural soil/moss patches
    for (let i = 0; i < 90; i++) {
      const g = ctx.createRadialGradient(rand() * s, rand() * s, 2, rand() * s, rand() * s, 28 + rand() * 44);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(116,138,76,0.22)' : 'rgba(62,76,46,0.24)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
    // Thousands of fine layered grass blades
    for (let i = 0; i < 18000; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const ang = (rand() - 0.5) * 1.4;
      const len = 3 + rand() * 8;
      const p = rand();
      ctx.strokeStyle =
        p < 0.35
          ? 'rgba(54,78,36,0.7)'
          : p < 0.72
          ? 'rgba(88,118,56,0.68)'
          : p < 0.92
          ? 'rgba(128,150,78,0.62)'
          : 'rgba(148,136,84,0.48)';
      ctx.lineWidth = 0.8 + rand() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
      ctx.stroke();
    }
  });
  const grassHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, s, s);
    const rand = seededRand(517);
    for (let i = 0; i < 12000; i++) {
      const v = Math.round(95 + rand() * 140);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.1;
      const x = rand() * s;
      const y = rand() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 6, y - (3 + rand() * 7));
      ctx.stroke();
    }
  });
  const grassTex = track(new THREE.CanvasTexture(grassCanvas));
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.colorSpace = THREE.SRGBColorSpace;
  grassTex.anisotropy = aniso;
  const grassNormal = track(makeNormalFromHeight(THREE, grassHeight, 2.0, aniso));

  // 512px Furrowed Bark Texture + Normal Map
  const barkCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#4e3b2b';
    ctx.fillRect(0, 0, s, s);
    const rand = seededRand(601);
    for (let i = 0; i < 650; i++) {
      const x = rand() * s;
      const w = 2 + rand() * 7;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(34,24,16,0.45)' : 'rgba(116,92,68,0.32)';
      ctx.fillRect(x, rand() * s, w, 24 + rand() * 90);
    }
  });
  const barkHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    const rand = seededRand(611);
    for (let i = 0; i < 550; i++) {
      const v = Math.round(60 + rand() * 140);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * s, rand() * s, 2 + rand() * 6, 30 + rand() * 95);
    }
  });
  const barkTex = track(new THREE.CanvasTexture(barkCanvas));
  barkTex.wrapS = THREE.RepeatWrapping;
  barkTex.wrapT = THREE.RepeatWrapping;
  barkTex.colorSpace = THREE.SRGBColorSpace;
  barkTex.anisotropy = aniso;
  const barkNormal = track(makeNormalFromHeight(THREE, barkHeight, 2.8, aniso));

  const birchCanvas = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#d8d2c6';
    ctx.fillRect(0, 0, s, s);
    const rand = seededRand(623);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rand() > 0.3 ? 'rgba(48,44,40,0.42)' : 'rgba(130,122,110,0.35)';
      ctx.fillRect(rand() * s, rand() * s, 14 + rand() * 48, 2 + rand() * 5);
    }
  });
  const birchTex = track(new THREE.CanvasTexture(birchCanvas));
  birchTex.wrapS = THREE.RepeatWrapping;
  birchTex.wrapT = THREE.RepeatWrapping;
  birchTex.colorSpace = THREE.SRGBColorSpace;

  // Alpha-cutout Botanical Broadleaf Sprig Texture
  const broadleafCanvas = makeCanvas(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const rand = seededRand(701);
    // Woody branching twigs
    ctx.strokeStyle = '#3f3021';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.94);
    ctx.quadraticCurveTo(s * 0.48, s * 0.55, s * 0.5, s * 0.16);
    ctx.stroke();
    // Individual pointed leaves with realistic veins & air gaps
    for (let i = 0; i < 120; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.72) * s * 0.42;
      const lx = s * 0.5 + Math.cos(ang) * dist;
      const ly = s * 0.5 + Math.sin(ang) * dist;
      const len = 22 + rand() * 28;
      const wid = len * (0.4 + rand() * 0.18);
      const rot = ang + (rand() - 0.5) * 1.1;
      const shade = rand();
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle =
        shade < 0.28
          ? '#325228'
          : shade < 0.65
          ? '#4b7537'
          : shade < 0.9
          ? '#6a944a'
          : '#84a658';
      ctx.beginPath();
      ctx.moveTo(-len * 0.35, 0);
      ctx.quadraticCurveTo(len * 0.12, -wid, len * 0.72, 0);
      ctx.quadraticCurveTo(len * 0.12, wid, -len * 0.35, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(182,208,128,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-len * 0.25, 0);
      ctx.lineTo(len * 0.62, 0);
      ctx.stroke();
      ctx.restore();
    }
  });
  const broadleafTex = track(new THREE.CanvasTexture(broadleafCanvas));
  broadleafTex.colorSpace = THREE.SRGBColorSpace;
  broadleafTex.anisotropy = aniso;

  // Alpha-cutout Feathered Cedar / Pine Needle Bough Texture
  const pineCanvas = makeCanvas(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const rand = seededRand(733);
    ctx.strokeStyle = '#3b2c1d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.88);
    ctx.lineTo(s * 0.5, s * 0.14);
    ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.78) * s * 0.43;
      const x = s * 0.5 + Math.cos(ang) * dist;
      const y = s * 0.5 + Math.sin(ang) * dist;
      const len = 16 + rand() * 26;
      const rot = ang + (rand() - 0.5) * 0.9;
      ctx.strokeStyle = rand() > 0.45 ? '#234a2b' : rand() > 0.5 ? '#35663a' : '#183721';
      ctx.lineWidth = 2.6 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(rot) * len, y + Math.sin(rot) * len);
      ctx.stroke();
    }
  });
  const pineTex = track(new THREE.CanvasTexture(pineCanvas));
  pineTex.colorSpace = THREE.SRGBColorSpace;
  pineTex.anisotropy = aniso;

  // Alpha-cutout Grass Tuft Card Texture
  const tuftCanvas = makeCanvas(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const rand = seededRand(777);
    for (let i = 0; i < 42; i++) {
      const bx = s * (0.15 + rand() * 0.7);
      const lean = (bx / s - 0.5) * 78 + (rand() - 0.5) * 38;
      const h = s * (0.38 + rand() * 0.54);
      ctx.strokeStyle =
        rand() < 0.35 ? '#3e5c2c' : rand() < 0.78 ? '#5c803b' : '#809b52';
      ctx.lineWidth = 3.2 + rand() * 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, s);
      ctx.quadraticCurveTo(bx + lean * 0.4, s - h * 0.55, bx + lean, s - h);
      ctx.stroke();
    }
  });
  const tuftTex = track(new THREE.CanvasTexture(tuftCanvas));
  tuftTex.colorSpace = THREE.SRGBColorSpace;

  // ================= 2. SEAMLESS INFINITE GROUND & CONTOURED LAWN =================
  const segX = Math.min(72, Math.max(40, Math.round(gardenW * 1.8)));
  const segZ = Math.min(72, Math.max(40, Math.round(gardenD * 1.8)));
  const cols = segX + 1;
  const rows = segZ + 1;

  const gridY = new Float32Array(cols * rows);
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const colors = new Float32Array(cols * rows * 3);

  const cGrassA = new THREE.Color('#b6c29e');
  const cGrassB = new THREE.Color('#95a37e');
  const cGrassSun = new THREE.Color('#c8d1a8');
  const cGravel = new THREE.Color('#c8beb0');
  const cSoil = new THREE.Color('#5c4f41');
  const tmpColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const vz = startZ + (r / segZ) * gardenD;
    for (let c = 0; c < cols; c++) {
      const vx = startX + (c / segX) * gardenW;
      const idx = r * cols + c;
      const vy = getSurfaceY(vx, vz);
      gridY[idx] = vy;

      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = vx * 0.42;
      uvs[idx * 2 + 1] = vz * 0.42;

      const dist = minDistToFootprint(vx, vz);
      const patch = 0.5 + 0.5 * Math.sin(vx * 0.55 + vz * 0.42) * Math.cos(vx * 0.31 - vz * 0.63);
      if (dist <= 0.01) {
        tmpColor.copy(cSoil);
      } else if (dist < 0.72) {
        const blend = Math.max(0, (dist - 0.38) / 0.34);
        tmpColor.copy(cGravel).lerp(cGrassA, blend);
      } else if (patch > 0.68) {
        tmpColor.copy(cGrassA).lerp(cGrassSun, (patch - 0.68) * 1.9);
      } else {
        tmpColor.copy(cGrassB).lerp(cGrassA, patch / 0.68);
      }

      colors[idx * 3] = tmpColor.r;
      colors[idx * 3 + 1] = tmpColor.g;
      colors[idx * 3 + 2] = tmpColor.b;
    }
  }

  const terrainIndices: number[] = [];
  for (let r = 0; r < segZ; r++) {
    for (let c = 0; c < segX; c++) {
      const i00 = r * cols + c;
      const i10 = i00 + 1;
      const i01 = i00 + cols;
      const i11 = i01 + 1;
      terrainIndices.push(i00, i01, i10, i10, i01, i11);
    }
  }

  const grassGeo = track(new THREE.BufferGeometry());
  grassGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  grassGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  grassGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  grassGeo.setIndex(terrainIndices);
  grassGeo.computeVertexNormals();

  const dayGrassTint = new THREE.Color('#ffffff');
  const nightGrassTint = new THREE.Color('#34463c');
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: grassTex,
      normalMap: grassNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: nightGrassTint.clone(),
      roughness: 0.92,
      metalness: 0.01,
    })
  );
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  // Seamless outer horizon terrain fading softly into sky fog (eliminates floating island look!)
  const horizonGeo = track(new THREE.PlaneGeometry(240, 240, 36, 36));
  horizonGeo.rotateX(-Math.PI / 2);
  const hPos = horizonGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const px = hPos.getX(i);
    const pz = hPos.getZ(i);
    const distFromPlot = Math.max(
      0,
      Math.max(Math.abs(px) - gardenW * 0.52, Math.abs(pz) - gardenD * 0.52)
    );
    const hill =
      distFromPlot > 6
        ? Math.min(1, (distFromPlot - 6) / 38) *
          (Math.sin(px * 0.045) * Math.cos(pz * 0.04) * 3.4 + 0.8)
        : 0;
    hPos.setY(i, minOffsetY - 0.14 + hill);
  }
  horizonGeo.computeVertexNormals();
  const hGrassTex = track(grassTex.clone());
  hGrassTex.repeat.set(36, 36);
  hGrassTex.needsUpdate = true;
  const dayHorizonColor = new THREE.Color('#95a37e');
  const nightHorizonColor = new THREE.Color('#1c2620');
  const horizonMat = track(
    new THREE.MeshStandardMaterial({
      color: nightHorizonColor.clone(),
      map: hGrassTex,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.position.set(bounds.cx, 0, bounds.cz);
  horizonMesh.receiveShadow = true;
  group.add(horizonMesh);

  // Crisp natural dark-stone plot edging curb
  const curbMat = track(new THREE.MeshStandardMaterial({ color: '#47433e', roughness: 0.72, metalness: 0.05 }));
  const curbH = 0.14;
  const curbT = 0.18;
  const curbY = minOffsetY - 0.08;
  const addCurb = (w: number, d: number, x: number, z: number) => {
    const g = track(new THREE.BoxGeometry(w, curbH, d));
    const m = new THREE.Mesh(g, curbMat);
    m.position.set(x, curbY, z);
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  };
  addCurb(gardenW + curbT, curbT, bounds.cx, startZ);
  addCurb(gardenW + curbT, curbT, bounds.cx, startZ + gardenD);
  addCurb(curbT, gardenD, startX, bounds.cz);
  addCurb(curbT, gardenD, startX + gardenW, bounds.cz);

  // ================= 3. BOTANICAL TREES, SHRUBS & 3D GRASS TUFTS =================
  const trunkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: barkTex,
      normalMap: barkNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.92,
      metalness: 0.01,
    })
  );
  const birchBarkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e6e0d6',
      map: birchTex,
      roughness: 0.86,
      metalness: 0.01,
    })
  );
  const leafCardMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: broadleafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.74,
      metalness: 0.01,
    })
  );
  const pineCardMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: pineTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.01,
    })
  );
  const palmMat = track(
    new THREE.MeshStandardMaterial({
      color: '#4c7c39',
      roughness: 0.66,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const tuftMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c8d6a8',
      map: tuftTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.88,
    })
  );
  const soilMat = track(new THREE.MeshStandardMaterial({ color: '#3b3026', roughness: 0.94, metalness: 0.02 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#8f8b84', roughness: 0.78, metalness: 0.04 }));
  const bollardBodyMat = track(new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.36, metalness: 0.72 }));
  const bollardGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffe9b8',
      emissive: '#f5b041',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );
  const flowerMats = [
    track(new THREE.MeshStandardMaterial({ color: '#e6c26e', roughness: 0.62 })),
    track(new THREE.MeshStandardMaterial({ color: '#d98a92', roughness: 0.62 })),
    track(new THREE.MeshStandardMaterial({ color: '#f3eee0', roughness: 0.62 })),
  ];

  const sprigGeo = track(createLeafSprigClusterGeo(THREE));
  const limbGeo = track(new THREE.CylinderGeometry(0.68, 1.0, 1, 7));

  const createPalmFrondGeo = () => {
    const verts: number[] = [];
    const segs = 10;
    const len = 1.75;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const y0 = Math.sin(t0 * Math.PI * 0.72) * 0.44 - t0 * t0 * 0.66;
      const y1 = Math.sin(t1 * Math.PI * 0.72) * 0.44 - t1 * t1 * 0.66;
      const z0 = t0 * len;
      const z1 = t1 * len;
      const w0 = Math.sin(Math.pow(t0, 0.7) * Math.PI) * 0.33 + 0.02;
      const w1 = Math.sin(Math.pow(t1, 0.7) * Math.PI) * 0.33 + 0.01;
      verts.push(0, y0, z0, -w0, y0 - w0 * 0.24, z0, 0, y1, z1, 0, y1, z1, -w0, y0 - w0 * 0.24, z0, -w1, y1 - w1 * 0.24, z1);
      verts.push(0, y0, z0, 0, y1, z1, w0, y0 - w0 * 0.24, z0, 0, y1, z1, w1, y1 - w1 * 0.24, z1, w0, y0 - w0 * 0.24, z0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };
  const palmFrondGeo = track(createPalmFrondGeo());

  const createCrossedTuftGeo = () => {
    const pA = new THREE.PlaneGeometry(0.45, 0.42);
    pA.translate(0, 0.2, 0);
    const pB = new THREE.PlaneGeometry(0.45, 0.42);
    pB.rotateY(Math.PI / 2);
    pB.translate(0, 0.2, 0);
    const pos = new Float32Array([
      ...(pA.attributes.position.array as Float32Array),
      ...(pB.attributes.position.array as Float32Array),
    ]);
    const uv = new Float32Array([
      ...(pA.attributes.uv.array as Float32Array),
      ...(pB.attributes.uv.array as Float32Array),
    ]);
    const idxA = Array.from(pA.index!.array);
    const idxB = Array.from(pB.index!.array).map((v) => v + 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex([...idxA, ...idxB]);
    g.computeVertexNormals();
    pA.dispose();
    pB.dispose();
    return g;
  };
  const tuftGeo = track(createCrossedTuftGeo());

  const rand = seededRand(Math.round((bounds.cx * 31 + bounds.cz * 17 + bounds.span * 13) * 100));

  const trunkMatrices: ThreeNS.Matrix4[] = [];
  const birchMatrices: ThreeNS.Matrix4[] = [];
  const leafInstances: Array<{ matrix: ThreeNS.Matrix4; shade: number }> = [];
  const pineInstances: Array<{ matrix: ThreeNS.Matrix4; shade: number }> = [];
  const palmMatrices: ThreeNS.Matrix4[] = [];
  const tuftMatrices: ThreeNS.Matrix4[] = [];

  const tmpPos = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  const pushLimb = (
    target: ThreeNS.Matrix4[],
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    rBottom: number
  ) => {
    tmpPos.set(x1, y1, z1);
    tmpEnd.set(x2, y2, z2);
    tmpDir.subVectors(tmpEnd, tmpPos);
    const len = tmpDir.length();
    if (len < 0.02) return;
    tmpMid.addVectors(tmpPos, tmpEnd).multiplyScalar(0.5);
    tmpQuat.setFromUnitVectors(upVec, tmpDir.normalize());
    tmpScale.set(rBottom, len, rBottom);
    const m = new THREE.Matrix4();
    m.compose(tmpMid, tmpQuat, tmpScale);
    target.push(m);
  };

  const pushSprig = (
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    shade: number,
    isPine = false
  ) => {
    tmpPos.set(x, y, z);
    tmpEuler.set((rand() - 0.5) * 0.55, rand() * Math.PI * 2, (rand() - 0.5) * 0.55);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx, sy, sz);
    const m = new THREE.Matrix4();
    m.compose(tmpPos, tmpQuat, tmpScale);
    if (isPine) pineInstances.push({ matrix: m, shade });
    else leafInstances.push({ matrix: m, shade });
  };

  const addNaturalOakTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const leanX = (rand() - 0.5) * 0.24 * h;
    const leanZ = (rand() - 0.5) * 0.24 * h;

    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + rand() * 0.5;
      pushLimb(trunkMatrices, tx + Math.cos(ra) * 0.26 * h, ty - 0.02, tz + Math.sin(ra) * 0.26 * h, tx + leanX * 0.25, ty + 0.45 * h, tz + leanZ * 0.25, 0.095 * h);
    }

    const midY = ty + 0.95 * h;
    const forkX = tx + leanX;
    const forkY = ty + 1.85 * h;
    const forkZ = tz + leanZ;
    pushLimb(trunkMatrices, tx, ty, tz, tx + leanX * 0.45, midY, tz + leanZ * 0.45, 0.17 * h);
    pushLimb(trunkMatrices, tx + leanX * 0.45, midY - 0.04, tz + leanZ * 0.45, forkX, forkY, forkZ, 0.13 * h);

    const limbCount = 4 + (rand() > 0.5 ? 1 : 0);
    for (let b = 0; b < limbCount; b++) {
      const ang = (b / limbCount) * Math.PI * 2 + rand() * 0.55;
      const spread = (0.78 + rand() * 0.35) * h;
      const boughTopY = forkY + (0.72 + rand() * 0.45) * h;
      const bx = forkX + Math.cos(ang) * spread;
      const bz = forkZ + Math.sin(ang) * spread;
      pushLimb(trunkMatrices, forkX, forkY - 0.08 * h, forkZ, bx, boughTopY, bz, 0.072 * h);

      for (let tw = 0; tw < 2; tw++) {
        const tAng = ang + (tw === 0 ? -0.5 : 0.5) + (rand() - 0.5) * 0.25;
        const tLen = (0.48 + rand() * 0.32) * h;
        const twx = bx + Math.cos(tAng) * tLen;
        const twy = boughTopY + (0.38 + rand() * 0.35) * h;
        const twz = bz + Math.sin(tAng) * tLen;
        pushLimb(trunkMatrices, bx, boughTopY - 0.04 * h, bz, twx, twy, twz, 0.038 * h);

        for (let k = 0; k < 4; k++) {
          const lx = twx + (rand() - 0.5) * 0.65 * h;
          const ly = twy + (rand() - 0.2) * 0.48 * h;
          const lz = twz + (rand() - 0.5) * 0.65 * h;
          const r = (0.56 + rand() * 0.24) * h;
          const shade = ly > forkY + 1.0 * h ? 0.92 + rand() * 0.24 : 0.64 + rand() * 0.24;
          pushSprig(lx, ly, lz, r, r * 0.85, r, shade);
        }
      }
    }
    for (let c = 0; c < 5; c++) {
      const lx = forkX + (rand() - 0.5) * 0.8 * h;
      const ly = forkY + (1.2 + rand() * 0.55) * h;
      const lz = forkZ + (rand() - 0.5) * 0.8 * h;
      const r = (0.62 + rand() * 0.26) * h;
      pushSprig(lx, ly, lz, r, r * 0.86, r, 0.96 + rand() * 0.2);
    }
  };

  const addNaturalCedarTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const topX = tx + (rand() - 0.5) * 0.14 * h;
    const topZ = tz + (rand() - 0.5) * 0.14 * h;
    const totalH = 3.7 * h;
    pushLimb(trunkMatrices, tx, ty, tz, tx + (topX - tx) * 0.5, ty + totalH * 0.5, tz + (topZ - tz) * 0.5, 0.14 * h);
    pushLimb(trunkMatrices, tx + (topX - tx) * 0.5, ty + totalH * 0.48, tz + (topZ - tz) * 0.5, topX, ty + totalH * 0.96, topZ, 0.075 * h);

    const tierCount = 6;
    for (let tier = 0; tier < tierCount; tier++) {
      const frac = tier / (tierCount - 1);
      const tierY = ty + (0.95 + frac * 2.4) * h;
      const cx = tx + (topX - tx) * frac;
      const cz = tz + (topZ - tz) * frac;
      const maxSpread = (1.18 - frac * 0.78) * h;
      const boughCount = Math.max(4, Math.round(7 - frac * 3));
      for (let b = 0; b < boughCount; b++) {
        const ang = (b / boughCount) * Math.PI * 2 + tier * 0.7 + (rand() - 0.5) * 0.35;
        const len = maxSpread * (0.78 + rand() * 0.32);
        const bx = cx + Math.cos(ang) * len;
        const bz = cz + Math.sin(ang) * len;
        const droopY = tierY - len * 0.2;
        pushLimb(trunkMatrices, cx, tierY + 0.06 * h, cz, bx, droopY, bz, 0.038 * (1 - frac * 0.45) * h);
        const padR = (0.52 - frac * 0.16 + rand() * 0.12) * h;
        pushSprig(bx, droopY + 0.05 * h, bz, padR * 1.15, padR * 0.62, padR * 1.1, 0.72 + frac * 0.32 + rand() * 0.12, true);
        pushSprig((cx + bx) * 0.52, (tierY + droopY) * 0.5 + 0.06 * h, (cz + bz) * 0.52, padR, padR * 0.58, padR, 0.6 + frac * 0.28, true);
      }
    }
    pushSprig(topX, ty + totalH + 0.08 * h, topZ, 0.42 * h, 0.58 * h, 0.42 * h, 1.05, true);
  };

  const addBirchClusterTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.02;
    const h = scale;
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + rand() * 0.6;
      const sx1 = tx + Math.cos(ang) * 0.08 * h;
      const sz1 = tz + Math.sin(ang) * 0.08 * h;
      const sxMid = tx + Math.cos(ang) * (0.28 + rand() * 0.15) * h;
      const szMid = tz + Math.sin(ang) * (0.28 + rand() * 0.15) * h;
      const syMid = ty + (1.15 + rand() * 0.3) * h;
      const sxTop = sxMid + Math.cos(ang + (rand() - 0.5) * 0.5) * 0.36 * h;
      const szTop = szMid + Math.sin(ang + (rand() - 0.5) * 0.5) * 0.36 * h;
      const syTop = ty + (2.25 + rand() * 0.45) * h;
      pushLimb(birchMatrices, sx1, ty, sz1, sxMid, syMid, szMid, 0.072 * h);
      pushLimb(birchMatrices, sxMid, syMid - 0.04, szMid, sxTop, syTop, szTop, 0.045 * h);
      for (let k = 0; k < 5; k++) {
        const lx = sxTop + (rand() - 0.5) * 0.72 * h;
        const ly = syTop + (rand() - 0.3) * 0.55 * h;
        const lz = szTop + (rand() - 0.5) * 0.72 * h;
        const r = (0.44 + rand() * 0.2) * h;
        pushSprig(lx, ly, lz, r, r * 0.8, r, 0.94 + rand() * 0.22);
      }
    }
  };

  const addLuxuryPalmTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const curveAng = rand() * Math.PI * 2;
    const curveAmt = 0.55 * h;
    let cx = tx;
    let cy = ty;
    let cz = tz;
    for (let s = 0; s < 6; s++) {
      const t = (s + 1) / 6;
      const nx = tx + Math.cos(curveAng) * curveAmt * Math.pow(t, 1.45);
      const ny = ty + t * 3.1 * h;
      const nz = tz + Math.sin(curveAng) * curveAmt * Math.pow(t, 1.45);
      pushLimb(trunkMatrices, cx, cy - 0.03, cz, nx, ny, nz, (0.14 - t * 0.05) * h);
      cx = nx;
      cy = ny;
      cz = nz;
    }
    for (let f = 0; f < 10; f++) {
      const yaw = (f / 10) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const pitch = f % 2 === 0 ? -0.14 : 0.2;
      tmpPos.set(cx, cy - 0.05 * h, cz);
      tmpEuler.set(pitch, yaw, (rand() - 0.5) * 0.15, 'YXZ');
      tmpQuat.setFromEuler(tmpEuler);
      const fs = (0.9 + rand() * 0.26) * h;
      tmpScale.set(fs, fs, fs);
      const m = new THREE.Matrix4();
      m.compose(tmpPos, tmpQuat, tmpScale);
      palmMatrices.push(m);
    }
  };

  const scatterTuftsAround = (cx: number, cz: number, count: number, rMin: number, rMax: number) => {
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = rMin + rand() * (rMax - rMin);
      const tx = cx + Math.cos(ang) * rad;
      const tz = cz + Math.sin(ang) * rad;
      if (minDistToAllHouseSlabs(tx, tz) < 0.72) continue;
      const ty = getSurfaceY(tx, tz) - 0.02;
      tmpPos.set(tx, ty, tz);
      tmpEuler.set(0, rand() * Math.PI * 2, 0);
      tmpQuat.setFromEuler(tmpEuler);
      const sc = 0.65 + rand() * 0.65;
      tmpScale.set(sc, sc * (0.75 + rand() * 0.55), sc);
      const m = new THREE.Matrix4();
      m.compose(tmpPos, tmpQuat, tmpScale);
      tuftMatrices.push(m);
    }
  };

  const addGardenBed = (bx: number, bz: number, radius: number) => {
    const by = getSurfaceY(bx, bz);
    const bed = new THREE.Group();
    bed.position.set(bx, by, bz);

    const mound = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius * 1.12, 0.08, 16)), soilMat);
    mound.position.y = 0.03;
    mound.receiveShadow = true;
    bed.add(mound);

    const shrubCount = 5 + Math.floor(rand() * 3);
    for (let s = 0; s < shrubCount; s++) {
      const ang = (s / shrubCount) * Math.PI * 2 + rand() * 0.6;
      const rr = radius * (0.18 + rand() * 0.36);
      const sr = 0.24 + rand() * 0.14;
      pushSprig(bx + Math.cos(ang) * rr, by + sr * 0.55 + 0.04, bz + Math.sin(ang) * rr, sr, sr * 0.68, sr, 0.72 + rand() * 0.3);
    }
    for (let f = 0; f < 6; f++) {
      const ang = rand() * Math.PI * 2;
      const rr = radius * (0.28 + rand() * 0.5);
      const fl = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.048 + rand() * 0.018, 0)), flowerMats[f % flowerMats.length]);
      fl.position.set(Math.cos(ang) * rr, 0.12 + rand() * 0.08, Math.sin(ang) * rr);
      bed.add(fl);
    }
    for (let r = 0; r < 2; r++) {
      const rAng = rand() * Math.PI * 2;
      const rock = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.11 + rand() * 0.06, 1)), stoneMat);
      rock.position.set(Math.cos(rAng) * radius * 0.7, 0.06, Math.sin(rAng) * radius * 0.7);
      rock.scale.set(1.35, 0.62, 1.05);
      rock.rotation.y = rand() * 3;
      bed.add(rock);
    }
    group.add(bed);
    scatterTuftsAround(bx, bz, 8, radius * 0.65, radius * 1.45);
  };

  // Place perimeter trees & beds
  const placed: Array<{ x: number; z: number }> = [];
  const canPlace = (x: number, z: number, minHouseDist: number, minTreeDist: number) => {
    if (x < startX + 1.6 || x > startX + gardenW - 1.6 || z < startZ + 1.6 || z > startZ + gardenD - 1.6) return false;
    if (minDistToAllHouseSlabs(x, z) < minHouseDist) return false;
    for (const p of placed) {
      if (Math.hypot(x - p.x, z - p.z) < minTreeDist) return false;
    }
    return true;
  };

  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const rx = gardenW * 0.41 + (rand() - 0.5) * 1.4;
    const rz = gardenD * 0.41 + (rand() - 0.5) * 1.4;
    const tx = bounds.cx + Math.cos(angle) * rx;
    const tz = bounds.cz + Math.sin(angle) * rz;
    if (!canPlace(tx, tz, 4.4, 3.8)) continue;
    placed.push({ x: tx, z: tz });
    const scale = 0.88 + rand() * 0.42;
    const kind = i % 4;
    if (kind === 0) addNaturalOakTree(tx, tz, scale);
    else if (kind === 1) addNaturalCedarTree(tx, tz, scale);
    else if (kind === 2) addBirchClusterTree(tx, tz, scale);
    else addLuxuryPalmTree(tx, tz, scale);
    scatterTuftsAround(tx, tz, 7, 0.35, 1.3);
  }

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.15;
    for (let rStep = 1.6; rStep <= 4.2; rStep += 0.55) {
      const bx = bounds.cx + Math.cos(angle) * ((bounds.maxX - bounds.minX) / 2 + rStep);
      const bz = bounds.cz + Math.sin(angle) * ((bounds.maxY - bounds.minY) / 2 + rStep);
      const dist = minDistToAllHouseSlabs(bx, bz);
      if (dist >= 1.5 && dist <= 2.8 && canPlace(bx, bz, 1.5, 2.1)) {
        placed.push({ x: bx, z: bz });
        addGardenBed(bx, bz, 0.58 + rand() * 0.24);
        break;
      }
    }
  }

  const emitInstanced = (
    geo: ThreeNS.BufferGeometry,
    mat: ThreeNS.Material,
    matrices: ThreeNS.Matrix4[]
  ) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  };

  const emitColoredInstanced = (
    geo: ThreeNS.BufferGeometry,
    mat: ThreeNS.Material,
    items: Array<{ matrix: ThreeNS.Matrix4; shade: number }>,
    tint: ThreeNS.Color
  ) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    const c = new THREE.Color();
    items.forEach((it, idx) => {
      inst.setMatrixAt(idx, it.matrix);
      c.copy(tint).multiplyScalar(it.shade);
      inst.setColorAt(idx, c);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  };

  emitInstanced(limbGeo, trunkMat, trunkMatrices);
  emitInstanced(limbGeo, birchBarkMat, birchMatrices);
  emitColoredInstanced(sprigGeo, leafCardMat, leafInstances, new THREE.Color('#d2dfb8'));
  emitColoredInstanced(sprigGeo, pineCardMat, pineInstances, new THREE.Color('#c8dec4'));
  emitInstanced(palmFrondGeo, palmMat, palmMatrices);
  emitInstanced(tuftGeo, tuftMat, tuftMatrices);

  // ================= 4. NATURAL STONE WALKWAY & BOLLARD LIGHTS =================
  const addBollard = (bx: number, bz: number) => {
    const by = getSurfaceY(bx, bz);
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.055, 0.54, 10)), bollardBodyMat);
    post.position.set(bx, by + 0.27, bz);
    post.castShadow = true;
    group.add(post);
    const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.044, 0.08, 10)), bollardGlowMat);
    lens.position.set(bx, by + 0.48, bz);
    group.add(lens);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.056, 0.035, 10)), bollardBodyMat);
    cap.position.set(bx, by + 0.535, bz);
    group.add(cap);
  };

  const paverGeo = track(new THREE.BoxGeometry(0.76, 0.06, 0.48));
  for (let s = 0; s < 6; s++) {
    const sz = bounds.maxY + 0.95 + s * 0.72;
    if (sz > startZ + gardenD - 0.9) break;
    const sx = bounds.cx + Math.sin(s * 0.42) * 0.12;
    if (minDistToFootprint(sx, sz) < 0.65) continue;
    const sy = getSurfaceY(sx, sz);
    const paver = new THREE.Mesh(paverGeo, stoneMat);
    paver.position.set(sx, sy + 0.025, sz);
    paver.receiveShadow = true;
    paver.castShadow = true;
    group.add(paver);
    if (s === 0 || s === 2 || s === 4) {
      addBollard(sx + (s % 2 === 0 ? 0.62 : -0.62), sz);
    }
  }

  // Time-of-day color tint updates
  const dayLeafTint = new THREE.Color('#ffffff');
  const nightLeafTint = new THREE.Color('#2c4434');
  const dayPineTint = new THREE.Color('#eef5eb');
  const nightPineTint = new THREE.Color('#23382c');
  const dayPalmColor = new THREE.Color('#4c7c39');
  const nightPalmColor = new THREE.Color('#1a301d');
  const dayBarkTint = new THREE.Color('#ffffff');
  const nightBarkTint = new THREE.Color('#4a423a');

  const updateTimeOfDay = (isDay: boolean) => {
    grassMat.color.lerp(isDay ? dayGrassTint : nightGrassTint, 0.08);
    horizonMat.color.lerp(isDay ? dayHorizonColor : nightHorizonColor, 0.08);
    leafCardMat.color.lerp(isDay ? dayLeafTint : nightLeafTint, 0.08);
    pineCardMat.color.lerp(isDay ? dayPineTint : nightPineTint, 0.08);
    palmMat.color.lerp(isDay ? dayPalmColor : nightPalmColor, 0.08);
    trunkMat.color.lerp(isDay ? dayBarkTint : nightBarkTint, 0.08);
    tuftMat.color.lerp(isDay ? new THREE.Color('#c8d6a8') : new THREE.Color('#304235'), 0.08);
    bollardGlowMat.emissiveIntensity += ((isDay ? 0.25 : 2.1) - bollardGlowMat.emissiveIntensity) * 0.08;
  };

  return {
    group: group as InstanceType<TThree['Group']>,
    updateTimeOfDay,
    getSurfaceY,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
