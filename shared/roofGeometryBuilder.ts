export interface RoofPt2 {
  x: number;
  y: number;
}

export interface RoofPt3 {
  x: number;
  y: number;
  z: number;
  level?: number;
}

export interface RoofHeightInput {
  x: number;
  y: number;
  level: number;
}

const pointToSegDist2D = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } => {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return { dist: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t };
};

const pointInPoly2D = (x: number, y: number, poly: RoofPt2[]): boolean => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y;
    const xj = poly[j].x,
      yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

const segCrossT = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): number | null => {
  const rx = bx - ax;
  const rz = bz - az;
  const sx = dx - cx;
  const sz = dz - cz;
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / denom;
  const u = ((cx - ax) * rz - (cz - az) * rx) / denom;
  if (t > 0.005 && t < 0.995 && u >= -1e-4 && u <= 1 + 1e-4) {
    return t;
  }
  return null;
};

/**
 * Fits y = a*(x - mx) + b*(z - mz) + c by least squares. Returns null if points are collinear/degenerate.
 */
function fitRoofPlane(pts: RoofPt3[]): { evalY: (x: number, z: number) => number; maxErr: number } | null {
  if (pts.length < 3) return null;
  let mx = 0,
    mz = 0;
  for (const p of pts) {
    mx += p.x;
    mz += p.z;
  }
  mx /= pts.length;
  mz /= pts.length;

  const M = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const rhs = [0, 0, 0];

  for (const p of pts) {
    const dx = p.x - mx;
    const dz = p.z - mz;
    const row = [dx, dz, 1];
    for (let r = 0; r < 3; r++) {
      rhs[r] += row[r] * p.y;
      for (let c = 0; c < 3; c++) {
        M[r][c] += row[r] * row[c];
      }
    }
  }

  // Gaussian elimination with partial pivoting
  const A = M.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < 3; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(A[pivotRow][col]) < 1e-7) return null;
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }
    const div = A[col][col];
    for (let c = col; c < 4; c++) A[col][c] /= div;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c < 4; c++) A[r][c] -= factor * A[col][c];
    }
  }

  const a = A[0][3];
  const b = A[1][3];
  const c = A[2][3];
  const evalY = (x: number, z: number) => a * (x - mx) + b * (z - mz) + c;
  let maxErr = 0;
  for (const p of pts) {
    maxErr = Math.max(maxErr, Math.abs(evalY(p.x, p.z) - p.y));
  }
  return { evalY, maxErr };
}

function bowyerWatsonDelaunay(points: RoofPt3[]): Array<[RoofPt3, RoofPt3, RoofPt3]> {
  if (points.length < 3) return [];

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  points.forEach((p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  });

  const deltaMax = Math.max(maxX - minX, maxZ - minZ, 10) * 10;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;

  const st0: RoofPt3 = { x: midX - 20 * deltaMax, y: 0, z: midZ - deltaMax };
  const st1: RoofPt3 = { x: midX, y: 0, z: midZ + 20 * deltaMax };
  const st2: RoofPt3 = { x: midX + 20 * deltaMax, y: 0, z: midZ - deltaMax };

  type Tri = [RoofPt3, RoofPt3, RoofPt3];
  let triangles: Tri[] = [[st0, st1, st2]];

  const inCircumcircle = (p: RoofPt3, [a, b, c]: Tri): boolean => {
    const ax = a.x - p.x,
      az = a.z - p.z;
    const bx = b.x - p.x,
      bz = b.z - p.z;
    const cx = c.x - p.x,
      cz = c.z - p.z;
    const orient = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const det =
      (ax * ax + az * az) * (bx * cz - cx * bz) -
      (bx * bx + bz * bz) * (ax * cz - cx * az) +
      (cx * cx + cz * cz) * (ax * bz - bx * az);
    return orient > 0 ? det > 1e-8 : det < -1e-8;
  };

  for (const p of points) {
    const bad: Tri[] = [];
    for (const tri of triangles) {
      if (inCircumcircle(p, tri)) bad.push(tri);
    }

    const polygonEdges: Array<[RoofPt3, RoofPt3]> = [];
    for (const tri of bad) {
      const edges: Array<[RoofPt3, RoofPt3]> = [
        [tri[0], tri[1]],
        [tri[1], tri[2]],
        [tri[2], tri[0]],
      ];
      for (const e of edges) {
        const shared = bad.some(
          (other) =>
            other !== tri &&
            ((other[0] === e[0] && other[1] === e[1]) ||
              (other[1] === e[0] && other[0] === e[1]) ||
              (other[1] === e[0] && other[2] === e[1]) ||
              (other[2] === e[0] && other[1] === e[1]) ||
              (other[2] === e[0] && other[0] === e[1]) ||
              (other[0] === e[0] && other[2] === e[1]))
        );
        if (!shared) polygonEdges.push(e);
      }
    }

    triangles = triangles.filter((t) => !bad.includes(t));
    for (const [e0, e1] of polygonEdges) triangles.push([e0, e1, p]);
  }

  return triangles.filter((tri) => {
    if (tri.includes(st0) || tri.includes(st1) || tri.includes(st2)) return false;
    const area2 = Math.abs(
      (tri[1].x - tri[0].x) * (tri[2].z - tri[0].z) -
        (tri[2].x - tri[0].x) * (tri[1].z - tri[0].z)
    );
    return area2 > 1e-4;
  });
}

