import type * as ThreeNS from 'three';

export interface LightSeg2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  transmission: number; // 0 = solid wall (100% blocked), 0.1 = door spill, 0.45 = glass wall
}

export interface RoomLightSource {
  x: number;
  z: number;
  intensity: number; // 0..1.5
  r?: number;
  g?: number;
  b?: number;
  radius?: number;
}

export interface FloorLightmapHandle<TTexture = unknown, TVec4 = unknown> {
  texture: TTexture;
  boundsVec4: TVec4;
  updateLights: (lights: RoomLightSource[]) => void;
}

function segmentBlockTransmission(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  blockers: LightSeg2D[]
): number {
  const rdx = bx - ax;
  const rdy = by - ay;
  const minX = Math.min(ax, bx) - 0.02;
  const maxX = Math.max(ax, bx) + 0.02;
  const minY = Math.min(ay, by) - 0.02;
  const maxY = Math.max(ay, by) + 0.02;

  let vis = 1.0;
  for (let i = 0; i < blockers.length; i++) {
    const s = blockers[i];
    if (
      Math.max(s.x1, s.x2) < minX ||
      Math.min(s.x1, s.x2) > maxX ||
      Math.max(s.y1, s.y2) < minY ||
      Math.min(s.y1, s.y2) > maxY
    ) {
      continue;
    }
    const sdx = s.x2 - s.x1;
    const sdy = s.y2 - s.y1;
    const denom = rdx * sdy - rdy * sdx;
    if (Math.abs(denom) < 1e-8) continue;

    const qpx = s.x1 - ax;
    const qpy = s.y1 - ay;
    const t = (qpx * sdy - qpy * sdx) / denom;
    const u = (qpx * rdy - qpy * rdx) / denom;

    // Stop cleanly whenever the ray crosses any solid wall between source and target
    if (t > 0.012 && t < 0.996 && u >= -0.005 && u <= 1.005) {
      vis *= s.transmission;
      if (vis <= 0.01) return 0;
    }
  }
  return vis;
}

/**
 * Creates a fast CPU-raycasted per-floor 2D visibility lightmap DataTexture.
 * Solid walls block 100% of light even when walls are rendered 50% transparent for visibility.
 */
export function createFloorLightmap<
  TThree extends {
    DataTexture: new (...args: any[]) => any;
    Vector4: new (x: number, y: number, z: number, w: number) => any;
    RGBAFormat: any;
    UnsignedByteType: any;
    LinearFilter: any;
    ClampToEdgeWrapping: any;
    NoColorSpace?: any;
  },
