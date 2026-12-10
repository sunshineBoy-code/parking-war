<script setup lang="ts">
import { onBeforeUnmount, ref, watch, nextTick } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useGameStore } from '../stores/game';

const store = useGameStore();
const canvasHost = ref<HTMLDivElement | null>(null);

const autoRotate = ref(true);
const lightsOn = ref(true);
const activeCameraPreset = ref<'front45' | 'side' | 'rear' | 'top'>('front45');
const previewColor = ref('#38bdf8');

const SHOWROOM_PAINTS = [
  { name: '极光红', hex: '#ef4444' },
  { name: '熔岩橙', hex: '#f97316' },
  { name: '赛道黄', hex: '#eab308' },
  { name: '曼岛绿', hex: '#10b981' },
  { name: '冰川蓝', hex: '#38bdf8' },
  { name: '皇家靛', hex: '#4f46e5' },
  { name: '珍珠白', hex: '#f1f5f9' },
  { name: '曜石黑', hex: '#1e293b' },
];

const CAMERA_PRESETS: Record<
  'front45' | 'side' | 'rear' | 'top',
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front45: { pos: [4.6, 1.95, 4.4], target: [0, 0.55, 0] },
  side: { pos: [0.1, 1.3, 5.8], target: [0, 0.55, 0] },
  rear: { pos: [-4.6, 1.85, -3.9], target: [0, 0.55, 0] },
  top: { pos: [0.2, 6.2, 1.6], target: [0, 0.3, 0] },
};

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let animFrameId = 0;
let resizeObserver: ResizeObserver | null = null;
let bodyMaterial: THREE.MeshPhysicalMaterial | null = null;
let headlightMaterials: THREE.MeshStandardMaterial[] = [];
let taillightMaterials: THREE.MeshStandardMaterial[] = [];
let lightBeams: THREE.Mesh[] = [];
let targetCamPos: THREE.Vector3 | null = null;
let targetCtrlLook: THREE.Vector3 | null = null;

interface CarProfileConfig {
  length: number;
  width: number;
  bodyHeight: number;
  cabinHeight: number;
  hoodLength: number;
  rearOverhang: number;
  wheelRadius: number;
  wheelBaseHalf: number;
  hasWing: boolean;
  wingHeight: number;
  isWedge: boolean;
  isBoxy: boolean;
}

function getProfileConfig(code: string): CarProfileConfig {
  switch (code) {
    case 'mini_box':
      return {
        length: 3.1,
        width: 1.6,
        bodyHeight: 0.62,
        cabinHeight: 0.66,
        hoodLength: 0.48,
        rearOverhang: 0.25,
        wheelRadius: 0.3,
        wheelBaseHalf: 0.96,
        hasWing: false,
        wingHeight: 0,
        isWedge: false,
        isBoxy: true,
      };
    case 'city_hatch':
      return {
        length: 3.85,
        width: 1.78,
        bodyHeight: 0.56,
        cabinHeight: 0.52,
        hoodLength: 0.92,
        rearOverhang: 0.4,
        wheelRadius: 0.34,
        wheelBaseHalf: 1.22,
        hasWing: true,
        wingHeight: 0.08,
        isWedge: false,
        isBoxy: false,
      };
    case 'volt_sedan':
      return {
        length: 4.35,
        width: 1.86,
        bodyHeight: 0.52,
        cabinHeight: 0.45,
        hoodLength: 1.15,
        rearOverhang: 0.65,
        wheelRadius: 0.35,
        wheelBaseHalf: 1.38,
        hasWing: false,
        wingHeight: 0,
        isWedge: false,
        isBoxy: false,
      };
    case 'frog_gt':
      return {
        length: 4.35,
        width: 1.94,
        bodyHeight: 0.46,
        cabinHeight: 0.42,
        hoodLength: 1.18,
        rearOverhang: 0.75,
        wheelRadius: 0.36,
        wheelBaseHalf: 1.32,
        hasWing: true,
        wingHeight: 0.32,
        isWedge: true,
        isBoxy: false,
      };
    case 'bull_v12':
      return {
        length: 4.55,
        width: 2.04,
        bodyHeight: 0.42,
        cabinHeight: 0.35,
        hoodLength: 1.36,
        rearOverhang: 0.85,
        wheelRadius: 0.37,
        wheelBaseHalf: 1.4,
        hasWing: true,
        wingHeight: 0.28,
        isWedge: true,
        isBoxy: false,
      };
    case 'prancing_hyper':
      return {
        length: 4.62,
        width: 2.08,
        bodyHeight: 0.4,
        cabinHeight: 0.34,
        hoodLength: 1.4,
        rearOverhang: 0.88,
        wheelRadius: 0.38,
        wheelBaseHalf: 1.44,
        hasWing: true,
        wingHeight: 0.24,
        isWedge: true,
        isBoxy: false,
      };
    default:
      return {
        length: 4.1,
        width: 1.82,
        bodyHeight: 0.52,
        cabinHeight: 0.48,
        hoodLength: 1.05,
        rearOverhang: 0.58,
        wheelRadius: 0.34,
        wheelBaseHalf: 1.28,
        hasWing: false,
        wingHeight: 0,
        isWedge: false,
        isBoxy: false,
      };
  }
}

