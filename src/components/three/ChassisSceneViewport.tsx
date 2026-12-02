import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileImage,
  Home,
  ImagePlus,
  Layers,
  Lightbulb,
  Paintbrush,
  Play,
  RotateCw,
  Ruler,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createProceduralTextures } from '../../three/textures';
import {
  createVehicleMaterialSet,
  LIVERY_SWATCHES,
  type LiverySwatch,
  type VehicleMaterialSet,
} from '../../three/materials';
import {
  buildVehicleGroup,
  STUDIO_VEHICLE_SPECS,
  type ArticulationRefs,
  type StudioVehicleId,
} from '../../three/vehicles';
import {
  buildLiveryTexturesFromImage,
  DEFAULT_LIVERY_TRANSFORM,
  generateBusTemplatePngDataUrl,
  generateSampleLiveryPngDataUrl,
  loadImageElement,
  processUploadedPngFile,
  type CustomLiveryState,
  type LiveryFitMode,
  type LiveryPlacement,
} from '../../three/liveryCanvas';
import { formatINR } from '../../lib/format';
import { apiFetch } from '../../lib/api';
import type { ManufacturerItem, PaintLiveryItem } from '../../types/domain';
import { PainterSpecSheetModal, SubmitPaintShopModal } from './PaintShopModal';

type CameraPresetId = 'hero' | 'side' | 'front' | 'rear';
type DockTabId = 'bay' | 'livery' | 'painters';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', label: '3/4 Hero', position: [10.8, 4.4, 10.6], target: [0, 1.7, 0] },
  { id: 'side', label: 'Side Profile', position: [14.2, 2.5, 0.2], target: [0, 1.85, 0] },
  { id: 'front', label: 'Front Fascia', position: [2.2, 2.6, 12.2], target: [0, 1.8, 1.5] },
  { id: 'rear', label: 'Rear & RUPD', position: [-3.4, 2.7, -11.8], target: [0, 1.7, -1.2] },
];

const SAMPLE_PRESETS: Array<'royal-wave' | 'tn-express' | 'school-safety'> = [
  'royal-wave',
  'tn-express',
  'school-safety',
];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoft = /swiftshader|llvmpipe|software|mesa/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

function disposeObjectHierarchy(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if ((mesh.material as THREE.Material).name === '__disposable_shadow__') {
        mesh.material.dispose();
      }
    }
  });
}