function evalBarycentricPlane(tri: [RoofPt3, RoofPt3, RoofPt3], px: number, pz: number): { y: number; inside: boolean } {
  const [a, b, c] = tri;
  const v0x = c.x - a.x,
    v0z = c.z - a.z;
  const v1x = b.x - a.x,
    v1z = b.z - a.z;
  const v2x = px - a.x,
    v2z = pz - a.z;
  const dot00 = v0x * v0x + v0z * v0z;
  const dot01 = v0x * v1x + v0z * v1z;
  const dot02 = v0x * v2x + v0z * v2z;
  const dot11 = v1x * v1x + v1z * v1z;
  const dot12 = v1x * v2x + v1z * v2z;
  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-9) return { y: (a.y + b.y + c.y) / 3, inside: false };
  const inv = 1 / denom;
  const w = (dot11 * dot02 - dot01 * dot12) * inv;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  const u = 1 - v - w;
  const inside = u >= -1e-4 && v >= -1e-4 && w >= -1e-4;
  return { y: u * a.y + v * b.y + w * c.y, inside };
}

/**
 * Ear-clips a simple (possibly concave/notched) 2D polygon into exact CCW triangles.
 */
function earClipPolygon(rawPoly: RoofPt2[]): Array<[RoofPt2, RoofPt2, RoofPt2]> {
  const clean: RoofPt2[] = [];
  for (const pt of rawPoly) {
    if (clean.length === 0 || Math.hypot(pt.x - clean[clean.length - 1].x, pt.y - clean[clean.length - 1].y) > 1e-4) {
      clean.push({ x: pt.x, y: pt.y });
    }
  }
  if (clean.length >= 2 && Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].y - clean[clean.length - 1].y) < 1e-4) {
    clean.pop();
  }
  if (clean.length < 3) return [];

  // Ensure CCW winding in (x, y)
  let signedArea2 = 0;
  for (let i = 0; i < clean.length; i++) {
    const a = clean[i];
    const b = clean[(i + 1) % clean.length];
    signedArea2 += a.x * b.y - b.x * a.y;
  }
  if (signedArea2 < 0) clean.reverse();

  const pointInTri = (p: RoofPt2, a: RoofPt2, b: RoofPt2, c: RoofPt2): boolean => {
    const c1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const c2 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x);
    const c3 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x);
    return c1 >= -1e-6 && c2 >= -1e-6 && c3 >= -1e-6;
  };

  const out: Array<[RoofPt2, RoofPt2, RoofPt2]> = [];
  const pts = [...clean];
  let guard = 0;
  while (pts.length > 3 && guard++ < clean.length * clean.length + 12) {
    let clipped = false;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[(i - 1 + pts.length) % pts.length];
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      const cross = (curr.x - prev.x) * (next.y - prev.y) - (curr.y - prev.y) * (next.x - prev.x);
      if (cross <= 1e-7) continue;

      let hasInside = false;
      for (let j = 0; j < pts.length; j++) {
        if (j === (i - 1 + pts.length) % pts.length || j === i || j === (i + 1) % pts.length) continue;
        if (pointInTri(pts[j], prev, curr, next)) {
          hasInside = true;
          break;
        }
      }
      if (hasInside) continue;

      out.push([prev, curr, next]);
      pts.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) {
      // Degenerate collinear vertex fallback
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[(i - 1 + pts.length) % pts.length];
        const curr = pts[i];
        const next = pts[(i + 1) % pts.length];
        const cross = (curr.x - prev.x) * (next.y - prev.y) - (curr.y - prev.y) * (next.x - prev.x);
        if (cross > -1e-6) {
          if (Math.abs(cross) > 1e-6) out.push([prev, curr, next]);
          pts.splice(i, 1);
          clipped = true;
          break;
        }
      }
      if (!clipped) break;
    }
  }
  if (pts.length === 3) out.push([pts[0], pts[1], pts[2]]);
  return out;
}

