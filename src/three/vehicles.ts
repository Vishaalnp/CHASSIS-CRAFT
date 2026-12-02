import * as THREE from 'three';
import type { BudgetVehicleKey } from '../../shared/budgetEngine';
import type { VehicleMaterialSet } from './materials';
import type { LiveryPlacement } from './liveryCanvas';

export type StudioVehicleId =
  | 'sleeper-coach'
  | 'school-bus'
  | 'closed-container'
  | 'mining-tipper'
  | 'refrigerated';

export interface StudioVehicleSpec {
  id: StudioVehicleId;
  shortLabel: string;
  name: string;
  category: 'Bus' | 'Lorry';
  chassisExample: string;
  wheelbaseMm: string;
  overallLengthMm: string;
  overallHeightMm: string;
  gvwTonnes: string;
  steelSpec: string;
  compliance: string;
  actionLabel: string;
  estimateINR: number;
  budgetKey: BudgetVehicleKey;
  defaultSwatchId?: string;
}

export const STUDIO_VEHICLE_SPECS: Record<StudioVehicleId, StudioVehicleSpec> = {
  'sleeper-coach': {
    id: 'sleeper-coach',
    shortLabel: 'Sleeper Coach',
    name: '36-Berth AC Sleeper Coach',
    category: 'Bus',
    chassisExample: 'Ashok Leyland 12M / BharatBenz 1624',
    wheelbaseMm: '6,200 mm',
    overallLengthMm: '12,000 mm',
    overallHeightMm: '3,980 mm',
    gvwTonnes: '16.2 – 18.5 T',
    steelSpec: 'Tata YST-240 CRCA · 16 SWG GI',
    compliance: 'AIS-052 · AIS-153 · FDSS',
    actionLabel: 'Open Coach Door',
    estimateINR: 2350000,
    budgetKey: 'sleeper-coach',
    defaultSwatchId: 'chassis-navy',
  },
  'school-bus': {
    id: 'school-bus',
    shortLabel: 'School Bus',
    name: '52-Seat AIS-063 School Bus',
    category: 'Bus',
    chassisExample: 'Eicher Skyline Pro / Tata LP 912',
    wheelbaseMm: '5,200 mm',
    overallLengthMm: '9,850 mm',
    overallHeightMm: '3,240 mm',
    gvwTonnes: '11.9 T',
    steelSpec: '16 SWG GI Sheet · Window Safety Grilles',
    compliance: 'AIS-063 · 40km/h Governor · CCTV',
    actionLabel: 'Open Bus Door',
    estimateINR: 1090000,
    budgetKey: 'school-bus',
    defaultSwatchId: 'school-gold',
  },
  'closed-container': {
    id: 'closed-container',
    shortLabel: '32-Ft Container',
    name: '32-Ft Closed Container Lorry',
    category: 'Lorry',
    chassisExample: 'Tata Prima 2825 / Eicher Pro 6028',
    wheelbaseMm: '5,900 mm',
    overallLengthMm: '11,800 mm',
    overallHeightMm: '3,620 mm',
    gvwTonnes: '28.0 T',
    steelSpec: 'JSW Corten 14 SWG Corrugated',
    compliance: 'CMVR RUPD · SUPD · Form 22A',
    actionLabel: 'Open Cargo Doors',
    estimateINR: 785000,
    budgetKey: 'closed-container',
    defaultSwatchId: 'chassis-navy',
  },
  'mining-tipper': {
    id: 'mining-tipper',
    shortLabel: 'Mining Tipper',
    name: '22 Cu.M Hardox Mining Tipper',
    category: 'Lorry',
    chassisExample: 'BharatBenz 3528CM / Ashok Leyland 3525',
    wheelbaseMm: '5,250 mm',
    overallLengthMm: '9,600 mm',
    overallHeightMm: '3,450 mm',
    gvwTonnes: '35.0 T',
    steelSpec: 'Hardox 450 8mm Floor / 6mm Wall',
    compliance: 'FOPS Cab Guard · RUPD · Tip Lock',
    actionLabel: 'Lift Tipper Bed',
    estimateINR: 940000,
    budgetKey: 'tipper-dumper',
    defaultSwatchId: 'forge-orange',
  },
  refrigerated: {
    id: 'refrigerated',
    shortLabel: 'Cold-Chain Reefer',
    name: '24-Ft Refrigerated Reefer Van',
    category: 'Lorry',
    chassisExample: 'BharatBenz 1923C / Ashok Leyland Boss',
    wheelbaseMm: '5,100 mm',
    overallLengthMm: '9,400 mm',
    overallHeightMm: '3,580 mm',
    gvwTonnes: '18.5 T',
    steelSpec: 'PUF 100mm Sandwich FRP + SS-304 Floor',
    compliance: 'ATP Cold-Chain · Carrier Reefer · RUPD',
    actionLabel: 'Open Reefer Doors',
    estimateINR: 1120000,
    budgetKey: 'refrigerated',
    defaultSwatchId: 'ivory',
  },
};

