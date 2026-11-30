import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHIP_COLORS, CHIP_TIERS, DECK_BALANCE, type ChipTier } from '../data/balance';
import type { CosmeticVariant, ToyConfig } from '../data/series01';
import {
  getClearAcrylicMaterial,
  getSilhouetteMaterial,
  getToyMaterials,
} from './MaterialLibrary';

let faceAtlasTexture: THREE.CanvasTexture | null = null;
const glbLoader = new GLTFLoader();

/**
 * Generates a crisp 1024x1024 4x4 Kawaii Face Atlas (16 expressions).
 * Mapped onto a curved front face decal with roughness 0.05 for glossy painted vinyl eyes.
 */
export function getFaceAtlasTexture(): THREE.CanvasTexture {
  if (faceAtlasTexture) return faceAtlasTexture;

  const size = 1024;
  const cell = size / 4;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const styles = [
    { eye: 'star', mouth: 'smile', blush: '#FF9EBB', iris: '#4B2E6B' }, // 01 Astro
    { eye: 'round', mouth: 'bear', blush: '#FF758F', iris: '#4A2538' }, // 02 Bear
    { eye: 'sleepy', mouth: 'cat', blush: '#FF9EB5', iris: '#2D5A47' }, // 03 Matcha Cat
    { eye: 'wink', mouth: 'open', blush: '#FF9EC6', iris: '#2B4C7E' }, // 04 Soda Bunny
    { eye: 'round', mouth: 'pup', blush: '#F4A261', iris: '#5C3A21' }, // 05 Toast Pup
    { eye: 'happy', mouth: 'smile', blush: '#E0AAFF', iris: '#5A3D7A' }, // 06 Cloud Lamb
    { eye: 'smirk', mouth: 'duck', blush: '#FF9F89', iris: '#1E5B63' }, // 07 Salt Duck
    { eye: 'fox', mouth: 'cat', blush: '#C77DFF', iris: '#4A1E6B' }, // 08 Boba Fox
    { eye: 'sparkle', mouth: 'wide', blush: '#FFADAD', iris: '#3A6B35' }, // 09 Star Frog
    { eye: 'star', mouth: 'sweet', blush: '#FF6B9D', iris: '#9D174D' }, // 10 Peach Jelly
    { eye: 'round', mouth: 'sweet', blush: '#A0C4FF', iris: '#1E3A8A' }, // 11 Pearl Whale
    { eye: 'wink', mouth: 'cat', blush: '#F72585', iris: '#0F766E' }, // 12 Neon Bunny
    { eye: 'chrome', mouth: 'sweet', blush: '#C084FC', iris: '#312E81' }, // 13 Liquid Chrome
    { eye: 'galaxy', mouth: 'smile', blush: '#F472B6', iris: '#1D4ED8' }, // 14 Nebula King
    { eye: 'round', mouth: 'smile', blush: '#FFA6C1', iris: '#3B254A' },
    { eye: 'star', mouth: 'open', blush: '#FFA6C1', iris: '#3B254A' },
  ];

  styles.forEach((st, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const cx = col * cell + cell / 2;
    const cy = row * cell + cell / 2;

    // Soft rosy cheek blushes
    const drawBlush = (bx: number, by: number) => {
      const grad = ctx.createRadialGradient(bx, by, 4, bx, by, 26);
      grad.addColorStop(0, st.blush + 'AA');
      grad.addColorStop(1, st.blush + '00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(cx - 58, cy + 20);
    drawBlush(cx + 58, cy + 20);

    // Eyes
    const drawEye = (ex: number, ey: number, isRight: boolean) => {
      if (st.eye === 'wink' && isRight) {
        ctx.strokeStyle = '#2B1D3B';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 16, ey - 4);
        ctx.quadraticCurveTo(ex, ey - 16, ex + 16, ey + 2);
        ctx.stroke();
        return;
      }

      if (st.eye === 'happy') {
        ctx.strokeStyle = '#2B1D3B';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + 4, 15, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        return;
      }

      if (st.eye === 'sleepy') {
        ctx.fillStyle = st.iris;
        ctx.beginPath();
        ctx.ellipse(ex, ey + 2, 16, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 5, ey - 1, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2B1D3B';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(ex - 18, ey - 6);
        ctx.lineTo(ex + 18, ey - 6);
        ctx.stroke();
        return;
      }

      // Glossy oval vinyl eye
      const ry = st.eye === 'fox' ? 15 : 22;
      const rx = st.eye === 'fox' ? 18 : 17;
      ctx.fillStyle = '#221630';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Colored lower iris crescent
      ctx.fillStyle = st.iris;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 5, rx * 0.72, ry * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner jewel highlight for galaxy / chrome / star
      if (st.eye === 'star' || st.eye === 'galaxy' || st.eye === 'sparkle' || st.eye === 'chrome') {
        ctx.fillStyle = st.eye === 'galaxy' ? '#FDE047' : '#FFFFFF';
        ctx.beginPath();
        const sr = 7.5;
        ctx.moveTo(ex, ey - sr);
        ctx.lineTo(ex + sr * 0.35, ey - sr * 0.35);
        ctx.lineTo(ex + sr, ey);
        ctx.lineTo(ex + sr * 0.35, ey + sr * 0.35);
        ctx.lineTo(ex, ey + sr);
        ctx.lineTo(ex - sr * 0.35, ey + sr * 0.35);
        ctx.lineTo(ex - sr, ey);
        ctx.lineTo(ex - sr * 0.35, ey - sr * 0.35);
        ctx.closePath();
        ctx.fill();
      }

      // Double vinyl catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 6, ey - 8, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 6, ey + 7, 3, 0, Math.PI * 2);
      ctx.fill();
    };

    drawEye(cx - 42, cy - 6, false);
    drawEye(cx + 42, cy - 6, true);

    // Cute miniature brows
    ctx.strokeStyle = 'rgba(43, 29, 59, 0.55)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 50, cy - 36);
    ctx.quadraticCurveTo(cx - 42, cy - 41, cx - 34, cy - 36);
    ctx.moveTo(cx + 34, cy - 36);
    ctx.quadraticCurveTo(cx + 42, cy - 41, cx + 50, cy - 36);
    ctx.stroke();

    // Mouth
    ctx.strokeStyle = '#3B234A';
    ctx.fillStyle = '#FF6B9D';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (st.mouth === 'cat') {
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy + 20);
      ctx.quadraticCurveTo(cx - 8, cy + 31, cx, cy + 22);
      ctx.quadraticCurveTo(cx + 8, cy + 31, cx + 16, cy + 20);
      ctx.stroke();
    } else if (st.mouth === 'open' || st.mouth === 'wide') {
      ctx.beginPath();
      ctx.arc(cx, cy + 18, st.mouth === 'wide' ? 14 : 11, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (st.mouth === 'duck') {
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 22, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (st.mouth === 'bear' || st.mouth === 'pup') {
      // Cute mini snout button nose
      ctx.fillStyle = '#3B234A';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 16);
      ctx.lineTo(cx, cy + 23);
      ctx.moveTo(cx - 11, cy + 23);
      ctx.quadraticCurveTo(cx, cy + 30, cx + 11, cy + 23);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 11, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  faceAtlasTexture = tex;
  return tex;
}

/** Shared curved face-plate geometry mapped cleanly to a single 4x4 UV tile */
function createFaceDecalMesh(faceIndex: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(0.366, 20, 16, -0.58, 1.16, 1.02, 1.08);
  // Rotate so front faces +Z (SphereGeometry phi=0 starts at -X/+Z depending on convention; rotateY(Math.PI/2) aligns phi=0 to +Z)
  geo.rotateY(Math.PI / 2);

  const col = faceIndex % 4;
  const row = Math.floor(faceIndex / 4);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    // Flip V for canvas top-left origin
    uv.setXY(i, (col + u) * 0.25, 1 - (row + (1 - v)) * 0.25);
  }
  uv.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map: getFaceAtlasTexture(),
    transparent: true,
    roughness: 0.05,
    metalness: 0.0,
    envMapIntensity: 1.5,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1.06, 0.96, 0.99);
  mesh.position.set(0, 0.64, 0.01);
  return mesh;
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Modular Socket Attachments for all 14 Series 01 "Astro Candy" toys
 */
function attachModularAccessories(
  toy: ToyConfig,
  sockets: { head: THREE.Group; back: THREE.Group; handR: THREE.Group },
  accentMat: THREE.Material,
  outerMat: THREE.Material,
): void {
  const glassMat = getClearAcrylicMaterial();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FFD166',
    roughness: 0.16,
    metalness: 0.85,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.45,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#2B1D3B',
    roughness: 0.25,
    metalness: 0.15,
  });

  switch (toy.id) {
    case 'S01-01': {
      // Bubble Helmet / Mini JetPack / Lollipop
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), glassMat);
      bubble.position.y = -0.3;
      sockets.head.add(bubble);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 24), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.56;
      sockets.head.add(collar);

      // Mini JetPack
      const tankGeo = new THREE.CapsuleGeometry(0.065, 0.12, 6, 12);
      const tL = new THREE.Mesh(tankGeo, accentMat);
      tL.position.set(-0.08, 0, -0.05);
      const tR = new THREE.Mesh(tankGeo, accentMat);
      tR.position.set(0.08, 0, -0.05);
      sockets.back.add(tL, tR);

      // Lollipop
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), whiteMat);
      stick.position.y = 0.08;
      const candy = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), accentMat);
      candy.scale.set(1, 1, 0.45);
      candy.position.y = 0.21;
      sockets.handR.add(stick, candy);
      break;
    }
    case 'S01-02': {
      // Bear Hood / Ribbon / Strawberry Bag
      const earGeo = new THREE.SphereGeometry(0.115, 14, 12);
      const eL = new THREE.Mesh(earGeo, accentMat);
      eL.position.set(-0.26, -0.03, 0);
      const eR = new THREE.Mesh(earGeo, accentMat);
      eR.position.set(0.26, -0.03, 0);
      sockets.head.add(eL, eR);

      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 10), accentMat);
      bowL.rotation.z = -Math.PI / 2;
      bowL.position.set(-0.07, 0.02, -0.04);
      const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 10), accentMat);
      bowR.rotation.z = Math.PI / 2;
      bowR.position.set(0.07, 0.02, -0.04);
      sockets.back.add(bowL, bowR);

      const berry = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 12), accentMat);
      berry.rotation.x = Math.PI;
      berry.position.y = -0.02;
      const leaf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.02, 0.03, 6),
        new THREE.MeshStandardMaterial({ color: '#52B788', roughness: 0.6 }),
      );
      leaf.position.y = 0.06;
      sockets.handR.add(berry, leaf);
      break;
    }
    case 'S01-03': {
      // Cat Headphones / Pudding Cap / Spoon
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 8, 22, Math.PI), accentMat);
      band.position.y = -0.3;
      const earGeo = new THREE.ConeGeometry(0.09, 0.17, 10);
      const cL = new THREE.Mesh(earGeo, accentMat);
      cL.position.set(-0.24, 0.05, 0);
      cL.rotation.z = 0.3;
      const cR = new THREE.Mesh(earGeo, accentMat);
      cR.position.set(0.24, 0.05, 0);
      cR.rotation.z = -0.3;
      sockets.head.add(band, cL, cR);

      const pudding = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.14, 0.11, 14),
        new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.25 }),
      );
      pudding.position.set(0, 0.03, -0.06);
      sockets.back.add(pudding);

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), goldMat);
      handle.position.y = 0.09;
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
      scoop.scale.set(1, 1.3, 0.4);
      scoop.position.y = 0.22;
      sockets.handR.add(handle, scoop);
      break;
    }
    case 'S01-04': {
      // Floppy Bunny Ears / Bubble / Soda Bottle
      const earGeo = new THREE.CapsuleGeometry(0.065, 0.24, 6, 12);
      const eL = new THREE.Mesh(earGeo, accentMat);
      eL.position.set(-0.16, 0.14, -0.02);
      eL.rotation.set(0.15, 0, 0.24);
      const eR = new THREE.Mesh(earGeo, accentMat);
      eR.position.set(0.2, 0.09, 0.03);
      eR.rotation.set(0.35, 0, -0.58);
      sockets.head.add(eL, eR);

      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), glassMat);
      b1.position.set(-0.07, 0.05, -0.06);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), glassMat);
      b2.position.set(0.07, -0.02, -0.07);
      sockets.back.add(b1, b2);

      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.19, 12), accentMat);
      bottle.position.y = 0.08;
      sockets.handR.add(bottle);
      break;
    }
    case 'S01-05': {
      // Toast Frame / Butter Pat / Bone
      const toast = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.72, 0.16),
        new THREE.MeshStandardMaterial({ color: '#B07D52', roughness: 0.78 }),
      );
      toast.position.set(0, -0.32, -0.14);
      sockets.head.add(toast);

      const butter = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.35 }),
      );
      butter.position.set(0, 0.05, -0.05);
      sockets.back.add(butter);

      const boneBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), whiteMat);
      boneBar.rotation.z = Math.PI / 2;
      const end1 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), whiteMat);
      end1.position.set(-0.09, 0, 0);
      const end2 = end1.clone();
      end2.position.set(0.09, 0, 0);
      sockets.handR.add(boneBar, end1, end2);
      break;
    }
    case 'S01-06': {
      // Ram Horns / Cloud Cape / Mini Cloud
      const hornGeo = new THREE.TorusGeometry(0.12, 0.042, 10, 18, Math.PI * 1.45);
      const hL = new THREE.Mesh(hornGeo, accentMat);
      hL.position.set(-0.34, -0.12, 0.02);
      hL.rotation.set(0, Math.PI / 2, 0.3);
      const hR = new THREE.Mesh(hornGeo, accentMat);
      hR.position.set(0.34, -0.12, 0.02);
      hR.rotation.set(0, -Math.PI / 2, -0.3);
      sockets.head.add(hL, hR);

      for (let i = -1; i <= 1; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), whiteMat);
        puff.position.set(i * 0.09, 0.02 - Math.abs(i) * 0.03, -0.06);
        sockets.back.add(puff);
      }

      const miniCloud = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), whiteMat);
      miniCloud.scale.set(1.4, 0.85, 0.9);
      miniCloud.position.y = 0.08;
      sockets.handR.add(miniCloud);
      break;
    }
    case 'S01-07': {
      // Sunglasses / Duck Floatie / Popsicle
      const lensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14);
      const lL = new THREE.Mesh(lensGeo, darkMat);
      lL.rotation.x = Math.PI / 2;
      lL.position.set(-0.12, -0.22, 0.34);
      const lR = lL.clone();
      lR.position.x = 0.12;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), accentMat);
      bridge.position.set(0, -0.22, 0.34);
      sockets.head.add(lL, lR, bridge);

      const floatie = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 10, 22), accentMat);
      floatie.rotation.x = Math.PI / 2;
      floatie.position.set(0, -0.1, 0.24);
      sockets.back.add(floatie);

      const popStick = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.015), goldMat);
      popStick.position.y = 0.03;
      const ice = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.04), accentMat);
      ice.position.y = 0.15;
      sockets.handR.add(popStick, ice);
      break;
    }
    case 'S01-08': {
      // Fox Mask / Tail / Boba Cup
      const mask = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 4), whiteMat);
      mask.position.set(0.18, 0.02, 0.24);
      mask.rotation.set(0.3, 0.4, -0.45);
      sockets.head.add(mask);

      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 12), accentMat);
      tail.position.set(0, -0.05, -0.14);
      tail.rotation.x = -0.8;
      sockets.back.add(tail);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.16, 12), accentMat);
      cup.position.y = 0.08;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 6), whiteMat);
      straw.position.set(0.01, 0.19, 0);
      sockets.handR.add(cup, straw);
      break;
    }
    case 'S01-09': {
      // Mini Crown / Star Back / Star Wand
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.11, 6), goldMat);
      crown.position.y = 0.06;
      sockets.head.add(crown);

      const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.14, 0.065), {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      });
      starGeo.center();
      const backStar = new THREE.Mesh(starGeo, goldMat);
      backStar.position.set(0, 0.02, -0.06);
      sockets.back.add(backStar);

      const wandStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), whiteMat);
      wandStick.position.y = 0.1;
      const wandStar = new THREE.Mesh(starGeo, goldMat);
      wandStar.scale.setScalar(0.55);
      wandStar.position.y = 0.24;
      sockets.handR.add(wandStick, wandStar);
      break;
    }
    case 'S01-10': {
      // Peach Halo / Crystal Wings / Glow Heart (SR Jelly)
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.026, 10, 24), accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.12;
      sockets.head.add(halo);

      const wingGeo = new THREE.ConeGeometry(0.11, 0.3, 6);
      const wL = new THREE.Mesh(wingGeo, outerMat);
      wL.position.set(-0.2, 0.06, -0.08);
      wL.rotation.set(0.25, 0, 0.85);
      const wR = new THREE.Mesh(wingGeo, outerMat);
      wR.position.set(0.2, 0.06, -0.08);
      wR.rotation.set(0.25, 0, -0.85);
      sockets.back.add(wL, wR);

      const heart = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 1),
        new THREE.MeshStandardMaterial({
          color: '#FF5D8F',
          emissive: '#FF5D8F',
          emissiveIntensity: 0.45,
          roughness: 0.15,
        }),
      );
      heart.position.y = 0.11;
      sockets.handR.add(heart);
      break;
    }
    case 'S01-11': {
      // Whale Hat / Saturn Ring / Pearl Orb (SR Pearl)
      const whale = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), accentMat);
      whale.scale.set(1.25, 0.8, 1.35);
      whale.position.y = 0.07;
      sockets.head.add(whale);

      const saturn = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 10, 28), accentMat);
      saturn.rotation.set(Math.PI / 2.6, 0.35, 0.25);
      saturn.position.set(0, 0.02, 0.18);
      sockets.back.add(saturn);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), outerMat);
      orb.position.y = 0.1;
      sockets.handR.add(orb);
      break;
    }
    case 'S01-12': {
      // Cyber Bunny Ears / Neon Tube / Glow Stick (SR Jelly)
      const neonMat = new THREE.MeshStandardMaterial({
        color: '#F72585',
        emissive: '#F72585',
        emissiveIntensity: 0.55,
        roughness: 0.15,
      });
      const earGeo = new THREE.BoxGeometry(0.08, 0.34, 0.05);
      const eL = new THREE.Mesh(earGeo, neonMat);
      eL.position.set(-0.15, 0.16, 0);
      eL.rotation.z = 0.18;
      const eR = new THREE.Mesh(earGeo, neonMat);
      eR.position.set(0.15, 0.16, 0);
      eR.rotation.z = -0.18;
      sockets.head.add(eL, eR);

      const tube = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 22), neonMat);
      tube.position.set(0, 0.03, -0.08);
      sockets.back.add(tube);

      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.28, 10),
        new THREE.MeshStandardMaterial({
          color: '#80FFDB',
          emissive: '#80FFDB',
          emissiveIntensity: 0.65,
          roughness: 0.12,
        }),
      );
      stick.position.y = 0.12;
      sockets.handR.add(stick);
      break;
    }
    case 'S01-13': {
      // Floating Halo / Chrome Wings / Silver Star (SSR Chrome)
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 12, 28), accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.14;
      sockets.head.add(halo);

      const wingGeo = new THREE.BoxGeometry(0.26, 0.12, 0.04);
      const wL1 = new THREE.Mesh(wingGeo, outerMat);
      wL1.position.set(-0.22, 0.08, -0.08);
      wL1.rotation.set(0.2, -0.35, 0.35);
      const wR1 = new THREE.Mesh(wingGeo, outerMat);
      wR1.position.set(0.22, 0.08, -0.08);
      wR1.rotation.set(0.2, 0.35, -0.35);
      sockets.back.add(wL1, wR1);

      const starGeo = new THREE.OctahedronGeometry(0.1, 0);
      const silverStar = new THREE.Mesh(starGeo, accentMat);
      silverStar.position.y = 0.12;
      sockets.handR.add(silverStar);
      break;
    }
    case 'S01-14': {
      // Galaxy Crown / Orbit Rings / Diamond Scepter (UR Glitter)
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.16, 6), goldMat);
      crown.position.y = 0.09;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), accentMat);
      gem.position.y = 0.21;
      sockets.head.add(crown, gem);

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 10, 32), goldMat);
      ring1.rotation.set(Math.PI / 3, 0.4, 0);
      ring1.position.set(0, 0.08, 0.16);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 10, 32), accentMat);
      ring2.rotation.set(-Math.PI / 3, -0.5, 0.3);
      ring2.position.set(0, 0.08, 0.16);
      sockets.back.add(ring1, ring2);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8), goldMat);
      shaft.position.y = 0.12;
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), accentMat);
      diamond.position.y = 0.3;
      sockets.handR.add(shaft, diamond);
      break;
    }
  }
}

