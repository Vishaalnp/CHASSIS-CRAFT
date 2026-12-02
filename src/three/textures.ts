import * as THREE from 'three';

export interface ProceduralTextureSet {
  bayFloorMap: THREE.CanvasTexture;
  bayRoughnessMap: THREE.CanvasTexture;
  corrugatedBumpMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Industrial Bay Concrete Floor Grid (sRGB Albedo)
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#121B26';
  fctx.fillRect(0, 0, 512, 512);

  // Subtle concrete aggregate noise
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    const shade = 20 + (i % 14);
    fctx.fillStyle = `rgba(${shade}, ${shade + 6}, ${shade + 14}, 0.35)`;
    fctx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid lines
  fctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
  fctx.lineWidth = 2;
  fctx.strokeRect(1, 1, 510, 510);
  fctx.beginPath();
  fctx.moveTo(256, 0);
  fctx.lineTo(256, 512);
  fctx.moveTo(0, 256);
  fctx.lineTo(512, 256);
  fctx.stroke();

  const bayFloorMap = new THREE.CanvasTexture(floorCanvas);
  bayFloorMap.colorSpace = THREE.SRGBColorSpace;
  bayFloorMap.wrapS = THREE.RepeatWrapping;
  bayFloorMap.wrapT = THREE.RepeatWrapping;
  bayFloorMap.repeat.set(18, 18);
  bayFloorMap.anisotropy = aniso;

  // 2. Micro-speckle Roughness Map (Linear / NoColorSpace)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = 'rgb(185, 185, 185)';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 113) % 256;
    const v = 155 + (i % 65);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(x, y, 3, 3);
  }
  const bayRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  bayRoughnessMap.wrapS = THREE.RepeatWrapping;
  bayRoughnessMap.wrapT = THREE.RepeatWrapping;
  bayRoughnessMap.repeat.set(14, 14);
  bayRoughnessMap.anisotropy = aniso;

  // 3. Corrugated Container Wall Bump Map (Linear / NoColorSpace)
  const corrCanvas = document.createElement('canvas');
  corrCanvas.width = 256;
  corrCanvas.height = 256;
  const cctx = corrCanvas.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 16) * 0.5 + 0.5;
    const v = Math.round(90 + wave * 155);
    cctx.fillStyle = `rgb(${v},${v},${v})`;
    cctx.fillRect(x, 0, 1, 256);
  }
  const corrugatedBumpMap = new THREE.CanvasTexture(corrCanvas);
  corrugatedBumpMap.wrapS = THREE.RepeatWrapping;
  corrugatedBumpMap.wrapT = THREE.RepeatWrapping;
  corrugatedBumpMap.repeat.set(6, 1);
  corrugatedBumpMap.anisotropy = aniso;

  // 4. Soft Radial Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(5, 11, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(7, 15, 24, 0.34)');
  grad.addColorStop(1, 'rgba(7, 15, 24, 0.0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    bayFloorMap,
    bayRoughnessMap,
    corrugatedBumpMap,
    contactShadowMap,
    dispose: () => {
      bayFloorMap.dispose();
      bayRoughnessMap.dispose();
      corrugatedBumpMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