export interface LiveryPanelSet {
  fullSide: THREE.Mesh[];
  lowerSkirt: THREE.Mesh[];
  rear: THREE.Mesh[];
  applyVisibility: (hasLivery: boolean, placement: LiveryPlacement) => void;
}

export interface ArticulationRefs {
  doorPivots: Array<{ obj: THREE.Object3D; axis: 'y' | 'x'; openAngle: number }>;
  tipperPivot?: THREE.Object3D;
  hydraulicRam?: THREE.Object3D;
  dimensionGroup?: THREE.Group;
  liveryPanels?: LiveryPanelSet;
}

function attachLiveryPanels(
  parent: THREE.Object3D,
  materials: VehicleMaterialSet,
  spec: {
    fullSide: { x: number; y: number; z: number; length: number; height: number };
    lowerSkirt: { x: number; y: number; z: number; length: number; height: number };
    rear?: { z: number; y: number; width: number; height: number };
  }
): LiveryPanelSet {
  const fullLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.fullSide.length, spec.fullSide.height),
    materials.liveryLeft
  );
  fullLeft.position.set(-spec.fullSide.x, spec.fullSide.y, spec.fullSide.z);
  fullLeft.rotation.y = -Math.PI / 2;
  fullLeft.renderOrder = 3;
  fullLeft.visible = false;

  const fullRight = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.fullSide.length, spec.fullSide.height),
    materials.liveryRight
  );
  fullRight.position.set(spec.fullSide.x, spec.fullSide.y, spec.fullSide.z);
  fullRight.rotation.y = Math.PI / 2;
  fullRight.renderOrder = 3;
  fullRight.visible = false;

  const lowerLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.lowerSkirt.length, spec.lowerSkirt.height),
    materials.liveryLeft
  );
  lowerLeft.position.set(-spec.lowerSkirt.x, spec.lowerSkirt.y, spec.lowerSkirt.z);
  lowerLeft.rotation.y = -Math.PI / 2;
  lowerLeft.renderOrder = 4;
  lowerLeft.visible = false;

  const lowerRight = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.lowerSkirt.length, spec.lowerSkirt.height),
    materials.liveryRight
  );
  lowerRight.position.set(spec.lowerSkirt.x, spec.lowerSkirt.y, spec.lowerSkirt.z);
  lowerRight.rotation.y = Math.PI / 2;
  lowerRight.renderOrder = 4;
  lowerRight.visible = false;

  const rearMeshes: THREE.Mesh[] = [];
  if (spec.rear) {
    const rearMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.rear.width, spec.rear.height),
      materials.liveryRear
    );
    rearMesh.position.set(0, spec.rear.y, spec.rear.z);
    rearMesh.rotation.y = Math.PI;
    rearMesh.renderOrder = 4;
    rearMesh.visible = false;
    parent.add(rearMesh);
    rearMeshes.push(rearMesh);
  }

  [fullLeft, fullRight, lowerLeft, lowerRight, ...rearMeshes].forEach((m) => {
    m.userData.isLiveryPanel = true;
    m.castShadow = false;
    m.receiveShadow = true;
  });

  parent.add(fullLeft, fullRight, lowerLeft, lowerRight);

  const fullSide = [fullLeft, fullRight];
  const lowerSkirt = [lowerLeft, lowerRight];

  return {
    fullSide,
    lowerSkirt,
    rear: rearMeshes,
    applyVisibility: (hasLivery: boolean, placement: LiveryPlacement) => {
      const showFull = hasLivery && (placement === 'full-side' || placement === 'full-wrap');
      const showLower = hasLivery && placement === 'lower-skirt';
      const showRear = hasLivery && placement === 'full-wrap';
      fullSide.forEach((m) => (m.visible = showFull));
      lowerSkirt.forEach((m) => (m.visible = showLower));
      rearMeshes.forEach((m) => (m.visible = showRear));
    },
  };
}

function tagPart(
  obj: THREE.Object3D,
  partLabel: string,
  partSpec: string,
  explodeY = 0
): void {
  obj.userData.partLabel = partLabel;
  obj.userData.partSpec = partSpec;
  obj.userData.explodeY = explodeY;
  obj.userData.baseY = obj.position.y;
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = !child.userData.isLiveryPanel;
      child.receiveShadow = true;
      child.userData.partLabel = partLabel;
      child.userData.partSpec = partSpec;
    }
  });
}

function createWheel(radius: number, width: number, materials: VehicleMaterialSet): THREE.Group {
  const wheel = new THREE.Group();
  const rInner = radius * 0.56;
  const halfW = width * 0.5;
  const pts = [
    new THREE.Vector2(rInner, -halfW * 0.85),
    new THREE.Vector2(radius * 0.92, -halfW),
    new THREE.Vector2(radius, -halfW * 0.72),
    new THREE.Vector2(radius, halfW * 0.72),
    new THREE.Vector2(radius * 0.92, halfW),
    new THREE.Vector2(rInner, halfW * 0.85),
    new THREE.Vector2(rInner, -halfW * 0.85),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 28);
  tireGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(tireGeo, materials.tireRubber));

  const rimGeo = new THREE.CylinderGeometry(rInner * 1.02, rInner * 1.02, width * 0.74, 24);
  rimGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(rimGeo, materials.brushedAlloy));

  const hubGeo = new THREE.CylinderGeometry(rInner * 0.34, rInner * 0.38, width * 0.86, 16);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, materials.chassisSteel));

  return wheel;
}