export interface CreateToyMeshOptions {
  silhouette?: boolean;
  scale?: number;
  castShadow?: boolean;
  variant?: CosmeticVariant;
}

/**
 * Procedural 2-head-tall modular chibi toy builder.
 * Supports optional cosmetic custom-paint variant and GLB hot-swap.
 */
export function createToyMesh(toy: ToyConfig, options: CreateToyMeshOptions = {}): THREE.Group {
  const { silhouette = false, scale = 1, castShadow = true, variant = 'standard' } = options;
  const root = new THREE.Group();
  root.name = `Toy_${toy.id}`;

  const mats = silhouette
    ? { outer: getSilhouetteMaterial(), accent: getSilhouetteMaterial(), inner: undefined }
    : getToyMaterials(toy, variant);

  const buildBodyLayer = (mat: THREE.Material, layerScale: number, shadows: boolean): THREE.Group => {
    const g = new THREE.Group();

    // Oversized rounded chibi head with slight adorable cheek width
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36 * layerScale, 24, 18), mat);
    head.scale.set(1.06, 0.96, 0.98);
    head.position.set(0, 0.64, 0);
    head.castShadow = shadows;
    head.receiveShadow = shadows;
    g.add(head);

    // Compact rounded pear torso
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22 * layerScale, 0.18 * layerScale, 8, 16),
      mat,
    );
    torso.position.set(0, 0.25, 0);
    torso.castShadow = shadows;
    torso.receiveShadow = shadows;
    g.add(torso);

    // Stubby tucked arms (won't snag on pusher)
    const armGeo = new THREE.CapsuleGeometry(0.072 * layerScale, 0.08 * layerScale, 6, 10);
    const armL = new THREE.Mesh(armGeo, mat);
    armL.position.set(-0.23 * layerScale, 0.29, 0.04);
    armL.rotation.z = 0.42;
    armL.castShadow = shadows;
    const armR = new THREE.Mesh(armGeo, mat);
    armR.position.set(0.23 * layerScale, 0.29, 0.04);
    armR.rotation.z = -0.42;
    armR.castShadow = shadows;
    g.add(armL, armR);

    // Stubby rounded feet
    const footGeo = new THREE.SphereGeometry(0.095 * layerScale, 12, 10);
    const footL = new THREE.Mesh(footGeo, mat);
    footL.scale.set(1, 0.72, 1.25);
    footL.position.set(-0.11 * layerScale, 0.07, 0.03);
    footL.castShadow = shadows;
    const footR = footL.clone();
    footR.position.x = 0.11 * layerScale;
    g.add(footL, footR);

    return g;
  };

  // Dual-mesh trick for Tier 2 Jelly & Tier 4 Crystal Glitter: opaque inner core scaled 0.78x
  if (mats.inner && !silhouette) {
    const innerLayer = buildBodyLayer(mats.inner, 0.78, false);
    innerLayer.name = 'InnerCore';
    root.add(innerLayer);
  }

  const outerLayer = buildBodyLayer(mats.outer, 1.0, castShadow);
  outerLayer.name = 'OuterShell';
  root.add(outerLayer);

  // Glossy painted kawaii face decal
  if (!silhouette) {
    const face = createFaceDecalMesh(toy.faceIndex);
    root.add(face);
  }

  // Modular Sockets (aligned with SM_Base_Chibi_01.glb spec)
  const socketHead = new THREE.Group();
  socketHead.name = 'Socket_Head';
  socketHead.position.set(0, 0.96, 0);

  const socketBack = new THREE.Group();
  socketBack.name = 'Socket_Back';
  socketBack.position.set(0, 0.32, -0.22);

  const socketHandR = new THREE.Group();
  socketHandR.name = 'Socket_Hand_R';
  socketHandR.position.set(0.29, 0.27, 0.12);

  root.add(socketHead, socketBack, socketHandR);

  attachModularAccessories(
    toy,
    { head: socketHead, back: socketBack, handR: socketHandR },
    mats.accent,
    mats.outer,
  );

  // Optional external Blender .glb hot-swap hook
  if (toy.glbUrl && !silhouette) {
    glbLoader.load(
      toy.glbUrl,
      (gltf) => {
        outerLayer.visible = false;
        const model = gltf.scene;
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = castShadow;
            obj.receiveShadow = castShadow;
          }
        });
        root.add(model);
      },
      undefined,
      () => {
        // Silently keep procedural chibi fallback
      },
    );
  }

  if (scale !== 1) {
    root.scale.setScalar(scale);
  }

  return root;
}

