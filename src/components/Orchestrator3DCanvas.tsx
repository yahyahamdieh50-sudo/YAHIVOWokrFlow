import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import type { AgentConfig, AgentId, AutopilotMode } from '../types/orchestrator';

interface Orchestrator3DCanvasProps {
  agents: AgentConfig[];
  autopilotActive: boolean;
  autopilotMode: AutopilotMode;
  emergencyStopped: boolean;
  onSelectAgent?: (agentId: AgentId) => void;
}

const AGENT_COLORS: Record<AgentId, number> = {
  supervisor: 0x3b82f6,
  customer_service: 0x10b981,
  sales: 0xf59e0b,
  order_management: 0x6366f1,
  delivery: 0x06b6d4,
  marketing: 0xec4899,
  advertising: 0xf97316,
  finance_analytics: 0x14b8a6,
  career_ai: 0x22c55e,
};

function createStudioFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric calibration rings at center tile
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.22)';
  ctx.lineWidth = 3;
  for (const r of [160, 320, 440]) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
  grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.25)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSupervisorCore(shadowTex: THREE.CanvasTexture, isSoftwareGl: boolean): {
  group: THREE.Group;
  rings: THREE.Mesh[];
  coreCrystal: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'agent-supervisor';
  group.userData.agentId = 'supervisor';

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.28,
  });
  const brushedBrass = new THREE.MeshStandardMaterial({
    color: 0xd4a853,
    metalness: 0.88,
    roughness: 0.24,
  });
  const glassDomeMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.15,
        roughness: 0.16,
        transparent: true,
        opacity: 0.45,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        metalness: 0.05,
        roughness: 0.12,
        transmission: 0.62,
        thickness: 0.4,
        ior: 1.45,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.82,
      });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.2,
    metalness: 0.35,
    roughness: 0.18,
  });

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  group.add(shadowPlane);

  // Octagonal stepped plinth (3 composite tiers)
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.28, 8), darkMetal);
  baseLower.position.y = 0.14;
  baseLower.castShadow = true;
  baseLower.receiveShadow = true;
  group.add(baseLower);

  const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.42, 0.09, 24), brushedBrass);
  brassCollar.position.y = 0.32;
  brassCollar.castShadow = true;
  group.add(brassCollar);

  const turretMid = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.24, 0.38, 16), darkMetal);
  turretMid.position.y = 0.55;
  turretMid.castShadow = true;
  turretMid.receiveShadow = true;
  group.add(turretMid);

  // 4 Structural buttress ribs
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.42), darkMetal);
    rib.position.set(Math.cos(angle) * 1.12, 0.46, Math.sin(angle) * 1.12);
    rib.rotation.y = -angle + Math.PI / 2;
    rib.castShadow = true;
    group.add(rib);
  }

  // Frosted glass housing dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.86, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    glassDomeMat
  );
  dome.position.y = 0.72;
  group.add(dome);

  // Inner floating Supervisor polyhedron
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), coreMat);
  coreCrystal.position.y = 1.28;
  coreCrystal.castShadow = true;
  group.add(coreCrystal);

  // Two counter-rotating calibrated orbital rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.036, 12, 48), brushedBrass);
  ring1.position.y = 1.28;
  ring1.rotation.x = Math.PI / 2.6;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.025, 10, 48), coreMat);
  ring2.position.y = 1.28;
  ring2.rotation.x = -Math.PI / 3.2;
  ring2.rotation.z = Math.PI / 5;
  group.add(ring2);

  group.traverse((obj) => {
    obj.userData.agentId = 'supervisor';
  });

  return { group, rings: [ring1, ring2], coreCrystal, coreMat };
}

