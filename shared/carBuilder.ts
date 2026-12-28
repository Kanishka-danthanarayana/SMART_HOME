export type VehicleModelId = 'honda_grace_2015';

export interface VehicleSpec {
  id: VehicleModelId;
  name: string;
  shortLabel: string;
  lengthM: number; // Overall bumper-to-bumper length (m)
  widthM: number; // Overall body width excluding mirrors (m)
  heightM: number; // Roof height (m)
  wheelbaseM: number;
  defaultColor: string;
}

export const VEHICLE_SPECS: Record<VehicleModelId, VehicleSpec> = {
  honda_grace_2015: {
    id: 'honda_grace_2015',
    name: '2015 Honda Grace',
    shortLabel: 'Grace 15',
    lengthM: 4.44,
    widthM: 1.695,
    heightM: 1.48,
    wheelbaseM: 2.6,
    defaultColor: '#f4f6f9',
  },
};

export interface CarColorPreset {
  name: string;
  hex: string;
}

export const CAR_COLOR_PRESETS: CarColorPreset[] = [
  { name: 'Pearl White', hex: '#f4f6f9' },
  { name: 'Modern Steel', hex: '#4b5360' },
  { name: 'Alabaster Silver', hex: '#b6bec8' },
  { name: 'Crystal Black', hex: '#1b1f26' },
  { name: 'Carmine Red', hex: '#861d2b' },
  { name: 'Obsidian Blue', hex: '#1e3c72' },
];

export interface Car3DParams {
  x: number;
  y: number;
  yBase: number;
  rotationDeg: number;
  model?: VehicleModelId;
  color?: string;
}

type ThreeLike = {
  Group: new () => any;
  Mesh: new (geo?: any, mat?: any) => any;
  Shape: new () => any;
  Path: new () => any;
  ExtrudeGeometry: new (shape: any, opts: any) => any;
  BoxGeometry: new (...args: any[]) => any;
  CylinderGeometry: new (...args: any[]) => any;
  SphereGeometry?: new (...args: any[]) => any;
  MeshStandardMaterial: new (params: any) => any;
  MeshPhysicalMaterial?: new (params: any) => any;
};

/**
 * Builds and places a photo-matched 3D 2015 Honda Grace (GM4/GM5/GM6 sedan)
 * accurately scaled to 4.44m x 1.695m x 1.48m with wheelbase 2.60m.
 * Features the curved coupe-like sedan roofline with painted A/C pillars,
 * V-shaped Honda Solid Wing chrome grille, swept multi-pod headlights,
 * triangular lower fog housings, dark front plate, rising side creases,
 * and machined two-tone 5-twin-spoke alloy rims.
 * Local +X is the front bumper (matches 2D CAD heading rotationDeg = 0 facing East).
 */
