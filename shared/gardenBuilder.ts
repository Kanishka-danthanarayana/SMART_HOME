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
}

export interface GardenController<TGroup = unknown> {
  group: TGroup;
  updateTimeOfDay: (isDay: boolean) => void;
  getSurfaceY: (x: number, z: number) => number;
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

// Deterministic pseudo-random helper for repeatable tree/garden placement
function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/**
 * Common landscaped garden & terrain generator shared by both 3D viewers.
 * Contours the green lawn, perimeter gravel margin, trees, shrubs, and flowerbeds
 * seamlessly to match non-flat / split-level bottom floors.
 */
// Remove unused ThreeNS type-only import dependency cleanly by keeping structural typing
export function buildLandscapedGarden<TThree extends { Group: new () => any }>(
  threeNs: TThree,
  options: GardenOptions
): GardenController<InstanceType<TThree['Group']>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const THREE = threeNs as unknown as typeof ThreeNS;
  const { bounds, groundSplitZones, allFloorSlabs = [], slabThickness = 0.14 } = options;
  const group = new threeNs.Group();

  const pad = Math.max(8.5, Math.min(12.5, bounds.span * 0.45));
  const gardenMinX = bounds.minX - pad;
  const gardenMaxX = bounds.maxX + pad;
  const gardenMinZ = bounds.minY - pad;
  const gardenMaxZ = bounds.maxY + pad;
  const gardenW = Math.max(22, gardenMaxX - gardenMinX);
  const gardenD = Math.max(22, gardenMaxZ - gardenMinZ);
  const startX = bounds.cx - gardenW / 2;
  const startZ = bounds.cz - gardenD / 2;

  // Collect all ground slabs and perimeter anchors weighted by their split-level elevation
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

  // Surface elevation for garden items (trees, bushes, rocks, lawn vertices)
  const getSurfaceY = (x: number, z: number): number => {
    const insideOffset = findSlabOffsetAt(x, z);
    if (insideOffset !== null) {
      // Tuck cleanly below the concrete slab so grass never pokes through floors
      return insideOffset - slabThickness - 0.04;
    }
    const baseOff = computeBlendedGroundOffset(x, z);
    const distOut = minDistToFootprint(x, z);
    const gentleRoll =
      Math.min(1, Math.max(0, (distOut - 1.1) / 2.2)) *
      (Math.sin(x * 0.42 + z * 0.25) * 0.055 + Math.cos(z * 0.36 - x * 0.2) * 0.04);
    return baseOff - 0.075 + gentleRoll;
  };

  // ================= 1. CONTOURED GRASS TERRAIN & SOIL SKIRT =================
  const segX = Math.min(72, Math.max(40, Math.round(gardenW * 1.8)));
  const segZ = Math.min(72, Math.max(40, Math.round(gardenD * 1.8)));
  const cols = segX + 1;
  const rows = segZ + 1;