>(
  threeNs: TThree,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  blockers: LightSeg2D[],
  gridSize = 96
): FloorLightmapHandle<InstanceType<TThree['DataTexture']>, InstanceType<TThree['Vector4']>> {
  const THREE = threeNs as unknown as typeof ThreeNS;
  const pad = 2.5;
  const x0 = bounds.minX - pad;
  const z0 = bounds.minY - pad;
  const w = Math.max(8, bounds.maxX - bounds.minX + pad * 2);
  const d = Math.max(8, bounds.maxY - bounds.minY + pad * 2);

  const data = new Uint8Array(gridSize * gridSize * 4);
  const tex = new THREE.DataTexture(data, gridSize, gridSize, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if ('NoColorSpace' in THREE && THREE.NoColorSpace) {
    tex.colorSpace = THREE.NoColorSpace;
  }
  tex.needsUpdate = true;

  const boundsVec4 = new THREE.Vector4(x0, z0, 1 / w, 1 / d);
  const accumR = new Float32Array(gridSize * gridSize);
  const accumG = new Float32Array(gridSize * gridSize);
  const accumB = new Float32Array(gridSize * gridSize);

  let lastSignature = '';

  const updateLights = (lights: RoomLightSource[]) => {
    const active = lights.filter((l) => l.intensity > 0.01);
    const sig = active
      .map(
        (l) =>
          `${l.x.toFixed(2)},${l.z.toFixed(2)},${l.intensity.toFixed(2)},${(l.r ?? 1).toFixed(2)}`
      )
      .join('|');
    if (sig === lastSignature) return;
    lastSignature = sig;

    accumR.fill(0);
    accumG.fill(0);
    accumB.fill(0);

    for (let li = 0; li < active.length; li++) {
      const l = active[li];
      const radius = l.radius ?? 8.8;
      const lr = l.r ?? 1.0;
      const lg = l.g ?? 0.8;
      const lb = l.b ?? 0.48;

      const cMin = Math.max(0, Math.floor(((l.x - radius - x0) / w) * gridSize));
      const cMax = Math.min(gridSize - 1, Math.ceil(((l.x + radius - x0) / w) * gridSize));
      const rMin = Math.max(0, Math.floor(((l.z - radius - z0) / d) * gridSize));
      const rMax = Math.min(gridSize - 1, Math.ceil(((l.z + radius - z0) / d) * gridSize));

      const localBlockers = blockers.filter(
        (b) =>
          Math.max(b.x1, b.x2) >= l.x - radius - 0.1 &&
          Math.min(b.x1, b.x2) <= l.x + radius + 0.1 &&
          Math.max(b.y1, b.y2) >= l.z - radius - 0.1 &&
          Math.min(b.y1, b.y2) <= l.z + radius + 0.1
      );

      for (let row = rMin; row <= rMax; row++) {
        const wz = z0 + ((row + 0.5) / gridSize) * d;
        const dz = wz - l.z;
        for (let col = cMin; col <= cMax; col++) {
          const wx = x0 + ((col + 0.5) / gridSize) * w;
          const dx = wx - l.x;
          const dist = Math.hypot(dx, dz);
          if (dist >= radius) continue;

          const vis =
            dist < 0.08 ? 1.0 : segmentBlockTransmission(l.x, l.z, wx, wz, localBlockers);
          if (vis <= 0.01) continue;

          const dn = dist / radius;
          const edgeFade = (1 - dn * dn) * (1 - dn * dn);
          const falloff = edgeFade / (1 + 0.24 * dist * dist);
          const contrib = l.intensity * vis * falloff;

          const pIdx = row * gridSize + col;
          accumR[pIdx] += lr * contrib;
          accumG[pIdx] += lg * contrib;
          accumB[pIdx] += lb * contrib;
        }
      }
    }

    // Encode linear HDR light [0..2.0] into RGBA8 [0..255]
    for (let i = 0; i < gridSize * gridSize; i++) {
      const o = i * 4;
      data[o] = Math.min(255, Math.round((accumR[i] * 0.5) * 255));
      data[o + 1] = Math.min(255, Math.round((accumG[i] * 0.5) * 255));
      data[o + 2] = Math.min(255, Math.round((accumB[i] * 0.5) * 255));
      data[o + 3] = 255;
    }
    tex.needsUpdate = true;
  };

  return {
    texture: tex as InstanceType<TThree['DataTexture']>,
    boundsVec4: boundsVec4 as InstanceType<TThree['Vector4']>,
    updateLights,
  };
}

/**
 * Patches any MeshStandardMaterial / MeshPhysicalMaterial to receive wall-occluded floor light.
 */
export function patchMaterialWithFloorLightmap<TMat extends {
  customProgramCacheKey: () => string;
  onBeforeCompile: (shader: any, renderer: any) => void;
}>(
  mat: TMat,
  texture: unknown,
  boundsVec4: unknown,
  wallNormalOffset = 0
): TMat {
  mat.customProgramCacheKey = () => 'aura-wall-occluded-lm-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLightMap = { value: texture };
    shader.uniforms.uLightBounds = { value: boundsVec4 };
    shader.uniforms.uWallOffset = { value: wallNormalOffset };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vLmXZ;
varying vec2 vLmNormalXZ;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 lmWorldPos = modelMatrix * vec4( transformed, 1.0 );
vLmXZ = lmWorldPos.xz;
vec2 lmN = ( modelMatrix * vec4( objectNormal, 0.0 ) ).xz;
float lmNLen = length( lmN );
vLmNormalXZ = lmNLen > 1e-4 ? ( lmN / lmNLen ) : vec2( 0.0 );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uLightMap;
uniform vec4 uLightBounds;
uniform float uWallOffset;
varying vec2 vLmXZ;
varying vec2 vLmNormalXZ;`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec2 lmSamplePos = vLmXZ + vLmNormalXZ * uWallOffset;
vec2 lmUv = clamp( ( lmSamplePos - uLightBounds.xy ) * uLightBounds.zw, vec2( 0.005 ), vec2( 0.995 ) );
vec4 lmTex = texture2D( uLightMap, lmUv );
outgoingLight += ( diffuseColor.rgb * 2.8 + vec3( 0.46, 0.32, 0.11 ) ) * lmTex.rgb;
#include <opaque_fragment>`
      );
  };
  return mat;
}