function buildAgentStation(
  agent: AgentConfig,
  accentHex: number,
  index: number,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; beacon: THREE.Mesh; beaconMat: THREE.MeshStandardMaterial; cap: THREE.Object3D } {
  const group = new THREE.Group();
  group.name = `agent-${agent.id}`;

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.84,
    roughness: 0.25,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: agent.enabled ? 0.95 : 0.15,
    metalness: 0.25,
    roughness: 0.2,
  });

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  group.add(shadow);

  // Pedestal base
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.74, 0.2, 6), chassisMat);
  plinth.position.y = 0.1;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Metallic collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.08, 16), trimMat);
  collar.position.y = 0.24;
  group.add(collar);

  // Tower column
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.62, 12), chassisMat);
  column.position.y = 0.58;
  column.castShadow = true;
  column.receiveShadow = true;
  group.add(column);

  // Illuminated status ring
  const beacon = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 10, 28), beaconMat);
  beacon.rotation.x = Math.PI / 2;
  beacon.position.y = 0.92;
  group.add(beacon);

  // Distinctive silhouette top cap per specialized agent
  let cap: THREE.Mesh;
  if (index % 3 === 0) {
    cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), beaconMat);
  } else if (index % 3 === 1) {
    cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), beaconMat);
    cap.rotation.set(0.4, 0.6, 0.2);
  } else {
    cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.52, 6), beaconMat);
  }
  cap.position.y = 1.24;
  cap.castShadow = true;
  group.add(cap);

  group.traverse((obj) => {
    obj.userData.agentId = agent.id;
  });

  return { group, beacon, beaconMat, cap };
}