/**
 * Procedural collectible Blind Box mesh (normal pastel / Golden Super Box / SSR Bonus)
 */
let boxLabelTexNormal: THREE.CanvasTexture | null = null;
let boxLabelTexGold: THREE.CanvasTexture | null = null;

function getBoxTexture(isGolden: boolean): THREE.CanvasTexture {
  if (!isGolden && boxLabelTexNormal) return boxLabelTexNormal;
  if (isGolden && boxLabelTexGold) return boxLabelTexGold;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  if (isGolden) {
    grad.addColorStop(0, '#FFF3B0');
    grad.addColorStop(0.5, '#F59E0B');
    grad.addColorStop(1, '#FDE047');
  } else {
    grad.addColorStop(0, '#FFE4EE');
    grad.addColorStop(0.55, '#F3D8FF');
    grad.addColorStop(1, '#D8F3FF');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Pastel border
  ctx.strokeStyle = isGolden ? '#FFFBEB' : '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 232, 232);

  // Perforated tear strip across top
  ctx.strokeStyle = isGolden ? '#B45309' : '#FF6B9D';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(22, 54);
  ctx.lineTo(234, 54);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center emblem
  ctx.fillStyle = isGolden ? '#78350F' : '#5B216B';
  ctx.font = 'bold 28px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isGolden ? 'SUPER' : 'POP DROP', 128, 122);

  ctx.fillStyle = isGolden ? '#B45309' : '#FF5D8F';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(isGolden ? '★' : '?', 128, 190);

  ctx.fillStyle = isGolden ? '#78350F' : '#7C6599';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('SERIES 01 · ASTRO CANDY', 128, 226);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (isGolden) boxLabelTexGold = tex;
  else boxLabelTexNormal = tex;
  return tex;
}

export function createBlindBoxMesh(type: 'normal' | 'golden' | 'ssr_bonus' = 'normal'): THREE.Group {
  const isGolden = type === 'golden' || type === 'ssr_bonus';
  const group = new THREE.Group();

  const tex = getBoxTexture(isGolden);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: isGolden ? 0.16 : 0.36,
    metalness: isGolden ? 0.78 : 0.08,
    envMapIntensity: isGolden ? 1.45 : 1.0,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.76), bodyMat);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Ribbon/foil band accent around top + gift bow
  const bandMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#FFFBEB' : '#FF5D8F',
    emissive: isGolden ? '#F59E0B' : '#FF5D8F',
    emissiveIntensity: 0.22,
    roughness: 0.22,
    metalness: isGolden ? 0.8 : 0.25,
  });
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.09, 0.79), bandMat);
  band.position.y = 0.24;
  group.add(band);

  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16), bandMat);
  bowL.position.set(-0.1, 0.48, 0);
  bowL.rotation.set(0.3, 0, 0.5);
  const bowR = bowL.clone();
  bowR.position.x = 0.1;
  bowR.rotation.z = -0.5;
  group.add(bowL, bowR);

  return group;
}