function addContactShadow(
  group: THREE.Group,
  width: number,
  length: number,
  shadowMap: THREE.Texture
): void {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    name: '__disposable_shadow__',
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.006;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  group.add(mesh);
}

function addDimensionGuides(
  group: THREE.Group,
  halfLength: number,
  frontAxleZ: number,
  rearAxleZ: number
): THREE.Group {
  const dimGroup = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0xf28c28 });

  // Overall length guide line alongside vehicle (x = 1.85)
  const lenPts = [
    new THREE.Vector3(1.85, 0.02, -halfLength),
    new THREE.Vector3(1.85, 0.02, halfLength),
    new THREE.Vector3(1.45, 0.02, halfLength),
    new THREE.Vector3(2.05, 0.02, halfLength),
    new THREE.Vector3(1.45, 0.02, -halfLength),
    new THREE.Vector3(2.05, 0.02, -halfLength),
  ];
  const lenGeo = new THREE.BufferGeometry().setFromPoints(lenPts);
  dimGroup.add(new THREE.LineSegments(lenGeo, mat));

  // Wheelbase guide line on opposite side (x = -1.75)
  const wbPts = [
    new THREE.Vector3(-1.75, 0.02, rearAxleZ),
    new THREE.Vector3(-1.75, 0.02, frontAxleZ),
    new THREE.Vector3(-1.4, 0.02, frontAxleZ),
    new THREE.Vector3(-1.95, 0.02, frontAxleZ),
    new THREE.Vector3(-1.4, 0.02, rearAxleZ),
    new THREE.Vector3(-1.95, 0.02, rearAxleZ),
  ];
  const wbGeo = new THREE.BufferGeometry().setFromPoints(wbPts);
  dimGroup.add(new THREE.LineSegments(wbGeo, mat));

  dimGroup.visible = false;
  group.add(dimGroup);
  return dimGroup;
}

