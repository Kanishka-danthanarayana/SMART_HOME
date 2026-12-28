export interface RoofTri3D {
  parentFloorIndex: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  cx: number;
  cy: number;
  cz: number;
}

export interface WallTopPoint {
  s: number;
  y: number;
}

const BARY_TOL = -0.02;
const ROOF_CLEARANCE = 0.055;

/**
 * Extracts world-space (in roof parent floor coordinates) triangles from buildRoofLayerGeometry output.
 */
export function extractRoofTriangles(
  positions: Float32Array,
  parentFloorIndex: number,
  yOffset = 0
): RoofTri3D[] {
  const tris: RoofTri3D[] = [];
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i];
    const ay = positions[i + 1] + yOffset;
    const az = positions[i + 2];
    const bx = positions[i + 3];
    const by = positions[i + 4] + yOffset;
    const bz = positions[i + 5];
    const cx = positions[i + 6];
    const cy = positions[i + 7] + yOffset;
    const cz = positions[i + 8];
    const area2 = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az));
    if (area2 > 1e-5) {
      tris.push({ parentFloorIndex, ax, ay, az, bx, by, bz, cx, cy, cz });
    }
  }
  return tris;
}

/**
 * Triangulates an upper-floor lowered slab polygon (including any holes) into ceiling
 * clipper triangles at worldUndersideY so walls below adjust cleanly to meet its underside.
 */
export function extractSlabCeilingTriangles(
  THREE: {
    Vector2: new (x: number, y: number) => any;
    ShapeUtils: { triangulateShape: (contour: any[], holes: any[][]) => number[][] };
  },
  slab: { outline: Array<{ x: number; y: number }>; holes?: Array<Array<{ x: number; y: number }>> },
  worldUndersideY: number
): RoofTri3D[] {
  if (slab.outline.length < 3) return [];
  const contour = slab.outline.map((p) => new THREE.Vector2(p.x, p.y));
  const holeContours = (slab.holes || [])
    .filter((h) => h.length >= 3)
    .map((h) => h.map((p) => new THREE.Vector2(p.x, p.y)));
  const allPts: Array<{ x: number; y: number }> = [...slab.outline];
  (slab.holes || [])
    .filter((h) => h.length >= 3)
    .forEach((h) => allPts.push(...h));

  const faces = THREE.ShapeUtils.triangulateShape(contour, holeContours);
  const y = worldUndersideY + ROOF_CLEARANCE;
  const tris: RoofTri3D[] = [];
  for (const [ia, ib, ic] of faces) {
    const a = allPts[ia];
    const b = allPts[ib];
    const c = allPts[ic];
    if (!a || !b || !c) continue;
    const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
    if (area2 > 1e-5) {
      tris.push({
        parentFloorIndex: -1,
        ax: a.x,
        ay: y,
        az: a.y,
        bx: b.x,
        by: y,
        bz: b.y,
        cx: c.x,
        cy: y,
        cz: c.y,
      });
    }
  }
  return tris;
}

/**
 * Filters world-space roof & lowered upper-slab ceiling triangles relevant to a given floor
 * and shifts their Y into floor-local coordinates.
 */
export function getRoofTrianglesForFloor(
  worldTris: RoofTri3D[],
  floorIndex: number,
  storyHeight: number,
  wallHeight: number
): RoofTri3D[] {
  const floorBaseY = floorIndex * storyHeight;
  const out: RoofTri3D[] = [];
  for (const t of worldTris) {
    const ay = t.ay - floorBaseY;
    const by = t.by - floorBaseY;
    const cy = t.cy - floorBaseY;
    const maxY = Math.max(ay, by, cy);
    const minY = Math.min(ay, by, cy);
    const isThisFloorRoof = t.parentFloorIndex === floorIndex;
    const isLoweredUpperCeiling = t.parentFloorIndex === -1 && maxY > -0.1 && minY < wallHeight;
    const isOverlappingOtherRoof = t.parentFloorIndex >= 0 && maxY > 0.25 && minY < wallHeight;
    if (isThisFloorRoof || isLoweredUpperCeiling || isOverlappingOtherRoof) {
      out.push({
        parentFloorIndex: t.parentFloorIndex,
        ax: t.ax,
        ay,
        az: t.az,
        bx: t.bx,
        by,
        bz: t.bz,
        cx: t.cx,
        cy,
        cz: t.cz,
      });
    }
  }
  return out;
}

