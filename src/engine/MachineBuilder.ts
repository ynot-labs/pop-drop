import * as THREE from 'three';
import {
  MACHINES_CONFIG,
  type MachineId,
  type PartKey,
} from '../data/balance';
import type { GraffitiMark } from '../store/useGameStore';
import {
  PUSHER_DEPTH,
  PUSHER_HEIGHT,
  PUSHER_WIDTH,
  TABLE_DEPTH,
  TABLE_WIDTH,
  UPPER_DECK_DEPTH,
  UPPER_PUSHER_DEPTH,
  getPlinkoPegPositions,
} from './PhysicsWorld';

export interface MachineVisualRefs {
  root: THREE.Group;
  pusherMesh: THREE.Group;
  upperPusherMesh: THREE.Group | null;
  leftFeverRail: THREE.Mesh;
  rightFeverRail: THREE.Mesh;
  plinkoPegMeshes: THREE.Mesh[];
  partGroups: Record<PartKey, THREE.Group>;
  topSignSpinner: THREE.Object3D | null;
}

const builderTexLoader = new THREE.TextureLoader();
let graffitiStickerTex: THREE.Texture | null = null;
let popDropLogoTex: THREE.Texture | null = null;

function getGraffitiStickerTex(): THREE.Texture {
  if (!graffitiStickerTex) {
    graffitiStickerTex = builderTexLoader.load('./assets/graffiti_stickers.jpg');
    graffitiStickerTex.colorSpace = THREE.SRGBColorSpace;
  }
  return graffitiStickerTex;
}

function getPopDropLogoTex(): THREE.Texture {
  if (!popDropLogoTex) {
    popDropLogoTex = builderTexLoader.load('./assets/logo_popdrop.jpg');
    popDropLogoTex.colorSpace = THREE.SRGBColorSpace;
    popDropLogoTex.anisotropy = 4;
  }
  return popDropLogoTex;
}

function createGraffitiDecalMesh(_mark: GraffitiMark): THREE.Group {
  const g = new THREE.Group();

  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.02),
    new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide }),
  );
  backing.position.z = -0.01;
  g.add(backing);

  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.92),
    new THREE.MeshBasicMaterial({ map: getGraffitiStickerTex(), side: THREE.DoubleSide }),
  );
  g.add(plane);
  g.rotation.z = -0.08;
  return g;
}