/** V2.0 Heavy Boss Blind Box on the Pusher Deck (1.35x scale with subtle glowing aura rim) */
export function createHeavyBlindBoxMesh(): THREE.Group {
  const mesh = createBlindBoxMesh('normal');
  mesh.scale.setScalar(DECK_BALANCE.heavyBox.scaleMultiplier);
  return mesh;
}

const chipTopTexCache = new Map<string, THREE.CanvasTexture>();

function getChipStampTexture(colorIndex: number, tier: ChipTier): THREE.CanvasTexture {
  const key = `${colorIndex}-${tier}`;
  const cached = chipTopTexCache.get(key);
  if (cached) return cached;

  const style = CHIP_COLORS[colorIndex % CHIP_COLORS.length];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 108, 16, 128, 128, 126);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.42, style.baseHex);
  grad.addColorStop(1, style.accentHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Cute outer ring
  ctx.strokeStyle = tier >= 3 ? '#FFD166' : '#FFFFFF';
  ctx.lineWidth = tier === 4 ? 18 : 12;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();

  // Center stamped icon & tier pips
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillStyle = '#2F243A';
  ctx.fillText(style.symbol, 128, 118);

  // Tier stars along bottom rim
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = tier >= 3 ? '#78350F' : '#FFFFFF';
  ctx.fillText('★'.repeat(tier), 128, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  chipTopTexCache.set(key, tex);
  return tex;
}

/**
 * V2.0 Mergeable Vinyl Chip (4 pastel colors × Lv.1..Lv.4)
 * Low-profile rounded vinyl puck/capsule that stacks & pushes cleanly.
 */
export function createVinylChipMesh(colorIndex: number, tier: ChipTier): THREE.Group {
  const style = CHIP_COLORS[colorIndex % CHIP_COLORS.length];
  const spec = CHIP_TIERS[tier];
  const r = spec.radius;
  const h = 0.24 + (tier - 1) * 0.04;

  const group = new THREE.Group();
  const topTex = getChipStampTexture(colorIndex, tier);

  const sideMat = new THREE.MeshStandardMaterial({
    color: style.baseHex,
    roughness: tier === 1 ? 0.52 : tier === 2 ? 0.28 : tier === 3 ? 0.16 : 0.08,
    metalness: tier === 1 ? 0.02 : tier === 2 ? 0.08 : tier === 3 ? 0.35 : 0.72,
    envMapIntensity: 0.9 + tier * 0.2,
  });

  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: tier >= 3 ? 0.12 : 0.25,
    metalness: tier === 4 ? 0.35 : 0.05,
    envMapIntensity: 1.15,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, h, 24), [
    sideMat,
    topMat,
    sideMat,
  ]);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Beveled top rim ring for tactile Pop Mart vinyl finish
  const rimMat = new THREE.MeshStandardMaterial({
    color: tier >= 3 ? '#FFD166' : style.accentHex,
    emissive: tier >= 3 ? '#F59E0B' : style.accentHex,
    emissiveIntensity: tier === 4 ? 0.55 : tier === 3 ? 0.28 : 0.08,
    roughness: 0.2,
    metalness: tier >= 3 ? 0.7 : 0.1,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.032, 10, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h / 2 - 0.015;
  group.add(rim);

  return group;
}

let eventBlockTex: THREE.CanvasTexture | null = null;
function getEventBlockTexture(): THREE.CanvasTexture {
  if (eventBlockTex) return eventBlockTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2B1648';
  ctx.fillRect(0, 0, 256, 256);

  // Neon diagonal carnival stripes
  ctx.fillStyle = '#FF5D8F';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 22, 0);
    ctx.lineTo(i - 106, 256);
    ctx.lineTo(i - 128, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(29, 18, 52, 0.82)';
  ctx.fillRect(28, 56, 200, 144);
  ctx.strokeStyle = '#72EFDD';
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 56, 200, 144);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('🎨📦', 128, 118);
  ctx.fillStyle = '#72EFDD';
  ctx.font = 'bold 30px "PingFang SC", sans-serif';
  ctx.fillText('串门事件', 128, 172);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  eventBlockTex = tex;
  return tex;
}