function evalTriangleAtXZ(
  tri: RoofTri3D,
  x: number,
  z: number,
  edgeMarginMeters = 0.04
): number | null {
  const v0x = tri.cx - tri.ax;
  const v0z = tri.cz - tri.az;
  const v1x = tri.bx - tri.ax;
  const v1z = tri.bz - tri.az;
  const v2x = x - tri.ax;
  const v2z = z - tri.az;

  const dot00 = v0x * v0x + v0z * v0z;
  const dot01 = v0x * v1x + v0z * v1z;
  const dot02 = v0x * v2x + v0z * v2z;
  const dot11 = v1x * v1x + v1z * v1z;
  const dot12 = v1x * v2x + v1z * v2z;

  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-9) return null;

  const inv = 1 / denom;
  const w = (dot11 * dot02 - dot01 * dot12) * inv; // weight for C
  const v = (dot00 * dot12 - dot01 * dot02) * inv; // weight for B
  const u = 1 - v - w; // weight for A

  if (u >= BARY_TOL && v >= BARY_TOL && w >= BARY_TOL) {
    const cu = Math.max(0, u);
    const cv = Math.max(0, v);
    const cw = Math.max(0, w);
    const sum = cu + cv + cw || 1;
    return (cu * tri.ay + cv * tri.by + cw * tri.cy) / sum;
  }

  // Small perimeter tolerance so walls running flush along a roof boundary clip cleanly
  if (edgeMarginMeters > 0) {
    const edges: Array<[number, number, number, number, number, number]> = [
      [tri.ax, tri.ay, tri.az, tri.bx, tri.by, tri.bz],
      [tri.bx, tri.by, tri.bz, tri.cx, tri.cy, tri.cz],
      [tri.cx, tri.cy, tri.cz, tri.ax, tri.ay, tri.az],
    ];
    let bestDist = edgeMarginMeters;
    let bestY: number | null = null;
    for (const [x1, y1, z1, x2, y2, z2] of edges) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len2 = dx * dx + dz * dz;
      if (len2 < 1e-8) continue;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / len2));
      const d = Math.hypot(x - (x1 + t * dx), z - (z1 + t * dz));
      if (d <= bestDist) {
        bestDist = d;
        bestY = y1 + t * (y2 - y1);
      }
    }
    return bestY;
  }

  return null;
}

/**
 * Returns the lowest roof ceiling Y (already converted to the target floor's local Y) covering (x, z),
 * or null if no roof sits over (x, z) within that floor's vertical wall range.
 */
export function getRoofCeilingAtXZ(
  tris: RoofTri3D[],
  x: number,
  z: number,
  minLocalY: number,
  maxLocalY: number
): number | null {
  let lowest: number | null = null;
  for (const tri of tris) {
    const y = evalTriangleAtXZ(tri, x, z, 0.04);
    if (y === null) continue;
    if (tri.parentFloorIndex >= 0 && y <= minLocalY + 0.1) continue;
    if (tri.parentFloorIndex === -1 && y <= minLocalY - 0.1) continue;
    if (y >= maxLocalY) continue;
    if (lowest === null || y < lowest) lowest = y;
  }
  return lowest;
}

function segmentCrossParam(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): number | null {
  const rx = bx - ax;
  const rz = bz - az;
  const sx = dx - cx;
  const sz = dz - cz;
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-8) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / denom;
  const u = ((cx - ax) * rz - (cz - az) * rx) / denom;
  if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
    return Math.max(0, Math.min(1, t));
  }
  return null;
}

/**
 * Computes the clipped top profile [{s, y}] from s=0 to s=length for a wall under sloped roofs.
 */
