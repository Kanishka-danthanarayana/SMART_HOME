type ThreeLike = {
  Group: new () => any;
  Mesh: new (geo?: any, mat?: any) => any;
  BoxGeometry: new (...args: any[]) => any;
  CylinderGeometry: new (...args: any[]) => any;
};

export interface RollerDoorParams {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  yBase: number;
  doorH: number;
  rollerState?: 'closed' | 'half' | 'open';
  swingDir?: number;
}

export interface GateWithPolesParams {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  yBase: number;
  gateStyle?: 'sliding' | 'swing';
  gatePoleShape?: 'square' | 'round';
  gatePoleSize?: number;
  gateOpenState?: 'closed' | 'half' | 'open';
  hingeSide?: 'start' | 'end';
  swingDir?: number;
}

export interface GateRollerMaterials {
  wallMat: any;
  wallTrimMat: any;
  goldMat: any;
  fenceMat: any;
  woodMat: any;
  steelCurtainMat: any;
}

/**
 * Adds a 3D corrugated garage/shop roller door with side guide channels, top rolled shutter
 * hood drum, horizontal ribbed slats, and bottom seal bar.
 */
export function addRollerDoor3D<TThree extends ThreeLike>(
  THREE: TThree,
  parent: any,
  p: RollerDoorParams,
  mats: GateRollerMaterials
) {
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.12) return;

  const doorH = Math.max(0.55, p.doorH);
  const g = new THREE.Group();
  g.position.set((p.x1 + p.x2) / 2, p.yBase, (p.y1 + p.y2) / 2);
  g.rotation.y = -Math.atan2(dy, dx);

  // Left & right vertical steel guide tracks
  const trackW = 0.07;
  const trackD = 0.16;
  const leftTrack = new THREE.Mesh(new THREE.BoxGeometry(trackW, doorH, trackD), mats.goldMat);
  leftTrack.position.set(-len / 2 + trackW / 2, doorH / 2, 0);
  leftTrack.castShadow = true;
  g.add(leftTrack);

  const rightTrack = new THREE.Mesh(new THREE.BoxGeometry(trackW, doorH, trackD), mats.goldMat);
  rightTrack.position.set(len / 2 - trackW / 2, doorH / 2, 0);
  rightTrack.castShadow = true;
  g.add(rightTrack);

  // Top lintel trim bar
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.18), mats.goldMat);
  lintel.position.set(0, doorH - 0.025, 0);
  g.add(lintel);

  // Top rolled shutter hood box (offset slightly toward swingDir side)
  const hoodDir = (p.swingDir ?? 1) >= 0 ? 1 : -1;
  const hoodH = Math.min(0.24, doorH * 0.22);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(len, hoodH, 0.24), mats.goldMat);
  hood.position.set(0, doorH - hoodH / 2 - 0.02, hoodDir * 0.045);
  hood.castShadow = true;
  g.add(hood);

  const hoodAccent = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.1, len - 0.08), 0.035, 0.25),
    mats.steelCurtainMat
  );
  hoodAccent.position.set(0, doorH - hoodH * 0.55 - 0.02, hoodDir * 0.045);
  g.add(hoodAccent);

  // Corrugated horizontal shutter curtain
  const curtainW = Math.max(0.15, len - trackW * 1.4);
  const curtainTop = Math.max(0.22, doorH - hoodH - 0.02);
  const state = p.rollerState ?? 'half';
  const bottomLimit =
    state === 'closed'
      ? 0.04
      : state === 'open'
      ? Math.max(0.16, curtainTop * 0.82)
      : Math.max(0.14, curtainTop * 0.45);

  const slatStep = 0.095;
  let slatIdx = 0;
  for (let y = bottomLimit + 0.045; y <= curtainTop; y += slatStep) {
    const slatH = Math.min(0.082, curtainTop - (y - 0.045));
    if (slatH < 0.02) break;
    const ribDepth = slatIdx % 2 === 0 ? 0.042 : 0.03;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(curtainW, slatH, ribDepth),
      mats.steelCurtainMat
    );
    slat.position.set(0, y, 0);
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);

    const seam = new THREE.Mesh(new THREE.BoxGeometry(curtainW, 0.012, 0.024), mats.goldMat);
    seam.position.set(0, y - slatH / 2, 0);
    g.add(seam);
    slatIdx++;
  }

  // Heavy bottom T-rail seal bar
  const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(curtainW, 0.045, 0.068), mats.goldMat);
  bottomBar.position.set(0, Math.max(0.022, bottomLimit - 0.018), 0);
  bottomBar.castShadow = true;
  g.add(bottomBar);

  parent.add(g);
}

/**
 * Adds a 3D gate (sliding or swing) complete with architectural masonry/steel side poles at both endpoints.
 */