/**
 * Clips a 3D surface triangle against a CCW 2D convex triangle using Sutherland-Hodgman,
 * preserving the exact 3D plane pitch angle across notched polygon boundaries.
 */
function clipTriToConvexTri(
  sTri: [RoofPt3, RoofPt3, RoofPt3],
  clipTri: [RoofPt2, RoofPt2, RoofPt2]
): Array<[RoofPt3, RoofPt3, RoofPt3]> {
  let poly: RoofPt3[] = [sTri[0], sTri[1], sTri[2]];

  for (let e = 0; e < 3; e++) {
    if (poly.length < 3) return [];
    const eA = clipTri[e];
    const eB = clipTri[(e + 1) % 3];
    const ex = eB.x - eA.x;
    const ez = eB.y - eA.y;

    const side = (p: RoofPt3) => ex * (p.z - eA.y) - ez * (p.x - eA.x);
    const nextPoly: RoofPt3[] = [];
    for (let i = 0; i < poly.length; i++) {
      const curr = poly[i];
      const next = poly[(i + 1) % poly.length];
      const dc = side(curr);
      const dn = side(next);
      const inC = dc >= -1e-6;
      const inN = dn >= -1e-6;

      if (inC && inN) {
        nextPoly.push(next);
      } else if (inC && !inN) {
        const denom = dc - dn;
        const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, dc / denom)) : 0;
        nextPoly.push({
          x: curr.x + (next.x - curr.x) * t,
          y: curr.y + (next.y - curr.y) * t,
          z: curr.z + (next.z - curr.z) * t,
        });
      } else if (!inC && inN) {
        const denom = dc - dn;
        const t = Math.abs(denom) > 1e-9 ? Math.max(0, Math.min(1, dc / denom)) : 0;
        nextPoly.push({
          x: curr.x + (next.x - curr.x) * t,
          y: curr.y + (next.y - curr.y) * t,
          z: curr.z + (next.z - curr.z) * t,
        });
        nextPoly.push(next);
      }
    }
    poly = nextPoly;
  }

  if (poly.length < 3) return [];
  const res: Array<[RoofPt3, RoofPt3, RoofPt3]> = [];
  for (let i = 1; i + 1 < poly.length; i++) {
    const a = poly[0],
      b = poly[i],
      c = poly[i + 1];
    const area2 = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z));
    if (area2 > 1e-5) res.push([a, b, c]);
  }
  return res;
}

/**
 * Generates roof mesh vertices and ridge beams for one closed roof loop by first deriving
 * the true unnotched roof surface from `activeHps` (keeping constant pitch angles across
 * any notched/cutout corners), then clipping cleanly to the polygon boundary.
 */
