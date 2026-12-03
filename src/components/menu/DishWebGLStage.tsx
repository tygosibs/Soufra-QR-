import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Layers, RotateCw } from 'lucide-react';
import { MenuItem } from '../../types/soufra';

type DishModelKind = 'grill' | 'pizza' | 'breakfast' | 'drink' | 'dessert';
type PlateFinish = 'ceramic' | 'slate' | 'brass';
type CameraPreset = 'hero' | 'top' | 'close';

interface DishWebGLStageProps {
  item: MenuItem;
  isEn: boolean;
  compact?: boolean;
}

const _camTargetPos = new THREE.Vector3();
const _orbitTarget = new THREE.Vector3(0, 0.25, 0);

function detectDishKind(item: MenuItem): DishModelKind {
  const cat = (item.categoryId || '').toLowerCase();
  const text = `${item.nameEn} ${item.nameAr} ${item.descriptionEn} ${item.descriptionAr}`.toLowerCase();
  if (
    cat.includes('pizza') ||
    cat.includes('pasta') ||
    text.includes('pizza') ||
    text.includes('pasta') ||
    text.includes('بيتزا') ||
    text.includes('فطير') ||
    text.includes('مكرون')
  ) {
    return 'pizza';
  }
  if (
    cat.includes('drink') ||
    cat.includes('coffee') ||
    cat.includes('beverage') ||
    text.includes('latte') ||
    text.includes('coffee') ||
    text.includes('tea') ||
    text.includes('juice') ||
    text.includes('mojito') ||
    text.includes('قهو') ||
    text.includes('لاتي') ||
    text.includes('موهيتو') ||
    text.includes('عصير') ||
    text.includes('شاي')
  ) {
    return 'drink';
  }
  if (
    cat.includes('dessert') ||
    cat.includes('sweet') ||
    text.includes('kunafa') ||
    text.includes('cake') ||
    text.includes('dessert') ||
    text.includes('كناف') ||
    text.includes('أم علي') ||
    text.includes('ام علي') ||
    text.includes('مولتن') ||
    text.includes('حلوي') ||
    text.includes('تورت')
  ) {
    return 'dessert';
  }
  if (
    cat.includes('breakfast') ||
    cat.includes('appetizer') ||
    cat.includes('soup') ||
    cat.includes('salad') ||
    text.includes('breakfast') ||
    text.includes('salad') ||
    text.includes('soup') ||
    text.includes('فطار') ||
    text.includes('سلط') ||
    text.includes('شورب')
  ) {
    return 'breakfast';
  }
  return 'grill';
}

function createProceduralWoodTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(42,24,12,0.22)' : 'rgba(130,86,48,0.18)';
    ctx.lineWidth = 2 + (i % 5);
    ctx.beginPath();
    const y = (i / 90) * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + ((i % 7) - 3) * 5, 340, y - ((i % 5) - 2) * 5, 512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createGrillMarksTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8a4626';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60,22,8,0.25)' : 'rgba(180,105,58,0.18)';
    ctx.fillRect((i * 37) % 256, (i * 73) % 256, 4, 4);
  }
  ctx.strokeStyle = 'rgba(34, 15, 7, 0.78)';
  ctx.lineWidth = 10;
  for (let x = -128; x < 384; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createLatteArtTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#a46434';
  ctx.fillRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, '#c68853');
  grad.addColorStop(1, '#7c441f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f1e7';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(128, 76 + i * 24, 52 - i * 8, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const DishWebGLStage: React.FC<DishWebGLStageProps> = ({
  item,
  isEn,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isAr = !isEn;

  const [exploded, setExploded] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const [plateFinish, setPlateFinish] = useState<PlateFinish>('ceramic');
  const [camPreset, setCamPreset] = useState<CameraPreset>('hero');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({
    exploded: false,
    autoSpin: true,
    plateFinish: 'ceramic' as PlateFinish,
    camPreset: 'hero' as CameraPreset,
    presetDirty: false,
  });

  useEffect(() => {
    stateRef.current.exploded = exploded;
  }, [exploded]);

  useEffect(() => {
    stateRef.current.autoSpin = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    stateRef.current.plateFinish = plateFinish;
  }, [plateFinish]);

  const selectPreset = (preset: CameraPreset) => {
    setCamPreset(preset);
    stateRef.current.camPreset = preset;
    stateRef.current.presetDirty = true;
  };

  const dishKind = detectDishKind(item);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(container.clientWidth, 260);
    const height = Math.max(container.clientHeight, compact ? 240 : 340);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x161412, 0.045);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 2.35, 3.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(_orbitTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.1;
    controls.maxDistance = 6.8;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.enablePan = false;
    controls.addEventListener('start', () => {
      stateRef.current.presetDirty = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x3b2a1e, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(3.4, 5.2, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb36b, 0.9);
    rimLight.position.set(-3.2, 2.8, -3.5);
    scene.add(rimLight);

    const woodTex = createProceduralWoodTexture(renderer);
    const grillTex = createGrillMarksTexture(renderer);
    const latteTex = createLatteArtTexture(renderer);
    const shadowTex = createContactShadowTexture();

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const disposableTextures: THREE.Texture[] = [woodTex, grillTex, latteTex, shadowTex, envTex];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMaterials.push(m);
      return m;
    };

    const tableMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const tableMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.2, 3.3, 0.14, 48)),
      tableMat
    );
    tableMesh.position.y = -0.09;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    const shadowPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.2, 3.2)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.55,
        })
      )
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.01;
    scene.add(shadowPlane);

    const dishRoot = new THREE.Group();
    const baseGroup = new THREE.Group();
    const mainGroup = new THREE.Group();
    const garnishGroup = new THREE.Group();
    dishRoot.add(baseGroup, mainGroup, garnishGroup);
    scene.add(dishRoot);

    const plateMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfaf6ef,
        roughness: 0.18,
        metalness: 0.04,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    );

    const buildLathePlate = (radius: number, rimHeight: number) => {
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(radius * 0.68, 0),
        new THREE.Vector2(radius * 0.82, rimHeight * 0.35),
        new THREE.Vector2(radius, rimHeight),
        new THREE.Vector2(radius + 0.04, rimHeight),
        new THREE.Vector2(radius * 0.8, 0.02),
        new THREE.Vector2(0, 0.02),
      ];
      const geo = trackGeo(new THREE.LatheGeometry(pts, 48));
      const plate = new THREE.Mesh(geo, plateMat);
      plate.castShadow = true;
      plate.receiveShadow = true;
      return plate;
    };

    if (dishKind === 'pizza') {
      const boardMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.38, 1.38, 0.06, 48)),
        trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65, metalness: 0.04 }))
      );
      boardMesh.position.y = 0.03;
      boardMesh.receiveShadow = true;
      boardMesh.castShadow = true;
      baseGroup.add(boardMesh);

      const handleMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.055, 0.72)),
        trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 }))
      );
      handleMesh.position.set(0, 0.03, 1.56);
      baseGroup.add(handleMesh);

      const crust = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(1.06, 0.13, 18, 48)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.78 }))
      );
      crust.rotation.x = Math.PI / 2;
      crust.position.y = 0.14;
      crust.castShadow = true;
      mainGroup.add(crust);

      const cheese = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.04, 1.04, 0.07, 48)),
        trackMat(new THREE.MeshPhysicalMaterial({ color: 0xf6d36b, roughness: 0.34, clearcoat: 0.35 }))
      );
      cheese.position.y = 0.12;
      cheese.receiveShadow = true;
      mainGroup.add(cheese);

      const pepGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 20));
      const pepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b2219, roughness: 0.45 }));
      const pepCount = 12;
      const pepInst = new THREE.InstancedMesh(pepGeo, pepMat, pepCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < pepCount; i++) {
        const angle = (i / pepCount) * Math.PI * 2;
        const r = i % 2 === 0 ? 0.68 : 0.34;
        dummy.position.set(Math.cos(angle) * r, 0.175, Math.sin(angle) * r);
        dummy.rotation.y = angle;
        dummy.updateMatrix();
        pepInst.setMatrixAt(i, dummy.matrix);
      }
      pepInst.instanceMatrix.needsUpdate = true;
      pepInst.computeBoundingSphere();
      pepInst.castShadow = true;
      garnishGroup.add(pepInst);

      const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a32, roughness: 0.55 }));
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 12, 8)), leafMat);
        leaf.scale.set(1.4, 0.2, 0.7);
        leaf.position.set(Math.cos(angle) * 0.52, 0.2, Math.sin(angle) * 0.52);
        leaf.rotation.y = angle;
        garnishGroup.add(leaf);
      }
    } else if (dishKind === 'drink') {
      baseGroup.add(buildLathePlate(0.95, 0.14));

      const cupPts = [
        new THREE.Vector2(0, 0.05),
        new THREE.Vector2(0.36, 0.05),
        new THREE.Vector2(0.54, 0.42),
        new THREE.Vector2(0.62, 0.92),
        new THREE.Vector2(0.56, 0.92),
        new THREE.Vector2(0.47, 0.44),
        new THREE.Vector2(0.3, 0.12),
        new THREE.Vector2(0, 0.12),
      ];
      const cup = new THREE.Mesh(
        trackGeo(new THREE.LatheGeometry(cupPts, 44)),
        plateMat
      );
      cup.castShadow = true;
      mainGroup.add(cup);

      const handle = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.22, 0.045, 14, 28, Math.PI)),
        plateMat
      );
      handle.position.set(0.56, 0.54, 0);
      handle.rotation.z = -Math.PI / 2;
      mainGroup.add(handle);

      const crema = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.55, 0.53, 0.04, 40)),
        trackMat(new THREE.MeshStandardMaterial({ map: latteTex, roughness: 0.38 }))
      );
      crema.position.y = 0.84;
      mainGroup.add(crema);

      const spoonMat = trackMat(
        new THREE.MeshPhysicalMaterial({ color: 0xd8dce2, metalness: 0.95, roughness: 0.16, anisotropy: 0.7 })
      );
      const spoonStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.95, 12)), spoonMat);
      spoonStem.rotation.z = Math.PI / 2;
      spoonStem.rotation.y = 0.4;
      spoonStem.position.set(0.38, 0.12, 0.55);
      garnishGroup.add(spoonStem);
    } else if (dishKind === 'dessert') {
      baseGroup.add(buildLathePlate(1.22, 0.14));

      const kunafaMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.72, metalness: 0.05 })
      );
      const tart = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.34, 36)), kunafaMat);
      tart.position.y = 0.22;
      tart.castShadow = true;
      mainGroup.add(tart);

      const syrupRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.68, 0.035, 12, 36)),
        trackMat(new THREE.MeshPhysicalMaterial({ color: 0x4b2210, roughness: 0.18, clearcoat: 0.9 }))
      );
      syrupRing.rotation.x = Math.PI / 2;
      syrupRing.position.y = 0.39;
      mainGroup.add(syrupRing);

      const scoop = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.26, 24, 20)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.55 }))
      );
      scoop.position.set(0, 0.52, 0);
      scoop.castShadow = true;
      garnishGroup.add(scoop);

      const pistMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6ea63a, roughness: 0.6 }));
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const crumb = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.038, 0)), pistMat);
        crumb.position.set(Math.cos(a) * (0.28 + (i % 3) * 0.12), 0.41, Math.sin(a) * (0.28 + (i % 3) * 0.12));
        garnishGroup.add(crumb);
      }
    } else if (dishKind === 'breakfast') {
      baseGroup.add(buildLathePlate(1.36, 0.18));

      const bowlMat = trackMat(
        new THREE.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: 0.2, clearcoat: 0.8 })
      );
      const fillings = [0x8b4a26, 0xe8d9b8, 0x3b7d3e];
      const bowlAngles = [-0.6, 1.55, 3.65];
      bowlAngles.forEach((angle, idx) => {
        const bx = Math.cos(angle) * 0.55;
        const bz = Math.sin(angle) * 0.55;
        const bowlPts = [
          new THREE.Vector2(0, 0.05),
          new THREE.Vector2(0.24, 0.05),
          new THREE.Vector2(0.36, 0.28),
          new THREE.Vector2(0.32, 0.28),
          new THREE.Vector2(0.2, 0.1),
          new THREE.Vector2(0, 0.1),
        ];
        const bowl = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(bowlPts, 28)), bowlMat);
        bowl.position.set(bx, 0, bz);
        bowl.castShadow = true;
        mainGroup.add(bowl);

        const content = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.3, 0.24, 0.06, 24)),
          trackMat(new THREE.MeshStandardMaterial({ color: fillings[idx], roughness: 0.5 }))
        );
        content.position.set(bx, 0.21, bz);
        mainGroup.add(content);
      });

      const breadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a465, roughness: 0.82 }));
      for (let i = 0; i < 4; i++) {
        const wedge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 3)), breadMat);
        wedge.position.set(-0.2 + i * 0.12, 0.11 + i * 0.042, 0.45);
        wedge.rotation.y = i * 0.35;
        wedge.castShadow = true;
        garnishGroup.add(wedge);
      }
    } else {
      baseGroup.add(buildLathePlate(1.38, 0.18));

      const steakMat = trackMat(
        new THREE.MeshStandardMaterial({ map: grillTex, roughness: 0.46, metalness: 0.04 })
      );
      const steak1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.52, 0.2, 24)), steakMat);
      steak1.scale.set(1.25, 1, 0.85);
      steak1.position.set(-0.25, 0.16, -0.14);
      steak1.rotation.y = 0.3;
      steak1.castShadow = true;
      mainGroup.add(steak1);

      const koftaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b341c, roughness: 0.58 }));
      const rodMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0xd2d6dc, metalness: 0.92, roughness: 0.15 }));
      [-0.3, 0.02].forEach((zOff, idx) => {
        const kofta = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.11, 0.72, 6, 14)), koftaMat);
        kofta.rotation.z = Math.PI / 2;
        kofta.rotation.y = idx === 0 ? -0.25 : -0.18;
        kofta.position.set(0.32, 0.19, 0.28 + zOff);
        kofta.castShadow = true;
        mainGroup.add(kofta);

        const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 10)), rodMat);
        rod.rotation.z = Math.PI / 2;
        rod.rotation.y = kofta.rotation.y;
        rod.position.copy(kofta.position);
        mainGroup.add(rod);
      });

      const ramekin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.18, 24)),
        plateMat
      );
      ramekin.position.set(-0.62, 0.14, 0.48);
      ramekin.castShadow = true;
      garnishGroup.add(ramekin);

      const tahini = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 24)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xe6d4af, roughness: 0.35 }))
      );
      tahini.position.set(-0.62, 0.225, 0.48);
      garnishGroup.add(tahini);

      const herbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f7533, roughness: 0.55 }));
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), herbMat);
        leaf.scale.set(1.6, 0.3, 0.7);
        leaf.position.set(-0.2 + i * 0.08, 0.28, -0.14 + (i % 2) * 0.08);
        leaf.rotation.y = i * 0.5;
        garnishGroup.add(leaf);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let animFrame = 0;
    let disposed = false;
    let explodeAlpha = 0;
    let lastTime = performance.now();

    const applyPlateFinish = (finish: PlateFinish) => {
      if (finish === 'ceramic') {
        plateMat.color.setHex(0xfaf6ef);
        plateMat.metalness = 0.04;
        plateMat.roughness = 0.18;
      } else if (finish === 'slate') {
        plateMat.color.setHex(0x25282e);
        plateMat.metalness = 0.12;
        plateMat.roughness = 0.58;
      } else {
        plateMat.color.setHex(0xd4a24c);
        plateMat.metalness = 0.88;
        plateMat.roughness = 0.24;
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const s = stateRef.current;
      applyPlateFinish(s.plateFinish);

      const targetExplode = s.exploded ? 1 : 0;
      explodeAlpha = THREE.MathUtils.damp(explodeAlpha, targetExplode, 7.5, dt);
      mainGroup.position.y = explodeAlpha * 0.45;
      garnishGroup.position.y = explodeAlpha * 0.92;

      if (s.autoSpin) {
        dishRoot.rotation.y += dt * 0.35;
      }

      if (s.presetDirty) {
        if (s.camPreset === 'top') _camTargetPos.set(0, 4.4, 0.35);
        else if (s.camPreset === 'close') _camTargetPos.set(1.4, 1.35, 2.15);
        else _camTargetPos.set(0, 2.35, 3.8);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 6.5, dt);
        if (camera.position.distanceTo(_camTargetPos) < 0.02) {
          s.presetDirty = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            animFrame = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            animFrame = window.setTimeout(tick, 80);
          }
        };
        animFrame = window.setTimeout(poll, 5);
      } else {
        animFrame = requestAnimationFrame(tick);
      }
    };

    tick();

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, compact ? 240 : 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(animFrame);
      clearTimeout(animFrame);
      resizeObserver.disconnect();
      controls.dispose();
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, [dishKind, compact]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-stone-800 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black text-white">
      <div className="pointer-events-none absolute top-3 start-3 z-10 flex items-center gap-2 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
        <span>3D WebGL</span>
        <span className="text-zinc-400">·</span>
        <span className="text-zinc-200">
          {isAr ? 'اسحب للدوران 360°' : 'Drag to Orbit 360°'}
        </span>
      </div>

      <div
        ref={mountRef}
        className={`w-full cursor-grab active:cursor-grabbing ${
          compact ? 'h-60 sm:h-72' : 'h-80 sm:h-96'
        }`}
      />

      <div className="absolute bottom-3 left-1/2 z-10 flex w-[94%] max-w-xl -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-zinc-700 bg-zinc-900/95 px-3 py-0.5 text-[10px] font-semibold text-zinc-300 hover:text-white"
        >
          {dockCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>{dockCollapsed ? (isAr ? 'أدوات الـ 3D' : '3D Controls') : (isAr ? 'إخفاء' : 'Hide')}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-700/80 bg-zinc-900/95 px-3 py-2 text-[11px] shadow-xl">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition whitespace-nowrap ${
                  exploded
                    ? 'bg-amber-500 text-black'
                    : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>{isAr ? 'تفكيك الطبقات' : 'Explode'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoSpin((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition whitespace-nowrap ${
                  autoSpin
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                <RotateCw className="h-3 w-3" />
                <span>{isAr ? 'دوران' : 'Spin'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'ceramic', labelAr: 'خزف', labelEn: 'Ceramic', dot: '#faf6ef' },
                  { id: 'slate', labelAr: 'أردواز', labelEn: 'Slate', dot: '#2b2f36' },
                  { id: 'brass', labelAr: 'نحاس', labelEn: 'Brass', dot: '#d4a24c' },
                ] as const
              ).map((fin) => (
                <button
                  key={fin.id}
                  type="button"
                  onClick={() => setPlateFinish(fin.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition whitespace-nowrap ${
                    plateFinish === fin.id
                      ? 'bg-zinc-700 text-white ring-1 ring-amber-400/60'
                      : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: fin.dot }}
                  />
                  <span className="hidden sm:inline">{isAr ? fin.labelAr : fin.labelEn}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Camera className="h-3 w-3 text-zinc-400 me-0.5 hidden sm:inline" />
              {(
                [
                  { id: 'hero', labelAr: '3/4', labelEn: '3/4' },
                  { id: 'top', labelAr: 'علوي', labelEn: 'Top' },
                  { id: 'close', labelAr: 'قريب', labelEn: 'Zoom' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => selectPreset(cam.id)}
                  className={`rounded-md px-2 py-1 font-semibold transition whitespace-nowrap ${
                    camPreset === cam.id
                      ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {isAr ? cam.labelAr : cam.labelEn}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