function buildSleeperCoach(
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture,
  art: ArticulationRefs
): THREE.Group {
  const root = new THREE.Group();
  const wheelRadius = 0.48;
  const railY = wheelRadius + 0.1;

  const chassisGroup = new THREE.Group();
  const railGeo = new THREE.BoxGeometry(0.12, 0.22, 10.6);
  [-0.62, 0.62].forEach((x) => {
    const rail = new THREE.Mesh(railGeo, materials.chassisSteel);
    rail.position.set(x, railY, 0);
    chassisGroup.add(rail);
  });
  for (let z = -4.6; z <= 4.6; z += 1.5) {
    const xm = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.12), materials.chassisSteel);
    xm.position.set(0, railY, z);
    chassisGroup.add(xm);
  }
  const axleGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.25, 14);
  axleGeo.rotateZ(Math.PI / 2);
  [-2.6, 3.0].forEach((z) => {
    const axle = new THREE.Mesh(axleGeo, materials.chassisSteel);
    axle.position.set(0, wheelRadius, z);
    chassisGroup.add(axle);
  });
  tagPart(
    chassisGroup,
    'BS-VI Ladder Chassis Frame',
    'Heavy C-channel side members (6,200 mm wheelbase) with tubular crossmembers',
    0
  );
  root.add(chassisGroup);

  const wheelsGroup = new THREE.Group();
  const wheelCoords: Array<[number, number, number]> = [
    [-1.12, wheelRadius, 3.0],
    [1.12, wheelRadius, 3.0],
    [-1.08, wheelRadius, -2.6],
    [1.08, wheelRadius, -2.6],
  ];
  wheelCoords.forEach(([x, y, z], idx) => {
    const w = createWheel(wheelRadius, idx >= 2 ? 0.42 : 0.28, materials);
    w.position.set(x, y, z);
    wheelsGroup.add(w);
  });
  tagPart(wheelsGroup, '295/80 R22.5 Radial Tyres', 'Tubeless highway coach radials with alloy hubs', 0);
  root.add(wheelsGroup);

  const shellGroup = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-5.45, 0.72);
  shape.lineTo(5.35, 0.72);
  shape.lineTo(5.52, 1.48);
  shape.lineTo(5.28, 3.38);
  shape.lineTo(4.78, 3.68);
  shape.lineTo(-5.18, 3.68);
  shape.lineTo(-5.45, 3.45);
  shape.lineTo(-5.45, 0.72);

  const shellGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.38,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
    steps: 1,
  });
  shellGeo.rotateY(-Math.PI / 2);
  shellGeo.translate(1.19, 0, 0);
  shellGroup.add(new THREE.Mesh(shellGeo, materials.paint));

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.14, 10.65), materials.accentPaint);
  stripe.position.set(0, 1.72, -0.04);
  shellGroup.add(stripe);

  const bay = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.72, 4.1), materials.corrugatedSteel);
  bay.position.set(0, 1.15, 0.25);
  shellGroup.add(bay);

  // Articulated Pneumatic Passenger Door (Front Left / Curbside)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.26, 1.78, 4.42);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.85), materials.accentPaint);
  doorMesh.position.set(0, 0, -0.42);
  doorPivot.add(doorMesh);
  shellGroup.add(doorPivot);
  art.doorPivots.push({ obj: doorPivot, axis: 'y', openAngle: -1.15 });

  // Custom PNG Livery Overlay Panels (Flush over painted metal shell; fullSide sits cleanly behind glass)
  art.liveryPanels = attachLiveryPanels(shellGroup, materials, {
    fullSide: { x: 1.272, y: 2.2, z: -0.04, length: 10.25, height: 2.74 },
    lowerSkirt: { x: 1.29, y: 1.32, z: -0.04, length: 10.25, height: 1.12 },
    rear: { z: -5.545, y: 2.24, width: 2.26, height: 2.45 },
  });

  tagPart(
    shellGroup,
    'AIS-052 Monocoque Body Shell',
    'Tata YST-240 CRCA tubular cage clad in 16 SWG GI & FRP nose fascia',
    1.25
  );
  root.add(shellGroup);

  const glassGroup = new THREE.Group();
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.48, 8.95), materials.glass);
  sideGlass.position.set(0, 2.66, -0.35);
  const frontWind = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.62, 0.12), materials.glass);
  frontWind.position.set(0, 2.52, 5.42);
  frontWind.rotation.x = -0.14;
  glassGroup.add(sideGlass, frontWind);
  tagPart(
    glassGroup,
    'Tinted Toughened Coach Glazing',
    'AIS-approved double-deck sleeper windows with emergency push-out exits',
    1.25
  );
  root.add(glassGroup);

  const hvacGroup = new THREE.Group();
  const pod = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 3.85), materials.accentPaint);
  pod.position.set(0, 3.92, -0.4);
  const intake = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 3.4), materials.chassisSteel);
  intake.position.set(0, 4.12, -0.4);
  hvacGroup.add(pod, intake);

  const railCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 3.8, 3.8),
    new THREE.Vector3(-0.98, 3.98, 2.0),
    new THREE.Vector3(-0.98, 3.98, -3.5),
    new THREE.Vector3(-0.98, 3.8, -4.8),
  ]);
  const railL = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.035, 8, false), materials.brushedAlloy);
  const railR = railL.clone();
  railR.position.x = 1.96;
  hvacGroup.add(railL, railR);
  tagPart(
    hvacGroup,
    'Roof HVAC Pod (34 kW) & Service Rails',
    'High-ambient Tamil Nadu highway compressor unit with alloy safety rails',
    2.15
  );
  root.add(hvacGroup);

  const trimGroup = new THREE.Group();
  const hlGeo = new THREE.BoxGeometry(0.42, 0.16, 0.12);
  [-0.86, 0.86].forEach((x) => {
    const hl = new THREE.Mesh(hlGeo, materials.headlight);
    hl.position.set(x, 1.05, 5.56);
    const tl = new THREE.Mesh(hlGeo, materials.tailLamp);
    tl.position.set(x, 1.25, -5.52);
    trimGroup.add(hl, tl);
  });
  const rupdCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 0.54, -5.56),
    new THREE.Vector3(0, 0.54, -5.6),
    new THREE.Vector3(1.12, 0.54, -5.56),
  ]);
  trimGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rupdCurve, 12, 0.055, 8, false), materials.safetyAmber)
  );
  tagPart(trimGroup, 'LED Optics & CMVR RUPD', 'AIS-008 headlamps & rear underrun bar', 0.4);
  root.add(trimGroup);

  addContactShadow(root, 4.2, 12.6, shadowMap);
  art.dimensionGroup = addDimensionGuides(root, 5.52, 3.0, -2.6);
  return root;
}

