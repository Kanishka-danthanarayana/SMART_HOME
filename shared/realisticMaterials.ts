type ThreeLike = {
  CanvasTexture: new (canvas: HTMLCanvasElement) => any;
  RepeatWrapping: any;
  SRGBColorSpace: any;
  NoColorSpace: any;
  DoubleSide: any;
  PMREMGenerator: new (renderer: any) => any;
  Scene: new () => any;
  Group: new () => any;
  Mesh: new (geo?: any, mat?: any) => any;
  SphereGeometry: new (...args: any[]) => any;
  MeshBasicMaterial: new (params?: any) => any;
  BackSide: any;
  Color: new (c?: any) => any;
  Vector2: new (x?: number, y?: number) => any;
  MeshStandardMaterial: new (params?: any) => any;
  MeshPhysicalMaterial: new (params?: any) => any;
};

export interface ArchitecturalMaterials<TStd = any, TPhys = any> {
  floorMat: TStd;
  balconyMat: TStd;
  woodMat: TStd;
  wallMat: TPhys;
  wallTrimMat: TStd;
  glassMat: TPhys;
  goldMat: TStd;
  fenceMat: TStd;
  steelCurtainMat: TStd;
  roofMaterials: TStd[];
  dispose: () => void;
}

export interface SkyDomeController<TGroup = any> {
  group: TGroup;
  updateTimeOfDay: (isDay: boolean) => void;
  dispose: () => void;
}

function pseudoNoise(seed: number): () => number {
  let s = seed | 0 || 42;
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

function wrapTexture(
  THREE: ThreeLike,
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy || 1));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map using a 3x3 Sobel filter
 * with tileable wrap-around sampling so surface relief catches directional sunlight naturally.
 */