  const gridY = new Float32Array(cols * rows);
  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);

  const cGrassA = new THREE.Color('#4a733a');
  const cGrassB = new THREE.Color('#3b602f');
  const cGrassSun = new THREE.Color('#5f8545');
  const cGravel = new THREE.Color('#b6aa97');
  const cSoil = new THREE.Color('#4a3c2f');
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

      const dist = minDistToFootprint(vx, vz);
      const patch = 0.5 + 0.5 * Math.sin(vx * 0.55 + vz * 0.42) * Math.cos(vx * 0.31 - vz * 0.63);
      if (dist <= 0.01) {
        tmpColor.copy(cSoil);
      } else if (dist < 0.72) {
        // Crisp architectural pebble / gravel border hugging the house walls
        const blend = Math.max(0, (dist - 0.38) / 0.34);
        tmpColor.copy(cGravel).lerp(cGrassA, blend);
      } else if (patch > 0.68) {
        tmpColor.copy(cGrassA).lerp(cGrassSun, (patch - 0.68) * 2.2);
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

  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  grassGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  grassGeo.setIndex(terrainIndices);
  grassGeo.computeVertexNormals();

  const dayGrassTint = new THREE.Color('#ffffff');
  const nightGrassTint = new THREE.Color('#3b5245');
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: nightGrassTint.clone(),
    roughness: 0.88,
    metalness: 0.02,
  });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  // Solid soil perimeter skirt so the plot is never paper-thin from oblique angles
  const baseFloorY = minOffsetY - 0.72;
  const skirtPos: number[] = [];
  const pushQuad = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number
  ) => {
    skirtPos.push(
      x1, y1, z1, x1, baseFloorY, z1, x2, y2, z2,
      x2, y2, z2, x1, baseFloorY, z1, x2, baseFloorY, z2
    );
  };
  for (let c = 0; c < segX; c++) {
    const x1 = startX + (c / segX) * gardenW;
    const x2 = startX + ((c + 1) / segX) * gardenW;
    // North edge (r = 0)
    pushQuad(x2, gridY[c + 1], startZ, x1, gridY[c], startZ);
    // South edge (r = segZ)
    const rowOff = segZ * cols;
    pushQuad(x1, gridY[rowOff + c], startZ + gardenD, x2, gridY[rowOff + c + 1], startZ + gardenD);
  }
  for (let r = 0; r < segZ; r++) {
    const z1 = startZ + (r / segZ) * gardenD;
    const z2 = startZ + ((r + 1) / segZ) * gardenD;
    // West edge (c = 0)
    pushQuad(startX, gridY[r * cols], z1, startX, gridY[(r + 1) * cols], z2);
    // East edge (c = segX)
    pushQuad(
      startX + gardenW,
      gridY[(r + 1) * cols + segX],
      z2,
      startX + gardenW,
      gridY[r * cols + segX],
      z1
    );
  }
  // Bottom cap
  skirtPos.push(
    startX, baseFloorY, startZ,
    startX + gardenW, baseFloorY, startZ,
    startX + gardenW, baseFloorY, startZ + gardenD,
    startX, baseFloorY, startZ,
    startX + gardenW, baseFloorY, startZ + gardenD,
    startX, baseFloorY, startZ + gardenD
  );

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.computeVertexNormals();
  const daySoilColor = new THREE.Color('#473b31');
  const nightSoilColor = new THREE.Color('#191716');
  const soilMat = new THREE.MeshStandardMaterial({
    color: nightSoilColor.clone(),
    roughness: 0.92,
    metalness: 0.04,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, soilMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // ================= 2. NATURALISTIC TREES, SHRUBS & GARDEN BEDS =================
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3624', roughness: 0.9, metalness: 0.02 });
  const birchBarkMat = new THREE.MeshStandardMaterial({ color: '#cfc7ba', roughness: 0.85, metalness: 0.02 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#245229', roughness: 0.78, metalness: 0.02 });
  const leafMidMat = new THREE.MeshStandardMaterial({ color: '#377336', roughness: 0.74, metalness: 0.02 });
  const leafSunMat = new THREE.MeshStandardMaterial({ color: '#569c46', roughness: 0.68, metalness: 0.02 });
  const leafOliveMat = new THREE.MeshStandardMaterial({ color: '#6b9442', roughness: 0.72, metalness: 0.02 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1f4a2a', roughness: 0.82, metalness: 0.02 });
  const palmMat = new THREE.MeshStandardMaterial({
    color: '#468a3b',
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.76, metalness: 0.05 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: '#c084fc', roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.5 }),
  ];

  const leafMats = [leafDarkMat, leafMidMat, leafSunMat, leafOliveMat];
  const dayLeafColors = [
    new THREE.Color('#2d5228'),
    new THREE.Color('#3e6b32'),
    new THREE.Color('#588540'),
    new THREE.Color('#6c8a42'),
  ];
  const nightLeafColors = [
    new THREE.Color('#102415'),
    new THREE.Color('#17331d'),
    new THREE.Color('#224729'),
    new THREE.Color('#284523'),
  ];
  const dayPineColor = new THREE.Color('#244a2a');
  const nightPineColor = new THREE.Color('#0e2115');
  const dayPalmColor = new THREE.Color('#4d833b');
  const nightPalmColor = new THREE.Color('#1a381d');
  const dayBarkColor = new THREE.Color('#5e4430');
  const nightBarkColor = new THREE.Color('#241a13');
  const dayBirchColor = new THREE.Color('#d6cfc4');
  const nightBirchColor = new THREE.Color('#4d4b4a');

  const rand = seededRand(Math.round((bounds.cx * 31 + bounds.cz * 17 + bounds.span * 13) * 100));

  // Build smooth-shaded organic foliage cluster geometry (indexed sphere with organic ripple)
  const createOrganicLeafGeo = (phase: number) => {
    const geo = new THREE.SphereGeometry(1, 14, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ripple =
        1 +
        0.16 * Math.sin(vx * 3.4 + vy * 2.7 + phase) * Math.cos(vz * 3.1 - phase) +
        0.09 * Math.sin(vz * 5.2 + vx * 4.1);
      const flatBottom = vy < 0 ? 0.82 : 1.0;
      pos.setXYZ(i, vx * ripple, vy * ripple * flatBottom, vz * ripple);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Build arching feathered palm frond geometry (curved spine + V-rib leaflets)
  const createPalmFrondGeo = () => {
    const frondVerts: number[] = [];
    const segs = 9;
    const len = 1.65;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const y0 = Math.sin(t0 * Math.PI * 0.72) * 0.42 - t0 * t0 * 0.62;
      const y1 = Math.sin(t1 * Math.PI * 0.72) * 0.42 - t1 * t1 * 0.62;
      const z0 = t0 * len;
      const z1 = t1 * len;
      const w0 = Math.sin(Math.pow(t0, 0.7) * Math.PI) * 0.32 + 0.02;
      const w1 = Math.sin(Math.pow(t1, 0.7) * Math.PI) * 0.32 + 0.01;
      const sag0 = w0 * 0.24;
      const sag1 = w1 * 0.24;

      // Left blade V-half
      frondVerts.push(
        0, y0, z0, -w0, y0 - sag0, z0, 0, y1, z1,
        0, y1, z1, -w0, y0 - sag0, z0, -w1, y1 - sag1, z1
      );
      // Right blade V-half
      frondVerts.push(
        0, y0, z0, 0, y1, z1, w0, y0 - sag0, z0,
        0, y1, z1, w1, y1 - sag1, z1, w0, y0 - sag0, z0
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(frondVerts, 3));
    geo.computeVertexNormals();
    return geo;
  };

  const leafGeoA = createOrganicLeafGeo(0.4);
  const leafGeoB = createOrganicLeafGeo(2.1);
  const limbGeo = new THREE.CylinderGeometry(0.68, 1.0, 1, 7);
  const palmFrondGeo = createPalmFrondGeo();

  const trunkMatrices: ThreeNS.Matrix4[] = [];
  const birchMatrices: ThreeNS.Matrix4[] = [];
  const leafMatricesA: ThreeNS.Matrix4[][] = [[], [], [], []];
  const leafMatricesB: ThreeNS.Matrix4[][] = [[], [], [], []];
  const pineMatrices: ThreeNS.Matrix4[] = [];
  const palmMatrices: ThreeNS.Matrix4[] = [];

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
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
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

  const pushFoliageTuft = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    shadeIdx: number,
    usePine = false
  ) => {
    tmpPos.set(x, y, z);
    tmpEuler.set((rand() - 0.5) * 0.65, rand() * Math.PI * 2, (rand() - 0.5) * 0.65);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx, sy, sz);
    const m = new THREE.Matrix4();
    m.compose(tmpPos, tmpQuat, tmpScale);
    if (usePine) {
      pineMatrices.push(m);
    } else if (rand() < 0.5) {
      leafMatricesA[shadeIdx % 4].push(m);
    } else {
      leafMatricesB[shadeIdx % 4].push(m);
    }
  };

  // 1. Natural Branching Canopy Tree (root flare + crooked trunk + forked limbs + layered organic foliage)
  const addNaturalOakTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const leanX = (rand() - 0.5) * 0.24 * h;
    const leanZ = (rand() - 0.5) * 0.24 * h;

    // Root flares gripping the lawn
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + rand() * 0.5;
      pushLimb(
        trunkMatrices,
        tx + Math.cos(ra) * 0.26 * h,
        ty - 0.02,
        tz + Math.sin(ra) * 0.26 * h,
        tx + leanX * 0.25,
        ty + 0.45 * h,
        tz + leanZ * 0.25,
        0.095 * h
      );
    }

    // Two-segment natural crooked main trunk
    const midY = ty + 0.95 * h;
    const forkX = tx + leanX;
    const forkY = ty + 1.75 * h;
    const forkZ = tz + leanZ;
    pushLimb(trunkMatrices, tx, ty, tz, tx + leanX * 0.45, midY, tz + leanZ * 0.45, 0.17 * h);
    pushLimb(trunkMatrices, tx + leanX * 0.45, midY - 0.04, tz + leanZ * 0.45, forkX, forkY, forkZ, 0.13 * h);

    // 4 primary angled limbs + secondary forked sub-branches + organic leaf clusters
    const limbCount = 4 + (rand() > 0.5 ? 1 : 0);
    for (let b = 0; b < limbCount; b++) {
      const ang = (b / limbCount) * Math.PI * 2 + rand() * 0.55;
      const spread = (0.72 + rand() * 0.35) * h;
      const boughTopY = forkY + (0.65 + rand() * 0.45) * h;
      const bx = forkX + Math.cos(ang) * spread;
      const bz = forkZ + Math.sin(ang) * spread;
      pushLimb(trunkMatrices, forkX, forkY - 0.08 * h, forkZ, bx, boughTopY, bz, 0.075 * h);

      // Fork two twigs off each primary limb
      for (let tw = 0; tw < 2; tw++) {
        const tAng = ang + (tw === 0 ? -0.48 : 0.48) + (rand() - 0.5) * 0.25;
        const tLen = (0.45 + rand() * 0.3) * h;
        const twx = bx + Math.cos(tAng) * tLen;
        const twy = boughTopY + (0.35 + rand() * 0.32) * h;
        const twz = bz + Math.sin(tAng) * tLen;
        pushLimb(trunkMatrices, bx, boughTopY - 0.04 * h, bz, twx, twy, twz, 0.04 * h);

        // Cluster 4-5 ruffled organic leaf sprays around each twig tip
        const tufts = 4 + Math.floor(rand() * 2);
        for (let k = 0; k < tufts; k++) {
          const lx = twx + (rand() - 0.5) * 0.62 * h;
          const ly = twy + (rand() - 0.25) * 0.44 * h;
          const lz = twz + (rand() - 0.5) * 0.62 * h;
          const r = (0.34 + rand() * 0.19) * h;
          const shade = ly > forkY + 0.9 * h ? (rand() < 0.6 ? 2 : 3) : rand() < 0.55 ? 1 : 0;
          pushFoliageTuft(lx, ly, lz, r * 1.12, r * 0.78, r * 1.08, shade);
        }
      }
    }

    // Central crown apex foliage
    for (let c = 0; c < 5; c++) {
      const lx = forkX + (rand() - 0.5) * 0.75 * h;
      const ly = forkY + (1.1 + rand() * 0.5) * h;
      const lz = forkZ + (rand() - 0.5) * 0.75 * h;
      const r = (0.38 + rand() * 0.18) * h;
      pushFoliageTuft(lx, ly, lz, r * 1.15, r * 0.82, r * 1.1, rand() < 0.65 ? 2 : 3);
    }
  };

  // 2. Sculpted Organic Cedar / Layered Pine (feathered horizontal branch tiers, NOT stiff cones!)
  const addNaturalCedarTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const topX = tx + (rand() - 0.5) * 0.16 * h;
    const topZ = tz + (rand() - 0.5) * 0.16 * h;
    const totalH = 3.45 * h;

    pushLimb(trunkMatrices, tx, ty, tz, tx + (topX - tx) * 0.5, ty + totalH * 0.5, tz + (topZ - tz) * 0.5, 0.14 * h);
    pushLimb(trunkMatrices, tx + (topX - tx) * 0.5, ty + totalH * 0.48, tz + (topZ - tz) * 0.5, topX, ty + totalH * 0.96, topZ, 0.08 * h);

    const tierCount = 6;
    for (let tier = 0; tier < tierCount; tier++) {
      const frac = tier / (tierCount - 1);
      const tierY = ty + (0.85 + frac * 2.25) * h;
      const cx = tx + (topX - tx) * frac;
      const cz = tz + (topZ - tz) * frac;
      const maxSpread = (1.12 - frac * 0.76) * h;
      const boughCount = Math.max(4, Math.round(7 - frac * 3));

      for (let b = 0; b < boughCount; b++) {
        const ang = (b / boughCount) * Math.PI * 2 + tier * 0.7 + (rand() - 0.5) * 0.35;
        const len = maxSpread * (0.78 + rand() * 0.32);
        const bx = cx + Math.cos(ang) * len;
        const bz = cz + Math.sin(ang) * len;
        const droopY = tierY - len * 0.22;
        pushLimb(trunkMatrices, cx, tierY + 0.06 * h, cz, bx, droopY, bz, 0.04 * (1 - frac * 0.5) * h);

        // Layered needle pads along each bough
        const padR = (0.36 - frac * 0.12 + rand() * 0.08) * h;
        pushFoliageTuft(bx, droopY + 0.05 * h, bz, padR * 1.28, padR * 0.46, padR * 1.15, 0, true);
        pushFoliageTuft(
          (cx + bx) * 0.52,
          (tierY + droopY) * 0.5 + 0.06 * h,
          (cz + bz) * 0.52,
          padR * 1.1,
          padR * 0.44,
          padR * 1.05,
          0,
          true
        );
      }
    }
    pushFoliageTuft(topX, ty + totalH + 0.05 * h, topZ, 0.28 * h, 0.38 * h, 0.28 * h, 0, true);
  };

  // 3. Multi-Stem Ornamental Birch (pale bark stems + airy golden-green dappled foliage)
  const addBirchClusterTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.02;
    const h = scale;
    const stems = 3;
    for (let s = 0; s < stems; s++) {
      const ang = (s / stems) * Math.PI * 2 + rand() * 0.6;
      const sx1 = tx + Math.cos(ang) * 0.08 * h;
      const sz1 = tz + Math.sin(ang) * 0.08 * h;
      const sxMid = tx + Math.cos(ang) * (0.28 + rand() * 0.15) * h;
      const szMid = tz + Math.sin(ang) * (0.28 + rand() * 0.15) * h;
      const syMid = ty + (1.1 + rand() * 0.3) * h;
      const sxTop = sxMid + Math.cos(ang + (rand() - 0.5) * 0.5) * 0.35 * h;
      const szTop = szMid + Math.sin(ang + (rand() - 0.5) * 0.5) * 0.35 * h;
      const syTop = ty + (2.15 + rand() * 0.45) * h;

      pushLimb(birchMatrices, sx1, ty, sz1, sxMid, syMid, szMid, 0.075 * h);
      pushLimb(birchMatrices, sxMid, syMid - 0.04, szMid, sxTop, syTop, szTop, 0.048 * h);

      for (let k = 0; k < 6; k++) {
        const lx = sxTop + (rand() - 0.5) * 0.72 * h;
        const ly = syTop + (rand() - 0.35) * 0.55 * h;
        const lz = szTop + (rand() - 0.5) * 0.72 * h;
        const r = (0.24 + rand() * 0.14) * h;
        pushFoliageTuft(lx, ly, lz, r * 1.15, r * 0.75, r * 1.15, rand() < 0.5 ? 2 : 3);
      }
    }
  };

  // 4. Curved Architectural Palm Tree (segmented trunk + arching fronds)
  const addLuxuryPalmTree = (tx: number, tz: number, scale: number) => {
    const ty = getSurfaceY(tx, tz) - 0.03;
    const h = scale;
    const curveAng = rand() * Math.PI * 2;
    const curveAmt = 0.55 * h;
    let cx = tx;
    let cy = ty;
    let cz = tz;
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const t = (s + 1) / segs;
      const nx = tx + Math.cos(curveAng) * curveAmt * Math.pow(t, 1.45);
      const ny = ty + t * 2.95 * h;
      const nz = tz + Math.sin(curveAng) * curveAmt * Math.pow(t, 1.45);
      const rad = (0.145 - t * 0.055) * h;
      pushLimb(trunkMatrices, cx, cy - 0.03, cz, nx, ny, nz, rad);
      cx = nx;
      cy = ny;
      cz = nz;
    }

    const frondCount = 10;
    for (let f = 0; f < frondCount; f++) {
      const yaw = (f / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const pitch = f % 2 === 0 ? -0.14 : 0.2;
      tmpPos.set(cx, cy - 0.05 * h, cz);
      tmpEuler.set(pitch, yaw, (rand() - 0.5) * 0.15, 'YXZ');
      tmpQuat.setFromEuler(tmpEuler);
      const fs = (0.85 + rand() * 0.25) * h;
      tmpScale.set(fs, fs, fs);
      const m = new THREE.Matrix4();
      m.compose(tmpPos, tmpQuat, tmpScale);
      palmMatrices.push(m);
    }
  };

  const addGardenBed = (bx: number, bz: number, radius: number) => {
    const by = getSurfaceY(bx, bz);
    const bed = new THREE.Group();
    bed.position.set(bx, by, bz);

    const mound = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.1, 0.1, 14), soilMat);
    mound.position.y = 0.04;
    mound.receiveShadow = true;
    bed.add(mound);

    const shrubCount = 5 + Math.floor(rand() * 3);
    for (let s = 0; s < shrubCount; s++) {
      const ang = (s / shrubCount) * Math.PI * 2 + rand() * 0.6;
      const rr = radius * (0.18 + rand() * 0.38);
      const sr = 0.17 + rand() * 0.12;
      pushFoliageTuft(
        bx + Math.cos(ang) * rr,
        by + sr * 0.65 + 0.04,
        bz + Math.sin(ang) * rr,
        sr * 1.25,
        sr * 0.8,
        sr * 1.15,
        s % 4
      );
    }

    const flowerCount = 7 + Math.floor(rand() * 5);
    for (let f = 0; f < flowerCount; f++) {
      const ang = rand() * Math.PI * 2;
      const rr = radius * (0.28 + rand() * 0.54);
      const stemH = 0.14 + rand() * 0.12;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.055 + rand() * 0.02, 0),
        flowerMats[(f + Math.floor(rand() * 4)) % flowerMats.length]
      );
      fl.position.set(Math.cos(ang) * rr, stemH, Math.sin(ang) * rr);
      bed.add(fl);
    }

    for (let r = 0; r < 2; r++) {
      const rAng = rand() * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + rand() * 0.06, 1), stoneMat);
      rock.position.set(Math.cos(rAng) * radius * 0.72, 0.07, Math.sin(rAng) * radius * 0.72);
      rock.scale.set(1.35, 0.65, 1.05);
      rock.rotation.y = rand() * 3;
      bed.add(rock);
    }

    group.add(bed);
  };

  // ================= 3. PLACE TREES, HEDGES & FLOWERBEDS =================
  const placedTreeCoords: Array<{ x: number; z: number }> = [];
  const canPlace = (x: number, z: number, minHouseDist: number, minTreeDist: number) => {
    if (
      x < startX + 1.6 ||
      x > startX + gardenW - 1.6 ||
      z < startZ + 1.6 ||
      z > startZ + gardenD - 1.6
    ) {
      return false;
    }
    if (minDistToAllHouseSlabs(x, z) < minHouseDist) return false;
    for (const p of placedTreeCoords) {
      if (Math.hypot(x - p.x, z - p.z) < minTreeDist) return false;
    }
    return true;
  };

  const treeCandidates = 22;
  for (let i = 0; i < treeCandidates; i++) {
    const angle = (i / treeCandidates) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const rx = gardenW * 0.41 + (rand() - 0.5) * 1.4;
    const rz = gardenD * 0.41 + (rand() - 0.5) * 1.4;
    const tx = bounds.cx + Math.cos(angle) * rx;
    const tz = bounds.cz + Math.sin(angle) * rz;
    if (!canPlace(tx, tz, 4.4, 3.8)) continue;
    placedTreeCoords.push({ x: tx, z: tz });
    const scale = 0.88 + rand() * 0.42;
    const kind = i % 4;
    if (kind === 0) addNaturalOakTree(tx, tz, scale);
    else if (kind === 1) addNaturalCedarTree(tx, tz, scale);
    else if (kind === 2) addBirchClusterTree(tx, tz, scale);
    else addLuxuryPalmTree(tx, tz, scale);
  }

  // Ornamental flowerbeds & shrubs nestled closer to the house perimeter
  const bedCandidates = 18;
  for (let i = 0; i < bedCandidates; i++) {
    const angle = (i / bedCandidates) * Math.PI * 2 + 0.15;
    for (let radiusStep = 1.5; radiusStep <= 4.2; radiusStep += 0.5) {
      const bx = bounds.cx + Math.cos(angle) * ((bounds.maxX - bounds.minX) / 2 + radiusStep);
      const bz = bounds.cz + Math.sin(angle) * ((bounds.maxY - bounds.minY) / 2 + radiusStep);
      const dist = minDistToAllHouseSlabs(bx, bz);
      if (dist >= 1.45 && dist <= 2.75 && canPlace(bx, bz, 1.45, 2.0)) {
        placedTreeCoords.push({ x: bx, z: bz });
        addGardenBed(bx, bz, 0.58 + rand() * 0.25);
        break;
      }
    }
  }

  // Flush instanced botanical meshes (only a handful of GPU draw calls total!)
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

  emitInstanced(limbGeo, trunkMat, trunkMatrices);
  emitInstanced(limbGeo, birchBarkMat, birchMatrices);
  leafMats.forEach((mat, idx) => {
    emitInstanced(leafGeoA, mat, leafMatricesA[idx]);
    emitInstanced(leafGeoB, mat, leafMatricesB[idx]);
  });
  emitInstanced(leafGeoA, pineMat, pineMatrices);
  emitInstanced(palmFrondGeo, palmMat, palmMatrices);

  // Front stepping-stone garden walkway leading from closest exterior entry outward
  const stepCount = 5;
  for (let s = 0; s < stepCount; s++) {
    const sz = bounds.maxY + 1.05 + s * 0.72;
    if (sz > startZ + gardenD - 1.0) break;
    const sx = bounds.cx + Math.sin(s * 0.55) * 0.22;
    if (minDistToFootprint(sx, sz) < 0.75) continue;
    const sy = getSurfaceY(sx, sz);
    const slabStone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.35, 0.06, 7),
      stoneMat
    );
    slabStone.position.set(sx, sy + 0.025, sz);
    slabStone.rotation.y = rand() * 0.5;
    slabStone.receiveShadow = true;
    group.add(slabStone);
  }

  const updateTimeOfDay = (isDay: boolean) => {
    grassMat.color.lerp(isDay ? dayGrassTint : nightGrassTint, 0.08);
    soilMat.color.lerp(isDay ? daySoilColor : nightSoilColor, 0.08);
    trunkMat.color.lerp(isDay ? dayBarkColor : nightBarkColor, 0.08);
    birchBarkMat.color.lerp(isDay ? dayBirchColor : nightBirchColor, 0.08);
    pineMat.color.lerp(isDay ? dayPineColor : nightPineColor, 0.08);
    palmMat.color.lerp(isDay ? dayPalmColor : nightPalmColor, 0.08);
    leafMats.forEach((m, idx) => {
      m.color.lerp(isDay ? dayLeafColors[idx] : nightLeafColors[idx], 0.08);
    });
  };

  return {
    group: group as InstanceType<TThree['Group']>,
    updateTimeOfDay,
    getSurfaceY,
  };
}