export function buildRoofLoopTriangles(
  poly: RoofPt2[],
  activeHps: RoofHeightInput[],
  lowY: number,
  highY: number,
  minLevel: number,
  levelToY: (lvl: number) => number
): {
  verts: number[];
  ridgeBeams: Array<[number, number, number, number, number, number]>;
} {
  const verts: number[] = [];
  const ridgeBeams: Array<[number, number, number, number, number, number]> = [];
  const hSpan = Math.max(0.5, highY - lowY);
  const yMinClamp = lowY - hSpan * 0.6;
  const yMaxClamp = highY + hSpan * 0.4;
  const clampY = (y: number) => Math.max(yMinClamp, Math.min(yMaxClamp, y));

  // Deduplicate height points by XZ position
  const hpPts: RoofPt3[] = [];
  for (const hp of activeHps) {
    if (!hpPts.some((q) => Math.hypot(q.x - hp.x, q.z - hp.y) < 0.08)) {
      hpPts.push({ x: hp.x, y: levelToY(hp.level), z: hp.y, level: hp.level });
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  poly.forEach((p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  });

  const pushOrientedTri = (a: RoofPt3, b: RoofPt3, c: RoofPt3) => {
    const ux = b.x - a.x;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vz = c.z - a.z;
    const ny = uz * vx - ux * vz;
    if (ny >= 0) verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    else verts.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  };

  const polyTris = earClipPolygon(poly);
  const planeFit = fitRoofPlane(hpPts);
  let evalY: (x: number, z: number) => number;
  let surfaceTris: Array<[RoofPt3, RoofPt3, RoofPt3]> = [];

  if (hpPts.length === 0) {
    evalY = () => highY;
    for (const [p0, p1, p2] of polyTris) {
      pushOrientedTri(
        { x: p0.x, y: highY, z: p0.y },
        { x: p1.x, y: highY, z: p1.y },
        { x: p2.x, y: highY, z: p2.y }
      );
    }
  } else if (hpPts.length === 1) {
    const y0 = hpPts[0].y;
    evalY = () => y0;
    for (const [p0, p1, p2] of polyTris) {
      pushOrientedTri(
        { x: p0.x, y: y0, z: p0.y },
        { x: p1.x, y: y0, z: p1.y },
        { x: p2.x, y: y0, z: p2.y }
      );
    }
  } else if (planeFit && planeFit.maxErr < 0.05) {
    // Coplanar points (e.g., mono-slope or notched single-plane roof): exact single plane!
    evalY = (x, z) => clampY(planeFit.evalY(x, z));
    for (const [p0, p1, p2] of polyTris) {
      pushOrientedTri(
        { x: p0.x, y: evalY(p0.x, p0.y), z: p0.y },
        { x: p1.x, y: evalY(p1.x, p1.y), z: p1.y },
        { x: p2.x, y: evalY(p2.x, p2.y), z: p2.y }
      );
    }
  } else if (!planeFit) {
    // 2 points or collinear height points: exact 1D sloped ramp plane along the point axis
    let bestA = hpPts[0],
      bestB = hpPts[1],
      bestD = -1;
    for (let i = 0; i < hpPts.length; i++) {
      for (let j = i + 1; j < hpPts.length; j++) {
        const d = Math.hypot(hpPts[j].x - hpPts[i].x, hpPts[j].z - hpPts[i].z);
        if (d > bestD) {
          bestD = d;
          bestA = hpPts[i];
          bestB = hpPts[j];
        }
      }
    }
    const rdx = bestB.x - bestA.x;
    const rdz = bestB.z - bestA.z;
    const rlen2 = rdx * rdx + rdz * rdz;
    evalY =
      rlen2 < 1e-6
        ? () => bestA.y
        : (x, z) => {
            const t = ((x - bestA.x) * rdx + (z - bestA.z) * rdz) / rlen2;
            return clampY(bestA.y + t * (bestB.y - bestA.y));
          };
    for (const [p0, p1, p2] of polyTris) {
      pushOrientedTri(
        { x: p0.x, y: evalY(p0.x, p0.y), z: p0.y },
        { x: p1.x, y: evalY(p1.x, p1.y), z: p1.y },
        { x: p2.x, y: evalY(p2.x, p2.y), z: p2.y }
      );
    }
  } else {
    // Multi-slope roof (gable, hip, multi-ridge): Delaunay on heightPoints ONLY (unnotched),
    // extrapolate bounding corners along nearest slope plane, then clip cleanly to concave polygon.
    const baseTris = bowyerWatsonDelaunay(hpPts);
    const evalBase = (px: number, pz: number): number => {
      for (const t of baseTris) {
        const res = evalBarycentricPlane(t, px, pz);
        if (res.inside) return clampY(res.y);
      }
      let bestTri = baseTris[0];
      let bestDist = Infinity;
      for (const t of baseTris) {
        const area2 = Math.abs(
          (t[1].x - t[0].x) * (t[2].z - t[0].z) - (t[2].x - t[0].x) * (t[1].z - t[0].z)
        );
        if (area2 < 0.02) continue;
        const d = Math.min(
          pointToSegDist2D(px, pz, t[0].x, t[0].z, t[1].x, t[1].z).dist,
          pointToSegDist2D(px, pz, t[1].x, t[1].z, t[2].x, t[2].z).dist,
          pointToSegDist2D(px, pz, t[2].x, t[2].z, t[0].x, t[0].z).dist
        );
        if (d < bestDist) {
          bestDist = d;
          bestTri = t;
        }
      }
      return bestTri ? clampY(evalBarycentricPlane(bestTri, px, pz).y) : highY;
    };

    const pad = 0.5;
    const bboxCorners: RoofPt2[] = [
      { x: minX - pad, y: minY - pad },
      { x: maxX + pad, y: minY - pad },
      { x: maxX + pad, y: maxY + pad },
      { x: minX - pad, y: maxY + pad },
    ];
    const extendedPts: RoofPt3[] = [...hpPts];
    for (const c of bboxCorners) {
      if (!extendedPts.some((q) => Math.hypot(q.x - c.x, q.z - c.y) < 0.25)) {
        extendedPts.push({ x: c.x, y: evalBase(c.x, c.y), z: c.y });
      }
    }
    surfaceTris = bowyerWatsonDelaunay(extendedPts);
    evalY = (px, pz) => {
      for (const t of surfaceTris) {
        const res = evalBarycentricPlane(t, px, pz);
        if (res.inside) return clampY(res.y);
      }
      return evalBase(px, pz);
    };

    for (const sTri of surfaceTris) {
      for (const cTri of polyTris) {
        const clipped = clipTriToConvexTri(sTri, cTri);
        for (const [a, b, c] of clipped) pushOrientedTri(a, b, c);
      }
    }
  }

  // Build perimeter beams hugging the true roof surface (including ridge intersections along edges)
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ts = [0, 1];
    for (const sTri of surfaceTris) {
      const edges: Array<[RoofPt3, RoofPt3]> = [
        [sTri[0], sTri[1]],
        [sTri[1], sTri[2]],
        [sTri[2], sTri[0]],
      ];
      for (const [u, v] of edges) {
        const t = segCrossT(a.x, a.y, b.x, b.y, u.x, u.z, v.x, v.z);
        if (t !== null) ts.push(t);
      }
    }
    ts.sort((u, v) => u - v);
    const uniqT = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - uniqT[uniqT.length - 1] > 0.01) uniqT.push(ts[k]);
    }
    for (let k = 0; k < uniqT.length - 1; k++) {
      const t0 = uniqT[k],
        t1 = uniqT[k + 1];
      const x0 = a.x + (b.x - a.x) * t0,
        z0 = a.y + (b.y - a.y) * t0;
      const x1 = a.x + (b.x - a.x) * t1,
        z1 = a.y + (b.y - a.y) * t1;
      ridgeBeams.push([x0, evalY(x0, z0), z0, x1, evalY(x1, z1), z1]);
    }
  }

  // Preserve interior ridge & hip beams
  const minDistPoly = (px: number, py: number) => {
    let md = Infinity;
    for (let i = 0; i < poly.length; i++) {
      md = Math.min(md, pointToSegDist2D(px, py, poly[i].x, poly[i].y, poly[(i + 1) % poly.length].x, poly[(i + 1) % poly.length].y).dist);
    }
    return md;
  };
  const interiorPeaks = hpPts.filter((p) => pointInPoly2D(p.x, p.z, poly) && minDistPoly(p.x, p.z) >= 0.3);
  if (interiorPeaks.length >= 2) {
    const topPeaks = interiorPeaks.filter((p) => p.level === minLevel);
    for (let i = 0; i < topPeaks.length - 1; i++) {
      ridgeBeams.push([
        topPeaks[i].x,
        topPeaks[i].y,
        topPeaks[i].z,
        topPeaks[i + 1].x,
        topPeaks[i + 1].y,
        topPeaks[i + 1].z,
      ]);
    }
  }
  for (const pk of interiorPeaks) {
    const sortedCorners = [...poly]
      .map((c) => ({ x: c.x, y: evalY(c.x, c.y), z: c.y, d: Math.hypot(c.x - pk.x, c.y - pk.z) }))
      .sort((u, v) => u.d - v.d)
      .slice(0, 2);
    for (const sc of sortedCorners) {
      ridgeBeams.push([pk.x, pk.y, pk.z, sc.x, sc.y, sc.z]);
    }
  }

  return { verts, ridgeBeams };
}