/** Layer 3: Striped Neon Visit Event Block (串门事件块) */
export function createVisitEventBlockMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: getEventBlockTexture(),
    roughness: 0.2,
    metalness: 0.15,
    emissive: '#7C3AED',
    emissiveIntensity: 0.18,
  });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), mat);
  cube.castShadow = true;
  cube.receiveShadow = true;
  g.add(cube);
  return g;
}

/** Layer 3: Translucent Acrylic Dust Shield Emblem (防尘罩徽章) */
export function createShieldTokenMesh(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.4, 0.22, 20),
    new THREE.MeshStandardMaterial({
      color: '#72EFDD',
      emissive: '#2EC4B6',
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.15,
    }),
  );
  base.castShadow = true;
  g.add(base);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    }),
  );
  dome.position.y = 0.08;
  g.add(dome);
  return g;
}

/** Layer 3: Shiny Build Coin Gold Brick (建设金砖) */
export function createGoldBrickMesh(): THREE.Group {
  const g = new THREE.Group();
  const brick = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.34, 0.48),
    new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#D97706',
      emissiveIntensity: 0.22,
      roughness: 0.16,
      metalness: 0.86,
      envMapIntensity: 1.5,
    }),
  );
  brick.castShadow = true;
  brick.receiveShadow = true;
  g.add(brick);
  return g;
}

/** Fever Mode Build Coin Rain Bean (狂热金豆) */
export function createFeverBeanMesh(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.1, 16),
    new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F59E0B',
      emissiveIntensity: 0.3,
      roughness: 0.16,
      metalness: 0.85,
    }),
  );
  mesh.castShadow = true;
  return mesh;
}