function build3DCar(code: string, paintHex: string): THREE.Group {
  const cfg = getProfileConfig(code);
  const carGroup = new THREE.Group();
  headlightMaterials = [];
  taillightMaterials = [];
  lightBeams = [];

  bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    metalness: 0.7,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.45,
    roughness: 0.52,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.15,
    roughness: 0.06,
    transmission: 0.45,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.12,
  });

  const halfL = cfg.length / 2;
  const baseY = cfg.wheelRadius * 0.72;

  // 1. 车身主轮廓
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-halfL, baseY);
  bodyShape.lineTo(halfL, baseY);
  bodyShape.lineTo(halfL, baseY + cfg.bodyHeight * (cfg.isWedge ? 0.52 : 0.78));
  bodyShape.lineTo(halfL - cfg.hoodLength, baseY + cfg.bodyHeight);
  const roofStart = halfL - cfg.hoodLength - (cfg.isBoxy ? 0.32 : 0.65);
  const roofEnd = -halfL + cfg.rearOverhang + (cfg.isBoxy ? 0.12 : 0.55);
  bodyShape.lineTo(roofStart, baseY + cfg.bodyHeight + cfg.cabinHeight);
  bodyShape.lineTo(roofEnd, baseY + cfg.bodyHeight + cfg.cabinHeight * (cfg.isWedge ? 0.86 : 1));
  bodyShape.lineTo(-halfL + 0.08, baseY + cfg.bodyHeight * 0.96);
  bodyShape.lineTo(-halfL, baseY + cfg.bodyHeight * 0.55);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: cfg.width - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -(cfg.width - 0.16) / 2);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  carGroup.add(bodyMesh);

  // 2. 深色玻璃座舱罩
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(halfL - cfg.hoodLength + 0.04, baseY + cfg.bodyHeight - 0.02);
  cabinShape.lineTo(roofStart + 0.02, baseY + cfg.bodyHeight + cfg.cabinHeight - 0.04);
  cabinShape.lineTo(roofEnd - 0.02, baseY + cfg.bodyHeight + cfg.cabinHeight * (cfg.isWedge ? 0.84 : 0.96));
  cabinShape.lineTo(-halfL + cfg.rearOverhang * 0.6, baseY + cfg.bodyHeight - 0.02);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cfg.width - 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  cabinGeo.translate(0, 0, -(cfg.width - 0.24) / 2);
  carGroup.add(new THREE.Mesh(cabinGeo, glassMat));

  // 3. 碳纤底盘包围 + 前进气格栅
  const skirtMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.length + 0.06, 0.12, cfg.width + 0.04),
    darkTrimMat,
  );
  skirtMesh.position.set(0, baseY + 0.04, 0);
  skirtMesh.castShadow = true;
  carGroup.add(skirtMesh);

  const grilleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, cfg.bodyHeight * 0.34, cfg.width * 0.56),
    darkTrimMat,
  );
  grilleMesh.position.set(halfL + 0.04, baseY + cfg.bodyHeight * 0.32, 0);
  carGroup.add(grilleMesh);

  // 4. 左右后视镜
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.2), bodyMaterial);
    mirror.position.set(
      halfL - cfg.hoodLength - 0.12,
      baseY + cfg.bodyHeight + 0.08,
      side * (cfg.width / 2 + 0.04),
    );
    carGroup.add(mirror);
  }

  // 5. LED 大灯 + 远光光锥 + 贯穿式 LED 尾灯
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: lightsOn.value ? 3.4 : 0.1,
  });
  headlightMaterials.push(headMat);

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff1e42,
    emissiveIntensity: lightsOn.value ? 3.2 : 0.15,
  });
  taillightMaterials.push(tailMat);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.34), headMat);
    hl.position.set(halfL + 0.03, baseY + cfg.bodyHeight * 0.54, side * (cfg.width * 0.33));
    carGroup.add(hl);

    const beamGeo = new THREE.ConeGeometry(0.55, 2.6, 20, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(halfL + 1.32, baseY + cfg.bodyHeight * 0.45, side * (cfg.width * 0.33));
    beam.visible = lightsOn.value;
    lightBeams.push(beam);
    carGroup.add(beam);
  }

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, cfg.width * 0.78), tailMat);
  tailBar.position.set(-halfL - 0.03, baseY + cfg.bodyHeight * 0.65, 0);
  carGroup.add(tailBar);

  for (const side of [-1, 1]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16), chromeMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-halfL - 0.04, baseY + 0.09, side * (cfg.width * 0.28));
    carGroup.add(exhaust);
  }

  // 6. 赛道尾翼
  if (cfg.hasWing) {
    const wingY = baseY + cfg.bodyHeight + cfg.wingHeight;
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.045, cfg.width * 0.92),
      darkTrimMat,
    );
    wingBlade.position.set(-halfL + 0.24, wingY, 0);
    wingBlade.rotation.z = 0.08;
    wingBlade.castShadow = true;
    carGroup.add(wingBlade);

    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, cfg.wingHeight + 0.08, 0.045),
        darkTrimMat,
      );
      strut.position.set(
        -halfL + 0.24,
        baseY + cfg.bodyHeight + cfg.wingHeight / 2,
        side * (cfg.width * 0.3),
      );
      carGroup.add(strut);
    }
  }

  // 7. 四个高精度车轮（橡胶胎 + 五辐金属轮毂 + 红色运动卡钳）
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.5 });

  const wheelPositions: Array<[number, number]> = [
    [cfg.wheelBaseHalf, cfg.width / 2 - 0.04],
    [cfg.wheelBaseHalf, -(cfg.width / 2 - 0.04)],
    [-cfg.wheelBaseHalf, cfg.width / 2 - 0.04],
    [-cfg.wheelBaseHalf, -(cfg.width / 2 - 0.04)],
  ];

  for (const [wx, wz] of wheelPositions) {
    const wg = new THREE.Group();
    wg.position.set(wx, cfg.wheelRadius, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.wheelRadius, cfg.wheelRadius, 0.26, 28),
      tireMat,
    );
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.wheelRadius * 0.68, cfg.wheelRadius * 0.68, 0.275, 20),
      chromeMat,
    );
    rim.rotation.x = Math.PI / 2;
    wg.add(rim);

    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.wheelRadius * 1.2, 0.045, 0.285),
        darkTrimMat,
      );
      spoke.rotation.z = (i * Math.PI) / 5;
      wg.add(spoke);
    }

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), caliperMat);
    caliper.position.set(-0.08, 0.04, wz > 0 ? 0.06 : -0.06);
    wg.add(caliper);

    carGroup.add(wg);
  }

  return carGroup;
}