export function addCar3D<TThree extends ThreeLike>(
  THREE: TThree,
  parent: any,
  p: Car3DParams
) {
  const spec = VEHICLE_SPECS[p.model || 'honda_grace_2015'] || VEHICLE_SPECS.honda_grace_2015;
  const paintHex = p.color || spec.defaultColor;

  const root = new THREE.Group();
  root.position.set(p.x, p.yBase, p.y);
  root.rotation.y = -((p.rotationDeg || 0) * Math.PI) / 180;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    roughness: 0.16,
    metalness: 0.32,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0b1320',
    roughness: 0.08,
    metalness: 0.85,
  });

  const trimBlackMat = new THREE.MeshStandardMaterial({
    color: '#14171d',
    roughness: 0.62,
    metalness: 0.18,
  });

  const glossBlackMat = new THREE.MeshStandardMaterial({
    color: '#0f1217',
    roughness: 0.18,
    metalness: 0.45,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#ebeff5',
    roughness: 0.12,
    metalness: 0.96,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.16,
    metalness: 0.92,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: '#16181c',
    roughness: 0.88,
    metalness: 0.04,
  });

  const headlampShellMat = new THREE.MeshStandardMaterial({
    color: '#d8e3ee',
    emissive: '#dbeafe',
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.55,
  });

  const headlampPodMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e0f2fe',
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.4,
  });

  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.2,
  });

  const tailRedMat = new THREE.MeshStandardMaterial({
    color: '#b91c1c',
    emissive: '#7f1d1d',
    emissiveIntensity: 0.34,
    roughness: 0.18,
    metalness: 0.28,
  });

  const frontPlateMat = new THREE.MeshStandardMaterial({
    color: '#1e232c',
    roughness: 0.42,
    metalness: 0.15,
  });

  const rearPlateMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.4,
    metalness: 0.05,
  });

  const shadowPadMat = new THREE.MeshStandardMaterial({
    color: '#070b12',
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
  });

  // 1. Soft ground contact shadow under chassis
  const shadowPad = new THREE.Mesh(
    new THREE.BoxGeometry(spec.lengthM * 0.96, 0.008, spec.widthM * 0.98),
    shadowPadMat
  );
  shadowPad.position.set(0, 0.006, 0);
  root.add(shadowPad);

  // Exact wheel & axle geometry (wheelbase = 2.60m)
  const frontAxleX = 1.32;
  const rearAxleX = -1.28;
  const wheelR = 0.305;
  const archR = 0.355;
  const tireW = 0.205;
  const trackHalfZ = spec.widthM / 2 - tireW / 2 - 0.014;

  // 2. Sculpted Lower Sedan Body Silhouette with curved hood, bumper, trunk & wheel arches
  const bodyShape = new THREE.Shape();
  const sillY = 0.16;
  bodyShape.moveTo(-2.12, sillY + 0.06);
  // Rear valance & smoothly curved rear bumper + trunk lip
  bodyShape.quadraticCurveTo(-2.22, 0.34, -2.21, 0.58);
  bodyShape.quadraticCurveTo(-2.19, 0.82, -2.08, 0.9);
  bodyShape.quadraticCurveTo(-1.82, 0.95, -1.52, 0.96); // Smooth decklid
  // Sweeping beltline & gently arched hood matching photo
  bodyShape.quadraticCurveTo(-0.2, 0.91, 1.06, 0.86); // Windshield cowl
  bodyShape.quadraticCurveTo(1.66, 0.81, 2.08, 0.67); // Curved sloping hood
  bodyShape.quadraticCurveTo(2.21, 0.6, 2.21, 0.46); // Solid Wing grille nose
  bodyShape.quadraticCurveTo(2.22, 0.25, 2.1, sillY + 0.02); // Sculpted front bumper chin
  // Bottom rocker sill with circular wheel-arch cutouts
  bodyShape.lineTo(frontAxleX + archR, sillY);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    const ax = frontAxleX + Math.cos(a) * archR;
    const ay = Math.max(sillY, wheelR + Math.sin(a) * archR * 0.9);
    bodyShape.lineTo(ax, ay);
  }
  bodyShape.lineTo(rearAxleX + archR, sillY);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    const ax = rearAxleX + Math.cos(a) * archR;
    const ay = Math.max(sillY, wheelR + Math.sin(a) * archR * 0.9);
    bodyShape.lineTo(ax, ay);
  }
  bodyShape.closePath();

  // Core lower body extruded across central width with smooth bevels for rounded shoulders/hood/fenders
  const lowerExtrudeW = spec.widthM - 0.14;
  const lowerGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: lowerExtrudeW,
    bevelEnabled: true,
    bevelThickness: 0.068,
    bevelSize: 0.036,
    bevelSegments: 2,
    curveSegments: 10,
  });
  lowerGeo.translate(0, 0, -lowerExtrudeW / 2);

  // Sculpt aerodynamic plan-view nose taper, rear tail taper & gentle waist tumblehome
  const posAttr = lowerGeo.attributes?.position;
  if (posAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      let vz = posAttr.getZ(i);
      if (vx > 1.48) {
        const t = Math.min(1, (vx - 1.48) / 0.78);
        vz *= 1 - 0.36 * t * t;
      } else if (vx < -1.5) {
        const t = Math.min(1, (-1.5 - vx) / 0.75);
        vz *= 1 - 0.25 * t * t;
      }
      if (vy > 0.62) {
        const s = Math.min(1, (vy - 0.62) / 0.36);
        vz *= 1 - 0.08 * s;
      }
      posAttr.setZ(i, vz);
    }
    posAttr.needsUpdate = true;
    if (typeof lowerGeo.computeVertexNormals === 'function') {
      lowerGeo.computeVertexNormals();
    }
  }

  const lowerBody = new THREE.Mesh(lowerGeo, bodyMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  root.add(lowerBody);

  // Subtle lower hood center contour + black windshield wiper cowl trim
  const hoodCrest = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.026, 0.74), bodyMat);
  hoodCrest.position.set(1.5, 0.785, 0);
  hoodCrest.rotation.z = -0.155;
  root.add(hoodCrest);

  const cowlTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 1.08), glossBlackMat);
  cowlTrim.position.set(1.04, 0.872, 0);
  root.add(cowlTrim);

  // Inner dark wheel-well & underbody pan (blocks any gap through wheel arches)
  const underPan = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.26, 1.18), trimBlackMat);
  underPan.position.set(0.02, 0.33, 0);
  root.add(underPan);

  const archBackingF = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 1.5), trimBlackMat);
  archBackingF.position.set(frontAxleX, 0.41, 0);
  root.add(archBackingF);

  const archBackingR = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 1.5), trimBlackMat);
  archBackingR.position.set(rearAxleX, 0.41, 0);
  root.add(archBackingR);

  // Lower black rocker trim + raised painted wheel-arch fender lips + upward side character lines
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.045), trimBlackMat);
    skirt.position.set(0.02, sillY + 0.025, side * (spec.widthM / 2 - 0.032));
    root.add(skirt);

    // Sculpted rising Grace side body crease between front & rear doors
    const lowerCrease = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.026, 0.025), bodyMat);
    lowerCrease.position.set(0.0, 0.47, side * (spec.widthM / 2 - 0.004));
    lowerCrease.rotation.z = 0.045;
    root.add(lowerCrease);

    const upperCrease = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.022, 0.022), bodyMat);
    upperCrease.position.set(-0.22, 0.78, side * (spec.widthM / 2 - 0.004));
    upperCrease.rotation.z = 0.025;
    root.add(upperCrease);

    // Small chrome "HYBRID" fender badge behind front wheel arch (visible in photo!)
    const hybridBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.015), chromeMat);
    hybridBadge.position.set(0.86, 0.715, side * (spec.widthM / 2 - 0.003));
    root.add(hybridBadge);
  }

  // 3. Continuous Curved Greenhouse (Body-painted curved roof + A/C pillars with inset dark side glass)
  // Painted roof & curved side pillar arch shell (with cutout hole so side glass sits cleanly inside painted frame)
  const roofFrameShape = new THREE.Shape();
  roofFrameShape.moveTo(-1.58, 0.91);
  roofFrameShape.bezierCurveTo(-1.12, 1.32, -0.7, 1.47, -0.18, 1.475);
  roofFrameShape.bezierCurveTo(0.28, 1.47, 0.62, 1.24, 1.12, 0.85);
  roofFrameShape.lineTo(-1.58, 0.91);
  roofFrameShape.closePath();

  // Side Daylight Opening (DLO) hole inside the white A/C-pillar & roof arch frame
  const windowHole = new THREE.Path();
  windowHole.moveTo(-1.26, 0.945);
  windowHole.bezierCurveTo(-0.92, 1.27, -0.62, 1.385, -0.18, 1.39);
  windowHole.bezierCurveTo(0.22, 1.385, 0.48, 1.22, 0.86, 0.895);
  windowHole.lineTo(-1.26, 0.945);
  windowHole.closePath();
  roofFrameShape.holes.push(windowHole);

  const railDepth = 0.085;
  for (const side of [-1, 1]) {
    const railGeo = new THREE.ExtrudeGeometry(roofFrameShape, {
      depth: railDepth,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelSegments: 2,
      curveSegments: 10,
    });
    railGeo.translate(0, 0, side > 0 ? 0.515 : -0.515 - railDepth);
    const railMesh = new THREE.Mesh(railGeo, bodyMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    root.add(railMesh);
  }

  // Solid center glass core inside the left/right painted A/C-pillar rails
  const innerGlassShape = new THREE.Shape();
  innerGlassShape.moveTo(-1.46, 0.93);
  innerGlassShape.bezierCurveTo(-1.02, 1.31, -0.66, 1.425, -0.18, 1.43);
  innerGlassShape.bezierCurveTo(0.25, 1.425, 0.56, 1.22, 0.98, 0.88);
  innerGlassShape.closePath();

  const glassCoreW = 1.15;
  const glassCoreGeo = new THREE.ExtrudeGeometry(innerGlassShape, {
    depth: glassCoreW,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 10,
  });
  glassCoreGeo.translate(0, 0, -glassCoreW / 2);
  const glassCore = new THREE.Mesh(glassCoreGeo, glassMat);
  root.add(glassCore);

  // Painted solid curved roof panel crown on top (leaves front/rear windshields exposed!)
  const roofCapShape = new THREE.Shape();
  roofCapShape.moveTo(-0.84, 1.35);
  roofCapShape.bezierCurveTo(-0.56, 1.46, -0.3, 1.48, -0.12, 1.48);
  roofCapShape.bezierCurveTo(0.1, 1.475, 0.25, 1.43, 0.34, 1.37);
  roofCapShape.lineTo(0.24, 1.34);
  roofCapShape.lineTo(-0.76, 1.33);
  roofCapShape.closePath();
  const roofCapW = 1.08;
  const roofCapGeo = new THREE.ExtrudeGeometry(roofCapShape, {
    depth: roofCapW,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 10,
  });
  roofCapGeo.translate(0, 0, -roofCapW / 2);
  const roofCap = new THREE.Mesh(roofCapGeo, bodyMat);
  roofCap.castShadow = true;
  root.add(roofCap);

  // Glossy raked front windshield & rear fastback glass planes inset cleanly between painted A/C pillars
  const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.032, 1.05), glassMat);
  frontWindshield.position.set(0.69, 1.155, 0);
  frontWindshield.rotation.z = -0.625;
  root.add(frontWindshield);

  const rearBackglass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.032, 1.04), glassMat);
  rearBackglass.position.set(-1.12, 1.175, 0);
  rearBackglass.rotation.z = 0.56;
  root.add(rearBackglass);

  // Side B-pillar dividers, rear C-pillar black quarter trim, lower chrome belt trim, mirrors, door handles
  for (const side of [-1, 1]) {
    const zSide = side * (glassCoreW / 2 + 0.02);

    // Gloss black B-pillar slanted subtly rearward
    const pillarB = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.47, 0.032), glossBlackMat);
    pillarB.position.set(-0.18, 1.16, zSide);
    pillarB.rotation.z = 0.04;
    root.add(pillarB);

    // Black rear C-pillar quarter corner finisher (matches photo!)
    const rearQuarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.032), glossBlackMat);
    rearQuarterTrim.position.set(-1.14, 1.015, zSide);
    rearQuarterTrim.rotation.z = 0.58;
    root.add(rearQuarterTrim);

    // Black rubber seal & slim chrome window beltline trim along lower edge of side glass
    const windowSeal = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.032, 0.04), glossBlackMat);
    windowSeal.position.set(-0.2, 0.915, zSide);
    windowSeal.rotation.z = 0.025;
    root.add(windowSeal);

    const windowChromeStrip = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.016, 0.044), chromeMat);
    windowChromeStrip.position.set(-0.2, 0.902, zSide);
    windowChromeStrip.rotation.z = 0.025;
    root.add(windowChromeStrip);

    // Black triangular mirror sail base at front window corner + painted teardrop mirror cap + signal bar
    const mirrorBase = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.075, 0.045), glossBlackMat);
    mirrorBase.position.set(0.68, 0.925, side * 0.67);
    root.add(mirrorBase);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.095), glossBlackMat);
    mirrorArm.position.set(0.62, 0.925, side * 0.74);
    root.add(mirrorArm);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.165), bodyMat);
    mirrorCap.position.set(0.58, 0.95, side * 0.835);
    mirrorCap.rotation.y = side * -0.18;
    mirrorCap.castShadow = true;
    root.add(mirrorCap);

    const mirrorSignal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.168), headlampShellMat);
    mirrorSignal.position.set(0.585, 0.935, side * 0.838);
    mirrorSignal.rotation.y = side * -0.18;
    root.add(mirrorSignal);

    // Chrome exterior door handles
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.032, 0.032), chromeMat);
    handleF.position.set(0.03, 0.805, side * (spec.widthM / 2 - 0.008));
    root.add(handleF);

    const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.032, 0.032), chromeMat);
    handleR.position.set(-0.84, 0.83, side * (spec.widthM / 2 - 0.008));
    root.add(handleR);
  }

  // Aerodynamic shark-fin roof antenna
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.042), bodyMat);
  antenna.position.set(-0.62, 1.48, 0);
  antenna.rotation.z = 0.28;
  root.add(antenna);

  // 4. Photo-Matched Front Fascia: V-Shaped Honda "Solid Wing Face" Chrome Grille,
  //    Swept Multi-Element Headlights, Trapezoidal Air Dam & Triangular Black Fog Pockets
  // Recessed dark upper grille slot
  const upperGrilleVoid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.135, 0.82), glossBlackMat);
  upperGrilleVoid.position.set(2.195, 0.56, 0);
  root.add(upperGrilleVoid);

  // Wide satin/chrome Solid Wing bar (center crest + swept left/right wings meeting top of headlights)
  const wingCenter = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.28), chromeMat);
  wingCenter.position.set(2.238, 0.575, 0);
  root.add(wingCenter);

  for (const side of [-1, 1]) {
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.084, 0.34), chromeMat);
    wingBlade.position.set(2.232, 0.6, side * 0.235);
    wingBlade.rotation.y = side * -0.14;
    wingBlade.rotation.x = side * -0.07;
    root.add(wingBlade);

    // Lower chrome smile border cradling the upper grille
    const wingLip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.3), chromeMat);
    wingLip.position.set(2.236, 0.515, side * 0.19);
    wingLip.rotation.y = side * -0.12;
    root.add(wingLip);
  }

  // Honda 'H' emblem plaque & horizontal inner H detail
  const hBacking = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.088, 0.105), glossBlackMat);
  hBacking.position.set(2.262, 0.58, 0);
  root.add(hBacking);
  const hBadge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.078, 0.092), chromeMat);
  hBadge.position.set(2.27, 0.58, 0);
  root.add(hBadge);

  // Lower bumper trapezoidal air intake & dark "GRACE" front number plate
  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.145, 0.68), trimBlackMat);
  lowerIntake.position.set(2.232, 0.305, 0);
  root.add(lowerIntake);

  const frontChinSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 1.08), trimBlackMat);
  frontChinSpoiler.position.set(2.175, 0.182, 0);
  root.add(frontChinSpoiler);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.115, 0.32), frontPlateMat);
  frontPlate.position.set(2.256, 0.375, 0);
  root.add(frontPlate);

  const plateHighlight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.2), chromeMat);
  plateHighlight.position.set(2.268, 0.382, 0);
  root.add(plateHighlight);

  for (const side of [-1, 1]) {
    // Front crystal headlight lens sitting flush proud (1.5-2.5cm) on the x=2.245 nose surface from grille to outer corner
    const headlampWrap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.25), headlampShellMat);
    headlampWrap.position.set(2.254, 0.585, side * 0.485);
    headlampWrap.rotation.y = side * -0.14;
    headlampWrap.rotation.x = side * -0.05;
    root.add(headlampWrap);

    // Dual bright inner projector pods visible clearly on front face of headlight
    const headlampPodMain = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.062, 0.11), headlampPodMat);
    headlampPodMain.position.set(2.268, 0.583, side * 0.445);
    headlampPodMain.rotation.y = side * -0.14;
    root.add(headlampPodMain);

    const headlampPodOuter = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.054, 0.085), headlampPodMat);
    headlampPodOuter.position.set(2.25, 0.588, side * 0.56);
    headlampPodOuter.rotation.y = side * -0.14;
    root.add(headlampPodOuter);

    // Swept side-corner wing wrapping cleanly back onto the tapered front fender (no gap or protruding tab)
    const headlampSideWing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.078, 0.16), headlampShellMat);
    headlampSideWing.position.set(2.14, 0.602, side * 0.662);
    headlampSideWing.rotation.y = side * -0.82;
    root.add(headlampSideWing);

    // Amber turn-signal accent at swept outer corner
    const headlampAmber = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.048, 0.07), amberSignalMat);
    headlampAmber.position.set(2.075, 0.608, side * 0.695);
    headlampAmber.rotation.y = side * -0.86;
    root.add(headlampAmber);

    // Triangular black fog-light pocket flush proud on lower outer bumper + chrome ring + bright round fog lamp
    const fogPocket = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.105, 0.21), glossBlackMat);
    fogPocket.position.set(2.256, 0.31, side * 0.53);
    fogPocket.rotation.y = side * -0.18;
    root.add(fogPocket);

    const fogRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.018, 16),
      chromeMat
    );
    fogRing.rotation.z = Math.PI / 2;
    fogRing.rotation.y = side * -0.18;
    fogRing.position.set(2.268, 0.31, side * 0.555);
    root.add(fogRing);

    const fogLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.024, 14),
      headlampPodMat
    );
    fogLens.rotation.z = Math.PI / 2;
    fogLens.rotation.y = side * -0.18;
    fogLens.position.set(2.273, 0.31, side * 0.557);
    root.add(fogLens);
  }

  // 5. Rear Fascia (Wrap-around tail lamps, chrome trunk garnish bar, rear plate, lower diffuser)
  const rearChromeGarnish = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.045, 0.78), chromeMat);
  rearChromeGarnish.position.set(-2.222, 0.79, 0);
  root.add(rearChromeGarnish);

  const rearBadge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.075), chromeMat);
  rearBadge.position.set(-2.238, 0.845, 0);
  root.add(rearBadge);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.105, 0.34), rearPlateMat);
  rearPlate.position.set(-2.235, 0.68, 0);
  root.add(rearPlate);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.105, 1.08), trimBlackMat);
  rearDiffuser.position.set(-2.195, 0.275, 0);
  root.add(rearDiffuser);

  for (const side of [-1, 1]) {
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.18), tailRedMat);
    tailLamp.position.set(-2.06, 0.78, side * 0.61);
    tailLamp.rotation.y = side * 0.48;
    root.add(tailLamp);

    const reverseStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.12), headlampPodMat);
    reverseStrip.position.set(-2.14, 0.755, side * 0.555);
    reverseStrip.rotation.y = side * 0.42;
    root.add(reverseStrip);

    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.14), tailRedMat);
    reflector.position.set(-2.13, 0.34, side * 0.59);
    reflector.rotation.y = side * 0.42;
    root.add(reflector);
  }

  // 6. 4 Wheels + Two-Tone Machined Silver & Gloss Black 5-Twin-Spoke Honda Alloy Rims
  const wheelPositions: Array<[number, number, number]> = [
    [frontAxleX, wheelR, trackHalfZ],
    [frontAxleX, wheelR, -trackHalfZ],
    [rearAxleX, wheelR, trackHalfZ],
    [rearAxleX, wheelR, -trackHalfZ],
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const outSign = wz >= 0 ? 1 : -1;

    // Tire carcass
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR, wheelR, tireW, 28),
      tireMat
    );
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    // Gloss black inner rim barrel & spoke background pockets (high contrast like photo!)
    const pocket = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR * 0.68, wheelR * 0.68, tireW + 0.012, 24),
      glossBlackMat
    );
    pocket.rotation.x = Math.PI / 2;
    wg.add(pocket);

    // Outer machined aluminum rim lip ring
    const rimLip = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR * 0.675, wheelR * 0.675, 0.014, 24),
      alloyMat
    );
    rimLip.rotation.x = Math.PI / 2;
    rimLip.position.z = outSign * (tireW / 2 + 0.004);
    wg.add(rimLip);

    // Re-cover inner circle slightly so silver lip stays a crisp thin outer ring around black pockets
    const innerBlackDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR * 0.625, wheelR * 0.625, 0.016, 22),
      glossBlackMat
    );
    innerBlackDisc.rotation.x = Math.PI / 2;
    innerBlackDisc.position.z = outSign * (tireW / 2 + 0.005);
    wg.add(innerBlackDisc);

    // 5 machined twin/turbine Y-spokes matching the 2015 Honda Grace EX wheel in the photo
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spokeMain = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, wheelR * 0.61, 0.018),
        alloyMat
      );
      spokeMain.rotation.z = ang + 0.12;
      spokeMain.position.set(
        Math.cos(ang + Math.PI / 2) * (wheelR * 0.31),
        Math.sin(ang + Math.PI / 2) * (wheelR * 0.31),
        outSign * (tireW / 2 + 0.008)
      );
      wg.add(spokeMain);

      const spokeTwin = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, wheelR * 0.52, 0.018),
        alloyMat
      );
      spokeTwin.rotation.z = ang - 0.18;
      spokeTwin.position.set(
        Math.cos(ang + Math.PI / 2 - 0.14) * (wheelR * 0.34),
        Math.sin(ang + Math.PI / 2 - 0.14) * (wheelR * 0.34),
        outSign * (tireW / 2 + 0.008)
      );
      wg.add(spokeTwin);
    }

    // Center machined hub cap with dark Honda emblem accent
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.024, 16),
      alloyMat
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.z = outSign * (tireW / 2 + 0.009);
    wg.add(hub);

    const hubLogo = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.026, 0.028),
      glossBlackMat
    );
    hubLogo.position.z = outSign * (tireW / 2 + 0.009);
    wg.add(hubLogo);

    root.add(wg);
  });

  parent.add(root);
}