function createSignCanvasTex(title: string, accentHex: string, level: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, level >= 2 ? '#2B1648' : '#FFFFFF');
  grad.addColorStop(1, level >= 2 ? '#4C1D95' : '#FFF1F5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = level >= 2 ? '#FFFFFF' : '#2F243A';
  ctx.font = 'bold 44px "PingFang SC", sans-serif';
  ctx.fillText(title, 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MachineBuilder {
  /**
   * Constructs the full 3D visual cabinet for M01..M04 with 5 visibly upgradeable parts (Lv.0..Lv.3)
   * and optional removable graffiti decals + Astro Holo completion skin.
   */
  public static build(
    machineId: MachineId,
    parts: Record<PartKey, number>,
    graffiti: Record<PartKey, GraffitiMark | null>,
    holoSkin = false,
  ): MachineVisualRefs {
    const cfg = MACHINES_CONFIG[machineId];
    const pal = cfg.palette;
    const tiltRad = (cfg.physics.deckTiltDeg * Math.PI) / 180;

    const root = new THREE.Group();
    root.name = `Machine_${machineId}`;

    // 1. Main Pusher Deck Base
    const deckGroup = new THREE.Group();
    deckGroup.rotation.x = tiltRad;

    const deckMat = new THREE.MeshStandardMaterial({
      color: holoSkin ? '#2A194E' : pal.deckColor,
      roughness: holoSkin ? 0.14 : 0.22,
      metalness: holoSkin ? 0.35 : 0.05,
      envMapIntensity: holoSkin ? 1.45 : 0.95,
    });
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(TABLE_WIDTH, 0.5, TABLE_DEPTH), deckMat);
    deckMesh.position.set(0, -0.25, 0);
    deckMesh.receiveShadow = true;
    deckGroup.add(deckMesh);

    const inlayMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE_WIDTH - 0.6, TABLE_DEPTH - 0.8),
      new THREE.MeshStandardMaterial({
        color: holoSkin ? '#3E236F' : pal.inlayColor,
        roughness: 0.28,
        metalness: 0.04,
      }),
    );
    inlayMesh.rotation.x = -Math.PI / 2;
    inlayMesh.position.set(0, 0.005, 0);
    inlayMesh.receiveShadow = true;
    deckGroup.add(inlayMesh);

    // Front glowing cliff LED edge
    const frontLed = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.08, 0.14, 0.14),
      new THREE.MeshStandardMaterial({
        color: pal.ledColor,
        emissive: pal.ledColor,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      }),
    );
    frontLed.position.set(0, -0.04, TABLE_DEPTH / 2 + 0.03);
    deckGroup.add(frontLed);

    // Side gutter low lips
    const lipMat = new THREE.MeshStandardMaterial({
      color: pal.accentColor,
      roughness: 0.25,
      transparent: true,
      opacity: 0.65,
    });
    [-1, 1].forEach((side) => {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, TABLE_DEPTH - 0.4), lipMat);
      lip.position.set(side * (TABLE_WIDTH / 2 + 0.04), 0.07, -0.15);
      deckGroup.add(lip);
    });

    root.add(deckGroup);

    // Front Collector Chute
    const chute = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.4, 0.4, 1.8),
      new THREE.MeshStandardMaterial({ color: pal.inlayColor, roughness: 0.35 }),
    );
    chute.position.set(0, -1.65, TABLE_DEPTH / 2 + 0.75);
    chute.rotation.x = 0.25;
    root.add(chute);

    // 2. Machine-Specific 3D Mechanics
    let upperPusherMesh: THREE.Group | null = null;
    const plinkoPegMeshes: THREE.Mesh[] = [];

    if (cfg.physics.cascade) {
      // M02: Stepped Upper Dessert Shelf + Upper Kinematic Pusher
      const stepH = cfg.physics.cascade.stepDropHeight;
      const upperTilt = (cfg.physics.cascade.upperTiltDeg * Math.PI) / 180;
      const upperShelf = new THREE.Mesh(
        new THREE.BoxGeometry(TABLE_WIDTH - 0.08, 0.34, UPPER_DECK_DEPTH),
        new THREE.MeshStandardMaterial({
          color: '#FFF1E6',
          roughness: 0.2,
          metalness: 0.05,
        }),
      );
      upperShelf.rotation.x = upperTilt;
      upperShelf.position.set(0, stepH - 0.17, -2.25);
      upperShelf.receiveShadow = true;
      upperShelf.castShadow = true;
      root.add(upperShelf);

      // Caramel waterfall trim along upper cliff
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(TABLE_WIDTH - 0.04, 0.12, 0.12),
        new THREE.MeshStandardMaterial({
          color: '#FB923C',
          emissive: '#F97316',
          emissiveIntensity: 0.45,
        }),
      );
      trim.position.set(0, stepH - 0.08, -2.25 + UPPER_DECK_DEPTH / 2);
      root.add(trim);

      upperPusherMesh = new THREE.Group();
      upperPusherMesh.rotation.x = upperTilt;
      const upBar = new THREE.Mesh(
        new THREE.BoxGeometry(PUSHER_WIDTH - 0.1, 0.56, UPPER_PUSHER_DEPTH),
        new THREE.MeshStandardMaterial({
          color: '#FDBA74',
          emissive: '#FB923C',
          emissiveIntensity: 0.2,
          roughness: 0.22,
          metalness: 0.18,
        }),
      );
      upBar.castShadow = true;
      upBar.receiveShadow = true;
      upperPusherMesh.add(upBar);
      root.add(upperPusherMesh);
    }

    if (cfg.physics.plinko) {
      // M03: Tilted Rear Neon Plinko Pegboard + 7 Glowing Elastic Bumper Pegs
      const boardTilt = (cfg.physics.plinko.boardTiltDeg * Math.PI) / 180;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(TABLE_WIDTH - 0.2, 2.5, 0.18),
        new THREE.MeshStandardMaterial({
          color: '#1E1136',
          emissive: '#4C1D95',
          emissiveIntensity: 0.25,
          roughness: 0.18,
          transparent: true,
          opacity: 0.85,
        }),
      );
      board.position.set(0, 2.15, -2.45);
      board.rotation.x = -boardTilt;
      root.add(board);

      const pegs = getPlinkoPegPositions();
      for (const p of pegs) {
        const pegMat = new THREE.MeshStandardMaterial({
          color: '#72EFDD',
          emissive: '#2EC4B6',
          emissiveIntensity: 0.75,
          roughness: 0.15,
          metalness: 0.3,
        });
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.48, 16), pegMat);
        peg.rotation.x = Math.PI / 2 - boardTilt;
        peg.position.set(p.x, p.y, p.z);
        peg.castShadow = true;
        root.add(peg);
        plinkoPegMeshes.push(peg);
      }
    }

    if (machineId === 'M04') {
      // M04: Floating Lunar Energy Rings around cabinet
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        emissive: '#60A5FA',
        emissiveIntensity: 0.65,
        roughness: 0.12,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.04, 10, 48), ringMat);
      halo.rotation.x = Math.PI / 2 + 0.12;
      halo.position.set(0, 3.6, -2.5);
      root.add(halo);
    }

    // 3. PART 1: `pusherBar` (Lv.0..Lv.3)
    const pusherMesh = new THREE.Group();
    pusherMesh.rotation.x = tiltRad;
    const pLv = parts.pusherBar;

    const pBody = new THREE.Mesh(
      new THREE.BoxGeometry(PUSHER_WIDTH, PUSHER_HEIGHT, PUSHER_DEPTH),
      new THREE.MeshStandardMaterial({
        color: pLv === 0 ? '#E8DCEB' : pLv === 1 ? '#FFE3EC' : pLv === 2 ? '#E2E8F0' : '#F472B6',
        roughness: pLv >= 2 ? 0.14 : 0.45,
        metalness: pLv >= 2 ? 0.72 : 0.08,
        envMapIntensity: 1.25,
      }),
    );
    pBody.castShadow = true;
    pBody.receiveShadow = true;
    pusherMesh.add(pBody);

    if (pLv >= 1) {
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(PUSHER_WIDTH - 0.14, 0.14, 0.08),
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          emissive: pal.ledColor,
          emissiveIntensity: pLv >= 3 ? 1.25 : 0.85,
          roughness: 0.12,
        }),
      );
      ledStrip.position.set(0, 0.1, PUSHER_DEPTH / 2 + 0.02);
      pusherMesh.add(ledStrip);
    }
    if (pLv >= 2) {
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, PUSHER_HEIGHT - 0.12, 0.1),
          new THREE.MeshStandardMaterial({
            color: '#FFD166',
            emissive: '#F59E0B',
            emissiveIntensity: 0.45,
            metalness: 0.85,
            roughness: 0.18,
          }),
        );
        rib.position.set(i * 1.1, 0, PUSHER_DEPTH / 2 + 0.03);
        pusherMesh.add(rib);
      }
    }
    if (graffiti.pusherBar) {
      const decal = createGraffitiDecalMesh(graffiti.pusherBar);
      decal.position.set(0, 0.12, PUSHER_DEPTH / 2 + 0.11);
      pusherMesh.add(decal);
    }
    root.add(pusherMesh);

    // 4. PART 2: `sideRails` (Lv.0..Lv.3)
    const sideRailsGroup = new THREE.Group();
    const sLv = parts.sideRails;
    const pillarMat = new THREE.MeshStandardMaterial({
      color: sLv === 0 ? '#EAE2F0' : sLv === 1 ? pal.accentColor : pal.ledColor,
      emissive: sLv >= 2 ? pal.ledColor : '#000000',
      emissiveIntensity: sLv === 3 ? 0.75 : sLv === 2 ? 0.4 : 0,
      roughness: sLv >= 2 ? 0.16 : 0.38,
      metalness: sLv >= 2 ? 0.45 : 0.05,
    });
    [-1, 1].forEach((side) => {
      const x = side * (TABLE_WIDTH / 2 + 0.24);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(sLv >= 1 ? 0.18 : 0.12, 0.2, 4.7, sLv >= 1 ? 12 : 16),
        pillarMat,
      );
      pillar.position.set(x, 2.05, -TABLE_DEPTH / 2 - 0.1);
      sideRailsGroup.add(pillar);

      if (sLv >= 2) {
        const frontPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 1.4, 12),
          pillarMat,
        );
        frontPost.position.set(x, 0.55, TABLE_DEPTH / 2 - 0.25);
        sideRailsGroup.add(frontPost);
      }
      if (sLv >= 3) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.04, 8, 20),
          new THREE.MeshStandardMaterial({
            color: '#FFD166',
            emissive: '#F59E0B',
            emissiveIntensity: 0.7,
          }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, 3.6, -TABLE_DEPTH / 2 - 0.1);
        sideRailsGroup.add(ring);
      }
    });
    if (graffiti.sideRails) {
      const decal = createGraffitiDecalMesh(graffiti.sideRails);
      decal.position.set(TABLE_WIDTH / 2 + 0.22, 1.8, -TABLE_DEPTH / 2 + 0.2);
      decal.rotation.y = -0.35;
      sideRailsGroup.add(decal);
    }
    root.add(sideRailsGroup);

    // 5. PART 3: `backWall` (Lv.0..Lv.3)
    const backWallGroup = new THREE.Group();
    const bLv = parts.backWall;
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.5, 4.5, 0.26),
      new THREE.MeshStandardMaterial({
        color: bLv === 0 ? '#FFFFFF' : bLv === 1 ? '#FFE5F0' : bLv === 2 ? '#DDD6FE' : '#2B1648',
        emissive: bLv >= 2 ? pal.accentColor : '#000000',
        emissiveIntensity: bLv === 3 ? 0.35 : bLv === 2 ? 0.16 : 0,
        roughness: 0.24,
        transparent: bLv === 0,
        opacity: bLv === 0 ? 0.65 : 1.0,
      }),
    );
    backPanel.position.set(0, 2.0, -TABLE_DEPTH / 2 - 0.2);
    backWallGroup.add(backPanel);

    if (bLv >= 1) {
      // Decorative pastel sticker badges on back wall
      const badgeCols = ['#FF6B9D', '#FFD166', '#72EFDD', '#C084FC'];
      badgeCols.forEach((col, i) => {
        const badge = new THREE.Mesh(
          new THREE.CircleGeometry(0.36, 16),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: bLv >= 2 ? 0.4 : 0.12,
          }),
        );
        badge.position.set(-2.1 + i * 1.4, 2.95 + (i % 2) * 0.35, -TABLE_DEPTH / 2 - 0.05);
        backWallGroup.add(badge);
      });
    }
    if (bLv >= 3) {
      // Illuminated mini showcase frame strip
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(TABLE_WIDTH - 0.6, 1.35, 0.14),
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          emissive: pal.ledColor,
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.42,
        }),
      );
      frame.position.set(0, 3.05, -TABLE_DEPTH / 2 - 0.03);
      backWallGroup.add(frame);
    }
    if (graffiti.backWall) {
      const decal = createGraffitiDecalMesh(graffiti.backWall);
      decal.position.set(0, 2.45, -TABLE_DEPTH / 2 + 0.05);
      backWallGroup.add(decal);
    }
    root.add(backWallGroup);

    // 6. PART 4: `dropRail` (Lv.0..Lv.3)
    const dropRailGroup = new THREE.Group();
    const dLv = parts.dropRail;
    const railBar = new THREE.Mesh(
      new THREE.CylinderGeometry(dLv >= 2 ? 0.08 : 0.055, dLv >= 2 ? 0.08 : 0.055, TABLE_WIDTH - 0.3, 16),
      new THREE.MeshStandardMaterial({
        color: dLv === 0 ? '#E2E8F0' : dLv === 1 ? '#FFB4A2' : '#72EFDD',
        emissive: dLv >= 1 ? pal.ledColor : '#000000',
        emissiveIntensity: dLv === 3 ? 0.85 : dLv >= 1 ? 0.35 : 0,
        roughness: 0.18,
        metalness: 0.55,
      }),
    );
    railBar.rotation.z = Math.PI / 2;
    railBar.position.set(0, 3.95, -0.85);
    dropRailGroup.add(railBar);

    if (dLv >= 2) {
      [-1, 1].forEach((side) => {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 12),
          new THREE.MeshStandardMaterial({
            color: '#FFD166',
            emissive: '#F59E0B',
            emissiveIntensity: 0.45,
          }),
        );
        cap.position.set(side * (TABLE_WIDTH / 2 - 0.12), 3.95, -0.85);
        dropRailGroup.add(cap);
      });
    }
    if (graffiti.dropRail) {
      const decal = createGraffitiDecalMesh(graffiti.dropRail);
      decal.scale.setScalar(0.72);
      decal.position.set(0, 4.15, -0.7);
      dropRailGroup.add(decal);
    }
    root.add(dropRailGroup);

    // 7. PART 5: `topSign` (Lv.0..Lv.3)
    const topSignGroup = new THREE.Group();
    const tLv = parts.topSign;
    let topSignSpinner: THREE.Object3D | null = null;

    const signTex =
      machineId === 'M01' ? getPopDropLogoTex() : createSignCanvasTex(cfg.name, pal.ledColor, tLv);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.4, tLv >= 1 ? 1.05 : 0.72, 0.38),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: tLv >= 2 ? pal.ledColor : '#000000',
        emissiveIntensity: tLv >= 2 ? 0.18 : 0,
        roughness: 0.2,
      }),
    );
    signBox.position.set(0, 4.55, -TABLE_DEPTH / 2 - 0.15);
    topSignGroup.add(signBox);

    if (tLv >= 3) {
      const spinner = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        new THREE.MeshStandardMaterial({
          color: '#FFD166',
          emissive: pal.ledColor,
          emissiveIntensity: 0.75,
          metalness: 0.85,
          roughness: 0.1,
        }),
      );
      spinner.position.set(0, 5.25, -TABLE_DEPTH / 2 - 0.15);
      topSignGroup.add(spinner);
      topSignSpinner = spinner;
    }
    if (graffiti.topSign) {
      const decal = createGraffitiDecalMesh(graffiti.topSign);
      decal.position.set(0.6, 4.55, -TABLE_DEPTH / 2 + 0.12);
      topSignGroup.add(decal);
    }
    root.add(topSignGroup);

    // 8. Auto-Raised Glowing Fever Side Guard Rails
    const guardMat = new THREE.MeshStandardMaterial({
      color: '#72EFDD',
      emissive: '#2EC4B6',
      emissiveIntensity: 0.65,
      roughness: 0.1,
      transparent: true,
      opacity: 0.56,
    });
    const guardGeo = new THREE.BoxGeometry(0.14, 1.38, TABLE_DEPTH);
    const leftFeverRail = new THREE.Mesh(guardGeo, guardMat);
    leftFeverRail.rotation.x = tiltRad;
    leftFeverRail.position.set(-(TABLE_WIDTH / 2 + 0.06), -1.2, 0);
    leftFeverRail.visible = false;

    const rightFeverRail = new THREE.Mesh(guardGeo, guardMat);
    rightFeverRail.rotation.x = tiltRad;
    rightFeverRail.position.set(TABLE_WIDTH / 2 + 0.06, -1.2, 0);
    rightFeverRail.visible = false;

    root.add(leftFeverRail, rightFeverRail);

    return {
      root,
      pusherMesh,
      upperPusherMesh,
      leftFeverRail,
      rightFeverRail,
      plinkoPegMeshes,
      partGroups: {
        pusherBar: pusherMesh,
        sideRails: sideRailsGroup,
        dropRail: dropRailGroup,
        backWall: backWallGroup,
        topSign: topSignGroup,
      },
      topSignSpinner,
    };
  }
}
