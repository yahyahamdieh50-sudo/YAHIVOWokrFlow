import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

type ShowroomProductId = 'watch' | 'weekender' | 'flacon';
type CameraPresetId = 'hero' | 'detail' | 'top';

interface FinishPreset {
  id: string;
  label: string;
  swatch: string;
  primaryHex: number;
  metalHex: number;
  accentHex: number;
}

const PRODUCTS_META: Record<
  ShowroomProductId,
  { name: string; sku: string; price: string; subtitle: string; finishes: FinishPreset[] }
> = {
  watch: {
    name: 'Meridian Steel Watch 40mm',
    sku: 'YHV-WTC-40',
    price: '$285.00',
    subtitle: 'Brushed 316L steel case · Obsidian sunburst dial · Curved leather strap',
    finishes: [
      { id: 'obsidian', label: 'Brushed Steel', swatch: '#94a3b8', primaryHex: 0x161920, metalHex: 0xd1d5db, accentHex: 0x2563eb },
      { id: 'sandgold', label: 'Champagne Gold', swatch: '#c59b5f', primaryHex: 0x1f2937, metalHex: 0xd4af37, accentHex: 0xd97706 },
      { id: 'graphite', label: 'Stealth PVD', swatch: '#334155', primaryHex: 0x0f172a, metalHex: 0x475569, accentHex: 0x3b82f6 },
    ],
  },
  weekender: {
    name: 'Sovereign Leather Weekender',
    sku: 'YHV-BAG-01',
    price: '$340.00',
    subtitle: 'Full-grain pebble leather · Tubular stitched handles · Solid brass D-rings',
    finishes: [
      { id: 'cognac', label: 'Desert Sand', swatch: '#b88b5a', primaryHex: 0xb68654, metalHex: 0xd4af37, accentHex: 0x6b4423 },
      { id: 'espresso', label: 'Espresso', swatch: '#4a3222', primaryHex: 0x4a3222, metalHex: 0xc9a252, accentHex: 0x261810 },
      { id: 'slate', label: 'Slate Noir', swatch: '#272c35', primaryHex: 0x272c35, metalHex: 0xcbd5e1, accentHex: 0x111827 },
    ],
  },
  flacon: {
    name: 'Amber Oud Extrait 100ml',
    sku: 'YHV-FRG-100',
    price: '$165.00',
    subtitle: 'Faceted architectural glass · Warm amber extrait · Weighted ebony cap',
    finishes: [
      { id: 'amber', label: 'Royal Amber', swatch: '#b45309', primaryHex: 0xb45309, metalHex: 0xd4af37, accentHex: 0x1c1917 },
      { id: 'rosewood', label: 'Damask Rose', swatch: '#9f1239', primaryHex: 0x9f1239, metalHex: 0xe2b874, accentHex: 0x1f2937 },
      { id: 'neroli', label: 'Cobalt Neroli', swatch: '#1d4ed8', primaryHex: 0x1d4ed8, metalHex: 0xd1d5db, accentHex: 0x0f172a },
    ],
  },
};