export interface UpperFloorCoverageInfo {
  wallsLen: number;
  balconyLen: number;
  slabs: Array<{ outline: RoofPt2[]; holes?: RoofPt2[][] }>;
}

/**
 * Resolves lowY / highY (meters above parent floor) for a roof sub-layer.
 * Custom heights always win; Auto mode only compresses Roof 1 when an upper built floor
 * (interior/balcony slabs + walls/railings) substantially overlaps >= 22% of this roof's footprint.
 */
export function resolveRoofLayerHeights(
  roofLayer: {
    roofOrder?: number;
    roofHeightMode?: 'auto' | 'custom';
    roofLowMeters?: number;
    roofHighMeters?: number;
  },
  siblingCount: number,
  roofBoxes: Array<{ minX: number; maxX: number; minY: number; maxY: number }>,
  upperFloors: UpperFloorCoverageInfo[]
): { lowY: number; highY: number } {
  const order = roofLayer.roofOrder ?? 1;
  if (
    roofLayer.roofHeightMode === 'custom' &&
    roofLayer.roofLowMeters != null &&
    roofLayer.roofHighMeters != null
  ) {
    const lowY = Math.max(0.15, Number(roofLayer.roofLowMeters));
    const highY = Math.max(lowY, Number(roofLayer.roofHighMeters));
    return { lowY, highY };
  }

  let rMinX = Infinity,
    rMaxX = -Infinity,
    rMinY = Infinity,
    rMaxY = -Infinity;
  roofBoxes.forEach((b) => {
    rMinX = Math.min(rMinX, b.minX);
    rMaxX = Math.max(rMaxX, b.maxX);
    rMinY = Math.min(rMinY, b.minY);
    rMaxY = Math.max(rMaxY, b.maxY);
  });

  let hasCoveringUpperFloor = false;
  if (order === 1 && isFinite(rMinX) && rMaxX > rMinX && rMaxY > rMinY) {
    const gridN = 5;
    const totalSamples = gridN * gridN;
    for (const uf of upperFloors) {
      if (uf.wallsLen < 8 && uf.balconyLen < 6) continue;
      if (uf.slabs.length === 0) continue;
      let covered = 0;
      for (let ix = 0; ix < gridN; ix++) {
        for (let iy = 0; iy < gridN; iy++) {
          const sx = rMinX + ((ix + 0.5) / gridN) * (rMaxX - rMinX);
          const sy = rMinY + ((iy + 0.5) / gridN) * (rMaxY - rMinY);
          const hit = uf.slabs.some(
            (sl) =>
              pointInPoly2D(sx, sy, sl.outline) &&
              !(sl.holes || []).some((h) => pointInPoly2D(sx, sy, h))
          );
          if (hit) covered++;
        }
      }
      if (covered / totalSamples >= 0.22) {
        hasCoveringUpperFloor = true;
        break;
      }
      // Also keep Ground Floor porch/canopy roofs adjacent (within 1.5m) to a full 1st-floor building low by default
      if (uf.wallsLen >= 14) {
        const margin = 1.5;
        const nearUpper = uf.slabs.some((sl) =>
          sl.outline.some(
            (pt) =>
              pt.x >= rMinX - margin &&
              pt.x <= rMaxX + margin &&
              pt.y >= rMinY - margin &&
              pt.y <= rMaxY + margin
          )
        );
        if (nearUpper && covered > 0) {
          hasCoveringUpperFloor = true;
          break;
        }
      }
    }
  }

  if (hasCoveringUpperFloor && order === 1) {
    return { lowY: 2.35, highY: 2.95 };
  }
  if (order === 1) {
    return { lowY: 2.65, highY: siblingCount === 1 ? 4.85 : 3.25 };
  }
  if (order === 2) {
    return { lowY: 3.15, highY: 4.05 };
  }
  return {
    lowY: 3.55 + (order - 3) * 0.6,
    highY: 5.65 + (order - 3) * 0.9,
  };
}

