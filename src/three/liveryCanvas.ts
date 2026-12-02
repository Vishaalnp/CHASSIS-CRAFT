import * as THREE from 'three';

export type LiveryPlacement = 'full-side' | 'lower-skirt' | 'full-wrap';
export type LiveryFitMode = 'contain' | 'cover';

export interface CustomLiveryTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  mirrorRightSide: boolean;
  fitMode: LiveryFitMode;
}

export interface CustomLiveryState {
  dataUrl: string;
  fileName: string;
  placement: LiveryPlacement;
  transform: CustomLiveryTransform;
  loadedLiveryId?: string | null;
  loadedDesignCode?: string | null;
  loadedTitle?: string | null;
  loadedCreatorName?: string | null;
  loadedPainterNotes?: string | null;
  loadedStatus?: string | null;
}

export const DEFAULT_LIVERY_TRANSFORM: CustomLiveryTransform = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  opacity: 1,
  mirrorRightSide: false,
  fitMode: 'contain',
};

export interface LiveryTextureBundle {
  left: THREE.CanvasTexture;
  right: THREE.CanvasTexture;
  rear: THREE.CanvasTexture;
  dispose: () => void;
}

function drawImageIntoPanelCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  transform: CustomLiveryTransform,
  flipHorizontal: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;
  ctx.clearRect(0, 0, cw, ch);

  const imgW = img.naturalWidth || img.width || 1;
  const imgH = img.naturalHeight || img.height || 1;
  const imgAspect = imgW / imgH;
  const canvasAspect = cw / ch;

  let baseW = cw;
  let baseH = ch;

  if (transform.fitMode === 'cover') {
    if (imgAspect > canvasAspect) {
      baseH = ch;
      baseW = ch * imgAspect;
    } else {
      baseW = cw;
      baseH = cw / imgAspect;
    }
  } else {
    if (imgAspect > canvasAspect) {
      baseW = cw * 0.96;
      baseH = baseW / imgAspect;
    } else {
      baseH = ch * 0.94;
      baseW = baseH * imgAspect;
    }
  }

  const drawW = baseW * transform.scale;
  const drawH = baseH * transform.scale;
  const centerX = cw * (0.5 + transform.offsetX);
  const centerY = ch * (0.5 - transform.offsetY);

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.15, transform.opacity));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.translate(centerX, centerY);
  if (flipHorizontal) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

export function buildLiveryTexturesFromImage(
  img: HTMLImageElement,
  transform: CustomLiveryTransform,
  maxAnisotropy: number
): LiveryTextureBundle {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  const leftCanvas = document.createElement('canvas');
  leftCanvas.width = 1600;
  leftCanvas.height = 512;
  drawImageIntoPanelCanvas(leftCanvas, img, transform, false);

  const rightCanvas = document.createElement('canvas');
  rightCanvas.width = 1600;
  rightCanvas.height = 512;
  drawImageIntoPanelCanvas(rightCanvas, img, transform, transform.mirrorRightSide);

  const rearCanvas = document.createElement('canvas');
  rearCanvas.width = 768;
  rearCanvas.height = 768;
  drawImageIntoPanelCanvas(rearCanvas, img, { ...transform, offsetX: 0 }, false);

  const configure = (canvas: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const left = configure(leftCanvas);
  const right = configure(rightCanvas);
  const rear = configure(rearCanvas);

  return {
    left,
    right,
    rear,
    dispose: () => {
      left.dispose();
      right.dispose();
      rear.dispose();
    },
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode PNG image'));
    img.src = src;
  });
}

/**
 * Validates a user-uploaded PNG file and optimizes oversized dimensions (>1600px)
 * onto a transparent canvas while preserving alpha transparency.
 */
export async function processUploadedPngFile(
  file: File
): Promise<{ dataUrl: string; width: number; height: number; fileName: string }> {
  const isPngMime = file.type === 'image/png';
  const isPngName = file.name.toLowerCase().endsWith('.png');
  if (!isPngMime && !isPngName) {
    throw new Error('Please upload a .PNG image file (transparent or full-background PNG supported).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('PNG file exceeds 12 MB. Please export a smaller PNG under 12 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read PNG file'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('Invalid PNG file format. Please export as a standard PNG.');
  }

  const img = await loadImageElement(rawDataUrl);
  const maxWidth = 1600;
  const maxHeight = 1000;

  let targetW = img.naturalWidth;
  let targetH = img.naturalHeight;

  if (targetW > maxWidth || targetH > maxHeight) {
    const ratio = Math.min(maxWidth / targetW, maxHeight / targetH);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, width: img.naturalWidth, height: img.naturalHeight, fileName: file.name };
  }
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const optimizedUrl = canvas.toDataURL('image/png');
  return {
    dataUrl: optimizedUrl,
    width: targetW,
    height: targetH,
    fileName: file.name,
  };
}

/**
 * Generates a downloadable transparent Bus/Vehicle Side Paint Template PNG
 * with window beltline, door, and wheel-arch alignment guides for designers.
 */
