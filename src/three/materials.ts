import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { LiveryTextureBundle } from './liveryCanvas';

export interface LiverySwatch {
  id: string;
  label: string;
  primaryHex: string;
  accentHex: string;
}

export const LIVERY_SWATCHES: LiverySwatch[] = [
  { id: 'chassis-navy', label: 'Chassis Navy', primaryHex: '#142B45', accentHex: '#F28C28' },
  { id: 'forge-orange', label: 'Forge Amber', primaryHex: '#F28C28', accentHex: '#142B45' },
  { id: 'steel-slate', label: 'Titanium Slate', primaryHex: '#64748B', accentHex: '#F28C28' },
  { id: 'school-gold', label: 'AIS-063 Gold', primaryHex: '#EAB308', accentHex: '#142B45' },
  { id: 'ivory', label: 'Fleet Ivory', primaryHex: '#F5F7FA', accentHex: '#142B45' },
  { id: 'emerald', label: 'Emerald Transit', primaryHex: '#0F5C47', accentHex: '#F28C28' },
];

export interface VehicleMaterialSet {
  paint: THREE.MeshPhysicalMaterial;
  accentPaint: THREE.MeshPhysicalMaterial;
  chassisSteel: THREE.MeshStandardMaterial;
  brushedAlloy: THREE.MeshStandardMaterial;
  corrugatedSteel: THREE.MeshStandardMaterial;
  hardoxSteel: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  tailLamp: THREE.MeshStandardMaterial;
  safetyAmber: THREE.MeshStandardMaterial;
  liveryLeft: THREE.MeshPhysicalMaterial;
  liveryRight: THREE.MeshPhysicalMaterial;
  liveryRear: THREE.MeshPhysicalMaterial;
  setLivery: (swatch: LiverySwatch) => void;
  setCustomLiveryTextures: (bundle: LiveryTextureBundle | null) => void;
  setXrayMode: (enabled: boolean) => void;
  setLightsOn: (enabled: boolean) => void;
  dispose: () => void;
}

export function createVehicleMaterialSet(
  initialSwatch: LiverySwatch,
  textures: ProceduralTextureSet
): VehicleMaterialSet {
  const paint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSwatch.primaryHex),
    metalness: 0.42,
    roughness: 0.34,
    clearcoat: 0.92,
    clearcoatRoughness: 0.11,
  });

  const accentPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSwatch.accentHex),
    metalness: 0.36,
    roughness: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const chassisSteel = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.68,
  });

  const brushedAlloy = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.22,
  });

  const corrugatedSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSwatch.primaryHex).lerp(new THREE.Color('#475569'), 0.25),
    metalness: 0.64,
    roughness: 0.56,
    bumpMap: textures.corrugatedBumpMap,
    bumpScale: 0.032,
  });

  const hardoxSteel = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.74,
    roughness: 0.52,
    bumpMap: textures.corrugatedBumpMap,
    bumpScale: 0.018,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f30,
    metalness: 0.08,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.76,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.04,
    roughness: 0.88,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.1,
  });

  const tailLamp = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
    roughness: 0.22,
    metalness: 0.1,
  });

  const safetyAmber = new THREE.MeshStandardMaterial({
    color: 0xf28c28,
    metalness: 0.42,
    roughness: 0.36,
  });

  const makeLiveryMaterial = () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      alphaTest: 0.01,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      metalness: 0.16,
      roughness: 0.3,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

  const liveryLeft = makeLiveryMaterial();
  const liveryRight = makeLiveryMaterial();
  const liveryRear = makeLiveryMaterial();

  let activeBundle: LiveryTextureBundle | null = null;
  let xrayActive = false;

  const liveryMaterials = [liveryLeft, liveryRight, liveryRear];

  const allMaterials = [
    paint,
    accentPaint,
    chassisSteel,
    brushedAlloy,
    corrugatedSteel,
    hardoxSteel,
    glass,
    tireRubber,
    headlight,
    tailLamp,
    safetyAmber,
    liveryLeft,
    liveryRight,
    liveryRear,
  ];

  const shellMaterials = [paint, accentPaint, corrugatedSteel, hardoxSteel];

  return {
    paint,
    accentPaint,
    chassisSteel,
    brushedAlloy,
    corrugatedSteel,
    hardoxSteel,
    glass,
    tireRubber,
    headlight,
    tailLamp,
    safetyAmber,
    liveryLeft,
    liveryRight,
    liveryRear,
    setLivery: (swatch: LiverySwatch) => {
      paint.color.set(swatch.primaryHex);
      accentPaint.color.set(swatch.accentHex);
      corrugatedSteel.color
        .set(swatch.primaryHex)
        .lerp(new THREE.Color('#475569'), 0.22);
    },
    setCustomLiveryTextures: (bundle: LiveryTextureBundle | null) => {
      if (activeBundle && activeBundle !== bundle) {
        activeBundle.dispose();
      }
      activeBundle = bundle;

      if (bundle) {
        liveryLeft.map = bundle.left;
        liveryRight.map = bundle.right;
        liveryRear.map = bundle.rear;
        liveryMaterials.forEach((m) => {
          m.opacity = xrayActive ? 0.25 : 1.0;
          m.needsUpdate = true;
        });
      } else {
        liveryMaterials.forEach((m) => {
          m.map = null;
          m.opacity = 0;
          m.needsUpdate = true;
        });
      }
    },
    setXrayMode: (enabled: boolean) => {
      xrayActive = enabled;
      shellMaterials.forEach((mat) => {
        mat.transparent = enabled;
        mat.opacity = enabled ? 0.22 : 1.0;
        mat.depthWrite = !enabled;
        mat.needsUpdate = true;
      });
      liveryMaterials.forEach((mat) => {
        mat.opacity = activeBundle ? (enabled ? 0.25 : 1.0) : 0;
        mat.needsUpdate = true;
      });
      glass.opacity = enabled ? 0.18 : 0.76;
      glass.needsUpdate = true;
    },
    setLightsOn: (enabled: boolean) => {
      headlight.emissiveIntensity = enabled ? 2.8 : 0.55;
      tailLamp.emissiveIntensity = enabled ? 2.2 : 0.45;
    },
    dispose: () => {
      if (activeBundle) {
        activeBundle.dispose();
        activeBundle = null;
      }
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
