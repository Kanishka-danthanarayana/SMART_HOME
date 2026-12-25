type ThreeLike = {
  CanvasTexture: new (canvas: HTMLCanvasElement) => any;
  RepeatWrapping: any;
  SRGBColorSpace: any;
  NoColorSpace: any;
  DoubleSide: any;
  PMREMGenerator: new (renderer: any) => any;
  Scene: new () => any;
  Mesh: new (geo?: any, mat?: any) => any;
  SphereGeometry: new (...args: any[]) => any;
  MeshBasicMaterial: new (params?: any) => any;
  BackSide: any;
  Color: new (c?: any) => any;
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
  roofMaterials: TStd[];
  dispose: () => void;
}

function makeCanvasTexture(
  THREE: ThreeLike,
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  isColor = true
) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function pseudoNoise(seed: number): () => number {
  let s = seed | 0 || 42;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * Generates a lightweight procedural sky-to-earth environment cubemap for realistic
 * glass reflections, brushed metal mullions, and natural ambient bounce.
 */
export function createSkyEnvironmentTexture<TThree extends ThreeLike>(
  THREE: TThree,
  renderer: unknown
) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 128;
  skyCanvas.height = 128;
  const ctx = skyCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#8cc0f2');
    grad.addColorStop(0.45, '#e8f1fa');
    grad.addColorStop(0.52, '#fff5e4');
    grad.addColorStop(0.7, '#9e8f7b');
    grad.addColorStop(1.0, '#4a433b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle warm sun hotspot in sky reflection
    const sunGrad = ctx.createRadialGradient(92, 34, 2, 92, 34, 26);
    sunGrad.addColorStop(0, 'rgba(255, 248, 232, 0.95)');
    sunGrad.addColorStop(1, 'rgba(255, 248, 232, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 128, 128);
  }

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  skyTex.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return rt;
}

/**
 * Generates realistic architectural plaster, travertine tile, natural teak wood,
 * dark bronze mullions, and solid shingle/slate roof materials with bump depth.
 */
export function createArchitecturalMaterials<TThree extends ThreeLike>(
  THREE: TThree
): ArchitecturalMaterials<
  InstanceType<TThree['MeshStandardMaterial']>,
  InstanceType<TThree['MeshPhysicalMaterial']>
> {
  const textures: Array<{ dispose: () => void }> = [];

  // 1. Warm Limestone / Stucco Plaster + Micro-Relief Bump
  const plasterTex = makeCanvasTexture(THREE, 256, 0.45, 0.45, (ctx, s) => {
    ctx.fillStyle = '#e8e1d5';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(101);
    for (let i = 0; i < 4500; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 0.6 + rand() * 2.0;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,246,0.2)' : 'rgba(160,147,130,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const plasterBump = makeCanvasTexture(
    THREE,
    256,
    0.45,
    0.45,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      const rand = pseudoNoise(109);
      for (let i = 0; i < 4000; i++) {
        const v = Math.round(105 + rand() * 48);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 2.5, 1 + rand() * 2.5);
      }
    },
    false
  );
  textures.push(plasterTex, plasterBump);

  // 2. Travertine / Sandstone Tile + Grout Bump
  const tileTex = makeCanvasTexture(THREE, 256, 0.85, 0.85, (ctx, s) => {
    ctx.fillStyle = '#dfd2bd';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(202);
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,248,236,0.15)' : 'rgba(155,134,106,0.14)';
      ctx.fillRect(rand() * s, rand() * s, 10 + rand() * 28, 1.5 + rand() * 3.5);
    }
    ctx.strokeStyle = 'rgba(130,112,88,0.32)';
    ctx.lineWidth = 2.5;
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
  const tileBump = makeCanvasTexture(
    THREE,
    256,
    0.85,
    0.85,
    (ctx, s) => {
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#3c3c3c';
      ctx.lineWidth = 3;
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
    },
    false
  );
  textures.push(tileTex, tileBump);

  // 3. Natural Architectural Teak / Walnut Wood Grain + Bump
  const woodTex = makeCanvasTexture(THREE, 256, 0.6, 0.6, (ctx, s) => {
    ctx.fillStyle = '#925c35';
    ctx.fillRect(0, 0, s, s);
    const rand = pseudoNoise(303);
    for (let i = 0; i < 280; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(58,30,12,0.24)' : 'rgba(194,136,84,0.2)';
      ctx.fillRect(0, rand() * s, s, 1 + rand() * 3.5);
    }
  });
  textures.push(woodTex);

  // 4. Solid Architectural Roof Shingle / Slate + Bump Relief
  const roofBump = makeCanvasTexture(
    THREE,
    256,
    0.55,
    0.55,
    (ctx, s) => {
      ctx.fillStyle = '#b8b8b8';
      ctx.fillRect(0, 0, s, s);
      const rand = pseudoNoise(409);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = Math.round(155 + rand() * 50);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 3);
        }
        ctx.fillStyle = '#383838';
        ctx.fillRect(0, r * rh, s, 3);
      }
    },
    false
  );
  textures.push(roofBump);

  const makeRoofTex = (baseHex: string, seamHex: string, seed: number) => {
    const t = makeCanvasTexture(THREE, 256, 0.55, 0.55, (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      const rand = pseudoNoise(seed);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle =
            rand() > 0.5 ? 'rgba(255,248,240,0.065)' : 'rgba(10,12,16,0.09)';
          ctx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
        }
        ctx.fillStyle = seamHex;
        ctx.fillRect(0, r * rh, s, 2.5);
      }
    });
    textures.push(t);
    return t;
  };

  const roofTex1 = makeRoofTex('#5e636d', 'rgba(20,22,28,0.42)', 401);
  const roofTex2 = makeRoofTex('#736355', 'rgba(26,20,14,0.4)', 402);
  const roofTex3 = makeRoofTex('#4f555f', 'rgba(18,20,26,0.44)', 403);

  const floorMat = new THREE.MeshStandardMaterial({
    color: '#b88c60',
    map: tileTex,
    bumpMap: tileBump,
    bumpScale: 0.015,
    roughness: 0.44,
    metalness: 0.04,
  });
  const balconyMat = new THREE.MeshStandardMaterial({
    color: '#8e8a83',
    map: tileTex,
    bumpMap: tileBump,
    bumpScale: 0.02,
    roughness: 0.64,
    metalness: 0.04,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#a3683b',
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.015,
    roughness: 0.46,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: '#f2ece1',
    map: plasterTex,
    bumpMap: plasterBump,
    bumpScale: 0.012,
    roughness: 0.8,
    metalness: 0.02,
    clearcoat: 0.03,
  });
  const wallTrimMat = new THREE.MeshStandardMaterial({
    color: '#d5cab9',
    roughness: 0.68,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#a4cce3',
    transparent: true,
    opacity: 0.36,
    roughness: 0.04,
    metalness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#3a3430',
    roughness: 0.32,
    metalness: 0.52,
  });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: '#544d46',
    roughness: 0.5,
    metalness: 0.3,
  });

  const roofMaterials = [
    new THREE.MeshStandardMaterial({
      color: '#787e88',
      map: roofTex1,
      bumpMap: roofBump,
      bumpScale: 0.035,
      roughness: 0.56,
      metalness: 0.16,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: '#8f7d6e',
      map: roofTex2,
      bumpMap: roofBump,
      bumpScale: 0.035,
      roughness: 0.58,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: '#676d77',
      map: roofTex3,
      bumpMap: roofBump,
      bumpScale: 0.035,
      roughness: 0.56,
      metalness: 0.16,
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
    roofMaterials,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      allMats.forEach((m) => m.dispose());
    },
  };
}