export function generateBusTemplatePngDataUrl(vehicleLabel: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 1600, 512);

  // Subtle translucent drafting guide frame
  ctx.strokeStyle = 'rgba(242, 140, 40, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  ctx.strokeRect(12, 12, 1576, 488);

  // Window glazing zone guide (painters keep graphic clear or around pillars)
  ctx.fillStyle = 'rgba(14, 32, 53, 0.22)';
  ctx.fillRect(110, 48, 1340, 225);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(110, 48, 1340, 225);

  // Lower skirt primary livery paint zone
  ctx.fillStyle = 'rgba(242, 140, 40, 0.14)';
  ctx.fillRect(40, 286, 1520, 195);
  ctx.strokeStyle = 'rgba(242, 140, 40, 0.9)';
  ctx.strokeRect(40, 286, 1520, 195);

  // Wheel arch reference cutouts
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  [360, 1210].forEach((cx) => {
    ctx.beginPath();
    ctx.arc(cx, 504, 102, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  });

  ctx.fillStyle = '#F28C28';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`CHASSISCRAFT PAINT BOOTH TEMPLATE — ${vehicleLabel.toUpperCase()}`, 60, 336);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '18px monospace';
  ctx.fillText('LOWER SKIRT & BELTLINE ARTWORK ZONE (1600 × 512 PX · TRANSPARENT PNG RECOMMENDED)', 60, 374);
  ctx.fillText('← REAR / TAIL', 60, 446);
  ctx.fillText('FRONT / NOSE →', 1350, 446);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '16px monospace';
  ctx.fillText('WINDOW GLAZING ZONE (GLASS SITS OVER PAINTED SHELL)', 470, 168);

  return canvas.toDataURL('image/png');
}

/**
 * Generates sample transparent-background PNG bus liveries procedurally
 * so users can preview custom PNG application immediately.
 */
export function generateSampleLiveryPngDataUrl(
  preset: 'royal-wave' | 'tn-express' | 'school-safety'
): { dataUrl: string; fileName: string; title: string; notes: string } {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1600, 512);

  if (preset === 'royal-wave') {
    // Sweeping aerodynamic gold & amber highway sleeper ribbons
    const grad = ctx.createLinearGradient(0, 260, 1600, 480);
    grad.addColorStop(0, '#F28C28');
    grad.addColorStop(0.55, '#FBBF24');
    grad.addColorStop(1, '#EA580C');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 385);
    ctx.bezierCurveTo(380, 250, 920, 445, 1600, 290);
    ctx.lineTo(1600, 392);
    ctx.bezierCurveTo(960, 495, 420, 345, 0, 455);
    ctx.closePath();
    ctx.fill();

    // Crisp white speed accent streak
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(90, 348);
    ctx.bezierCurveTo(460, 252, 980, 404, 1560, 274);
    ctx.lineTo(1560, 296);
    ctx.bezierCurveTo(980, 424, 460, 278, 90, 370);
    ctx.closePath();
    ctx.fill();

    // Bold operator fleet typography
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 68px sans-serif';
    ctx.fillText('KONGU ROYAL', 120, 342);
    ctx.fillStyle = '#F28C28';
    ctx.font = '700 28px sans-serif';
    ctx.fillText('A/C SLEEPER EXPRESS · COIMBATORE — CHENNAI', 124, 388);

    // Metallic star emblem near front
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(1380, 378, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px sans-serif';
    ctx.fillText('KR', 1358, 388);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      fileName: 'kongu-royal-sleeper-wave.png',
      title: 'Kongu Royal Wave 2x1 Sleeper Wrap',
      notes: '2K PU metallic amber & ivory speed sweep over base coat; bake clearcoat at 60°C for 45 mins; mask wheel arches.',
    };
  }

  if (preset === 'school-safety') {
    // High-visibility AIS-063 institutional chevron & crest band
    ctx.fillStyle = '#142B45';
    ctx.fillRect(0, 292, 1600, 128);

    // Reflective amber diagonal safety chevrons at rear & front
    ctx.fillStyle = '#F28C28';
    for (let x = 20; x < 240; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 420);
      ctx.lineTo(x + 22, 420);
      ctx.lineTo(x + 48, 292);
      ctx.lineTo(x + 26, 292);
      ctx.closePath();
      ctx.fill();
    }
    for (let x = 1360; x < 1560; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 420);
      ctx.lineTo(x + 22, 420);
      ctx.lineTo(x + 48, 292);
      ctx.lineTo(x + 26, 292);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 58px sans-serif';
    ctx.fillText('BHARATH VIDYALAYA SCHOOL BUS', 300, 366);
    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 24px monospace';
    ctx.fillText('AIS-063 CERTIFIED · SPEED GOVERNOR 40 KM/H · MADURAI CAMPUS', 304, 404);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      fileName: 'bharath-vidyalaya-ais063.png',
      title: 'Bharath Vidyalaya AIS-063 Safety Band',
      notes: 'Use 3M Grade-B retro-reflective amber tape for front/rear diagonal chevrons; navy belt RAL 5011 satin finish.',
    };
  }

  // tn-express geometric racing livery
  const tealGrad = ctx.createLinearGradient(0, 280, 1600, 480);
  tealGrad.addColorStop(0, '#0EA5E9');
  tealGrad.addColorStop(0.5, '#38BDF8');
  tealGrad.addColorStop(1, '#F28C28');
  ctx.fillStyle = tealGrad;
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.lineTo(1180, 310);
  ctx.lineTo(1320, 445);
  ctx.lineTo(0, 445);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(1210, 310);
  ctx.lineTo(1290, 310);
  ctx.lineTo(1430, 445);
  ctx.lineTo(1350, 445);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#F28C28';
  ctx.beginPath();
  ctx.moveTo(1315, 310);
  ctx.lineTo(1580, 310);
  ctx.lineTo(1580, 445);
  ctx.lineTo(1455, 445);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0B1A2B';
  ctx.font = '900 66px sans-serif';
  ctx.fillText('TAMIL NADU EXPRESS', 95, 392);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px monospace';
  ctx.fillText('INTERCITY LUXURY · BS-VI', 98, 430);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    fileName: 'tn-express-geometric-livery.png',
    title: 'TN Express Geometric Diagonal Wrap',
    notes: 'High-gloss sky blue gradient transitioning to Forge Orange at front fender; crisp white 45-degree divider stripe.',
  };
}