export function computeWallTopProfile(
  tris: RoofTri3D[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yBase: number,
  defaultTopY: number,
  fillToRoof = false
): WallTopPoint[] {
  const length = Math.hypot(x2 - x1, z2 - z1);
  if (length < 0.02 || tris.length === 0) {
    return [
      { s: 0, y: defaultTopY },
      { s: length, y: defaultTopY },
    ];
  }

  const dx = x2 - x1;
  const dz = z2 - z1;
  const nx = -dz / length;
  const nz = dx / length;
  const minClampY = yBase + 0.12;

  const evalPointRaw = (px: number, pz: number): number | null => {
    let lowest: number | null = null;
    for (const tri of tris) {
      const y = evalTriangleAtXZ(tri, px, pz, 0.04);
      if (y === null) continue;
      if (tri.parentFloorIndex >= 0 && y <= minClampY) continue;
      if (lowest === null || y < lowest) lowest = y;
    }
    return lowest;
  };

  const evalRaw = (t: number): number | null => {
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const c = evalPointRaw(px, pz);
    const s1 = evalPointRaw(px + nx * 0.075, pz + nz * 0.075);
    const s2 = evalPointRaw(px - nx * 0.075, pz - nz * 0.075);
    const valid = [c, s1, s2].filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    const minVal = Math.min(...valid);
    return c !== null ? Math.max(c - 0.03, minVal) : minVal;
  };

  const evalClipped = (t: number): number => {
    const r = evalRaw(t);
    if (r === null) return defaultTopY;
    if (!fillToRoof && r >= defaultTopY) return defaultTopY;
    return Math.max(minClampY, r - ROOF_CLEARANCE);
  };

  // Collect breakpoints where wall crosses any roof triangle edge or uniform samples
  const ts: number[] = [0, 1];
  for (const tri of tris) {
    const edges: Array<[number, number, number, number]> = [
      [tri.ax, tri.az, tri.bx, tri.bz],
      [tri.bx, tri.bz, tri.cx, tri.cz],
      [tri.cx, tri.cz, tri.ax, tri.az],
    ];
    for (const [ex1, ez1, ex2, ez2] of edges) {
      const t = segmentCrossParam(x1, z1, x2, z2, ex1, ez1, ex2, ez2);
      if (t !== null) ts.push(t);
    }
  }

  // Also add fine samples to catch ridges/valleys or tangent boundaries cleanly
  const steps = Math.max(2, Math.ceil(length / (fillToRoof ? 0.25 : 0.4)));
  for (let i = 1; i < steps; i++) ts.push(i / steps);

  ts.sort((a, b) => a - b);
  const uniq: number[] = [ts[0]];
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - uniq[uniq.length - 1] > 1e-3) uniq.push(ts[i]);
  }
  if (uniq[uniq.length - 1] < 0.999) uniq.push(1);
  else uniq[uniq.length - 1] = 1;

  // Insert exact crossing points where sloped roof enters/exits defaultTopY
  const refined: number[] = [uniq[0]];
  for (let i = 0; i < uniq.length - 1; i++) {
    const ta = uniq[i];
    const tb = uniq[i + 1];
    const ra = evalRaw(ta + (tb - ta) * 0.05);
    const rb = evalRaw(tb - (tb - ta) * 0.05);
    if (ra !== null && rb !== null) {
      const ca = ra - ROOF_CLEARANCE;
      const cb = rb - ROOF_CLEARANCE;
      if ((ca < defaultTopY && cb > defaultTopY) || (ca > defaultTopY && cb < defaultTopY)) {
        const frac = (defaultTopY - ca) / (cb - ca);
        const tc = ta + (tb - ta) * Math.max(0.01, Math.min(0.99, frac));
        refined.push(tc);
      }
    }
    refined.push(tb);
  }
  refined.sort((a, b) => a - b);

  // Build profile preserving vertical roof-entry steps cleanly
  const rawPts: WallTopPoint[] = [];
  for (let i = 0; i < refined.length; i++) {
    const t = refined[i];
    const s = t * length;
    if (i > 0 && i < refined.length - 1) {
      const dtL = (t - refined[i - 1]) * 0.02;
      const dtR = (refined[i + 1] - t) * 0.02;
      const yL = evalClipped(Math.max(0, t - Math.max(1e-4, dtL)));
      const yR = evalClipped(Math.min(1, t + Math.max(1e-4, dtR)));
      if (Math.abs(yL - yR) > 0.04) {
        rawPts.push({ s: Math.max(0, s - 0.002), y: yL });
        rawPts.push({ s: Math.min(length, s + 0.002), y: yR });
      } else {
        rawPts.push({ s, y: Math.min(yL, yR) });
      }
    } else if (i === 0) {
      const dtR = (refined[1] - t) * 0.02;
      rawPts.push({ s: 0, y: evalClipped(Math.min(1, Math.max(1e-4, dtR))) });
    } else {
      const dtL = (t - refined[i - 1]) * 0.02;
      rawPts.push({ s: length, y: evalClipped(Math.max(0, 1 - Math.max(1e-4, dtL))) });
    }
  }

  // Simplify collinear points
  const simplified: WallTopPoint[] = [];
  for (const pt of rawPts) {
    if (simplified.length < 2) {
      simplified.push(pt);
      continue;
    }
    const a = simplified[simplified.length - 2];
    const b = simplified[simplified.length - 1];
    const ds = pt.s - a.s;
    if (ds > 1e-4) {
      const t = (b.s - a.s) / ds;
      const expectedY = a.y + t * (pt.y - a.y);
      if (Math.abs(b.y - expectedY) < 0.003) {
        simplified[simplified.length - 1] = pt;
        continue;
      }
    }
    simplified.push(pt);
  }

  return simplified;
}