function buildSchoolBus(
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture,
  art: ArticulationRefs
): THREE.Group {
  const root = new THREE.Group();
  const wheelRadius = 0.43;
  const railY = wheelRadius + 0.1;

  const chassisGroup = new THREE.Group();
  [-0.54, 0.54].forEach((x) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 9.2), materials.chassisSteel);
    rail.position.set(x, railY, 0);
    chassisGroup.add(rail);
  });
  const axleGeo = new THREE.CylinderGeometry(0.075, 0.075, 2.08, 14);
  axleGeo.rotateZ(Math.PI / 2);
  [-2.35, 2.55].forEach((z) => {
    const axle = new THREE.Mesh(axleGeo, materials.chassisSteel);
    axle.position.set(0, wheelRadius, z);
    chassisGroup.add(axle);
  });
  tagPart(
    chassisGroup,
    'AIS-063 Institutional Chassis',
    '5,200 mm wheelbase frame with 40 km/h speed governor & anti-skid step well',
    0
  );
  root.add(chassisGroup);

  const wheelsGroup = new THREE.Group();
  const wheelCoords: Array<[number, number, number]> = [
    [-1.02, wheelRadius, 2.55],
    [1.02, wheelRadius, 2.55],
    [-1.0, wheelRadius, -2.35],
    [1.0, wheelRadius, -2.35],
  ];
  wheelCoords.forEach(([x, y, z], i) => {
    const w = createWheel(wheelRadius, i >= 2 ? 0.36 : 0.25, materials);
    w.position.set(x, y, z);
    wheelsGroup.add(w);
  });
  tagPart(wheelsGroup, '9.00 R20 School Fleet Tyres', 'Heavy-duty radial tyres for campus & rural roads', 0);
  root.add(wheelsGroup);

  const shellGroup = new THREE.Group();
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-4.65, 0.65);
  bodyShape.lineTo(4.55, 0.65);
  bodyShape.lineTo(4.72, 1.38);
  bodyShape.lineTo(4.48, 2.95);
  bodyShape.lineTo(4.1, 3.18);
  bodyShape.lineTo(-4.45, 3.18);
  bodyShape.lineTo(-4.65, 2.95);
  bodyShape.lineTo(-4.65, 0.65);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 2.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(1.09, 0, 0);
  shellGroup.add(new THREE.Mesh(bodyGeo, materials.paint));

  // Reflective belt stripe + School Bus Signboard
  const belt = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 9.28), materials.accentPaint);
  belt.position.set(0, 1.56, -0.02);
  shellGroup.add(belt);

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.12), materials.chassisSteel);
  signBoard.position.set(0, 3.04, 4.46);
  shellGroup.add(signBoard);

  // Articulated Door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.14, 1.62, 3.72);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.72, 0.78), materials.accentPaint);
  doorMesh.position.set(0, 0, -0.39);
  doorPivot.add(doorMesh);
  shellGroup.add(doorPivot);
  art.doorPivots.push({ obj: doorPivot, axis: 'y', openAngle: -1.15 });

  art.liveryPanels = attachLiveryPanels(shellGroup, materials, {
    fullSide: { x: 1.158, y: 1.92, z: -0.04, length: 8.85, height: 2.36 },
    lowerSkirt: { x: 1.182, y: 1.18, z: -0.04, length: 8.85, height: 0.96 },
    rear: { z: -4.725, y: 1.92, width: 2.08, height: 2.2 },
  });

  tagPart(
    shellGroup,
    'AIS-063 Steel School Body Shell',
    '16 SWG GI insulated panels with rollover cage & high-visibility belt',
    1.2
  );
  root.add(shellGroup);

  const glassGroup = new THREE.Group();
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.96, 7.6), materials.glass);
  sideGlass.position.set(0, 2.28, -0.35);
  glassGroup.add(sideGlass);

  // Horizontal Safety Guard Rails across student windows
  [-0.18, 0.12].forEach((dy) => {
    [-1.18, 1.18].forEach((x) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 7.6), materials.brushedAlloy);
      bar.position.set(x, 2.25 + dy, -0.35);
      glassGroup.add(bar);
    });
  });

  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.24, 0.1), materials.glass);
  wind.position.set(0, 2.22, 4.62);
  wind.rotation.x = -0.14;
  glassGroup.add(wind);

  tagPart(
    glassGroup,
    'AIS-063 Guard-Railed Windows',
    'Dual exterior window guard rails, tinted glass & emergency push-out exits',
    1.2
  );
  root.add(glassGroup);

  const roofGroup = new THREE.Group();
  [-1.6, 1.4].forEach((z) => {
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.95), materials.accentPaint);
    hatch.position.set(0, 3.25, z);
    roofGroup.add(hatch);
  });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.2), materials.safetyAmber);
  beacon.position.set(0, 3.28, 3.85);
  roofGroup.add(beacon);
  tagPart(roofGroup, 'Roof Escape Hatches & Beacon', 'Dual emergency escape hatches + amber school warning bar', 1.9);
  root.add(roofGroup);

  const trimGroup = new THREE.Group();
  [-0.78, 0.78].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.1), materials.headlight);
    hl.position.set(x, 0.96, 4.74);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.1), materials.tailLamp);
    tl.position.set(x, 1.12, -4.68);
    trimGroup.add(hl, tl);
  });
  tagPart(trimGroup, 'School Bus Lamps & Camera', 'LED lamps with reverse audible warning buzzer', 0.35);
  root.add(trimGroup);

  addContactShadow(root, 3.9, 10.8, shadowMap);
  art.dimensionGroup = addDimensionGuides(root, 4.72, 2.55, -2.35);
  return root;
}