export const Orchestrator3DCanvas: React.FC<Orchestrator3DCanvasProps> = ({
  agents,
  autopilotActive,
  autopilotMode,
  emergencyStopped,
  onSelectAgent,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>('supervisor');
  const [dockOpen, setDockOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<'overview' | 'supervisor' | 'ring'>('overview');

  const stateRef = useRef({
    autopilotActive,
    emergencyStopped,
    agents,
    cameraPreset,
    selectedAgentId,
  });
  stateRef.current = { autopilotActive, emergencyStopped, agents, cameraPreset, selectedAgentId };

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) || agents[0],
    [agents, selectedAgentId]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.Fog(0x0b1120, 14, 34);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 6.8, 10.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const glCtx = renderer.getContext();
    const dbg = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glName = dbg ? String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(glName);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // PBR Environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Studio Lighting: cool HemisphereLight + warm Directional key light with tight frustum
    const hemiLight = new THREE.HemisphereLight(0xb8d8ff, 0x1e293b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3de, 1.85);
    keyLight.position.set(7.5, 11.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = 8.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rimLight.position.set(-8, 6, -7);
    scene.add(rimLight);

    // Calibrated Studio Floor
    const floorTex = createStudioFloorTexture();
    floorTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.72,
        metalness: 0.18,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createContactShadowTexture();

    // Central AI Supervisor Core
    const supervisor = buildSupervisorCore(shadowTex, isSoftwareGl);
    scene.add(supervisor.group);

    // 7 Specialized Orbiting Agent Stations + Optical Data Conduits
    const orbitingAgents = agents.filter((a) => a.id !== 'supervisor');
    const ringRadius = 4.6;
    const stationEntries: Array<{
      id: AgentId;
      position: THREE.Vector3;
      curve: THREE.CatmullRomCurve3;
      cap: THREE.Object3D;
      beaconMat: THREE.MeshStandardMaterial;
    }> = [];
    const clickableRoots: THREE.Object3D[] = [supervisor.group];

    orbitingAgents.forEach((agent, idx) => {
      const angle = (idx / Math.max(orbitingAgents.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const pos = new THREE.Vector3(Math.cos(angle) * ringRadius, 0, Math.sin(angle) * ringRadius);
      const accent = AGENT_COLORS[agent.id] || 0x3b82f6;
      const station = buildAgentStation(agent, accent, idx, shadowTex);
      station.group.position.copy(pos);
      scene.add(station.group);
      clickableRoots.push(station.group);

      // Curved optical conduit from station to Supervisor core
      const midPoint = new THREE.Vector3(pos.x * 0.52, 0.95, pos.z * 0.52);
      const startPt = new THREE.Vector3(pos.x * 0.85, 0.55, pos.z * 0.85);
      const endPt = new THREE.Vector3(Math.cos(angle) * 1.28, 0.72, Math.sin(angle) * 1.28);
      const curve = new THREE.CatmullRomCurve3([startPt, midPoint, endPt]);
      const conduitGeo = new THREE.TubeGeometry(curve, 24, 0.038, 8, false);
      const conduitMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: accent,
        emissiveIntensity: 0.25,
        metalness: 0.6,
        roughness: 0.35,
      });
      const conduitMesh = new THREE.Mesh(conduitGeo, conduitMat);
      scene.add(conduitMesh);

      stationEntries.push({
        id: agent.id,
        position: pos,
        curve,
        cap: station.cap,
        beaconMat: station.beaconMat,
      });
    });

    // Instanced Data Packets traveling across conduits (2 packets per station)
    const packetsPerConduit = 2;
    const totalPackets = Math.max(1, stationEntries.length * packetsPerConduit);
    const packetGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const packetMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
      roughness: 0.15,
      metalness: 0.2,
    });
    const packetInstances = new THREE.InstancedMesh(packetGeo, packetMat, totalPackets);
    packetInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const dummy = new THREE.Object3D();
    const scratchPos = new THREE.Vector3();
    for (let i = 0; i < totalPackets; i++) {
      dummy.position.set(0, 0.6, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      packetInstances.setMatrixAt(i, dummy.matrix);
    }
    packetInstances.instanceMatrix.needsUpdate = true;
    packetInstances.computeBoundingSphere();
    scene.add(packetInstances);

    // Damped OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 4.2;
    controls.maxDistance = 18;
    controls.target.set(0, 0.9, 0);

    // Camera transition target refs
    const desiredCamPos = new THREE.Vector3(0, 6.8, 10.6);
    const desiredTarget = new THREE.Vector3(0, 0.9, 0);
    let userDragging = false;
    let shouldLerpCamera = false;

    const onControlsStart = () => {
      userDragging = true;
      shouldLerpCamera = false;
    };
    const onControlsEnd = () => {
      userDragging = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    // Raycaster for clicking any 3D agent station
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableRoots, true);
      if (hits.length > 0) {
        const hitAgentId = hits[0].object.userData.agentId as AgentId | undefined;
        if (hitAgentId) {
          setSelectedAgentId(hitAgentId);
          onSelectAgent?.(hitAgentId);
          if (hitAgentId === 'supervisor') {
            desiredTarget.set(0, 1.1, 0);
            desiredCamPos.set(0, 3.8, 5.8);
          } else {
            const st = stationEntries.find((s) => s.id === hitAgentId);
            if (st) {
              desiredTarget.set(st.position.x, 1.0, st.position.z);
              desiredCamPos.set(st.position.x * 1.55, 3.4, st.position.z * 1.55);
            }
          }
          shouldLerpCamera = true;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Track preset changes cleanly inside animation loop
    let lastPreset = stateRef.current.cameraPreset;

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let disposed = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const afterDraw = (fn: () => void) => {
      if (isSoftwareGl) {
        timerId = setTimeout(fn, 120);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const { autopilotActive: active, emergencyStopped: stopped, cameraPreset: preset } = stateRef.current;

      // Apply camera preset transitions
      if (preset !== lastPreset) {
        lastPreset = preset;
        if (preset === 'overview') {
          desiredTarget.set(0, 0.9, 0);
          desiredCamPos.set(0, 6.8, 10.6);
        } else if (preset === 'supervisor') {
          desiredTarget.set(0, 1.2, 0);
          desiredCamPos.set(0, 3.6, 5.4);
        } else {
          desiredTarget.set(0, 0.7, 0);
          desiredCamPos.set(8.6, 5.6, 8.6);
        }
        shouldLerpCamera = true;
      }

      if (shouldLerpCamera && !userDragging) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 4.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 4.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 4.5, dt);
        if (camera.position.distanceTo(desiredCamPos) < 0.04) {
          shouldLerpCamera = false;
        }
      }

      // Supervisor state lighting & rotation
      const speedMult = stopped ? 0.04 : active ? 1.0 : 0.32;
      if (stopped) {
        supervisor.coreMat.color.setHex(0xef4444);
        supervisor.coreMat.emissive.setHex(0xdc2626);
        supervisor.coreMat.emissiveIntensity = 1.4;
      } else if (active) {
        supervisor.coreMat.color.setHex(0x10b981);
        supervisor.coreMat.emissive.setHex(0x059669);
        supervisor.coreMat.emissiveIntensity = 1.35;
      } else {
        supervisor.coreMat.color.setHex(0x3b82f6);
        supervisor.coreMat.emissive.setHex(0x2563eb);
        supervisor.coreMat.emissiveIntensity = 0.95;
      }

      supervisor.coreCrystal.rotation.y += dt * 0.85 * speedMult;
      supervisor.coreCrystal.position.y = 1.28 + Math.sin(elapsed * 1.8) * 0.06 * speedMult;
      supervisor.rings[0].rotation.z += dt * 0.55 * speedMult;
      supervisor.rings[1].rotation.y -= dt * 0.42 * speedMult;

      // Animate agent caps & instanced data packets
      let instIdx = 0;
      for (let i = 0; i < stationEntries.length; i++) {
        const entry = stationEntries[i];
        entry.cap.rotation.y += dt * (0.6 + i * 0.05) * speedMult;
        entry.cap.position.y = 1.24 + Math.sin(elapsed * 1.6 + i) * 0.045 * speedMult;

        for (let p = 0; p < packetsPerConduit; p++) {
          const tPhase = (elapsed * (active ? 0.42 : 0.1) + i * 0.13 + p * 0.5) % 1;
          entry.curve.getPointAt(tPhase, scratchPos);
          dummy.position.copy(scratchPos);
          dummy.scale.setScalar(stopped ? 0.001 : active ? 1.05 : 0.55);
          dummy.updateMatrix();
          packetInstances.setMatrixAt(instIdx++, dummy.matrix);
        }
      }
      packetInstances.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTarget.dispose();
      floorTex.dispose();
      shadowTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [agents.length]);

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col'
          : 'relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950'
      }
    >
      {/* 3D WebGL Canvas Stage */}
      <div
        ref={mountRef}
        className={expanded ? 'w-full h-full relative' : 'w-full h-[380px] sm:h-[430px] relative'}
      />

      {/* Minimal Top-Left Corner Caption (solid high-contrast, zero backdrop-filter over WebGL) */}
      <div
        className="absolute top-3 left-3 px-3 py-2 rounded-lg border border-slate-700 text-slate-100 pointer-events-none"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
      >
        <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          3D Multi-Agent Topology
        </p>
        <p className="text-xs font-semibold text-white">
          {emergencyStopped
            ? 'Emergency Stop Engaged'
            : autopilotActive
              ? `AI Autopilot Running · ${autopilotMode.replace(/_/g, ' ')}`
              : 'Standby · Click any 3D agent station to inspect'}
        </p>
      </div>

      {/* Top-Right Fullscreen / Expand Toggle */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-label={expanded ? 'Exit full viewport 3D view' : 'Expand 3D topology to full viewport'}
          className="p-2 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
        >
          {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible Bottom Control Dock (solid surface, zero backdrop-filter, zero pulsating dots) */}
      <div
        className="absolute bottom-3 left-3 right-3 rounded-lg border border-slate-700 text-slate-100"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-white truncate">
              {selectedAgent?.name || 'AI Supervisor Agent'}
            </span>
            <span className="hidden sm:inline text-[11px] font-mono text-slate-400 truncate">
              ({selectedAgent?.model}) · {selectedAgent?.tasksCompleted ?? 0} tasks
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(['overview', 'supervisor', 'ring'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCameraPreset(preset)}
                className={`px-2 py-1 rounded text-[11px] font-medium capitalize ${
                  cameraPreset === preset
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {preset}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setCameraPreset('overview');
                setSelectedAgentId('supervisor');
              }}
              aria-label="Reset camera view"
              className="p-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDockOpen((o) => !o)}
              aria-label={dockOpen ? 'Collapse 3D inspector dock' : 'Expand 3D inspector dock'}
              className="p-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {dockOpen && selectedAgent && (
          <div className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className="text-slate-300 line-clamp-2 flex-1">
              <strong className="text-white">{selectedAgent.roleTitle}:</strong> {selectedAgent.lastSummary}
            </p>
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {agents.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedAgentId(a.id);
                    onSelectAgent?.(a.id);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                    selectedAgentId === a.id
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {a.name.replace('AI ', '').replace(' Agent', '')}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