/**
 * Estimates the effective horizontal run (meters) between level max and level min
 * for a roof layer so pitch angle (degrees) maps 1:1 to (highY - lowY) rise.
 */
export function estimateRoofHorizontalRun(
  loops: RoofPt2[][],
  slopeRects: Array<{ x: number; y: number; w: number; h: number }>,
  heightPoints: RoofHeightInput[]
): number {
  const allLevels = heightPoints.map((hp) => hp.level);
  const minLevel = allLevels.length > 0 ? Math.min(...allLevels) : 1;
  const maxLevel = allLevels.length > 0 ? Math.max(...allLevels) : 2;
  const levelSpan = Math.max(1, maxLevel - minLevel);
  const unitLevelToY = (lvl: number) => (maxLevel === minLevel ? 1 : (maxLevel - lvl) / levelSpan);

  const minDistPoly = (px: number, py: number, poly: RoofPt2[]) => {
    let md = Infinity;
    for (let i = 0; i < poly.length; i++) {
      md = Math.min(
        md,
        pointToSegDist2D(px, py, poly[i].x, poly[i].y, poly[(i + 1) % poly.length].x, poly[(i + 1) % poly.length].y).dist
      );
    }
    return md;
  };

  const allTris: number[] = [];
  for (const poly of loops) {
    const localHps = heightPoints.filter(
      (hp) => pointInPoly2D(hp.x, hp.y, poly) || minDistPoly(hp.x, hp.y, poly) < 0.45
    );
    const activeHps = localHps.length > 0 ? localHps : heightPoints;
    const built = buildRoofLoopTriangles(poly, activeHps, 0, 1, minLevel, unitLevelToY);
    allTris.push(...built.verts);
  }
  for (const sr of slopeRects) {
    const rectPoly: RoofPt2[] = [
      { x: sr.x, y: sr.y },
      { x: sr.x + sr.w, y: sr.y },
      { x: sr.x + sr.w, y: sr.y + sr.h },
      { x: sr.x, y: sr.y + sr.h },
    ];
    const autoHps: RoofHeightInput[] =
      heightPoints.length > 0
        ? heightPoints
        : [
            { x: sr.x + sr.w / 2, y: sr.y + sr.h / 2, level: 1 },
            { x: sr.x, y: sr.y, level: 2 },
            { x: sr.x + sr.w, y: sr.y, level: 2 },
            { x: sr.x + sr.w, y: sr.y + sr.h, level: 2 },
            { x: sr.x, y: sr.y + sr.h, level: 2 },
          ];
    const built = buildRoofLoopTriangles(rectPoly, autoHps, 0, 1, minLevel, unitLevelToY);
    allTris.push(...built.verts);
  }

  let gradAreaSum = 0;
  let areaSum = 0;
  for (let i = 0; i + 8 < allTris.length; i += 9) {
    const ax = allTris[i],
      ay = allTris[i + 1],
      az = allTris[i + 2];
    const bx = allTris[i + 3],
      by = allTris[i + 4],
      bz = allTris[i + 5];
    const cx = allTris[i + 6],
      cy = allTris[i + 7],
      cz = allTris[i + 8];
    const ux = bx - ax,
      uz = bz - az,
      uy = by - ay;
    const vx = cx - ax,
      vz = cz - az,
      vy = cy - ay;
    const det = ux * vz - uz * vx;
    const area2 = Math.abs(det);
    if (area2 < 1e-5) continue;
    const gx = (uy * vz - uz * vy) / det;
    const gz = (ux * vy - uy * vx) / det;
    const g = Math.hypot(gx, gz);
    if (g > 1e-4) {
      gradAreaSum += g * area2;
      areaSum += area2;
    }
  }
  if (areaSum > 0 && gradAreaSum > 0) {
    return Math.max(0.4, Math.min(40, areaSum / gradAreaSum));
  }
  return 3.5;
}