function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e8e4dc';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = 224 + Math.sin(y * 0.08) * 10 + Math.cos(y * 0.23) * 6;
    ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 650; i++) {
    const x = (i * 173) % 512;
    const y = (i * 97) % 512;
    const w = 12 + (i % 40);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,170,156,0.22)' : 'rgba(250,248,244,0.25)';
    ctx.fillRect(x, y, w, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFragranceLabelTexture(accentName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#faf8f4';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#d4cbbd';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.fillStyle = '#1a1a1a';
  ctx.font = '600 52px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YAHIVO', 256, 170);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(196, 198, 120, 4);

  ctx.fillStyle = '#334155';
  ctx.font = '500 32px "Space Mono", monospace';
  ctx.fillText('AMBER OUD', 256, 268);

  ctx.fillStyle = '#64748b';
  ctx.font = '400 22px "Space Mono", monospace';
  ctx.fillText(accentName.toUpperCase(), 256, 326);
  ctx.fillText('EXTRAIT DE PARFUM · 100ML', 256, 386);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ExplodablePart {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

function buildCompositeProduct(
  productId: ShowroomProductId,
  finish: FinishPreset,
  isSoftwareGl: boolean
): { root: THREE.Group; explodables: ExplodablePart[]; disposables: Array<{ dispose: () => void }> } {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const trackPart = (mesh: THREE.Object3D, offset: THREE.Vector3) => {
    explodables.push({
      mesh,
      basePos: mesh.position.clone(),
      explodeOffset: offset,
    });
  };

  const metalMat = new THREE.MeshStandardMaterial({
    color: finish.metalHex,
    metalness: 0.9,
    roughness: 0.22,
  });
  const primaryMat = new THREE.MeshStandardMaterial({
    color: finish.primaryHex,
    metalness: productId === 'watch' ? 0.12 : 0.08,
    roughness: productId === 'weekender' ? 0.72 : productId === 'watch' ? 0.52 : 0.36,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: finish.accentHex,
    metalness: 0.25,
    roughness: 0.35,
  });
  disposables.push(metalMat, primaryMat, accentMat);

  if (productId === 'watch') {
    const watchStand = new THREE.Group();
    watchStand.position.set(0, 1.05, 0);
    watchStand.rotation.x = -0.35;

    // 1. Main steel watch case
    const caseGeo = new THREE.CylinderGeometry(0.95, 0.92, 0.32, 48);
    const caseMesh = new THREE.Mesh(caseGeo, metalMat);
    caseMesh.rotation.x = Math.PI / 2;
    caseMesh.castShadow = true;
    watchStand.add(caseMesh);
    trackPart(caseMesh, new THREE.Vector3(0, 0, -0.35));
    disposables.push(caseGeo);

    // 2. Chamfered bezel ring
    const bezelGeo = new THREE.TorusGeometry(0.88, 0.1, 20, 48);
    const bezelMesh = new THREE.Mesh(bezelGeo, metalMat);
    bezelMesh.position.z = 0.15;
    bezelMesh.castShadow = true;
    watchStand.add(bezelMesh);
    trackPart(bezelMesh, new THREE.Vector3(0, 0, 0.45));
    disposables.push(bezelGeo);

    // 3. Recessed obsidian dial
    const dialGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.04, 48);
    const dialMesh = new THREE.Mesh(dialGeo, primaryMat);
    dialMesh.rotation.x = Math.PI / 2;
    dialMesh.position.z = 0.12;
    watchStand.add(dialMesh);
    trackPart(dialMesh, new THREE.Vector3(0, 0, 0.15));
    disposables.push(dialGeo);

    // 4. 12 Hour markers + hands group
    const markersGroup = new THREE.Group();
    markersGroup.position.z = 0.16;
    const markerGeo = new THREE.BoxGeometry(0.04, 0.14, 0.03);
    disposables.push(markerGeo);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const m = new THREE.Mesh(markerGeo, i % 3 === 0 ? accentMat : metalMat);
      m.position.set(Math.sin(ang) * 0.66, Math.cos(ang) * 0.66, 0);
      m.rotation.z = -ang;
      markersGroup.add(m);
    }
    const hourGeo = new THREE.BoxGeometry(0.05, 0.42, 0.025);
    const hourHand = new THREE.Mesh(hourGeo, metalMat);
    hourHand.position.set(-0.12, 0.12, 0.03);
    hourHand.rotation.z = 0.72;
    const minGeo = new THREE.BoxGeometry(0.035, 0.58, 0.025);
    const minHand = new THREE.Mesh(minGeo, metalMat);
    minHand.position.set(0.16, 0.18, 0.05);
    minHand.rotation.z = -0.68;
    const secGeo = new THREE.BoxGeometry(0.015, 0.64, 0.02);
    const secHand = new THREE.Mesh(secGeo, accentMat);
    secHand.position.set(0.0, -0.14, 0.07);
    secHand.rotation.z = 2.6;
    markersGroup.add(hourHand, minHand, secHand);
    disposables.push(hourGeo, minGeo, secGeo);
    watchStand.add(markersGroup);
    trackPart(markersGroup, new THREE.Vector3(0, 0, 0.35));

    // 5. Sapphire lens (ultra-clear depthWrite:false so dark obsidian dial & hands stay razor-sharp)
    const lensGeo = new THREE.CylinderGeometry(0.84, 0.84, 0.02, 40);
    const lensMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.09,
          roughness: 0.05,
          metalness: 0.1,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.12,
          roughness: 0.03,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          depthWrite: false,
        });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.z = 0.23;
    watchStand.add(lensMesh);
    trackPart(lensMesh, new THREE.Vector3(0, 0, 0.82));
    disposables.push(lensGeo, lensMat);

    // 6. Knurled crown
    const crownGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16);
    const crownMesh = new THREE.Mesh(crownGeo, metalMat);
    crownMesh.rotation.z = Math.PI / 2;
    crownMesh.position.set(1.03, 0, 0);
    crownMesh.castShadow = true;
    watchStand.add(crownMesh);
    trackPart(crownMesh, new THREE.Vector3(0.45, 0, 0));
    disposables.push(crownGeo);

    // 7. Curved leather strap loop (top + bottom)
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x26211e,
      roughness: 0.78,
      metalness: 0.05,
    });
    disposables.push(strapMat);

    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.88, -0.02),
      new THREE.Vector3(0, 1.02, -0.65),
      new THREE.Vector3(0, 0.2, -1.35),
      new THREE.Vector3(0, -0.85, -1.05),
      new THREE.Vector3(0, -0.88, -0.02),
    ]);
    const strapGeo = new THREE.TubeGeometry(strapCurve, 36, 0.22, 12, false);
    strapGeo.scale(2.1, 1, 0.48);
    const strapMesh = new THREE.Mesh(strapGeo, strapMat);
    strapMesh.castShadow = true;
    watchStand.add(strapMesh);
    trackPart(strapMesh, new THREE.Vector3(0, -0.25, -0.6));
    disposables.push(strapGeo);

    // 8. Sculpted metal lugs (4 corners)
    const lugGeo = new THREE.BoxGeometry(0.16, 0.34, 0.22);
    disposables.push(lugGeo);
    const lugOffsets: [number, number][] = [
      [-0.56, 0.86],
      [0.56, 0.86],
      [-0.56, -0.86],
      [0.56, -0.86],
    ];
    for (const [lx, ly] of lugOffsets) {
      const lug = new THREE.Mesh(lugGeo, metalMat);
      lug.position.set(lx, ly, -0.02);
      lug.castShadow = true;
      watchStand.add(lug);
    }

    root.add(watchStand);
  } else if (productId === 'weekender') {
    // 1. Beveled leather duffel body using ExtrudeGeometry
    const bagShape = new THREE.Shape();
    bagShape.moveTo(-1.25, 0);
    bagShape.lineTo(1.25, 0);
    bagShape.quadraticCurveTo(1.38, 0.02, 1.32, 0.35);
    bagShape.lineTo(1.12, 1.25);
    bagShape.quadraticCurveTo(1.06, 1.44, 0.84, 1.44);
    bagShape.lineTo(-0.84, 1.44);
    bagShape.quadraticCurveTo(-1.06, 1.44, -1.12, 1.25);
    bagShape.lineTo(-1.32, 0.35);
    bagShape.quadraticCurveTo(-1.38, 0.02, -1.25, 0);

    const bagGeo = new THREE.ExtrudeGeometry(bagShape, {
      depth: 0.88,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 5,
    });
    bagGeo.center();
    const bagMesh = new THREE.Mesh(bagGeo, primaryMat);
    bagMesh.position.set(0, 0.86, 0);
    bagMesh.castShadow = true;
    bagMesh.receiveShadow = true;
    root.add(bagMesh);
    trackPart(bagMesh, new THREE.Vector3(0, 0, 0));
    disposables.push(bagGeo);

    // 2. Leather base trim & 4 brass feet
    const baseGeo = new THREE.BoxGeometry(2.55, 0.12, 1.08);
    const baseMesh = new THREE.Mesh(baseGeo, accentMat);
    baseMesh.position.set(0, 0.08, 0);
    baseMesh.castShadow = true;
    root.add(baseMesh);
    trackPart(baseMesh, new THREE.Vector3(0, -0.25, 0));
    disposables.push(baseGeo);

    const studGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.06, 16);
    disposables.push(studGeo);
    for (const [sx, sz] of [
      [-1.0, -0.38],
      [1.0, -0.38],
      [-1.0, 0.38],
      [1.0, 0.38],
    ]) {
      const stud = new THREE.Mesh(studGeo, metalMat);
      stud.position.set(sx, 0.03, sz);
      root.add(stud);
    }

    // 3. Top brass zipper spine
    const zipGeo = new THREE.BoxGeometry(1.92, 0.08, 0.12);
    const zipMesh = new THREE.Mesh(zipGeo, metalMat);
    zipMesh.position.set(0, 1.66, 0);
    zipMesh.castShadow = true;
    root.add(zipMesh);
    trackPart(zipMesh, new THREE.Vector3(0, 0.45, 0));
    disposables.push(zipGeo);

    // 4. Dual arched tubular handles + brass D-rings
    const handleGroup = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(0.085, 0.024, 12, 24);
    disposables.push(ringGeo);

    for (const side of [-0.42, 0.42]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.56, 1.56, side),
        new THREE.Vector3(-0.48, 2.18, side * 0.92),
        new THREE.Vector3(0, 2.34, side * 0.88),
        new THREE.Vector3(0.48, 2.18, side * 0.92),
        new THREE.Vector3(0.56, 1.56, side),
      ]);
      const hGeo = new THREE.TubeGeometry(curve, 28, 0.055, 12, false);
      const hMesh = new THREE.Mesh(hGeo, accentMat);
      hMesh.castShadow = true;
      handleGroup.add(hMesh);
      disposables.push(hGeo);

      for (const hx of [-0.56, 0.56]) {
        const ring = new THREE.Mesh(ringGeo, metalMat);
        ring.position.set(hx, 1.54, side);
        handleGroup.add(ring);
      }
    }
    root.add(handleGroup);
    trackPart(handleGroup, new THREE.Vector3(0, 0.65, 0));

    // 5. Front luggage tag & brass clasp
    const tagGroup = new THREE.Group();
    const tagGeo = new THREE.BoxGeometry(0.24, 0.42, 0.04);
    const tagMesh = new THREE.Mesh(tagGeo, accentMat);
    tagMesh.position.set(0.56, 1.18, 0.58);
    tagMesh.rotation.z = -0.08;
    tagMesh.castShadow = true;
    const plateGeo = new THREE.BoxGeometry(0.32, 0.14, 0.04);
    const plateMesh = new THREE.Mesh(plateGeo, metalMat);
    plateMesh.position.set(0, 1.18, 0.57);
    tagGroup.add(tagMesh, plateMesh);
    root.add(tagGroup);
    trackPart(tagGroup, new THREE.Vector3(0, 0.1, 0.55));
    disposables.push(tagGeo, plateGeo);
  } else {
    // Amber Oud Extrait 100ml architectural flacon
    // 1. Heavy faceted crystal outer vessel
    const bottleShape = new THREE.Shape();
    bottleShape.moveTo(-0.62, 0);
    bottleShape.lineTo(0.62, 0);
    bottleShape.lineTo(0.74, 0.14);
    bottleShape.lineTo(0.74, 1.46);
    bottleShape.lineTo(0.56, 1.66);
    bottleShape.lineTo(-0.56, 1.66);
    bottleShape.lineTo(-0.74, 1.46);
    bottleShape.lineTo(-0.74, 0.14);
    bottleShape.closePath();

    const bottleGeo = new THREE.ExtrudeGeometry(bottleShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 3,
    });
    bottleGeo.center();
    const glassMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xdbe4f0,
          transparent: true,
          opacity: 0.26,
          roughness: 0.1,
          metalness: 0.18,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0.28,
          roughness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          depthWrite: false,
        });
    const bottleMesh = new THREE.Mesh(bottleGeo, glassMat);
    bottleMesh.position.set(0, 0.92, 0);
    bottleMesh.castShadow = true;
    const edgeGeo = new THREE.EdgesGeometry(bottleGeo, 28);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.35 });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    bottleMesh.add(edgeLines);
    root.add(bottleMesh);
    trackPart(bottleMesh, new THREE.Vector3(0, 0, 0));
    disposables.push(bottleGeo, glassMat, edgeGeo, edgeMat);

    // 2. Glowing amber liquid core
    const liquidGeo = new THREE.BoxGeometry(1.16, 1.24, 0.58);
    const liquidMat = new THREE.MeshStandardMaterial({
      color: finish.primaryHex,
      emissive: finish.primaryHex,
      emissiveIntensity: 0.14,
      roughness: 0.22,
      metalness: 0.05,
    });
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.position.set(0, 0.84, 0);
    root.add(liquidMesh);
    trackPart(liquidMesh, new THREE.Vector3(0, -0.1, -0.45));
    disposables.push(liquidGeo, liquidMat);

    // 3. Recessed linen paper label mounted cleanly on front crystal face
    const labelTex = createFragranceLabelTexture(finish.label);
    const labelGeo = new THREE.BoxGeometry(0.92, 0.96, 0.03);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.82,
      metalness: 0.02,
    });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(0, 0.95, 0.455);
    root.add(labelMesh);
    trackPart(labelMesh, new THREE.Vector3(0, 0, 0.55));
    disposables.push(labelTex, labelGeo, labelMat);

    // 4. Stepped brass collar (LatheGeometry)
    const collarPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.32, 0.12),
      new THREE.Vector2(0.24, 0.16),
      new THREE.Vector2(0.24, 0.36),
      new THREE.Vector2(0.18, 0.36),
      new THREE.Vector2(0.18, 0.46),
      new THREE.Vector2(0.0, 0.46),
    ];
    const collarGeo = new THREE.LatheGeometry(collarPoints, 32);
    const collarMesh = new THREE.Mesh(collarGeo, metalMat);
    collarMesh.position.set(0, 1.82, 0);
    collarMesh.castShadow = true;
    root.add(collarMesh);
    trackPart(collarMesh, new THREE.Vector3(0, 0.42, 0));
    disposables.push(collarGeo);

    // 5. Weighted architectural ebony cap
    const capGroup = new THREE.Group();
    const capGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.52, 8);
    const capMesh = new THREE.Mesh(capGeo, accentMat);
    capMesh.position.set(0, 2.38, 0);
    capMesh.castShadow = true;
    const capRingGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.06, 8);
    const capRingMesh = new THREE.Mesh(capRingGeo, metalMat);
    capRingMesh.position.set(0, 2.13, 0);
    capGroup.add(capMesh, capRingMesh);
    root.add(capGroup);
    trackPart(capGroup, new THREE.Vector3(0, 0.95, 0));
    disposables.push(capGeo, capRingGeo);
  }

  return { root, explodables, disposables };
}