function buildClosedContainer(
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture,
  art: ArticulationRefs
): THREE.Group {
  const root = new THREE.Group();
  const wheelRadius = 0.46;
  const railY = wheelRadius + 0.12;

  const chassisGroup = new THREE.Group();
  [-0.56, 0.56].forEach((x) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 11.1), materials.chassisSteel);
    rail.position.set(x, railY, -0.2);
    chassisGroup.add(rail);
  });
  const tankGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.3, 18);
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, materials.brushedAlloy);
  tank.position.set(-0.92, railY + 0.02, 1.4);
  chassisGroup.add(tank);

  [-1.08, 1.08].forEach((x) => {
    const supdCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.48, 2.2),
      new THREE.Vector3(x, 0.48, -1.6),
    ]);
    chassisGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(supdCurve, 10, 0.04, 8, false), materials.safetyAmber)
    );
  });
  tagPart(
    chassisGroup,
    '28T Twin-Axle Frame & CMVR SUPD',
    'High-tensile ladder frame with 360L alloy diesel tank & lateral underrun bars',
    0
  );
  root.add(chassisGroup);

  const wheelsGroup = new THREE.Group();
  const wheelCoords: Array<[number, number, number]> = [
    [-1.08, wheelRadius, 3.95],
    [1.08, wheelRadius, 3.95],
    [-1.06, wheelRadius, -2.05],
    [1.06, wheelRadius, -2.05],
    [-1.06, wheelRadius, -3.4],
    [1.06, wheelRadius, -3.4],
  ];
  wheelCoords.forEach(([x, y, z], i) => {
    const w = createWheel(wheelRadius, i >= 2 ? 0.4 : 0.28, materials);
    w.position.set(x, y, z);
    wheelsGroup.add(w);
  });
  tagPart(wheelsGroup, '6x4 Heavy Haulage Wheelset', 'Tandem drive & pusher axle tyres (28.0 T GVW)', 0);
  root.add(wheelsGroup);

  const cabGroup = new THREE.Group();
  const cabShape = new THREE.Shape();
  cabShape.moveTo(2.75, 0.85);
  cabShape.lineTo(5.15, 0.85);
  cabShape.lineTo(5.26, 1.65);
  cabShape.lineTo(4.92, 3.05);
  cabShape.lineTo(4.45, 3.22);
  cabShape.lineTo(2.75, 3.22);
  cabShape.lineTo(2.75, 0.85);

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 2.28,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  cabGeo.rotateY(-Math.PI / 2);
  cabGeo.translate(1.14, 0, 0);
  cabGroup.add(new THREE.Mesh(cabGeo, materials.paint));

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 0.1), materials.chassisSteel);
  grille.position.set(0, 1.48, 5.26);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.96, 0.1), materials.glass);
  windshield.position.set(0, 2.48, 5.06);
  windshield.rotation.x = -0.22;
  cabGroup.add(grille, windshield);

  [-0.86, 0.86].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.12), materials.headlight);
    hl.position.set(x, 1.12, 5.28);
    cabGroup.add(hl);
  });
  tagPart(cabGroup, 'Aerodynamic BS-VI Tilt Cabin', 'Factory-cowl cabin with wind deflector', 0.75);
  root.add(cabGroup);

  const boxGroup = new THREE.Group();
  const container = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.55, 8.1), materials.corrugatedSteel);
  container.position.set(0, 2.15, -1.62);
  boxGroup.add(container);

  const frameBelt = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.16, 8.14), materials.accentPaint);
  frameBelt.position.set(0, 3.36, -1.62);
  boxGroup.add(frameBelt);

  // Twin Articulated Rear Swing Doors
  const doorLeftPivot = new THREE.Group();
  doorLeftPivot.position.set(-1.2, 2.15, -5.7);
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.42, 0.08), materials.paint);
  doorLeft.position.set(0.59, 0, 0);
  const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 10), materials.brushedAlloy);
  rodL.position.set(0.95, 0, -0.05);
  doorLeftPivot.add(doorLeft, rodL);

  const doorRightPivot = new THREE.Group();
  doorRightPivot.position.set(1.2, 2.15, -5.7);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.42, 0.08), materials.paint);
  doorRight.position.set(-0.59, 0, 0);
  const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 10), materials.brushedAlloy);
  rodR.position.set(-0.95, 0, -0.05);
  doorRightPivot.add(doorRight, rodR);

  boxGroup.add(doorLeftPivot, doorRightPivot);
  art.doorPivots.push(
    { obj: doorLeftPivot, axis: 'y', openAngle: -1.85 },
    { obj: doorRightPivot, axis: 'y', openAngle: 1.85 }
  );

  art.liveryPanels = attachLiveryPanels(boxGroup, materials, {
    fullSide: { x: 1.245, y: 2.15, z: -1.62, length: 7.9, height: 2.38 },
    lowerSkirt: { x: 1.25, y: 1.65, z: -1.62, length: 7.9, height: 1.2 },
    rear: { z: -5.755, y: 2.15, width: 2.24, height: 2.28 },
  });

  tagPart(
    boxGroup,
    '32-Ft JSW Corten Cargo Container',
    '14 SWG weatherproof corrugated panels, chequered floor & swing cam doors',
    1.45
  );
  root.add(boxGroup);

  addContactShadow(root, 4.0, 12.4, shadowMap);
  art.dimensionGroup = addDimensionGuides(root, 5.7, 3.95, -2.7);
  return root;
}