export function addGateWithPoles3D<TThree extends ThreeLike>(
  THREE: TThree,
  parent: any,
  p: GateWithPolesParams,
  mats: GateRollerMaterials
) {
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.2) return;

  const poleSize = Math.max(0.16, Math.min(0.65, p.gatePoleSize ?? 0.28));
  const poleH = 1.65;
  const gateH = 1.38;
  const bottomClr = 0.06;
  const isRound = p.gatePoleShape === 'round';

  const g = new THREE.Group();
  g.position.set((p.x1 + p.x2) / 2, p.yBase, (p.y1 + p.y2) / 2);
  g.rotation.y = -Math.atan2(dy, dx);

  // Always build BOTH architectural side gate poles at (-len/2) and (+len/2)
  [-len / 2, len / 2].forEach((px) => {
    const shaftH = poleH - 0.09;
    const shaftGeo = isRound
      ? new THREE.CylinderGeometry(poleSize / 2, poleSize / 2, shaftH, 20)
      : new THREE.BoxGeometry(poleSize, shaftH, poleSize);
    const shaft = new THREE.Mesh(shaftGeo, mats.wallMat);
    shaft.position.set(px, shaftH / 2 + 0.02, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    const plinthGeo = isRound
      ? new THREE.CylinderGeometry(poleSize / 2 + 0.03, poleSize / 2 + 0.035, 0.09, 20)
      : new THREE.BoxGeometry(poleSize + 0.06, 0.09, poleSize + 0.06);
    const plinth = new THREE.Mesh(plinthGeo, mats.goldMat);
    plinth.position.set(px, 0.045, 0);
    plinth.castShadow = true;
    g.add(plinth);

    const capGeo = isRound
      ? new THREE.CylinderGeometry(poleSize * 0.56, poleSize * 0.62, 0.08, 20)
      : new THREE.BoxGeometry(poleSize + 0.08, 0.08, poleSize + 0.08);
    const cap = new THREE.Mesh(capGeo, mats.goldMat);
    cap.position.set(px, poleH - 0.04, 0);
    cap.castShadow = true;
    g.add(cap);

    const crownGeo = isRound
      ? new THREE.CylinderGeometry(poleSize * 0.42, poleSize * 0.48, 0.035, 20)
      : new THREE.BoxGeometry(poleSize - 0.02, 0.035, poleSize - 0.02);
    const crown = new THREE.Mesh(crownGeo, mats.wallTrimMat);
    crown.position.set(px, poleH + 0.015, 0);
    g.add(crown);
  });

  const clearW = Math.max(0.35, len - poleSize);
  const buildGateLeaf = (leafW: number) => {
    const leaf = new THREE.Group();
    const frameThick = 0.055;
    // Top & Bottom horizontal steel frame rails
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.065, frameThick), mats.goldMat);
    topBar.position.set(0, bottomClr + gateH - 0.032, 0);
    topBar.castShadow = true;
    leaf.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.075, frameThick), mats.goldMat);
    botBar.position.set(0, bottomClr + 0.038, 0);
    botBar.castShadow = true;
    leaf.add(botBar);

    // Left, Right & center vertical steel stiles
    [-leafW / 2 + 0.03, leafW / 2 - 0.03].forEach((sx) => {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.06, gateH, frameThick), mats.goldMat);
      stile.position.set(sx, bottomClr + gateH / 2, 0);
      stile.castShadow = true;
      leaf.add(stile);
    });
    if (leafW > 1.5) {
      const midStile = new THREE.Mesh(new THREE.BoxGeometry(0.045, gateH - 0.08, 0.048), mats.fenceMat);
      midStile.position.set(0, bottomClr + gateH / 2, 0);
      leaf.add(midStile);
    }

    // Horizontal architectural wood/steel slats inside gate frame
    const slatCount = 7;
    const innerH = gateH - 0.16;
    const innerW = Math.max(0.15, leafW - 0.1);
    for (let i = 0; i < slatCount; i++) {
      const sy = bottomClr + 0.11 + (innerH * i) / Math.max(1, slatCount - 1);
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(innerW, 0.095, 0.034),
        i % 2 === 0 ? mats.woodMat : mats.fenceMat
      );
      slat.position.set(0, sy, 0);
      slat.castShadow = true;
      slat.receiveShadow = true;
      leaf.add(slat);
    }
    return leaf;
  };

  const openState = p.gateOpenState ?? 'half';
  const sideSign = (p.swingDir ?? 1) >= 0 ? 1 : -1;

  if ((p.gateStyle ?? 'sliding') === 'swing') {
    // Double-leaf swing gate hinged off both side pillars
    const leafW = Math.max(0.2, clearW * 0.49);
    const openAngle =
      openState === 'closed' ? 0 : openState === 'open' ? 1.36 : 0.66;

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-clearW / 2, 0, 0);
    leftPivot.rotation.y = sideSign * openAngle;
    const leftLeaf = buildGateLeaf(leafW);
    leftLeaf.position.set(leafW / 2, 0, 0);
    leftPivot.add(leftLeaf);
    g.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(clearW / 2, 0, 0);
    rightPivot.rotation.y = -sideSign * openAngle;
    const rightLeaf = buildGateLeaf(leafW);
    rightLeaf.position.set(-leafW / 2, 0, 0);
    rightPivot.add(rightLeaf);
    g.add(rightPivot);
  } else {
    // Sliding gate running past one side pole on a steel ground track
    const slideDir = p.hingeSide === 'end' ? 1 : -1;
    const openFrac = openState === 'closed' ? 0 : openState === 'open' ? 0.88 : 0.45;
    const slideDist = slideDir * clearW * openFrac;
    const trackZ = sideSign * (poleSize * 0.5 + 0.055);

    const trackExtra = clearW * Math.max(0.55, openFrac) + poleSize * 0.65;
    const trackLen = clearW + trackExtra;
    const trackCenterX = slideDir * (trackExtra / 2);
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(trackLen, 0.028, 0.07),
      mats.steelCurtainMat
    );
    track.position.set(trackCenterX, 0.014, trackZ);
    track.receiveShadow = true;
    g.add(track);

    const leaf = buildGateLeaf(clearW);
    leaf.position.set(slideDist, 0, trackZ);

    // Two visible bottom guide roller wheels riding on the ground rail
    [-clearW * 0.36, clearW * 0.36].forEach((wx) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.045, 14),
        mats.goldMat
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.042, 0);
      leaf.add(wheel);
    });

    g.add(leaf);
  }

  parent.add(g);
}
