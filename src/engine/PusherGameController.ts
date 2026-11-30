import * as THREE from 'three';
import { getToyById } from '../data/series01';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore } from '../store/useGameStore';
import { StudioScene } from './StudioScene';
import { updateMaterialUniforms } from './MaterialLibrary';
import {
  createBlindBoxMesh,
  createEnergyCoinMesh,
  createRaidBombMesh,
  createToyMesh,
} from './ToyMeshFactory';
import {
  PUSHER_DEPTH,
  PUSHER_HEIGHT,
  PUSHER_WIDTH,
  PhysicsWorld,
  TABLE_DEPTH,
  TABLE_SLOPE_RAD,
  TABLE_WIDTH,
  type DynamicEntity,
} from './PhysicsWorld';

interface VisualNode {
  mesh: THREE.Object3D;
  springTimer: number; // > 0 plays juicy spring pop scale animation
  targetScale: number;
}

interface ShockwaveRingFX {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
}

const DROP_Y = 3.2;
const DROP_Z = -0.35;
const DROP_X_LIMIT = 2.38;

export class PusherGameController {
  private studio: StudioScene;
  private physics: PhysicsWorld;

  private visuals = new Map<number, VisualNode>();
  private pusherMesh!: THREE.Group;
  private leftRailMesh!: THREE.Mesh;
  private rightRailMesh!: THREE.Mesh;
  private aimGroup!: THREE.Group;
  private aimBeamMesh!: THREE.Mesh;
  private aimPreviewToy: THREE.Object3D | null = null;
  private aimPreviewToyId = '';
  private aimX = 0;
  private isPointerDown = false;
  private lastDropTime = 0;

  private shockwaveRings: ShockwaveRingFX[] = [];
  private confetti: ConfettiParticle[] = [];
  private confettiGeo = new THREE.BoxGeometry(0.11, 0.11, 0.03);
  private confettiColors = ['#FF6B9D', '#FFD166', '#72EFDD', '#C084FC', '#60A5FA', '#FFB4A2'];