export const ProductShowroom3D: React.FC = () => {
  const [productId, setProductId] = useState<ShowroomProductId>('watch');
  const [finishIdx, setFinishIdx] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);

  const meta = PRODUCTS_META[productId];
  const activeFinish = meta.finishes[finishIdx] || meta.finishes[0];

  const mountRef = useRef<HTMLDivElement | null>(null);
  const explodeTargetRef = useRef(0);
  const autoSpinRef = useRef(false);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    explodeTargetRef.current = explodeFactor;
    requestRenderRef.current?.();
  }, [explodeFactor]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
    requestRenderRef.current?.();
  }, [autoSpin]);

  useEffect(() => {
    if (cameraPreset === 'hero') {
      cameraGoalRef.current = { pos: new THREE.Vector3(3.6, 2.35, 4.45), target: new THREE.Vector3(0, 0.85, 0) };
    } else if (cameraPreset === 'detail') {
      cameraGoalRef.current = { pos: new THREE.Vector3(1.65, 1.45, 2.65), target: new THREE.Vector3(0, 1.05, 0) };
    } else {
      cameraGoalRef.current = { pos: new THREE.Vector3(0.01, 4.9, 1.65), target: new THREE.Vector3(0, 0.85, 0) };
    }
    requestRenderRef.current?.();
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = String(
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ''
    );
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa|software/i.test(gpuStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6e9ef');
    scene.fog = new THREE.Fog('#e6e9ef', 11, 24);

    // Procedural RoomEnvironment studio reflections on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(3.6, 2.35, 4.45);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    // Warm key + cool hemisphere fill
    const hemi = new THREE.HemisphereLight(0xeef4ff, 0xd8cfc4, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(4.5, 7.2, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7dcff, 0.65);
    rimLight.position.set(-5.0, 3.8, -4.5);
    scene.add(rimLight);

    // Architectural travertine plinth + studio floor + radial contact shadow
    const travertineTex = createTravertineTexture();
    travertineTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const plinthGeo = new THREE.CylinderGeometry(1.75, 1.82, 0.36, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = -0.18;
    plinthMesh.receiveShadow = true;
    scene.add(plinthMesh);

    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    scene.add(shadowPlane);

    const floorGeo = new THREE.PlaneGeometry(40, 40);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe6e9ef,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.36;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const { root: productGroup, explodables, disposables } = buildCompositeProduct(
      productId,
      activeFinish,
      isSoftwareGl
    );
    scene.add(productGroup);

    // Fence-paced on-demand render loop (zero SwiftShader timeout)
    let disposed = false;
    let needsRender = true;
    let rafId = 0;
    let currentExplode = explodeTargetRef.current;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      const sync = typeof gl2.fenceSync === 'function' ? gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        rafId = window.setTimeout(cb, 60);
        return;
      }
      gl2.flush();
      const poll = () => {
        if (disposed) {
          gl2.deleteSync(sync);
          return;
        }
        if (gl2.clientWaitSync(sync, 0, 0) === gl2.TIMEOUT_EXPIRED) {
          rafId = window.setTimeout(poll, 16);
        } else {
          gl2.deleteSync(sync);
          cb();
        }
      };
      rafId = window.setTimeout(poll, 16);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let stillMoving = false;

      // Smoothly damp exploded view
      const targetEx = explodeTargetRef.current;
      if (Math.abs(currentExplode - targetEx) > 0.001) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetEx, 8, dt);
        stillMoving = true;
      } else {
        currentExplode = targetEx;
      }

      for (const part of explodables) {
        part.mesh.position.copy(part.basePos).addScaledVector(part.explodeOffset, currentExplode);
      }

      // Smoothly damp camera preset flight
      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, 1 - Math.exp(-7 * dt));
        controls.target.lerp(cameraGoalRef.current.target, 1 - Math.exp(-7 * dt));
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.02 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.02
        ) {
          cameraGoalRef.current = null;
        } else {
          stillMoving = true;
        }
      }

      if (autoSpinRef.current) {
        productGroup.rotation.y += dt * 0.55;
        stillMoving = true;
      }

      const dampingChanged = controls.update();
      renderer.render(scene, camera);

      if (stillMoving || dampingChanged || needsRender) {
        needsRender = false;
        if (stillMoving || dampingChanged) {
          afterDraw(tick);
        }
      }
    };

    const requestRender = () => {
      if (disposed) return;
      needsRender = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      lastTime = performance.now();
      afterDraw(tick);
    };
    requestRenderRef.current = requestRender;

    const handleControlChange = () => {
      cameraGoalRef.current = null;
      requestRender();
    };
    controls.addEventListener('change', handleControlChange);

    // Initial render
    renderer.render(scene, camera);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(entry.contentRect.width, 280);
      const h = Math.max(entry.contentRect.height, 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      ro.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      for (const d of disposables) d.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      travertineTex.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [productId, activeFinish]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg overflow-hidden">
      {/* Compact Showroom Header */}
      <div className="px-6 py-4 border-b border-[#e5e7eb] dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            INTERACTIVE 3D PRODUCT STAGE · THREE.JS PBR STUDIO
          </span>
          <h2 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
            {meta.name} <span className="font-mono text-sm font-normal text-[#2563eb] ml-2">{meta.price}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{meta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['watch', 'weekender', 'flacon'] as ShowroomProductId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => {
                setProductId(pid);
                setFinishIdx(0);
                setExplodeFactor(0);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                productId === pid
                  ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white border-[#1a1a1a] dark:border-[#2563eb]'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#e5e7eb] dark:border-slate-700 hover:border-[#2563eb]'
              }`}
            >
              {PRODUCTS_META[pid].name.split(' ').slice(0, 2).join(' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Full-width Interactive 3D Viewport with Collapsible Bottom-Center Dock */}
      <div className="relative w-full h-[460px] bg-[#e6e9ef]">
        <div
          ref={mountRef}
          aria-label="Interactive Three.js 3D product stage"
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        {/* Minimal corner SKU watermark (pointer-events-none, no glass over WebGL) */}
        <div className="absolute top-3 left-3 pointer-events-none px-2.5 py-1 rounded bg-white/95 border border-[#e5e7eb] font-mono text-[10px] uppercase tracking-wider text-slate-600">
          {meta.sku} · DRAG TO ORBIT · SCROLL TO ZOOM
        </div>

        {/* Collapsible Bottom-Center Control Dock (<= 15% viewport, solid rgba surface, NO backdrop-filter) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[94%] bg-[rgba(255,255,255,0.96)] dark:bg-[rgba(15,23,42,0.96)] border border-[#e5e7eb] dark:border-slate-700 rounded-lg shadow-sm">
          <div className="flex items-center justify-between gap-4 px-3.5 py-1.5 border-b border-[#e5e7eb] dark:border-slate-800">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              STUDIO CONTROLS
            </span>
            <button
              type="button"
              onClick={() => setDockOpen((o) => !o)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#2563eb]"
            >
              {dockOpen ? (
                <>
                  Hide <ChevronDown className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Controls <ChevronUp className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {dockOpen && (
            <div className="px-3.5 py-2.5 flex flex-wrap items-center gap-4 text-xs">
              {/* Finish swatches */}
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase text-slate-500 mr-1">Finish</span>
                {meta.finishes.map((f, i) => (
                  <button
                    key={f.id}
                    type="button"
                    title={f.label}
                    aria-label={`Select ${f.label} finish`}
                    onClick={() => setFinishIdx(i)}
                    className={`w-5 h-5 rounded-full border-2 transition-transform ${
                      i === finishIdx ? 'border-[#2563eb] scale-110' : 'border-white dark:border-slate-800'
                    }`}
                    style={{ backgroundColor: f.swatch }}
                  />
                ))}
              </div>

              {/* Camera presets */}
              <div className="flex items-center gap-1 border-l border-[#e5e7eb] dark:border-slate-700 pl-3">
                {(['hero', 'detail', 'top'] as CameraPresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCameraPreset(preset)}
                    className={`px-2 py-1 rounded text-[11px] font-medium capitalize ${
                      cameraPreset === preset
                        ? 'bg-[#2563eb] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset === 'hero' ? '3/4 Hero' : preset === 'detail' ? 'Close-Up' : 'Top'}
                  </button>
                ))}
              </div>

              {/* Exploded assembly slider */}
              <label className="flex items-center gap-2 border-l border-[#e5e7eb] dark:border-slate-700 pl-3">
                <span className="font-mono text-[10px] uppercase text-slate-500">Explode</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explodeFactor}
                  onChange={(e) => setExplodeFactor(Number(e.target.value))}
                  className="w-20 accent-[#2563eb]"
                />
              </label>

              {/* Turntable + Reset */}
              <div className="flex items-center gap-2 border-l border-[#e5e7eb] dark:border-slate-700 pl-3">
                <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={autoSpin}
                    onChange={(e) => setAutoSpin(e.target.checked)}
                    className="accent-[#2563eb]"
                  />
                  Spin
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('hero');
                    setExplodeFactor(0);
                    setAutoSpin(false);
                  }}
                  aria-label="Reset 3D view"
                  className="p-1 rounded border border-[#e5e7eb] dark:border-slate-700 hover:border-[#2563eb]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