export function ChassisSceneViewport({
  initialVehicle = 'sleeper-coach',
  initialLiveryId = null,
}: {
  initialVehicle?: StudioVehicleId;
  initialLiveryId?: string | null;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const decodedImageRef = useRef<{ dataUrl: string; img: HTMLImageElement } | null>(null);
  const sampleIdxRef = useRef(0);
  const skipNextDefaultSwatchRef = useRef(false);

  const [vehicleId, setVehicleId] = useState<StudioVehicleId>(initialVehicle);
  const [swatch, setSwatch] = useState<LiverySwatch>(() => {
    const defaultId = STUDIO_VEHICLE_SPECS[initialVehicle]?.defaultSwatchId || 'chassis-navy';
    return LIVERY_SWATCHES.find((s) => s.id === defaultId) || LIVERY_SWATCHES[0];
  });
  const [exploded, setExploded] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [xrayMode, setXrayMode] = useState(false);
  const [lightsOn, setLightsOn] = useState(true);
  const [showDimensions, setShowDimensions] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<DockTabId>('bay');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [selectedPart, setSelectedPart] = useState<{ label: string; spec: string } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Custom PNG Livery & Painter Queue State
  const [customLivery, setCustomLivery] = useState<CustomLiveryState | null>(null);
  const [liveryError, setLiveryError] = useState<string | null>(null);
  const [liveryToast, setLiveryToast] = useState<string | null>(null);
  const [isDraggingPng, setIsDraggingPng] = useState(false);

  const [manufacturers, setManufacturers] = useState<ManufacturerItem[]>([]);
  const [paintShopQueue, setPaintShopQueue] = useState<PaintLiveryItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState('');
  const [inspectSheetLivery, setInspectSheetLivery] = useState<PaintLiveryItem | null>(null);

  const customLiveryRef = useRef<CustomLiveryState | null>(null);
  customLiveryRef.current = customLivery;

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    materials: VehicleMaterialSet;
    textures: ReturnType<typeof createProceduralTextures>;
    vehicleContainer: THREE.Group;
    headlightBeams: THREE.Group;
    articulation: ArticulationRefs;
    requestRender: () => void;
    targetCamPos: THREE.Vector3 | null;
    targetLookAt: THREE.Vector3 | null;
    targetExplode: number;
    currentExplode: number;
    targetAction: number;
    currentAction: number;
    spinEnabled: boolean;
  } | null>(null);

  const spec = STUDIO_VEHICLE_SPECS[vehicleId];

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    setActivePreset(preset.id);
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.targetCamPos = new THREE.Vector3(...preset.position);
    refs.targetLookAt = new THREE.Vector3(...preset.target);
    refs.requestRender();
  }, []);

  const refreshPaintShopQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const res = await apiFetch<{ ok: boolean; liveries: PaintLiveryItem[] }>('/api/v1/liveries');
      if (Array.isArray(res.liveries)) {
        setPaintShopQueue(res.liveries);
      }
    } catch {
      // keep existing list if offline
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  // Load verified Tamil Nadu workshops and Paint Shop queue on mount
  useEffect(() => {
    apiFetch<{ ok: boolean; manufacturers: ManufacturerItem[] }>('/api/v1/public/manufacturers')
      .then((res) => {
        if (Array.isArray(res.manufacturers)) setManufacturers(res.manufacturers);
      })
      .catch(() => {});
    refreshPaintShopQueue();
  }, [refreshPaintShopQueue]);

  // Apply a saved PaintLiveryItem directly onto the 3D bus (used by Painters & ?liveryId=...)
  const applySavedLiveryToBus = useCallback(
    (item: PaintLiveryItem) => {
      skipNextDefaultSwatchRef.current = true;
      setVehicleId(item.vehicleId);
      setSwatch({
        id: item.baseSwatch.id,
        label: item.baseSwatch.label,
        primaryHex: item.baseSwatch.primaryHex,
        accentHex: item.baseSwatch.accentHex,
      });
      setCustomLivery({
        dataUrl: item.artworkPngDataUrl,
        fileName: item.artworkFileName,
        placement: item.placement,
        transform: {
          ...DEFAULT_LIVERY_TRANSFORM,
          ...item.transform,
        },
        loadedLiveryId: item._id,
        loadedDesignCode: item.designCode,
        loadedTitle: item.title,
        loadedCreatorName: item.creatorName,
        loadedPainterNotes: item.painterNotes || '',
        loadedStatus: item.status,
      });
      setLiveryError(null);
      setActiveTab('livery');
      setLiveryToast(`Loaded "${item.title}" (${item.designCode}) onto 3D ${item.vehicleName}.`);
      applyCameraPreset(CAMERA_PRESETS[1]); // Side profile so painters immediately see the side livery
    },
    [applyCameraPreset]
  );

  // Auto-load specific livery when opened via /3d-studio?liveryId=...
  useEffect(() => {
    if (!initialLiveryId) return;
    apiFetch<{ ok: boolean; livery: PaintLiveryItem }>(`/api/v1/liveries/${initialLiveryId}`)
      .then((res) => {
        if (res.livery) {
          applySavedLiveryToBus(res.livery);
        }
      })
      .catch(() => {
        setLiveryError('Could not load the requested paint livery link.');
      });
  }, [initialLiveryId, applySavedLiveryToBus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setControlsVisible((v) => !v);
      } else if (e.key === 'Escape') {
        setSelectedPart(null);
        setSubmitModalOpen(false);
        setInspectSheetLivery(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('WebGL hardware/software context is unavailable in this browser.');
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1a2b);
    scene.fog = new THREE.FogExp2(0x0b1a2b, 0.02);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 140);
    camera.position.set(...CAMERA_PRESETS[0].position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.minDistance = 6.2;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI / 2 - 0.035;
    controls.update();

    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let roomEnv: RoomEnvironment | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;

    try {
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.72;
    } catch {
      // Fallback to multi-light studio rig when PMREM isn't supported
    }

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.25);
    keyLight.position.set(11, 16, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.82);
    rimLight.position.set(-10, 8, -11);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const bayLight = new THREE.RectAreaLight(0xfff7ed, 2.5, 12, 3.2);
      bayLight.position.set(0, 7.6, 0);
      bayLight.lookAt(0, 0, 0);
      scene.add(bayLight);
    }

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const floorGeo = new THREE.CircleGeometry(36, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: textures.bayFloorMap,
      roughnessMap: textures.bayRoughnessMap,
      roughness: 0.84,
      metalness: 0.12,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(6.8, 6.95, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf28c28,
      transparent: true,
      opacity: 0.36,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.008;
    scene.add(ringMesh);

    const materials = createVehicleMaterialSet(swatch, textures);
    const vehicleContainer = new THREE.Group();
    const { root: builtVehicle, articulation } = buildVehicleGroup(
      initialVehicle,
      materials,
      textures.contactShadowMap
    );
    vehicleContainer.add(builtVehicle);
    scene.add(vehicleContainer);

    const headlightBeams = new THREE.Group();
    const beamLight = new THREE.SpotLight(0xfef3c7, 16, 18, Math.PI / 5, 0.55, 1.4);
    beamLight.position.set(0, 1.2, 5.4);
    beamLight.target.position.set(0, 0, 13.5);
    headlightBeams.add(beamLight, beamLight.target);
    vehicleContainer.add(headlightBeams);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let needsRender = true;

    const requestRender = () => {
      if (disposed) return;
      needsRender = true;
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const refsObj = {
      renderer,
      scene,
      camera,
      controls,
      materials,
      textures,
      vehicleContainer,
      headlightBeams,
      articulation,
      requestRender,
      targetCamPos: null as THREE.Vector3 | null,
      targetLookAt: null as THREE.Vector3 | null,
      targetExplode: 0,
      currentExplode: 0,
      targetAction: 0,
      currentAction: 0,
      spinEnabled: false,
    };
    sceneRefs.current = refsObj;

    const onControlStart = () => {
      refsObj.targetCamPos = null;
      refsObj.targetLookAt = null;
      requestRender();
    };
    const onControlChange = () => requestRender();
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(vehicleContainer.children, true);
      const hitMesh = hits.find((h) => Boolean(h.object.userData?.partLabel));
      if (hitMesh) {
        setSelectedPart({
          label: String(hitMesh.object.userData.partLabel),
          spec: String(hitMesh.object.userData.partSpec || ''),
        });
      } else {
        setSelectedPart(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setWebglError('Graphics context paused by browser. Switching to 2D Engineering Schematic.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w < 1 || h < 1) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObserver?.observe(container);

    function tick(now: number) {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let keepRunning = false;

      if (refsObj.targetCamPos && refsObj.targetLookAt) {
        const lambda = prefersReducedMotion ? 30 : 7;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, refsObj.targetCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, refsObj.targetCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, refsObj.targetCamPos.z, lambda, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, refsObj.targetLookAt.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, refsObj.targetLookAt.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, refsObj.targetLookAt.z, lambda, dt);

        if (
          camera.position.distanceTo(refsObj.targetCamPos) < 0.03 &&
          controls.target.distanceTo(refsObj.targetLookAt) < 0.02
        ) {
          camera.position.copy(refsObj.targetCamPos);
          controls.target.copy(refsObj.targetLookAt);
          refsObj.targetCamPos = null;
          refsObj.targetLookAt = null;
        } else {
          keepRunning = true;
        }
      }

      if (Math.abs(refsObj.currentExplode - refsObj.targetExplode) > 0.003) {
        const lambda = prefersReducedMotion ? 30 : 8;
        refsObj.currentExplode = THREE.MathUtils.damp(
          refsObj.currentExplode,
          refsObj.targetExplode,
          lambda,
          dt
        );
        const vehicleGroup = vehicleContainer.children[0];
        if (vehicleGroup) {
          vehicleGroup.children.forEach((part) => {
            const explodeY = Number(part.userData.explodeY || 0);
            const baseY = Number(part.userData.baseY || 0);
            if (explodeY > 0) {
              part.position.y = baseY + explodeY * refsObj.currentExplode;
            }
          });
        }
        keepRunning = true;
      }

      if (Math.abs(refsObj.currentAction - refsObj.targetAction) > 0.003) {
        const lambda = prefersReducedMotion ? 30 : 6;
        refsObj.currentAction = THREE.MathUtils.damp(
          refsObj.currentAction,
          refsObj.targetAction,
          lambda,
          dt
        );
        const p = refsObj.currentAction;
        refsObj.articulation.doorPivots.forEach((d) => {
          d.obj.rotation[d.axis] = d.openAngle * p;
        });
        if (refsObj.articulation.tipperPivot) {
          refsObj.articulation.tipperPivot.rotation.x = -0.58 * p;
        }
        if (refsObj.articulation.hydraulicRam) {
          refsObj.articulation.hydraulicRam.scale.y = 1 + 0.85 * p;
          refsObj.articulation.hydraulicRam.position.y = 0.65 - 0.55 * p;
        }
        keepRunning = true;
      }

      if (refsObj.spinEnabled && !prefersReducedMotion) {
        vehicleContainer.rotation.y += dt * 0.24;
        keepRunning = true;
      }

      const controlsChanged = controls.update();
      if (controlsChanged) {
        keepRunning = true;
      }

      if (needsRender || keepRunning) {
        renderer.render(scene, camera);
        needsRender = false;
      }

      if (keepRunning && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    }

    requestRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeObjectHierarchy(vehicleContainer);
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      materials.dispose();
      textures.dispose();
      envTarget?.dispose();
      roomEnv?.dispose();
      pmremGenerator?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Swap vehicle cleanly and preserve any active custom PNG livery on the new vehicle
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.vehicleContainer.children.length > 0) {
      const child = refs.vehicleContainer.children[0];
      refs.vehicleContainer.remove(child);
      if (child !== refs.headlightBeams) {
        disposeObjectHierarchy(child);
      }
    }
    const { root: nextVehicle, articulation } = buildVehicleGroup(
      vehicleId,
      refs.materials,
      refs.textures.contactShadowMap
    );
    if (articulation.dimensionGroup) {
      articulation.dimensionGroup.visible = showDimensions;
    }
    if (articulation.liveryPanels) {
      const activeLiv = customLiveryRef.current;
      articulation.liveryPanels.applyVisibility(
        Boolean(activeLiv),
        activeLiv ? activeLiv.placement : 'full-side'
      );
    }
    refs.articulation = articulation;
    refs.vehicleContainer.add(nextVehicle, refs.headlightBeams);
    refs.vehicleContainer.rotation.y = 0;
    refs.currentExplode = 0;
    refs.currentAction = 0;
    refs.targetExplode = 0;
    refs.targetAction = 0;
    setExploded(false);
    setActionOpen(false);
    setSelectedPart(null);

    if (skipNextDefaultSwatchRef.current) {
      skipNextDefaultSwatchRef.current = false;
    } else {
      const defSwatchId = STUDIO_VEHICLE_SPECS[vehicleId].defaultSwatchId;
      const matched = LIVERY_SWATCHES.find((s) => s.id === defSwatchId);
      if (matched) setSwatch(matched);
    }

    refs.requestRender();
  }, [vehicleId]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.materials.setLivery(swatch);
    refs.requestRender();
  }, [swatch]);

  // Apply custom PNG livery texture & placement onto the 3D vehicle whenever PNG or transforms change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    if (!customLivery) {
      refs.materials.setCustomLiveryTextures(null);
      refs.articulation.liveryPanels?.applyVisibility(false, 'full-side');
      refs.requestRender();
      return;
    }

    let cancelled = false;
    const applyWithImage = (img: HTMLImageElement) => {
      if (cancelled || !sceneRefs.current) return;
      const bundle = buildLiveryTexturesFromImage(
        img,
        customLivery.transform,
        sceneRefs.current.renderer.capabilities.getMaxAnisotropy()
      );
      sceneRefs.current.materials.setCustomLiveryTextures(bundle);
      sceneRefs.current.articulation.liveryPanels?.applyVisibility(true, customLivery.placement);
      sceneRefs.current.requestRender();
    };

    if (decodedImageRef.current && decodedImageRef.current.dataUrl === customLivery.dataUrl) {
      applyWithImage(decodedImageRef.current.img);
    } else {
      loadImageElement(customLivery.dataUrl)
        .then((img) => {
          decodedImageRef.current = { dataUrl: customLivery.dataUrl, img };
          applyWithImage(img);
        })
        .catch(() => {
          if (!cancelled) {
            setLiveryError('Unable to render uploaded PNG on the 3D vehicle.');
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [customLivery, vehicleId]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.targetExplode = exploded ? 1 : 0;
    refs.requestRender();
  }, [exploded]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.targetAction = actionOpen ? 1 : 0;
    refs.requestRender();
  }, [actionOpen]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.materials.setXrayMode(xrayMode);
    refs.requestRender();
  }, [xrayMode]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.materials.setLightsOn(lightsOn);
    refs.headlightBeams.visible = lightsOn;
    refs.requestRender();
  }, [lightsOn]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (refs.articulation.dimensionGroup) {
      refs.articulation.dimensionGroup.visible = showDimensions;
    }
    refs.requestRender();
  }, [showDimensions]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.spinEnabled = autoSpin;
    refs.requestRender();
  }, [autoSpin]);

  const handlePngFile = async (file: File) => {
    setLiveryError(null);
    setLiveryToast(null);
    try {
      const processed = await processUploadedPngFile(file);
      setCustomLivery({
        dataUrl: processed.dataUrl,
        fileName: processed.fileName,
        placement: customLivery?.placement || 'full-side',
        transform: customLivery?.transform || { ...DEFAULT_LIVERY_TRANSFORM },
        loadedLiveryId: null,
        loadedDesignCode: null,
        loadedTitle: processed.fileName.replace(/\.png$/i, ''),
        loadedCreatorName: null,
        loadedPainterNotes: null,
        loadedStatus: null,
      });
      setActiveTab('livery');
      setControlsVisible(true);
      setLiveryToast(
        `Applied "${processed.fileName}" (${processed.width}×${processed.height}px) directly onto the 3D ${spec.shortLabel}.`
      );
      applyCameraPreset(CAMERA_PRESETS[1]); // Smoothly orbit to Side Profile to showcase livery
    } catch (err) {
      setLiveryError(err instanceof Error ? err.message : 'Failed to load PNG image.');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handlePngFile(file);
    }
    e.target.value = '';
  };

  const handleApplySamplePng = () => {
    const preset = SAMPLE_PRESETS[sampleIdxRef.current % SAMPLE_PRESETS.length];
    sampleIdxRef.current += 1;
    const sample = generateSampleLiveryPngDataUrl(preset);
    setLiveryError(null);
    setCustomLivery({
      dataUrl: sample.dataUrl,
      fileName: sample.fileName,
      placement: preset === 'school-safety' ? 'lower-skirt' : 'full-side',
      transform: { ...DEFAULT_LIVERY_TRANSFORM },
      loadedLiveryId: null,
      loadedDesignCode: null,
      loadedTitle: sample.title,
      loadedCreatorName: null,
      loadedPainterNotes: sample.notes,
      loadedStatus: null,
    });
    setActiveTab('livery');
    setLiveryToast(`Applied sample transparent PNG "${sample.title}" onto the 3D ${spec.shortLabel}.`);
    applyCameraPreset(CAMERA_PRESETS[1]);
  };

  const handleDownloadTemplatePng = () => {
    const url = generateBusTemplatePngDataUrl(spec.shortLabel);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chassiscraft-${vehicleId}-paint-template.png`;
    a.click();
  };

  const captureCanvasDataUrl = (mime: 'image/png' | 'image/jpeg' = 'image/png'): string => {
    const refs = sceneRefs.current;
    if (!refs) return '';
    refs.renderer.render(refs.scene, refs.camera);
    return refs.renderer.domElement.toDataURL(mime, 0.88);
  };

  const capturePngSnapshot = () => {
    const dataUrl = captureCanvasDataUrl('image/png');
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `chassiscraft-${vehicleId}-3d.png`;
    a.click();
  };

  const openSendToPaintersModal = () => {
    if (!customLivery) return;
    const snap = captureCanvasDataUrl('image/jpeg');
    setCapturedPreviewUrl(snap);
    setSubmitModalOpen(true);
  };

  const updateTransform = (patch: Partial<CustomLiveryState['transform']>) => {
    setCustomLivery((prev) =>
      prev ? { ...prev, transform: { ...prev.transform, ...patch } } : prev
    );
  };

  const updatePlacement = (placement: LiveryPlacement) => {
    setCustomLivery((prev) => (prev ? { ...prev, placement } : prev));
    if (placement === 'full-wrap') {
      applyCameraPreset(CAMERA_PRESETS[0]);
    }
  };

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#0B1A2B] text-white select-none"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingPng) setIsDraggingPng(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingPng(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingPng(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handlePngFile(file);
      }}
    >
      {/* Hidden PNG file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,.png"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Upload PNG livery design"
      />

      {/* Dedicated Three.js Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0" aria-label="Interactive 3D commercial vehicle bay" />

      {/* Drag & Drop PNG Overlay Indicator */}
      {isDraggingPng && (
        <div className="absolute inset-0 z-30 bg-[#0E2035]/90 border-4 border-dashed border-[#F28C28] flex items-center justify-center pointer-events-none">
          <div className="text-center space-y-2 px-6 py-5 rounded-2xl bg-[#142B45] border border-[#F28C28]">
            <Upload className="w-10 h-10 text-[#F28C28] mx-auto" />
            <p className="font-display text-lg font-bold text-white">
              Drop Your PNG Livery Design Here
            </p>
            <p className="text-xs text-slate-300">
              Applies directly onto the 3D {spec.shortLabel} body panels with full transparency support
            </p>
          </div>
        </div>
      )}

      {/* Interactive 2D Blueprint Schematic Fallback if WebGL unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-[#0B1A2B] z-20 blueprint-grid">
          <div className="max-w-2xl w-full bg-[#0E2035] border border-white/20 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F28C28]">
                  2D Engineering Elevation Fallback
                </p>
                <h2 className="font-display text-lg font-bold text-white">{spec.name}</h2>
              </div>
              <span className="text-xs font-mono text-[#F28C28]">{spec.wheelbaseMm} WB</span>
            </div>
            <p className="text-xs text-slate-200 bg-[#142B45] border border-[#F28C28]/40 rounded-lg px-3 py-2">
              {webglError}
            </p>
            <svg viewBox="0 0 520 200" className="w-full h-48 bg-[#0B1A2B] rounded-xl border border-white/15 p-4">
              <rect x="35" y="42" width="445" height="96" rx="8" fill={swatch.primaryHex} fillOpacity="0.85" stroke={swatch.accentHex} strokeWidth="2.5" />
              {customLivery && (
                <image
                  href={customLivery.dataUrl}
                  x="45"
                  y="52"
                  width="425"
                  height="80"
                  preserveAspectRatio="xMidYMid meet"
                  opacity={customLivery.transform.opacity}
                />
              )}
              <line x1="35" y1="95" x2="480" y2="95" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 4" />
              <circle cx="120" cy="148" r="22" fill="#0E2035" stroke="#F28C28" strokeWidth="3" />
              <circle cx="390" cy="148" r="22" fill="#0E2035" stroke="#F28C28" strokeWidth="3" />
              <text x="260" y="25" textAnchor="middle" fill="#F28C28" fontSize="11" fontFamily="monospace">
                {spec.overallLengthMm} L × {spec.overallHeightMm} H · {spec.steelSpec}
              </text>
            </svg>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link to="/" className="text-xs font-semibold text-slate-300 hover:text-white">
                ← Return Home
              </Link>
              <Link
                to={`/budget-planner?vehicleKey=${spec.budgetKey}`}
                className="px-4 py-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-semibold"
              >
                Open Smart Budget Planner →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Compact Top Navigation Bar (Solid/rgba, NO backdrop-filter) */}
      <div className="absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3 pointer-events-none z-10">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0E2035]/95 border border-white/20 rounded-xl px-4 py-2.5 shadow-lg">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F28C28] hover:text-white transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <span className="h-4 w-px bg-white/20" aria-hidden="true" />
          <Link
            to={spec.category === 'Bus' ? '/bus-designs' : '/lorry-designs'}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{spec.category} Catalog</span>
          </Link>
          <span className="hidden sm:inline-block h-4 w-px bg-white/20" aria-hidden="true" />
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-[#F28C28]">
              3D Body &amp; PNG Livery Bay
            </p>
            <h1 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
              {spec.name}
            </h1>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#0E2035]/95 border border-white/20 rounded-xl px-3.5 py-2 shadow-lg">
          <button
            type="button"
            onClick={() => {
              setActiveTab('livery');
              setControlsVisible(true);
              fileInputRef.current?.click();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#142B45] border border-[#F28C28]/70 text-[#F28C28] hover:bg-[#1D3A5C] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{customLivery ? 'Change PNG' : 'Upload PNG Design'}</span>
          </button>

          {customLivery && (
            <button
              type="button"
              onClick={openSendToPaintersModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send to Painters</span>
            </button>
          )}

          <div className="hidden md:block text-right pl-2 border-l border-white/20">
            <p className="text-[10px] text-slate-300">Est. Body Build</p>
            <p className="font-mono tabular-nums text-sm font-bold text-[#F28C28]">
              {formatINR(spec.estimateINR)}
            </p>
          </div>
          <Link
            to={`/budget-planner?vehicleKey=${spec.budgetKey}`}
            className="hidden sm:inline-flex px-3 py-2 rounded-lg bg-[#142B45] border border-white/20 text-white text-xs font-semibold hover:border-[#F28C28] transition-colors whitespace-nowrap"
          >
            Budget BOQ →
          </Link>
        </div>
      </div>

      {/* Painter Inspection Banner / Live Notification Pill (Top-Center/Left below navbar) */}
      {(liveryToast || liveryError || customLivery?.loadedDesignCode) && (
        <div className="absolute top-20 left-4 right-4 flex flex-wrap items-center gap-2 pointer-events-none z-10">
          {customLivery?.loadedDesignCode && (
            <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2.5 bg-[#0E2035]/95 border border-[#F28C28] rounded-xl px-3.5 py-2 shadow-xl text-xs">
              <Paintbrush className="w-3.5 h-3.5 text-[#F28C28]" />
              <span className="font-mono text-[#F28C28] font-bold">{customLivery.loadedDesignCode}</span>
              <span className="font-semibold text-white">{customLivery.loadedTitle}</span>
              {customLivery.loadedCreatorName && (
                <span className="text-slate-300">by {customLivery.loadedCreatorName}</span>
              )}
              {customLivery.loadedStatus && (
                <span className="px-2 py-0.5 rounded bg-[#142B45] border border-white/20 text-[10px] font-semibold text-emerald-300">
                  {customLivery.loadedStatus}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  const found = paintShopQueue.find((l) => l._id === customLivery.loadedLiveryId);
                  if (found) setInspectSheetLivery(found);
                }}
                className="text-[11px] font-bold text-[#F28C28] hover:underline cursor-pointer"
              >
                Open Paint Sheet →
              </button>
            </div>
          )}

          {liveryToast && (
            <div className="pointer-events-auto inline-flex items-center gap-2 bg-[#0E2035]/95 border border-emerald-400/60 text-emerald-200 rounded-xl px-3.5 py-2 text-xs shadow-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{liveryToast}</span>
              <button
                type="button"
                onClick={() => setLiveryToast(null)}
                aria-label="Dismiss message"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {liveryError && (
            <div className="pointer-events-auto inline-flex items-center gap-2 bg-red-950/95 border border-red-400/60 text-red-100 rounded-xl px-3.5 py-2 text-xs shadow-lg">
              <span>{liveryError}</span>
              <button
                type="button"
                onClick={() => setLiveryError(null)}
                aria-label="Dismiss error"
                className="text-red-200 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selected Raycast Assembly Spec Pill */}
      {selectedPart && (
        <div className="absolute top-32 left-4 z-10 max-w-sm bg-[#0E2035]/95 border border-[#F28C28]/70 rounded-xl px-4 py-3 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[#F28C28]">
                Inspected Assembly
              </p>
              <p className="font-display text-sm font-bold text-white mt-0.5">{selectedPart.label}</p>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">{selectedPart.spec}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPart(null)}
              aria-label="Dismiss inspected assembly"
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified 3-Tab Bottom Control Dock (Zero Center Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-6xl z-10 flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('bay');
              setControlsVisible(true);
            }}
            className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border shadow-md transition-colors ${
              controlsVisible && activeTab === 'bay'
                ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                : 'bg-[#0E2035]/95 text-slate-200 border-white/20 hover:border-[#F28C28]'
            }`}
          >
            Bay &amp; Camera
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('livery');
              setControlsVisible(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border shadow-md transition-colors ${
              controlsVisible && activeTab === 'livery'
                ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                : 'bg-[#0E2035]/95 text-slate-200 border-white/20 hover:border-[#F28C28]'
            }`}
          >
            <FileImage className="w-3 h-3" />
            <span>PNG Livery Studio</span>
            {customLivery && (
              <span className="px-1.5 py-0.2 rounded bg-[#142B45] text-[#F28C28] text-[9px] font-mono">
                ON
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('painters');
              setControlsVisible(true);
              refreshPaintShopQueue();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border shadow-md transition-colors ${
              controlsVisible && activeTab === 'painters'
                ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                : 'bg-[#0E2035]/95 text-slate-200 border-white/20 hover:border-[#F28C28]'
            }`}
          >
            <Paintbrush className="w-3 h-3" />
            <span>Paint Shop Queue ({paintShopQueue.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setControlsVisible((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0E2035]/95 border border-white/20 text-[11px] font-semibold text-[#F28C28] hover:text-white cursor-pointer shadow-md"
          >
            {controlsVisible ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{controlsVisible ? 'Hide (H)' : 'Show (H)'}</span>
          </button>
        </div>

        {controlsVisible && activeTab === 'bay' && (
          <div className="w-full bg-[#0E2035]/95 border border-white/20 rounded-2xl px-4 py-2.5 shadow-2xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* 1. 5 Vehicle Models */}
              <div className="flex flex-wrap items-center gap-1">
                {(Object.keys(STUDIO_VEHICLE_SPECS) as StudioVehicleId[]).map((id) => {
                  const active = vehicleId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVehicleId(id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#F28C28] text-[#142B45]'
                          : 'bg-[#142B45] text-slate-200 hover:bg-[#1D3A5C] border border-white/15'
                      }`}
                    >
                      {STUDIO_VEHICLE_SPECS[id].shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* 2. Fleet Livery Base Paint Swatches */}
              <div className="flex items-center gap-1.5 border-l border-white/20 pl-3">
                {LIVERY_SWATCHES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={s.label}
                    aria-label={`Select ${s.label} livery`}
                    onClick={() => setSwatch(s)}
                    className={`w-5 h-5 rounded border-2 cursor-pointer transition-transform ${
                      swatch.id === s.id
                        ? 'border-[#F28C28] scale-110'
                        : 'border-white/35 hover:border-white'
                    }`}
                    style={{ backgroundColor: s.primaryHex }}
                  />
                ))}
              </div>

              {/* 3. Camera Presets & Interactive Engineering Actions */}
              <div className="flex flex-wrap items-center gap-1 border-l border-white/20 pl-3">
                {CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyCameraPreset(p)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      activePreset === p.id
                        ? 'bg-[#1D3A5C] text-[#F28C28] border border-[#F28C28]/60'
                        : 'bg-[#142B45] text-slate-300 hover:text-white border border-white/15'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setActionOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    actionOpen
                      ? 'bg-[#F28C28] text-[#142B45]'
                      : 'bg-[#142B45] text-slate-200 border border-white/15 hover:border-[#F28C28]'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>{spec.actionLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setXrayMode((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    xrayMode
                      ? 'bg-[#F28C28] text-[#142B45]'
                      : 'bg-[#142B45] text-slate-200 border border-white/15 hover:border-[#F28C28]'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>X-Ray</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    exploded
                      ? 'bg-[#F28C28] text-[#142B45]'
                      : 'bg-[#142B45] text-slate-200 border border-white/15 hover:border-[#F28C28]'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Explode</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLightsOn((v) => !v)}
                  title="Toggle Headlamps"
                  aria-label="Toggle vehicle headlamps"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    lightsOn
                      ? 'bg-[#F28C28]/25 text-[#F28C28] border border-[#F28C28]/60'
                      : 'bg-[#142B45] text-slate-300 border border-white/15'
                  }`}
                >
                  <Lightbulb className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowDimensions((v) => !v)}
                  title="Toggle Floor Dimension Guides"
                  aria-label="Toggle floor dimension guides"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    showDimensions
                      ? 'bg-[#F28C28] text-[#142B45]'
                      : 'bg-[#142B45] text-slate-300 border border-white/15'
                  }`}
                >
                  <Ruler className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoSpin((v) => !v)}
                  title="Turntable Rotation"
                  aria-label="Toggle turntable rotation"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    autoSpin
                      ? 'bg-[#F28C28] text-[#142B45]'
                      : 'bg-[#142B45] text-slate-300 border border-white/15'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={capturePngSnapshot}
                  title="Download 3D PNG Snapshot"
                  aria-label="Download 3D PNG snapshot"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#142B45] text-[#F28C28] border border-white/15 hover:border-[#F28C28] cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="pt-1.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <span>
                Chassis: <strong className="text-[#F28C28]">{spec.chassisExample}</strong> · L{' '}
                <span className="font-mono tabular-nums text-[#F28C28]">{spec.overallLengthMm}</span> · WB{' '}
                <span className="font-mono tabular-nums text-[#F28C28]">{spec.wheelbaseMm}</span> · GVW{' '}
                <span className="font-mono tabular-nums text-[#F28C28]">{spec.gvwTonnes}</span>
              </span>
              <span>Drag &amp; drop any .PNG anywhere on the bus to apply custom paint graphics</span>
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOM PNG LIVERY STUDIO */}
        {controlsVisible && activeTab === 'livery' && (
          <div className="w-full bg-[#0E2035]/95 border border-white/20 rounded-2xl px-4 py-3 shadow-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{customLivery ? 'Replace PNG File' : 'Upload Your PNG Design'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleApplySamplePng}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142B45] border border-white/20 text-slate-200 hover:border-[#F28C28] text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Try Sample PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTemplatePng}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142B45] border border-white/20 text-slate-200 hover:border-[#F28C28] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Bus Template PNG</span>
                </button>

                {customLivery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomLivery(null);
                      setLiveryToast(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-400/40 text-red-200 hover:bg-red-900/70 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Base Paint Swatches right inside Livery tab so transparent PNGs blend cleanly */}
                <div className="flex items-center gap-1 pr-2 border-r border-white/20">
                  <span className="text-[10px] text-slate-400 mr-1">Base Coat:</span>
                  {LIVERY_SWATCHES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      title={`Base coat: ${s.label}`}
                      onClick={() => setSwatch(s)}
                      className={`w-4 h-4 rounded border cursor-pointer ${
                        swatch.id === s.id ? 'border-[#F28C28] scale-110' : 'border-white/35'
                      }`}
                      style={{ backgroundColor: s.primaryHex }}
                    />
                  ))}
                </div>

                {customLivery && (
                  <button
                    type="button"
                    onClick={openSendToPaintersModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-[#0B1A2B] hover:bg-emerald-400 text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send to Workshop Painters</span>
                  </button>
                )}
              </div>
            </div>

            {customLivery ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/15 items-center">
                {/* Miniature Uploaded PNG Preview + Placement Zone */}
                <div className="lg:col-span-5 flex flex-wrap items-center gap-2.5">
                  <div
                    className="w-20 h-10 rounded-lg border border-white/20 flex items-center justify-center p-1 shrink-0"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #1E293B 25%, transparent 25%), linear-gradient(-45deg, #1E293B 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E293B 75%), linear-gradient(-45deg, transparent 75%, #1E293B 75%)',
                      backgroundSize: '10px 10px',
                      backgroundColor: '#0F172A',
                    }}
                  >
                    <img
                      src={customLivery.dataUrl}
                      alt={customLivery.fileName}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'full-side', label: 'Full Side' },
                        { id: 'lower-skirt', label: 'Lower Skirt' },
                        { id: 'full-wrap', label: 'Sides + Rear' },
                      ] as Array<{ id: LiveryPlacement; label: string }>
                    ).map((zone) => (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => updatePlacement(zone.id)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          customLivery.placement === zone.id
                            ? 'bg-[#F28C28] text-[#142B45]'
                            : 'bg-[#142B45] text-slate-300 border border-white/15'
                        }`}
                      >
                        {zone.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateTransform({
                          fitMode: (customLivery.transform.fitMode === 'contain' ? 'cover' : 'contain') as LiveryFitMode,
                        })
                      }
                      className="px-2 py-1 rounded text-[11px] font-semibold bg-[#142B45] text-[#F28C28] border border-white/15 cursor-pointer"
                    >
                      Fit: {customLivery.transform.fitMode}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTransform({ mirrorRightSide: !customLivery.transform.mirrorRightSide })
                      }
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer border ${
                        customLivery.transform.mirrorRightSide
                          ? 'bg-[#1D3A5C] text-[#F28C28] border-[#F28C28]/60'
                          : 'bg-[#142B45] text-slate-300 border-white/15'
                      }`}
                    >
                      {customLivery.transform.mirrorRightSide ? 'Mirrored Right' : 'Readable Both Sides'}
                    </button>
                  </div>
                </div>

                {/* Live Transform Sliders (Scale, X, Y, Opacity) */}
                <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                  <label className="space-y-0.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Scale</span>
                      <span className="font-mono text-[#F28C28]">
                        {Math.round(customLivery.transform.scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.02}
                      value={customLivery.transform.scale}
                      onChange={(e) => updateTransform({ scale: Number(e.target.value) })}
                      className="w-full accent-[#F28C28] cursor-pointer"
                    />
                  </label>

                  <label className="space-y-0.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Shift X</span>
                      <span className="font-mono text-[#F28C28]">
                        {Math.round(customLivery.transform.offsetX * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.45}
                      max={0.45}
                      step={0.02}
                      value={customLivery.transform.offsetX}
                      onChange={(e) => updateTransform({ offsetX: Number(e.target.value) })}
                      className="w-full accent-[#F28C28] cursor-pointer"
                    />
                  </label>

                  <label className="space-y-0.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Shift Y</span>
                      <span className="font-mono text-[#F28C28]">
                        {Math.round(customLivery.transform.offsetY * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.38}
                      max={0.38}
                      step={0.02}
                      value={customLivery.transform.offsetY}
                      onChange={(e) => updateTransform({ offsetY: Number(e.target.value) })}
                      className="w-full accent-[#F28C28] cursor-pointer"
                    />
                  </label>

                  <label className="space-y-0.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Opacity</span>
                      <span className="font-mono text-[#F28C28]">
                        {Math.round(customLivery.transform.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={1}
                      step={0.02}
                      value={customLivery.transform.opacity}
                      onChange={(e) => updateTransform({ opacity: Number(e.target.value) })}
                      className="w-full accent-[#F28C28] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  Upload your custom <strong className="text-white">.PNG</strong> livery graphic (transparent background supported) — it wraps immediately on the 3D {spec.shortLabel} so workshop painters can inspect exact placement &amp; download the raw PNG.
                </span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PAINT SHOP QUEUE (PAINTERS VIEW) */}
        {controlsVisible && activeTab === 'painters' && (
          <div className="w-full bg-[#0E2035]/95 border border-white/20 rounded-2xl px-4 py-3 shadow-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Paintbrush className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Workshop Paint Shop Queue — Customer PNG Designs</span>
                </p>
                <p className="text-[11px] text-slate-300">
                  Painters can click any design to inspect it live in 360° on the 3D bus, check paint hex codes, and download the raw PNG artwork.
                </p>
              </div>
              <Link
                to="/dashboard/manufacturer"
                className="px-3 py-1.5 rounded-lg bg-[#142B45] border border-white/20 text-[11px] font-semibold text-[#F28C28] hover:border-[#F28C28]"
              >
                Open Workshop ERP Portal →
              </Link>
            </div>

            {loadingQueue ? (
              <p className="text-xs text-slate-400 py-2">Loading submitted PNG designs...</p>
            ) : paintShopQueue.length === 0 ? (
              <div className="py-3 px-4 rounded-xl bg-[#142B45] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-300">
                  No custom PNG designs submitted to the paint shop yet. Upload a PNG in <strong>PNG Livery Studio</strong> and click <strong>Send to Workshop Painters</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('livery')}
                  className="px-3 py-1.5 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-bold cursor-pointer"
                >
                  Upload First PNG →
                </button>
              </div>
            ) : (
              <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
                {paintShopQueue.map((item) => (
                  <div
                    key={item._id}
                    className="min-w-[270px] max-w-[290px] shrink-0 rounded-xl bg-[#142B45] border border-white/15 p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#0B1A2B] border border-white/15 shrink-0 flex items-center justify-center">
                        <img
                          src={item.preview3DSnapshotDataUrl || item.artworkPngDataUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-mono text-[#F28C28] truncate">
                          {item.designCode} · {item.status}
                        </p>
                        <p className="text-xs font-bold text-white truncate">{item.title}</p>
                        <p className="text-[10px] text-slate-300 truncate">
                          {item.creatorName} · {STUDIO_VEHICLE_SPECS[item.vehicleId]?.shortLabel}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applySavedLiveryToBus(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-[11px] font-bold cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View on 3D Bus</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectSheetLivery(item)}
                        className="px-2.5 py-1 rounded-lg bg-[#0B1A2B] border border-white/20 text-slate-200 hover:border-[#F28C28] text-[11px] font-semibold cursor-pointer"
                      >
                        Paint Sheet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal 1: Submit PNG Design to Workshop Painters */}
      {customLivery && (
        <SubmitPaintShopModal
          open={submitModalOpen}
          onClose={() => setSubmitModalOpen(false)}
          spec={spec}
          swatch={swatch}
          customLivery={customLivery}
          preview3DDataUrl={capturedPreviewUrl}
          manufacturers={manufacturers}
          onSubmitted={(saved) => {
            setPaintShopQueue((prev) => [saved, ...prev.filter((p) => p._id !== saved._id)]);
            setCustomLivery((prev) =>
              prev
                ? {
                    ...prev,
                    loadedLiveryId: saved._id,
                    loadedDesignCode: saved.designCode,
                    loadedTitle: saved.title,
                    loadedCreatorName: saved.creatorName,
                    loadedPainterNotes: saved.painterNotes || '',
                    loadedStatus: saved.status,
                  }
                : prev
            );
            setLiveryToast(
              `Sent "${saved.title}" (${saved.designCode}) to ${saved.manufacturerName}! Painters can now inspect it in 3D & download the raw PNG.`
            );
            setActiveTab('painters');
          }}
        />
      )}

      {/* Modal 2: Painter Paint-Sheet & Raw PNG Spec Modal */}
      <PainterSpecSheetModal
        livery={inspectSheetLivery}
        onClose={() => setInspectSheetLivery(null)}
        onApplyTo3D={applySavedLiveryToBus}
        onReviewUpdated={(updated) => {
          setPaintShopQueue((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
          setInspectSheetLivery(updated);
          if (customLivery?.loadedLiveryId === updated._id) {
            setCustomLivery((prev) => (prev ? { ...prev, loadedStatus: updated.status } : prev));
          }
        }}
      />
    </div>
  );
}