function buildMiningTipper(
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture,
  art: ArticulationRefs
): THREE.Group {
  const root = new THREE.Group();
  const wheelRadius = 0.5;
  const railY = wheelRadius + 0.15;

  const chassisGroup = new THREE.Group();
  [-0.58, 0.58].forEach((x) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 9.2), materials.chassisSteel);
    rail.position.set(x, railY, -0.1);
    chassisGroup.add(rail);
  });
  const skidBumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.42, 0.32), materials.chassisSteel);
  skidBumper.position.set(0, 0.82, 4.48);
  chassisGroup.add(skidBumper);
  tagPart(chassisGroup, '35T Reinforced Double-Channel Frame', 'Flitch-reinforced quarry chassis', 0);
  root.add(chassisGroup);

  const wheelsGroup = new THREE.Group();
  const coords: Array<[number, number, number]> = [
    [-1.12, wheelRadius, 3.55],
    [1.12, wheelRadius, 3.55],
    [-1.12, wheelRadius, 1.8],
    [1.12, wheelRadius, 1.8],
    [-1.1, wheelRadius, -1.6],
    [1.1, wheelRadius, -1.6],
    [-1.1, wheelRadius, -3.15],
    [1.1, wheelRadius, -3.15],
  ];
  coords.forEach(([x, y, z], i) => {
    const w = createWheel(wheelRadius, i >= 4 ? 0.44 : 0.3, materials);
    w.position.set(x, y, z);
    wheelsGroup.add(w);
  });
  tagPart(wheelsGroup, '11.00-20 Mining Wheelset', '10x4 planetary hub reduction quarry axles', 0);
  root.add(wheelsGroup);

  const cabGroup = new THREE.Group();
  const cabBox = new THREE.Mesh(new THREE.BoxGeometry(2.28, 2.05, 2.15), materials.paint);
  cabBox.position.set(0, 2.02, 3.32);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.88, 0.1), materials.glass);
  wind.position.set(0, 2.38, 4.38);
  wind.rotation.x = -0.1;
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.22), materials.safetyAmber);
  beacon.position.set(0, 3.12, 3.45);
  cabGroup.add(cabBox, wind, beacon);

  [-0.84, 0.84].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.1), materials.headlight);
    hl.position.set(x, 0.84, 4.66);
    cabGroup.add(hl);
  });
  tagPart(cabGroup, 'Mining Duty Cabin + Amber Beacon', 'AC quarry cabin with heavy grille guard', 0.7);
  root.add(cabGroup);

  // Articulated Tipper Hopper pivoted at rear hinge (0, 1.05, -4.15)
  const hopperPivot = new THREE.Group();
  hopperPivot.position.set(0, 1.05, -4.15);

  const hopperShape = new THREE.Shape();
  hopperShape.moveTo(-0.3, 0);
  hopperShape.lineTo(5.85, 0);
  hopperShape.lineTo(5.85, 2.07);
  hopperShape.lineTo(6.6, 2.19);
  hopperShape.lineTo(6.6, 2.33);
  hopperShape.lineTo(5.6, 2.33);
  hopperShape.lineTo(0, 2.0);
  hopperShape.lineTo(-0.3, 0);

  const hopperGeo = new THREE.ExtrudeGeometry(hopperShape, {
    depth: 2.34,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hopperGeo.rotateY(-Math.PI / 2);
  hopperGeo.translate(1.17, 0, 0);
  hopperPivot.add(new THREE.Mesh(hopperGeo, materials.hardoxSteel));

  [0.95, 2.45, 3.95, 5.25].forEach((z) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.75, 0.18), materials.accentPaint);
    rib.position.set(0, 1.03, z);
    hopperPivot.add(rib);
  });

  // Hydraulic Telescopic Cylinder mounted near front of hopper
  const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 16), materials.brushedAlloy);
  ram.position.set(0, 0.65, 5.95);
  hopperPivot.add(ram);
  art.tipperPivot = hopperPivot;
  art.hydraulicRam = ram;

  art.liveryPanels = attachLiveryPanels(hopperPivot, materials, {
    fullSide: { x: 1.285, y: 1.05, z: 2.9, length: 5.5, height: 1.68 },
    lowerSkirt: { x: 1.29, y: 0.78, z: 2.9, length: 5.5, height: 1.0 },
    rear: { z: -0.36, y: 1.02, width: 2.18, height: 1.65 },
  });

  tagPart(
    hopperPivot,
    '22 Cu.M Hardox-450 U-Body & Hyva Ram',
    'Abrasion-resistant 8mm quarry deck, FOPS canopy & telescopic front hoist',
    1.55
  );
  root.add(hopperPivot);

  addContactShadow(root, 4.1, 10.6, shadowMap);
  art.dimensionGroup = addDimensionGuides(root, 4.66, 3.55, -2.35);
  return root;
}