  private rafId = 0;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private hitStopTimer = 0;
  private replenishTimer = 0;
  private comboResetTimer = 0;
  private disposed = false;

  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DROP_Y);
  private rayPoint = new THREE.Vector3();

  private unsubscribeStore: (() => void) | null = null;
  private ready = false;
  private pendingRaidHost: string | null = null;

  constructor(container: HTMLElement) {
    this.studio = new StudioScene(container);
    this.physics = new PhysicsWorld();
  }

  public async start(): Promise<void> {
    await this.physics.init();
    if (this.disposed || !this.physics.isReady()) return;

    this.buildCabinetVisuals();
    this.buildAimRig();
    this.populateFtueBoard();
    this.bindInputEvents();
    this.ready = true;

    if (this.pendingRaidHost) {
      const host = this.pendingRaidHost;
      this.pendingRaidHost = null;
      setTimeout(() => {
        if (!this.disposed) this.triggerRaidBomb(host);
      }, 450);
    }

    // Sync store settings to physics & audio
    const initial = useGameStore.getState();
    this.physics.setTuning(initial.physicsTuning);
    this.physics.setDdaActive(initial.ddaActive);
    soundSynth.setMuted(initial.soundMuted);
    this.refreshAimPreview(initial.equippedToyId);

    this.unsubscribeStore = useGameStore.subscribe((state, prev) => {
      if (state.equippedToyId !== prev.equippedToyId) {
        this.refreshAimPreview(state.equippedToyId);
      }
      if (state.physicsTuning !== prev.physicsTuning) {
        this.physics.setTuning(state.physicsTuning);
      }
      if (state.ddaActive !== prev.ddaActive) {
        this.physics.setDdaActive(state.ddaActive);
      }
      if (state.soundMuted !== prev.soundMuted) {
        soundSynth.setMuted(state.soundMuted);
      }
    });

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildCabinetVisuals(): void {
    const scene = this.studio.scene;

    // 1. Glossy Pastel Acrylic Pusher Deck
    const deckGroup = new THREE.Group();
    deckGroup.rotation.x = TABLE_SLOPE_RAD;

    const deckMat = new THREE.MeshStandardMaterial({
      color: '#F5E3F0',
      roughness: 0.22,
      metalness: 0.04,
      envMapIntensity: 0.95,
    });
    const deckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH, 0.5, TABLE_DEPTH),
      deckMat,
    );
    deckMesh.position.set(0, -0.25, 0);
    deckMesh.receiveShadow = true;
    deckGroup.add(deckMesh);

    // Subtle candy stripe inlay along deck center
    const inlayMat = new THREE.MeshStandardMaterial({
      color: '#EBD3EC',
      roughness: 0.3,
      metalness: 0.02,
    });
    const inlay = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_WIDTH - 0.6, TABLE_DEPTH - 0.8), inlayMat);
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.set(0, 0.004, 0);
    inlay.receiveShadow = true;
    deckGroup.add(inlay);

    // Glowing front cliff drop-off LED strip
    const frontLed = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.08, 0.12, 0.12),
      new THREE.MeshStandardMaterial({
        color: '#FF6B9D',
        emissive: '#FF5D8F',
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
    );
    frontLed.position.set(0, -0.04, TABLE_DEPTH / 2 + 0.03);
    deckGroup.add(frontLed);

    // Low side gutter lips (visual)
    const lipMat = new THREE.MeshStandardMaterial({
      color: '#E9D8FD',
      roughness: 0.22,
      transparent: true,
      opacity: 0.72,
    });
    [-1, 1].forEach((side) => {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, TABLE_DEPTH - 0.4), lipMat);
      lip.position.set(side * (TABLE_WIDTH / 2 + 0.04), 0.07, -0.15);
      deckGroup.add(lip);
    });

    scene.add(deckGroup);

    // 2. Acrylic Machine Backdrop Frame & Upper Drop Rail
    const backWallMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(TABLE_WIDTH + 0.6, 4.6, 0.28), backWallMat);
    backWall.position.set(0, 2.0, -TABLE_DEPTH / 2 - 0.18);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Pastel top arch marquee
    const archMat = new THREE.MeshStandardMaterial({
      color: '#FFB4A2',
      emissive: '#FF8FAB',
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.15,
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(TABLE_WIDTH + 0.7, 0.34, 0.42), archMat);
    topBar.position.set(0, 4.35, -TABLE_DEPTH / 2 - 0.15);
    scene.add(topBar);

    // Glowing horizontal aim rail at DROP_Y
    const railBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, TABLE_WIDTH - 0.5, 16),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#C084FC',
        emissiveIntensity: 0.4,
        roughness: 0.18,
        metalness: 0.5,
      }),
    );
    railBar.rotation.z = Math.PI / 2;
    railBar.position.set(0, DROP_Y + 0.78, DROP_Z);
    scene.add(railBar);

    // Side acrylic pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#F6E8FA',
      roughness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.6, 16), pillarMat);
      pillar.position.set(side * (TABLE_WIDTH / 2 + 0.22), 2.0, -TABLE_DEPTH / 2 - 0.1);
      scene.add(pillar);
    });

    // Front Collector Tray aesthetic chute below cliff
    const chute = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_WIDTH + 0.4, 0.4, 1.8),
      new THREE.MeshStandardMaterial({
        color: '#EDE0F7',
        roughness: 0.35,
      }),
    );
    chute.position.set(0, -1.65, TABLE_DEPTH / 2 + 0.75);
    chute.rotation.x = 0.25;
    scene.add(chute);

    // 3. Reciprocating Pusher Bar visual
    this.pusherMesh = new THREE.Group();
    this.pusherMesh.rotation.x = TABLE_SLOPE_RAD;

    const pusherBodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(PUSHER_WIDTH, PUSHER_HEIGHT, PUSHER_DEPTH),
      new THREE.MeshStandardMaterial({
        color: '#FFE3EC',
        roughness: 0.22,
        metalness: 0.08,
        envMapIntensity: 1.0,
      }),
    );
    pusherBodyMesh.castShadow = true;
    pusherBodyMesh.receiveShadow = true;
    this.pusherMesh.add(pusherBodyMesh);

    const pusherLedStrip = new THREE.Mesh(
      new THREE.BoxGeometry(PUSHER_WIDTH - 0.16, 0.14, 0.08),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#FF8FAB',
        emissiveIntensity: 0.75,
        roughness: 0.15,
      }),
    );
    pusherLedStrip.position.set(0, 0.08, PUSHER_DEPTH / 2 + 0.02);
    this.pusherMesh.add(pusherLedStrip);
    scene.add(this.pusherMesh);

    // 4. Power-Up Glowing Acrylic Side Rails (防滑漏挡板)
    const guardMat = new THREE.MeshStandardMaterial({
      color: '#72EFDD',
      emissive: '#2EC4B6',
      emissiveIntensity: 0.55,
      roughness: 0.12,
      transparent: true,
      opacity: 0.52,
    });
    const guardGeo = new THREE.BoxGeometry(0.14, 1.38, TABLE_DEPTH);
    this.leftRailMesh = new THREE.Mesh(guardGeo, guardMat);
    this.leftRailMesh.rotation.x = TABLE_SLOPE_RAD;
    this.leftRailMesh.position.set(-(TABLE_WIDTH / 2 + 0.06), -1.2, 0);
    this.rightRailMesh = new THREE.Mesh(guardGeo, guardMat);
    this.rightRailMesh.rotation.x = TABLE_SLOPE_RAD;
    this.rightRailMesh.position.set(TABLE_WIDTH / 2 + 0.06, -1.2, 0);
    scene.add(this.leftRailMesh, this.rightRailMesh);
  }

  private buildAimRig(): void {
    this.aimGroup = new THREE.Group();
    this.aimGroup.position.set(0, DROP_Y, DROP_Z);

    // Soft volumetric aim beam pointing straight down to the deck
    const beamGeo = new THREE.CylinderGeometry(0.06, 0.28, 3.0, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FF8FAB',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aimBeamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.aimBeamMesh.position.y = -1.55;
    this.aimGroup.add(this.aimBeamMesh);

    // Target landing ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 24),
      new THREE.MeshBasicMaterial({
        color: '#FF5D8F',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2 + TABLE_SLOPE_RAD;
    ring.position.y = -DROP_Y + PhysicsWorld.deckYAtZ(DROP_Z) + 0.06;
    this.aimGroup.add(ring);

    this.studio.scene.add(this.aimGroup);
  }

  private refreshAimPreview(toyId: string): void {
    if (this.aimPreviewToyId === toyId && this.aimPreviewToy) return;
    if (this.aimPreviewToy) {
      this.aimGroup.remove(this.aimPreviewToy);
    }
    const toy = getToyById(toyId);
    this.aimPreviewToy = createToyMesh(toy, { scale: 0.92, castShadow: false });
    this.aimPreviewToy.position.y = -0.1;
    this.aimGroup.add(this.aimPreviewToy);
    this.aimPreviewToyId = toyId;
  }

  /**
   * FTUE Pre-Loaded Starting Board (Section 2.3):
   * - 10 blind boxes (with 3 teetering right on the front cliff edge)
   * - 2 identical S01-01 toys positioned near center-front
   * Ensures the player's first 3 drops reliably trigger a merge shockwave & 3-5 box avalanche!
   */
  public populateFtueBoard(): void {
    this.clearAllEntities();

    // 3 boxes teetering right near the front cliff edge (stable until nudged by push/shockwave!)
    const cliffBoxes = [
      { x: -1.15, z: 3.36 },
      { x: 0.02, z: 3.42 },
      { x: 1.18, z: 3.35 },
    ];
    for (const b of cliffBoxes) {
      this.createBoxEntity(b.x, PhysicsWorld.deckYAtZ(b.z) + 0.46, b.z, false);
    }

    // 4 mid-front row boxes ready to avalanche when shockwave hits
    const midBoxes = [
      { x: -1.75, z: 2.35 },
      { x: -0.58, z: 2.32 },
      { x: 0.62, z: 2.34 },
      { x: 1.75, z: 2.36 },
    ];
    for (const b of midBoxes) {
      this.createBoxEntity(b.x, PhysicsWorld.deckYAtZ(b.z) + 0.46, b.z, false);
    }

    // 3 center-mid boxes (including 1 gleaming Golden Super Box at center)
    const backBoxes = [
      { x: -1.35, z: 1.28, gold: false },
      { x: 0.05, z: 1.34, gold: true },
      { x: 1.4, z: 1.26, gold: false },
    ];
    for (const b of backBoxes) {
      this.createBoxEntity(b.x, PhysicsWorld.deckYAtZ(b.z) + 0.46, b.z, b.gold);
    }

    // 2 identical S01-01 toys right along the center drop zone for guaranteed FTUE merge shockwave!
    const mascot = getToyById('S01-01');
    this.createToyEntity(mascot.id, -0.36, PhysicsWorld.deckYAtZ(-0.22) + 0.05, -0.22, 0, false);
    this.createToyEntity(mascot.id, 0.36, PhysicsWorld.deckYAtZ(0.18) + 0.05, 0.18, 0, false);

    // 4 Energy Coins scattered near front-mid for immediate token refunds
    [
      { x: -0.78, z: 2.96 },
      { x: 0.82, z: 2.94 },
      { x: -1.85, z: 1.75 },
      { x: 1.85, z: 1.75 },
    ].forEach((c) => {
      this.createCoinEntity(c.x, PhysicsWorld.deckYAtZ(c.z) + 0.08, c.z);
    });
  }

  private clearAllEntities(): void {
    for (const v of this.visuals.values()) {
      this.studio.scene.remove(v.mesh);
    }
    this.visuals.clear();
    this.physics.clearDynamicEntities();
  }

  private createToyEntity(
    toyId: string,
    x: number,
    y: number,
    z: number,
    mergeTier: number,
    passiveActive: boolean,
    springPop = false,
  ): DynamicEntity {
    const toy = getToyById(toyId);
    const entity = this.physics.spawnToy(toy, { x, y, z }, mergeTier, passiveActive);
    const tierScale = mergeTier === 0 ? 1.0 : mergeTier === 1 ? 1.2 : 1.38;
    const mesh = createToyMesh(toy, { scale: tierScale });
    mesh.position.set(x, y, z);
    if (springPop) {
      mesh.scale.setScalar(tierScale * 0.25);
    }
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, {
      mesh,
      springTimer: springPop ? 0.34 : 0,
      targetScale: tierScale,
    });
    return entity;
  }

  private createBoxEntity(x: number, y: number, z: number, isGolden: boolean): DynamicEntity {
    const entity = this.physics.spawnBlindBox({ x, y, z }, isGolden);
    const mesh = createBlindBoxMesh(isGolden ? 'golden' : 'normal');
    mesh.position.set(x, y, z);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: 0.24, targetScale: 1 });
    return entity;
  }

  private createCoinEntity(x: number, y: number, z: number): DynamicEntity {
    const entity = this.physics.spawnCoin({ x, y, z });
    const mesh = createEnergyCoinMesh();
    mesh.position.set(x, y, z);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: 0, targetScale: 1 });
    return entity;
  }

  private removeEntityBoth(entityId: number): void {
    const vis = this.visuals.get(entityId);
    if (vis) {
      this.studio.scene.remove(vis.mesh);
      this.visuals.delete(entityId);
    }
    this.physics.removeEntity(entityId);
  }

  private bindInputEvents(): void {
    const dom = this.studio.renderer.domElement;

    const updateAimFromClient = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.studio.camera);
      if (this.raycaster.ray.intersectPlane(this.aimPlane, this.rayPoint)) {
        this.aimX = Math.max(-DROP_X_LIMIT, Math.min(DROP_X_LIMIT, this.rayPoint.x));
      } else {
        this.aimX = Math.max(-DROP_X_LIMIT, Math.min(DROP_X_LIMIT, ndcX * DROP_X_LIMIT));
      }
      this.aimGroup.position.x = this.aimX;
    };

    const onPointerDown = (e: PointerEvent) => {
      const state = useGameStore.getState();
      if (state.activeModal !== 'none' || state.activeUnbox) return;
      soundSynth.unlock();
      this.isPointerDown = true;
      updateAimFromClient(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      const state = useGameStore.getState();
      if (state.activeModal !== 'none' || state.activeUnbox) return;
      if (this.isPointerDown || e.pointerType === 'mouse') {
        updateAimFromClient(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      updateAimFromClient(e.clientX, e.clientY);
      this.tryDropActiveToy();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Cleanup closure stored on instance
    this.unbindEvents = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }

  private unbindEvents: () => void = () => {};

  public tryDropActiveToy(): boolean {
    const now = performance.now();
    if (now - this.lastDropTime < 220) return false;

    const store = useGameStore.getState();
    if (store.activeModal !== 'none' || store.activeUnbox) return false;

    if (!store.consumeToken()) {
      store.pushToast('投放币不足！点击顶部「+15 广告补币」或等待自动恢复', 'pink');
      soundSynth.playUiTap();
      return false;
    }

    this.lastDropTime = now;
    store.recordDropAttempt();

    const toyId = store.equippedToyId;
    const passiveActive = store.isPassiveUnlocked(toyId);

    // Spawn slightly jittered in Z so vertical drops settle cleanly without infinite stacking
    const dropZ = DROP_Z + (Math.random() - 0.5) * 0.12;
    this.createToyEntity(toyId, this.aimX, DROP_Y, dropZ, 0, passiveActive, false);

    soundSynth.playDropRelease();
    platformAdapter.haptic('light');
    return true;
  }

  /** Trigger Friend Raid Bomb Toy (好友捣蛋炸弹娃) */
  public triggerRaidBomb(hostName = '捣蛋好友'): void {
    if (!this.ready || !this.physics.isReady()) {
      this.pendingRaidHost = hostName;
      return;
    }
    const x = (Math.random() - 0.5) * 1.8;
    const z = 0.65;
    const entity = this.physics.spawnRaidBomb({ x, y: 4.0, z });
    const mesh = createRaidBombMesh();
    mesh.position.set(x, 4.0, z);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: 0.25, targetScale: 1 });
    useGameStore.getState().pushToast(`💣 ${hostName} 空投了星糖炸弹娃！`, 'pink');
    soundSynth.playDropRelease();
  }

  /** Debug helper: drop an instant mini shower of boxes */
  public debugSpawnBoxShower(count = 4, golden = false): void {
    for (let i = 0; i < count; i++) {
      const x = -1.6 + (i / Math.max(1, count - 1)) * 3.2;
      const z = -0.3 + Math.random() * 1.4;
      this.createBoxEntity(x, 3.0 + i * 0.45, z, golden);
    }
  }

  private spawnShockwaveFX(origin: { x: number; y: number; z: number }, radius: number, colorHex: string): void {
    const ringGeo = new THREE.RingGeometry(0.2, 0.42, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.rotation.x = -Math.PI / 2 + TABLE_SLOPE_RAD;
    mesh.position.set(origin.x, PhysicsWorld.deckYAtZ(origin.z) + 0.14, origin.z);
    this.studio.scene.add(mesh);
    this.shockwaveRings.push({ mesh, age: 0, maxAge: 0.48, maxRadius: radius });

    // Pastel confetti burst
    const count = 16;
    for (let i = 0; i < count; i++) {
      const col = this.confettiColors[i % this.confettiColors.length];
      const pMesh = new THREE.Mesh(
        this.confettiGeo,
        new THREE.MeshBasicMaterial({ color: col }),
      );
      pMesh.position.set(origin.x, origin.y + 0.35, origin.z);
      this.studio.scene.add(pMesh);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const speed = 2.6 + Math.random() * 3.2;
      this.confetti.push({
        mesh: pMesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.4 + Math.random() * 3.0, Math.sin(angle) * speed + 1.0),
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        age: 0,
        maxAge: 0.9 + Math.random() * 0.4,
      });
    }
  }

  private handleCollisions(
    entityPairs: ReturnType<PhysicsWorld['step']>['entityPairs'],
    surfaceHits: ReturnType<PhysicsWorld['step']>['surfaceHits'],
  ): void {
    const mergedIds = new Set<number>();
    const store = useGameStore.getState();

    // 1. Surface & Pusher contacts (foley + landing/pusher passives + raid bomb)
    for (const hit of surfaceHits) {
      const ent = hit.entity;
      if (hit.speed > 1.3) {
        soundSynth.playPlasticClack(hit.speed, ent.mass >= 1.4);
      }

      // Raid bomb detonation on landing!
      if (ent.kind === 'bomb' && !ent.bombDetonated && hit.speed > 1.2) {
        ent.bombDetonated = true;
        const p = ent.body.translation();
        this.physics.applyShockwave(p, 4.2, 11.5, 1.35);
        this.spawnShockwaveFX(p, 4.0, '#FF477E');
        this.studio.addTrauma(0.72);
        soundSynth.playBombShockwave();
        platformAdapter.haptic('heavy');
        mergedIds.add(ent.id);
        continue;
      }

      if (ent.kind !== 'toy' || !ent.toyId) continue;
      const toy = getToyById(ent.toyId);

      // Lv.3 Pusher Surge passive (S01-11)
      if (hit.hitPusher && ent.passiveActive && toy.passiveKey === 'pusher_surge') {
        ent.body.applyImpulse({ x: 0, y: 0.08, z: 0.55 }, true);
      }

      // First landing passives
      if (!ent.landedOnce && hit.speed > 2.4) {
        ent.landedOnce = true;
        if (ent.passiveActive) {
          const p = ent.body.translation();
          if (toy.passiveKey === 'landing_nudge') {
            this.physics.applyShockwave(p, 1.85, 2.8, 0.75);
          } else if (toy.passiveKey === 'double_bounce' && !ent.doubleBounceDone) {
            ent.doubleBounceDone = true;
            ent.body.applyImpulse({ x: 0, y: 3.4, z: 0.65 }, true);
          } else if (toy.passiveKey === 'landing_shockwave') {
            this.physics.applyShockwave(p, 2.5, 4.8, 0.95);
            this.spawnShockwaveFX(p, 2.4, '#C084FC');
            this.studio.addTrauma(0.32);
          }
        }
      }
    }

    // 2. Entity-to-Entity contacts (Merge Shockwave & Clacks)
    for (const pair of entityPairs) {
      const { entityA, entityB, relSpeed } = pair;
      if (mergedIds.has(entityA.id) || mergedIds.has(entityB.id)) continue;

      if (relSpeed > 1.2) {
        soundSynth.playPlasticClack(relSpeed, entityA.mass >= 1.4 || entityB.mass >= 1.4);
      }

      // Check Lv.3 side_flick passive (S01-07)
      if (entityA.kind === 'toy' && entityA.passiveActive && entityA.toyId === 'S01-07' && relSpeed > 1.4) {
        entityB.body.applyImpulse({ x: (Math.random() > 0.5 ? 1 : -1) * 1.1, y: 0.2, z: 0.6 }, true);
      }

      // Check Collision Merge: same toyId + same mergeTier (< 2) + crisp contact threshold
      if (
        entityA.kind === 'toy' &&
        entityB.kind === 'toy' &&
        entityA.toyId &&
        entityA.toyId === entityB.toyId &&
        entityA.mergeTier === entityB.mergeTier &&
        (entityA.mergeTier ?? 0) < 2 &&
        relSpeed > 0.15
      ) {
        mergedIds.add(entityA.id);
        mergedIds.add(entityB.id);

        const pA = entityA.body.translation();
        const pB = entityB.body.translation();
        const mid = {
          x: (pA.x + pB.x) * 0.5,
          y: Math.max(pA.y, pB.y) + 0.16,
          z: (pA.z + pB.z) * 0.5,
        };

        const toy = getToyById(entityA.toyId);
        const nextTier = (entityA.mergeTier ?? 0) + 1;
        const passiveActive = Boolean(entityA.passiveActive || entityB.passiveActive);

        // Remove colliding pair and spawn evolved merged form
        this.removeEntityBoth(entityA.id);
        this.removeEntityBoth(entityB.id);
        this.createToyEntity(toy.id, mid.x, mid.y, mid.z, nextTier, passiveActive, true);

        // Compute shockwave modifiers from Lv.3 physical passives
        let radius = store.physicsTuning.shockwaveRadius;
        let force = store.physicsTuning.shockwaveForce * (1 + nextTier * 0.18);
        if (passiveActive && toy.passiveKey === 'wide_shockwave') radius *= 1.1;
        if (passiveActive && toy.passiveKey === 'merge_boost') force *= 1.25;
        if (passiveActive && toy.passiveKey === 'ultimate_bulldozer') {
          radius *= 1.28;
          force *= 1.42;
          // Double coin shower bonus for UR Lv.3 passive!
          this.createCoinEntity(mid.x - 0.35, mid.y + 0.6, mid.z + 0.35);
          this.createCoinEntity(mid.x + 0.35, mid.y + 0.6, mid.z + 0.35);
        }

        this.physics.applyShockwave(mid, radius, force, 1.05);
        this.spawnShockwaveFX(mid, radius, toy.accentColor);

        // Juice: 35ms micro hit-stop, trauma shake, ascending chime, combo/fever
        this.hitStopTimer = 0.035;
        this.comboResetTimer = 5.0;
        this.studio.addTrauma(0.42);
        store.recordMerge();
        const updated = useGameStore.getState();
        soundSynth.playMergeChime(updated.combo, nextTier);
        platformAdapter.haptic('medium');

        store.pushToast(
          `✨ ${toy.name} 合体冲击波！${updated.combo > 1 ? ` ${updated.combo} 连击！` : ''}`,
          'pink',
        );
      }
    }

    // Clean up detonated bombs
    for (const id of mergedIds) {
      this.removeEntityBoth(id);
    }
  }

  private checkDropOffsAndReplenish(dt: number): void {
    const store = useGameStore.getState();
    const toRemove: DynamicEntity[] = [];
    let activeBoxCount = 0;

    for (const ent of this.physics.getEntities()) {
      const p = ent.body.translation();
      if (ent.kind === 'box' || ent.kind === 'golden_box') {
        activeBoxCount++;
      }

      // Coin magnet passive (S01-12) active near front zone
      if (ent.kind === 'toy' && ent.passiveActive && ent.toyId === 'S01-12' && p.z > 2.2) {
        this.physics.attractCoinsNear(p, 2.3);
      }

      // Drop-Off Collector check (y < -1.2)
      if (p.y < -1.2) {
        toRemove.push(ent);
      }
    }

    for (const ent of toRemove) {
      const p = ent.body.translation();
      const isFrontCollect = p.z > 2.1 && Math.abs(p.x) < TABLE_WIDTH / 2 + 0.65;

      if (isFrontCollect) {
        if (ent.kind === 'box') {
          store.enqueueBox('normal');
          soundSynth.playBoxCollect(false);
          platformAdapter.haptic('medium');
          store.pushToast('🎁 推落 1 个星糖盲盒！点击底部盲盒托盘拆盒', 'mint');
        } else if (ent.kind === 'golden_box') {
          store.enqueueBox('golden');
          soundSynth.playBoxCollect(true);
          platformAdapter.haptic('heavy');
          store.pushToast('🌟 掉落黄金超级盒！可立即拆开或邀请好友「欧气借运」', 'gold');
        } else if (ent.kind === 'coin') {
          const equipped = getToyById(store.equippedToyId);
          const doubleCoin =
            equipped.passiveKey === 'ultimate_bulldozer' && store.isPassiveUnlocked(equipped.id);
          const amt = doubleCoin ? 2 : 1;
          store.refundToken(amt);
          soundSynth.playCoinCollect();
          store.pushToast(`🪙 能量币回流 +${amt} 投放币`, 'gold');
        } else if (ent.kind === 'toy') {
          store.addPaintCoins(5);
          soundSynth.playCoinCollect();
          store.pushToast('🎨 公仔落袋转化 +5 涂装币', 'info');
        }
      }

      this.removeEntityBoth(ent.id);
    }

    // Dynamic Deck Replenishment: auto air-drop fresh boxes whenever active boxes < 6
    this.replenishTimer += dt;
    if (activeBoxCount < 6 && this.replenishTimer > 1.35) {
      this.replenishTimer = 0;
      const toSpawn = Math.min(2, 7 - activeBoxCount);
      for (let i = 0; i < toSpawn; i++) {
        const x = (Math.random() - 0.5) * 4.2;
        const z = -1.55 + Math.random() * 0.9;
        const isGolden = Math.random() < 0.12 && !store.goldenBox;
        this.createBoxEntity(x, 2.8 + i * 0.5, z, isGolden);
      }
      // Also sprinkle an energy coin occasionally
      if (Math.random() < 0.55) {
        this.createCoinEntity((Math.random() - 0.5) * 4.0, 2.6, -1.2 + Math.random() * 0.8);
      }
    }
  }

  private updateFX(dt: number): void {
    // Shockwave rings
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const fx = this.shockwaveRings[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.maxAge);
      const scale = 0.6 + t * fx.maxRadius * 2.1;
      fx.mesh.scale.setScalar(scale);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (fx.age >= fx.maxAge) {
        this.studio.scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
        this.shockwaveRings.splice(i, 1);
      }
    }

    // Confetti particles
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.age += dt;
      c.vel.y -= 10.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      const fade = 1 - c.age / c.maxAge;
      c.mesh.scale.setScalar(Math.max(0.01, fade));
      if (c.age >= c.maxAge) {
        this.studio.scene.remove(c.mesh);
        (c.mesh.material as THREE.Material).dispose();
        this.confetti.splice(i, 1);
      }
    }

    // Subtle idle float on aim preview toy
    if (this.aimPreviewToy) {
      this.aimPreviewToy.rotation.y = Math.sin(this.elapsedSec * 1.8) * 0.32;
      this.aimPreviewToy.position.y = -0.1 + Math.sin(this.elapsedSec * 3.4) * 0.06;
    }
  }

  private syncPhysicsToVisuals(dt: number): void {
    // Sync pusher bar mesh
    const pt = this.physics.getPusherTransform();
    this.pusherMesh.position.set(pt.x, pt.y, pt.z);
    soundSynth.updatePusherHum(pt.speedNorm);

    // Sync side guard rails
    const lift = this.physics.getSideRailLift();
    const railY = -1.15 + lift * 1.72;
    this.leftRailMesh.position.y = railY;
    this.rightRailMesh.position.y = railY;
    this.leftRailMesh.visible = lift > 0.02;
    this.rightRailMesh.visible = lift > 0.02;

    // Sync dynamic entities
    for (const ent of this.physics.getEntities()) {
      const vis = this.visuals.get(ent.id);
      if (!vis) continue;
      const t = ent.body.translation();
      const r = ent.body.rotation();
      vis.mesh.position.set(t.x, t.y, t.z);
      vis.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (vis.springTimer > 0) {
        vis.springTimer = Math.max(0, vis.springTimer - dt);
        const p = 1 - vis.springTimer / 0.34;
        const bounce = 1 + Math.sin(p * Math.PI * 1.6) * 0.22 * (1 - p);
        vis.mesh.scale.setScalar(vis.targetScale * bounce);
      }
    }
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.elapsedSec += rawDt;

    updateMaterialUniforms(this.elapsedSec);

    const state = useGameStore.getState();

    // Pause heavy pusher physics while inside full-screen 3D modals to keep GPU at 60 FPS
    if (state.activeModal === 'none' && !state.activeUnbox) {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= rawDt;
      } else {
        const sideRailsActive = state.sideRailsUntil > Date.now();
        const { entityPairs, surfaceHits } = this.physics.step(rawDt, sideRailsActive);
        this.handleCollisions(entityPairs, surfaceHits);
        this.checkDropOffsAndReplenish(rawDt);
      }

      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= rawDt;
        if (this.comboResetTimer <= 0 && state.combo > 0) {
          state.setComboAndFever(0, 0);
        }
      }

      this.syncPhysicsToVisuals(rawDt);
      this.updateFX(rawDt);
      this.studio.update(rawDt);
      this.studio.render();
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.unsubscribeStore?.();
    this.confettiGeo.dispose();
    this.physics.dispose();
    this.studio.dispose();
  }
}