function makeNormalMapFromHeight(
  THREE: ThreeLike,
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx ? srcCtx.getImageData(0, 0, w, h).data : null;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');

  if (src && outCtx) {
    const out = outCtx.createImageData(w, h);
    const dst = out.data;
    const sample = (x: number, y: number) => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dZ = 1.0;
        const invLen = 1 / Math.hypot(dX, dY, dZ);

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round(((dZ * invLen) * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(out, 0, 0);
  }

  return wrapTexture(THREE, outCanvas, repeatX, repeatY, false, maxAnisotropy);
}

/**
 * Generates a high-resolution procedural sky-to-earth environment cubemap for realistic
 * low-E glass reflections, anodized metal mullions, and natural ambient bounce lighting.
 */
export function createSkyEnvironmentTexture<TThree extends ThreeLike>(
  THREE: TThree,
  renderer: unknown
) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const ctx = skyCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#4582c8');
    grad.addColorStop(0.28, '#7db2e4');
    grad.addColorStop(0.45, '#cbe1f5');
    grad.addColorStop(0.51, '#f7efe2');
    grad.addColorStop(0.56, '#b7aa94');
    grad.addColorStop(0.75, '#7a7566');
    grad.addColorStop(1.0, '#3a3832');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Wispy sunlit cloud highlights reflected in window glass
    const rand = pseudoNoise(711);
    for (let i = 0; i < 42; i++) {
      const cx = rand() * 512;
      const cy = 36 + rand() * 72;
      const rw = 24 + rand() * 68;
      const rh = 6 + rand() * 16;
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
      cg.addColorStop(0, 'rgba(255, 252, 245, 0.34)');
      cg.addColorStop(1, 'rgba(255, 252, 245, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, rh / rw);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warm afternoon sun hotspot aligned with directional light
    const sunGrad = ctx.createRadialGradient(340, 72, 3, 340, 72, 58);
    sunGrad.addColorStop(0, 'rgba(255, 250, 232, 0.98)');
    sunGrad.addColorStop(0.25, 'rgba(255, 235, 198, 0.52)');
    sunGrad.addColorStop(1, 'rgba(255, 235, 198, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 512, 256);
  }

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const domeGeo = new THREE.SphereGeometry(20, 32, 20);
  const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const rt = pmrem.fromScene(envScene, 0.035);
  skyTex.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return rt;
}

/**
 * Generates an atmospheric procedural Day + Night sky dome with wispy afternoon clouds,
 * natural horizon haze, warm sun disc, crisp night stars, and subtle moon glow.
 */
export function createNaturalSkyDome<TThree extends ThreeLike>(
  THREE: TThree
): SkyDomeController<InstanceType<TThree['Group']>> {
  const group = new THREE.Group();

  // Day Sky Texture (1024x512 equirectangular)
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = 1024;
  dayCanvas.height = 512;
  const dCtx = dayCanvas.getContext('2d');
  if (dCtx) {
    const grad = dCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#3876c4');
    grad.addColorStop(0.26, '#6ca5de');
    grad.addColorStop(0.43, '#b9d8f2');
    grad.addColorStop(0.50, '#eef2f5');
    grad.addColorStop(0.54, '#e6e4de');
    grad.addColorStop(0.68, '#b9baa9');
    grad.addColorStop(1.0, '#7c826e');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, 1024, 512);

    // Layered soft cumulus & cirrus clouds
    const rand = pseudoNoise(901);
    for (let i = 0; i < 65; i++) {
      const cx = rand() * 1024;
      const cy = 62 + rand() * 158;
      const clusters = 3 + Math.floor(rand() * 4);
      const baseAlpha = 0.09 + rand() * 0.16;
      for (let c = 0; c < clusters; c++) {
        const px = (cx + (rand() - 0.5) * 90 + 1024) % 1024;
        const py = cy + (rand() - 0.5) * 18;
        const rx = 28 + rand() * 58;
        const ry = 8 + rand() * 16;
        dCtx.save();
        dCtx.translate(px, py);
        dCtx.scale(1, ry / rx);
        const cg = dCtx.createRadialGradient(0, -rx * 0.15, 2, 0, 0, rx);
        cg.addColorStop(0, `rgba(255, 253, 248, ${baseAlpha})`);
        cg.addColorStop(0.65, `rgba(242, 246, 252, ${baseAlpha * 0.45})`);
        cg.addColorStop(1, 'rgba(242, 246, 252, 0)');
        dCtx.fillStyle = cg;
        dCtx.beginPath();
        dCtx.arc(0, 0, rx, 0, Math.PI * 2);
        dCtx.fill();
        dCtx.restore();
      }
    }

    // Soft glowing afternoon sun disc
    const sx = 640;
    const sy = 152;
    const sunHalo = dCtx.createRadialGradient(sx, sy, 4, sx, sy, 128);
    sunHalo.addColorStop(0.0, 'rgba(255, 253, 242, 0.96)');
    sunHalo.addColorStop(0.08, 'rgba(255, 244, 212, 0.72)');
    sunHalo.addColorStop(0.28, 'rgba(255, 232, 188, 0.22)');
    sunHalo.addColorStop(1.0, 'rgba(255, 232, 188, 0)');
    dCtx.fillStyle = sunHalo;
    dCtx.fillRect(0, 0, 1024, 512);
  }

  // Night Sky Texture (1024x512 equirectangular)
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = 1024;
  nightCanvas.height = 512;
  const nCtx = nightCanvas.getContext('2d');
  if (nCtx) {
    const grad = nCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#040914');
    grad.addColorStop(0.32, '#091224');
    grad.addColorStop(0.49, '#14223a');
    grad.addColorStop(0.56, '#0d1422');
    grad.addColorStop(1.0, '#06080f');
    nCtx.fillStyle = grad;
    nCtx.fillRect(0, 0, 1024, 512);

    const rand = pseudoNoise(977);
    for (let i = 0; i < 420; i++) {
      const sx = rand() * 1024;
      const sy = rand() * 235;
      const r = 0.5 + rand() * 1.15;
      const a = 0.28 + rand() * 0.65;
      nCtx.fillStyle = `rgba(226, 236, 255, ${a})`;
      nCtx.beginPath();
      nCtx.arc(sx, sy, r, 0, Math.PI * 2);
      nCtx.fill();
    }

    // Subtle moon glow
    const moonGrad = nCtx.createRadialGradient(640, 146, 2, 640, 146, 56);
    moonGrad.addColorStop(0.0, 'rgba(232, 240, 255, 0.92)');
    moonGrad.addColorStop(0.14, 'rgba(186, 210, 248, 0.4)');
    moonGrad.addColorStop(1.0, 'rgba(186, 210, 248, 0)');
    nCtx.fillStyle = moonGrad;
    nCtx.fillRect(0, 0, 1024, 512);
  }

  const dayTex = new THREE.CanvasTexture(dayCanvas);
  dayTex.colorSpace = THREE.SRGBColorSpace;
  const nightTex = new THREE.CanvasTexture(nightCanvas);
  nightTex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.SphereGeometry(145, 48, 28);
  const nightMat = new THREE.MeshBasicMaterial({
    map: nightTex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const dayMat = new THREE.MeshBasicMaterial({
    map: dayTex,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });

  const nightMesh = new THREE.Mesh(geo, nightMat);
  const dayMesh = new THREE.Mesh(geo, dayMat);
  dayMesh.renderOrder = -10;
  nightMesh.renderOrder = -11;
  group.add(nightMesh);
  group.add(dayMesh);

  let currentDayBlend = 0;
  const updateTimeOfDay = (isDay: boolean) => {
    const target = isDay ? 1 : 0;
    currentDayBlend += (target - currentDayBlend) * 0.08;
    dayMat.opacity = currentDayBlend;
    dayMesh.visible = currentDayBlend > 0.005;
  };

  return {
    group: group as InstanceType<TThree['Group']>,
    updateTimeOfDay,
    dispose: () => {
      dayTex.dispose();
      nightTex.dispose();
      dayMat.dispose();
      nightMat.dispose();
      geo.dispose();
    },
  };
}

/**
 * Generates high-resolution 512x512 architectural PBR materials with Sobel tangent-space
 * normal maps: warm limestone stucco, travertine stone slabs, natural teak timber,
 * layered slate/shingle roof tiles, low-E reflective glass, and dark anodized bronze.
 */
export function createArchitecturalMaterials<TThree extends ThreeLike>(
  THREE: TThree,
  maxAnisotropy = 8
): ArchitecturalMaterials<
  InstanceType<TThree['MeshStandardMaterial']>,
  InstanceType<TThree['MeshPhysicalMaterial']>
> {
  const textures: Array<{ dispose: () => void }> = [];

  // 1. Warm Limestone / Troweled Stucco Plaster + Normal Map
  const plasterCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#ebe4d8';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(101);
    // Broad subtle trowel wash variation
    for (let i = 0; i < 65; i++) {
      const cx = rand() * s;
      const cy = rand() * s;
      const r = 28 + rand() * 68;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      const tone = rand() > 0.5 ? 'rgba(255,252,244,0.12)' : 'rgba(176,164,146,0.11)';
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
    // Fine mineral stucco grain
    for (let i = 0; i < 16000; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const sz = 0.7 + rand() * 1.8;
      ctx.fillStyle = rand() > 0.48 ? 'rgba(255,252,246,0.16)' : 'rgba(148,136,120,0.14)';
      ctx.fillRect(x, y, sz, sz);
    }
  });
  const plasterHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(109);
    for (let i = 0; i < 14000; i++) {
      const v = Math.round(98 + rand() * 60);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 2.8, 1 + rand() * 2.8);
    }
  });
  const plasterTex = wrapTexture(THREE, plasterCanvas, 0.4, 0.4, true, maxAnisotropy);
  const plasterNormal = makeNormalMapFromHeight(THREE, plasterHeight, 1.4, 0.4, 0.4, maxAnisotropy);
  textures.push(plasterTex, plasterNormal);

  // 2a. Travertine Grout Height Map (reused for architectural slate terrace slabs)
  const tileHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(215);
    for (let i = 0; i < 1200; i++) {
      const v = Math.round(205 + rand() * 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * s, rand() * s, 10 + rand() * 28, 1 + rand() * 3);
    }
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 6;
    const step = s / 2;
    for (let k = 0; k <= s; k += step) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(s, k);
      ctx.stroke();
    }
  });
  const tileNormal = makeNormalMapFromHeight(THREE, tileHeight, 2.2, 0.78, 0.78, maxAnisotropy);
  textures.push(tileNormal);

  // 2b. Luxury Smoked Walnut / Dark Oak Hardwood Plank Interior Floor + Normal Map
  const walnutFloorCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#6f513b';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(241);
    const rows = 6;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (s * 0.42) + (rand() - 0.5) * 40;
      const splitX = ((offset % s) + s) % s;
      // Subtle plank-to-plank warmth variation
      const drawPlank = (x0: number, w: number) => {
        const shift = Math.round((rand() - 0.5) * 18);
        ctx.fillStyle = `rgb(${112 + shift}, ${81 + Math.round(shift * 0.75)}, ${59 + Math.round(shift * 0.55)})`;
        ctx.fillRect(x0, y + 1, w, rowH - 2);
      };
      drawPlank(0, splitX);
      drawPlank(splitX, s - splitX);
      // Horizontal plank bevel seam
      ctx.fillStyle = 'rgba(26,16,10,0.58)';
      ctx.fillRect(0, y, s, 2.4);
      // Staggered end joint
      ctx.fillRect(splitX, y, 2.2, rowH);
    }
    // Natural elongated walnut grain fibers
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(36,20,10,0.22)' : 'rgba(156,118,84,0.16)';
      ctx.fillRect(0, rand() * s, s, 0.8 + rand() * 2.2);
    }
  });
  const walnutFloorHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(257);
    const rows = 6;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (s * 0.42);
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, y, s, 3);
      ctx.fillRect(((offset % s) + s) % s, y, 3, rowH);
    }
    for (let i = 0; i < 900; i++) {
      const v = Math.round(145 + rand() * 60);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, rand() * s, s, 1 + rand() * 2.2);
    }
  });
  const walnutFloorTex = wrapTexture(THREE, walnutFloorCanvas, 0.55, 0.55, true, maxAnisotropy);
  const walnutFloorNormal = makeNormalMapFromHeight(THREE, walnutFloorHeight, 2.1, 0.55, 0.55, maxAnisotropy);
  textures.push(walnutFloorTex, walnutFloorNormal);

  // 2c. Architectural Charcoal-Slate Outdoor Balcony / Terrace Tiles
  const slateTileCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#6c7179';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(271);
    const cells = 2;
    const step = s / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const shift = Math.round((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${108 + shift}, ${113 + shift}, ${121 + shift})`;
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(220,226,235,0.08)' : 'rgba(30,34,40,0.14)';
      ctx.fillRect(rand() * s, rand() * s, 10 + rand() * 38, 1 + rand() * 3.5);
    }
    ctx.strokeStyle = 'rgba(32,36,42,0.58)';
    ctx.lineWidth = 4;
    for (let k = 0; k <= s; k += step) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(s, k);
      ctx.stroke();
    }
  });
  const slateTileTex = wrapTexture(THREE, slateTileCanvas, 0.78, 0.78, true, maxAnisotropy);
  textures.push(slateTileTex);

  // 3. Natural Architectural Teak / Walnut Timber + Normal Map
  const woodCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#8f5a33';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(303);
    for (let i = 0; i < 720; i++) {
      ctx.fillStyle = rand() > 0.44 ? 'rgba(54,28,12,0.22)' : 'rgba(196,138,84,0.18)';
      ctx.fillRect(0, rand() * s, s, 1 + rand() * 3.5);
    }
    // Subtle plank seams
    ctx.strokeStyle = 'rgba(38,20,10,0.42)';
    ctx.lineWidth = 2.5;
    for (let y = 0; y <= s; y += s / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  });
  const woodHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#9c9c9c';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(311);
    for (let i = 0; i < 600; i++) {
      const v = Math.round(115 + rand() * 68);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, rand() * s, s, 1 + rand() * 3);
    }
    ctx.strokeStyle = '#363636';
    ctx.lineWidth = 3;
    for (let y = 0; y <= s; y += s / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  });
  const woodTex = wrapTexture(THREE, woodCanvas, 0.55, 0.55, true, maxAnisotropy);
  const woodNormal = makeNormalMapFromHeight(THREE, woodHeight, 1.9, 0.55, 0.55, maxAnisotropy);
  textures.push(woodTex, woodNormal);

  // 4. Layered Architectural Roof Tiles / Slate + Normal Map
  const roofHeight = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(409);
    const rows = 10;
    const cols = 6;
    const rh = s / rows;
    const cw = s / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const g = ctx.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
        const topV = Math.round(135 + rand() * 32);
        const botV = Math.round(205 + rand() * 40);
        g.addColorStop(0, `rgb(${topV},${topV},${topV})`);
        g.addColorStop(0.84, `rgb(${botV},${botV},${botV})`);
        g.addColorStop(1, 'rgb(42,42,42)');
        ctx.fillStyle = g;
        ctx.fillRect(c * cw + offset + 1.5, r * rh, cw - 3, rh);
      }
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, (r + 1) * rh - 4, s, 4);
    }
  });
  const roofNormal = makeNormalMapFromHeight(THREE, roofHeight, 3.1, 0.5, 0.5, maxAnisotropy);
  textures.push(roofNormal);

  const makeRoofTex = (baseHex: string, seed: number) => {
    const c = makeCanvas(512, (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      const rand = pseudoNoise(seed);
      const rows = 10;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
          ctx.fillStyle =
            rand() > 0.5 ? 'rgba(255,250,242,0.065)' : 'rgba(8,10,14,0.12)';
          ctx.fillRect(col * cw + offset + 1.5, r * rh + 1, cw - 3, rh - 2);
        }
        ctx.fillStyle = 'rgba(12,14,18,0.52)';
        ctx.fillRect(0, (r + 1) * rh - 3.5, s, 3.5);
      }
    });
    const t = wrapTexture(THREE, c, 0.5, 0.5, true, maxAnisotropy);
    textures.push(t);
    return t;
  };

  const roofTex1 = makeRoofTex('#4f555f', 401);
  const roofTex2 = makeRoofTex('#69584a', 402);
  const roofTex3 = makeRoofTex('#434952', 403);

  const floorMat = new THREE.MeshStandardMaterial({
    color: '#8e6b4f',
    map: walnutFloorTex,
    normalMap: walnutFloorNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.34,
    metalness: 0.04,
  });
  const balconyMat = new THREE.MeshStandardMaterial({
    color: '#737881',
    map: slateTileTex,
    normalMap: tileNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#a3683b',
    map: woodTex,
    normalMap: woodNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.44,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: '#f2ece1',
    map: plasterTex,
    normalMap: plasterNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.84,
    metalness: 0.01,
    clearcoat: 0.02,
  });
  const wallTrimMat = new THREE.MeshStandardMaterial({
    color: '#cfc4b2',
    roughness: 0.66,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#9dc4d8',
    transparent: true,
    opacity: 0.32,
    roughness: 0.03,
    metalness: 0.12,
    ior: 1.52,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.75,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#2c2927',
    roughness: 0.28,
    metalness: 0.72,
    envMapIntensity: 1.3,
  });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: '#34302d',
    roughness: 0.36,
    metalness: 0.58,
    envMapIntensity: 1.15,
  });
  const steelCurtainMat = new THREE.MeshStandardMaterial({
    color: '#9ca5b0',
    roughness: 0.34,
    metalness: 0.68,
    envMapIntensity: 1.25,
  });

  const roofMaterials = [
    new THREE.MeshStandardMaterial({
      color: '#6e747e',
      map: roofTex1,
      normalMap: roofNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.52,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: '#827162',
      map: roofTex2,
      normalMap: roofNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.56,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: '#5f6570',
      map: roofTex3,
      normalMap: roofNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.52,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
  ];

  const allMats: Array<{ dispose: () => void }> = [
    floorMat,
    balconyMat,
    woodMat,
    wallMat,
    wallTrimMat,
    glassMat,
    goldMat,
    fenceMat,
    steelCurtainMat,
    ...roofMaterials,
  ];

  return {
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
    dispose: () => {
      textures.forEach((t) => t.dispose());
      allMats.forEach((m) => m.dispose());
    },
  };
}