function buildRefrigerated(
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture,
  art: ArticulationRefs
): THREE.Group {
  const root = new THREE.Group();
  const wheelRadius = 0.44;
  const railY = wheelRadius + 0.12;

  const chassisGroup = new THREE.Group();
  [-0.54, 0.54].forEach((x) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 9.3), materials.chassisSteel);
    rail.position.set(x, railY, -0.1);
    chassisGroup.add(rail);
  });
  tagPart(chassisGroup, '18.5T Cold-Chain Frame', 'Reinforced chassis with reefer sub-frame', 0);
  root.add(chassisGroup);

  const wheelsGroup = new THREE.Group();
  const wheelCoords: Array<[number, number, number]> = [
    [-1.04, wheelRadius, 3.1],
    [1.04, wheelRadius, 3.1],
    [-1.02, wheelRadius, -2.45],
    [1.02, wheelRadius, -2.45],
  ];
  wheelCoords.forEach(([x, y, z], i) => {
    const w = createWheel(wheelRadius, i >= 2 ? 0.38 : 0.26, materials);
    w.position.set(x, y, z);
    wheelsGroup.add(w);
  });
  tagPart(wheelsGroup, 'Highway Cold-Chain Wheelset', 'Tubeless radial tyres rated for 18.5 T GVW', 0);
  root.add(wheelsGroup);

  const cabGroup = new THREE.Group();
  const cabMesh = new THREE.Mesh(new THREE.BoxGeometry(2.24, 2.12, 2.15), materials.paint);
  cabMesh.position.set(0, 1.92, 3.5);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.94, 0.1), materials.glass);
  wind.position.set(0, 2.34, 4.55);
  wind.rotation.x = -0.14;
  cabGroup.add(cabMesh, wind);
  [-0.82, 0.82].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.1), materials.headlight);
    hl.position.set(x, 1.05, 4.58);
    cabGroup.add(hl);
  });
  tagPart(cabGroup, 'BS-VI Reefer Day Cab', 'Factory cowl cabin with temperature telemetry display', 0.75);
  root.add(cabGroup);

  const reeferGroup = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.48, 6.8), materials.paint);
  box.position.set(0, 2.14, -1.28);
  reeferGroup.add(box);

  // Nose-mounted Carrier/ThermoKing Condenser Unit
  const condenser = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 0.48), materials.accentPaint);
  condenser.position.set(0, 2.86, 2.32);
  const vent = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.56, 0.52), materials.chassisSteel);
  vent.position.set(0, 2.86, 2.34);
  reeferGroup.add(condenser, vent);

  // Articulated Insulated Rear Doors
  const doorLeftPivot = new THREE.Group();
  doorLeftPivot.position.set(-1.18, 2.14, -4.7);
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.38, 0.12), materials.brushedAlloy);
  doorLeft.position.set(0.58, 0, 0);
  doorLeftPivot.add(doorLeft);

  const doorRightPivot = new THREE.Group();
  doorRightPivot.position.set(1.18, 2.14, -4.7);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.38, 0.12), materials.brushedAlloy);
  doorRight.position.set(-0.58, 0, 0);
  doorRightPivot.add(doorRight);

  reeferGroup.add(doorLeftPivot, doorRightPivot);
  art.doorPivots.push(
    { obj: doorLeftPivot, axis: 'y', openAngle: -1.85 },
    { obj: doorRightPivot, axis: 'y', openAngle: 1.85 }
  );

  art.liveryPanels = attachLiveryPanels(reeferGroup, materials, {
    fullSide: { x: 1.228, y: 2.14, z: -1.28, length: 6.6, height: 2.34 },
    lowerSkirt: { x: 1.234, y: 1.68, z: -1.28, length: 6.6, height: 1.2 },
    rear: { z: -4.775, y: 2.14, width: 2.2, height: 2.24 },
  });

  tagPart(
    reeferGroup,
    '24-Ft PUF Insulated Reefer Box & Unit',
    '100mm PUF core FRP sandwich walls, SS-304 T-rail floor & nose chiller',
    1.45
  );
  root.add(reeferGroup);

  addContactShadow(root, 4.0, 10.8, shadowMap);
  art.dimensionGroup = addDimensionGuides(root, 4.7, 3.1, -2.45);
  return root;
}

export function buildVehicleGroup(
  id: StudioVehicleId,
  materials: VehicleMaterialSet,
  shadowMap: THREE.Texture
): { root: THREE.Group; articulation: ArticulationRefs } {
  const articulation: ArticulationRefs = { doorPivots: [] };
  let root: THREE.Group;

  switch (id) {
    case 'school-bus':
      root = buildSchoolBus(materials, shadowMap, articulation);
      break;
    case 'closed-container':
      root = buildClosedContainer(materials, shadowMap, articulation);
      break;
    case 'mining-tipper':
      root = buildMiningTipper(materials, shadowMap, articulation);
      break;
    case 'refrigerated':
      root = buildRefrigerated(materials, shadowMap, articulation);
      break;
    case 'sleeper-coach':
    default:
      root = buildSleeperCoach(materials, shadowMap, articulation);
      break;
  }

  return { root, articulation };
}