function initShowroom() {
  cleanupShowroom();
  const host = canvasHost.value;
  const payload = store.car3DPreview;
  if (!host || !payload) return;

  previewColor.value = payload.customColor || payload.color;
  activeCameraPreset.value = 'front45';

  const width = host.clientWidth || 720;
  const height = host.clientHeight || 460;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060a12);
  scene.fog = new THREE.FogExp2(0x060a12, 0.042);

  camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(4.6, 1.95, 4.4);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  host.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.6));

  const spotLight = new THREE.SpotLight(0xffffff, 90, 26, Math.PI / 4, 0.45, 1.35);
  spotLight.position.set(4.2, 7.8, 4.2);
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(1024, 1024);
  spotLight.shadow.bias = -0.0004;
  scene.add(spotLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
  rimLight.position.set(-5, 3.6, -4);
  scene.add(rimLight);

  // 车展顶部柔光灯带
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (const zOff of [-1.5, 1.5]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.06, 0.22), stripMat);
    strip.position.set(0, 4.5, zOff);
    scene.add(strip);
  }

  // 圆形金属旋转展台
  const stageGroup = new THREE.Group();
  const stageTop = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.6, 0.22, 64),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.18 }),
  );
  stageTop.position.y = -0.11;
  stageTop.receiveShadow = true;
  stageGroup.add(stageTop);

  const neonRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.43, 0.035, 16, 80),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.3,
    }),
  );
  neonRing.rotation.x = Math.PI / 2;
  stageGroup.add(neonRing);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(24, 64),
    new THREE.MeshStandardMaterial({ color: 0x050810, metalness: 0.55, roughness: 0.42 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.22;
  floor.receiveShadow = true;
  scene.add(floor);

  stageGroup.add(build3DCar(payload.code, previewColor.value));
  scene.add(stageGroup);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.0;
  controls.maxDistance = 10.5;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.target.set(0, 0.55, 0);
  controls.autoRotate = autoRotate.value;
  controls.autoRotateSpeed = 1.6;
  controls.update();

  controls.addEventListener('start', () => {
    targetCamPos = null;
    targetCtrlLook = null;
  });

  const animate = () => {
    animFrameId = requestAnimationFrame(animate);
    if (controls) {
      controls.autoRotate = autoRotate.value;
      if (targetCamPos && targetCtrlLook && camera) {
        camera.position.lerp(targetCamPos, 0.09);
        controls.target.lerp(targetCtrlLook, 0.09);
        if (camera.position.distanceTo(targetCamPos) < 0.05) {
          targetCamPos = null;
          targetCtrlLook = null;
        }
      }
      controls.update();
    }
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  };
  animate();

  resizeObserver = new ResizeObserver(() => {
    if (!host || !renderer || !camera) return;
    const w = host.clientWidth || 720;
    const h = host.clientHeight || 460;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(host);
}

function cleanupShowroom() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  animFrameId = 0;
  resizeObserver?.disconnect();
  resizeObserver = null;
  controls?.dispose();
  controls = null;
  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }
  scene = null;
  camera = null;
  bodyMaterial = null;
}

function selectCamera(preset: 'front45' | 'side' | 'rear' | 'top') {
  activeCameraPreset.value = preset;
  const p = CAMERA_PRESETS[preset];
  targetCamPos = new THREE.Vector3(...p.pos);
  targetCtrlLook = new THREE.Vector3(...p.target);
}

function selectPaint(hex: string) {
  previewColor.value = hex;
  if (bodyMaterial) {
    bodyMaterial.color.set(hex);
  }
}

watch(lightsOn, (val) => {
  for (const m of headlightMaterials) m.emissiveIntensity = val ? 3.4 : 0.1;
  for (const m of taillightMaterials) m.emissiveIntensity = val ? 3.2 : 0.15;
  for (const b of lightBeams) b.visible = val;
});

watch(
  () => store.car3DPreview,
  async (val) => {
    if (val) {
      await nextTick();
      initShowroom();
    } else {
      cleanupShowroom();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  cleanupShowroom();
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="store.car3DPreview"
      class="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      @click.self="store.closeCar3D()"
    >
      <div class="w-full max-w-4xl bg-slate-950 border border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        <!-- 顶部车展标题栏 -->
        <div class="px-5 py-3.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
              3D 车展展厅
            </span>
            <h3 class="font-extrabold text-white text-base sm:text-lg truncate">
              {{ store.car3DPreview.name }}
            </h3>
            <span
              v-if="store.car3DPreview.plateNumber"
              :class="[
                'hidden sm:inline-block text-xs font-mono px-2 py-0.5 rounded font-bold',
                store.car3DPreview.isLuckyPlate
                  ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950'
                  : 'bg-blue-600 text-white',
              ]"
            >
              {{ store.car3DPreview.plateNumber }}
            </span>
          </div>

          <button
            @click="store.closeCar3D()"
            class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-lg transition"
          >
            &times;
          </button>
        </div>

        <!-- 3D 交互画布区 -->
        <div class="relative w-full h-[380px] sm:h-[460px] bg-[#060a12]">
          <div ref="canvasHost" class="w-full h-full cursor-grab active:cursor-grabbing"></div>

          <!-- 左上角操作提示 -->
          <div class="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur text-[11px] text-slate-300 border border-white/10">
            🖱️ 左键 360° 拖拽旋转 · 滚轮缩放赏车
          </div>

          <!-- 右上角视角切换栏 -->
          <div class="absolute top-3 right-3 flex items-center gap-1 bg-black/60 backdrop-blur p-1 rounded-xl border border-white/10">
            <button
              v-for="item in [
                { id: 'front45', label: '前45°' },
                { id: 'side', label: '侧面' },
                { id: 'rear', label: '车尾' },
                { id: 'top', label: '俯视' },
              ]"
              :key="item.id"
              @click="selectCamera(item.id as any)"
              :class="[
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition',
                activeCameraPreset === item.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white',
              ]"
            >
              {{ item.label }}
            </button>
          </div>

          <!-- 左下角开关按钮 -->
          <div class="absolute bottom-3 left-3 flex items-center gap-2">
            <button
              @click="autoRotate = !autoRotate"
              :class="[
                'px-3 py-1.5 rounded-lg text-xs font-semibold border backdrop-blur transition',
                autoRotate
                  ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                  : 'bg-black/50 border-white/15 text-slate-300',
              ]"
            >
              🔄 {{ autoRotate ? '展台旋转中' : '已暂停旋转' }}
            </button>
            <button
              @click="lightsOn = !lightsOn"
              :class="[
                'px-3 py-1.5 rounded-lg text-xs font-semibold border backdrop-blur transition',
                lightsOn
                  ? 'bg-sky-400/20 border-sky-400/50 text-sky-300'
                  : 'bg-black/50 border-white/15 text-slate-300',
              ]"
            >
              💡 {{ lightsOn ? '车灯已开启' : '车灯已关闭' }}
            </button>
          </div>
        </div>

        <!-- 底部车展参数铭牌 + 在线试漆条 -->
        <div class="px-5 py-4 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-4 text-xs">
            <div v-if="store.car3DPreview.tier">
              <span class="text-slate-500">车型级别：</span>
              <strong class="text-slate-200">{{ store.car3DPreview.tier }}</strong>
            </div>
            <div v-if="store.car3DPreview.engineLevel">
              <span class="text-slate-500">引擎改装：</span>
              <strong class="text-indigo-300">Lv.{{ store.car3DPreview.engineLevel }}</strong>
            </div>
            <div v-if="store.car3DPreview.incomePerMin">
              <span class="text-slate-500">收益速率：</span>
              <strong class="text-amber-300">{{ store.car3DPreview.incomePerMin }} 金币/分钟</strong>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <span class="text-xs text-slate-400">展厅试漆：</span>
            <button
              v-for="p in SHOWROOM_PAINTS"
              :key="p.hex"
              @click="selectPaint(p.hex)"
              :title="p.name"
              :class="[
                'w-5 h-5 rounded-full border-2 transition',
                previewColor.toLowerCase() === p.hex.toLowerCase()
                  ? 'border-white scale-125 shadow'
                  : 'border-white/25 hover:scale-110',
              ]"
              :style="{ backgroundColor: p.hex }"
            ></button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