export function minTopYInSpan(
  profile: WallTopPoint[],
  sStart: number,
  sEnd: number
): number {
  let minY = Infinity;
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    if (b.s < sStart - 0.005 || a.s > sEnd + 0.005) continue;
    const len = b.s - a.s;
    if (len < 1e-5) {
      minY = Math.min(minY, a.y, b.y);
      continue;
    }
    const t0 = Math.max(0, Math.min(1, (sStart - a.s) / len));
    const t1 = Math.max(0, Math.min(1, (sEnd - a.s) / len));
    minY = Math.min(minY, a.y + t0 * (b.y - a.y), a.y + t1 * (b.y - a.y));
  }
  return isFinite(minY) ? minY : profile[0]?.y ?? 2.85;
}

/**
 * Turns a single-surface roof triangle array into a solid watertight 3D slab with
 * underside soffit, perimeter fascia edges, and planar UVs so solid roofs have realistic thickness.
 */
export function thickenRoofPositions(
  positions: Float32Array,
  thickness = 0.095
): { positions: Float32Array; uvs: Float32Array } {
  if (positions.length < 9) return { positions, uvs: new Float32Array(0) };
  const out: number[] = [];
  const uvs: number[] = [];
  const edgeCounts = new Map<string, { ax: number; ay: number; az: number; bx: number; by: number; bz: number; count: number }>();

  const vKey = (x: number, y: number, z: number) =>
    `${Math.round(x * 200)}_${Math.round(y * 200)}_${Math.round(z * 200)}`;
  const pairKey = (k1: string, k2: string) => (k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`);

  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];

    // Top surface
    out.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(ax, az, bx, bz, cx, cz);
    // Bottom soffit surface (reversed winding)
    out.push(ax, ay - thickness, az, cx, cy - thickness, cz, bx, by - thickness, bz);
    uvs.push(ax, az, cx, cz, bx, bz);

    const triEdges: Array<[number, number, number, number, number, number]> = [
      [ax, ay, az, bx, by, bz],
      [bx, by, bz, cx, cy, cz],
      [cx, cy, cz, ax, ay, az],
    ];
    for (const [x1, y1, z1, x2, y2, z2] of triEdges) {
      const k1 = vKey(x1, y1, z1);
      const k2 = vKey(x2, y2, z2);
      const pk = pairKey(k1, k2);
      const existing = edgeCounts.get(pk);
      if (existing) existing.count++;
      else edgeCounts.set(pk, { ax: x1, ay: y1, az: z1, bx: x2, by: y2, bz: z2, count: 1 });
    }
  }

  // Extrude outer perimeter fascia quads downward
  for (const e of edgeCounts.values()) {
    if (e.count === 1) {
      const { ax, ay, az, bx, by, bz } = e;
      const len = Math.hypot(bx - ax, bz - az);
      out.push(
        ax, ay, az,
        bx, by - thickness, bz,
        bx, by, bz,
        ax, ay, az,
        ax, ay - thickness, az,
        bx, by - thickness, bz
      );
      uvs.push(
        0, ay, len, by - thickness, len, by,
        0, ay, 0, ay - thickness, len, by - thickness
      );
    }
  }

  return { positions: new Float32Array(out), uvs: new Float32Array(uvs) };
}

