import * as THREE from 'three';
import {
  CHIP_COLORS,
  CHIP_TIERS,
  DECK_BALANCE,
  MACHINES_CONFIG,
  type ChipTier,
  type MachineId,
} from '../data/balance';
import {
  FTUE_DROP_OVERRIDES,
  FTUE_INITIAL_BOARD,
} from '../data/ftueScript';
import { getShopkeeperById } from '../data/aiShopkeepers';
import { soundSynth } from '../audio/SoundSynth';
import { platformAdapter } from '../social/PlatformAdapter';
import { useGameStore } from '../store/useGameStore';
import { StudioScene } from './StudioScene';
import { updateMaterialUniforms } from './MaterialLibrary';
import { MachineBuilder, type MachineVisualRefs } from './MachineBuilder';
import {
  createFeverBeanMesh,
  createGoldBrickMesh,
  createHeavyBlindBoxMesh,
  createShieldTokenMesh,
  createVinylChipMesh,
  createVisitEventBlockMesh,
} from './ToyMeshFactory';
import {
  PhysicsWorld,
  TABLE_WIDTH,
  type DynamicEntity,
} from './PhysicsWorld';

interface VisualNode {
  mesh: THREE.Object3D;
  springTimer: number;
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

const DROP_Y = 3.25;
const DROP_X_LIMIT = 2.38;

export class PusherGameController {
  private studio: StudioScene;
  private physics: PhysicsWorld;
  private machineVisuals: MachineVisualRefs | null = null;
  private currentMachineId: MachineId = 'M01';

  private visuals = new Map<number, VisualNode>();
  private aimGroup!: THREE.Group;
  private aimPreviewChip: THREE.Object3D | null = null;
  private aimPreviewKey = '';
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
  private feverRainTimer = 0;
  private feverRainWavesLeft = 0;
  private wasFeverActive = false;
  private disposed = false;
  private ready = false;

  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DROP_Y);
  private rayPoint = new THREE.Vector3();

  private unsubscribeStore: (() => void) | null = null;
  private unbindEvents: () => void = () => {};

  constructor(container: HTMLElement) {
    this.studio = new StudioScene(container);
    this.physics = new PhysicsWorld();
  }

  private getDropZ(): number {
    if (this.currentMachineId === 'M02') return -1.85; // Drop onto upper dessert deck
    if (this.currentMachineId === 'M03') return -2.1; // Drop onto tilted neon Plinko pegboard
    return -0.25; // M01 & M04 active merge zone
  }

  public async start(): Promise<void> {
    const initial = useGameStore.getState();
    this.currentMachineId = initial.activeMachineId;

    await this.physics.init(this.currentMachineId);
    if (this.disposed || !this.physics.isReady()) return;

    this.rebuildMachineVisuals();
    this.buildAimRig();

    if (initial.totalDrops === 0 && initial.activeMachineId === 'M01') {
      this.populateFtueBoard();
    } else {
      this.populateStandardBoard();
    }

    this.bindInputEvents();
    this.ready = true;

    this.physics.setOverride(initial.physicsOverride);
    this.physics.setDdaActive(initial.ddaActive);
    soundSynth.setMuted(initial.soundMuted);
    this.refreshAimPreview(initial.currentChip.colorIndex, initial.currentChip.tier);

    this.unsubscribeStore = useGameStore.subscribe((state, prev) => {
      if (
        state.currentChip.colorIndex !== prev.currentChip.colorIndex ||
        state.currentChip.tier !== prev.currentChip.tier
      ) {
        this.refreshAimPreview(state.currentChip.colorIndex, state.currentChip.tier);
      }
      if (state.physicsOverride !== prev.physicsOverride) {
        this.physics.setOverride(state.physicsOverride);
      }
      if (state.ddaActive !== prev.ddaActive) {
        this.physics.setDdaActive(state.ddaActive);
      }
      if (state.soundMuted !== prev.soundMuted) {
        soundSynth.setMuted(state.soundMuted);
      }
      // Switch 3D machine physics & visuals
      if (state.activeMachineId !== prev.activeMachineId) {
        this.switchActiveMachine(state.activeMachineId);
      } else if (
        state.machines[state.activeMachineId] !== prev.machines[prev.activeMachineId] ||
        state.astroHoloSkinUnlocked !== prev.astroHoloSkinUnlocked
      ) {
        this.rebuildMachineVisuals();
      }

      if (state.upgradeFxSignal && state.upgradeFxSignal !== prev.upgradeFxSignal) {
        this.playUpgradeCelebrationFX(state.upgradeFxSignal.part);
      }
    });

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private switchActiveMachine(machineId: MachineId): void {
    this.currentMachineId = machineId;
    this.clearAllVisualEntities();
    this.physics.rebuildForMachine(machineId);
    this.rebuildMachineVisuals();
    this.aimGroup.position.z = this.getDropZ();
    this.populateStandardBoard();
    const cfg = MACHINES_CONFIG[machineId];
    useGameStore.getState().pushToast(`🎰 已切换至【${cfg.name}】(${cfg.eraScale}x 产金)`, 'gold');
  }

  private rebuildMachineVisuals(): void {
    const state = useGameStore.getState();
    const mId = state.activeMachineId;
    const cfg = MACHINES_CONFIG[mId];
    const prog = state.machines[mId];

    if (this.machineVisuals) {
      this.studio.scene.remove(this.machineVisuals.root);
    }
    this.studio.setBackdropColors(cfg.palette.backdropTop, cfg.palette.backdropBottom);
    this.machineVisuals = MachineBuilder.build(
      mId,
      prog.parts,
      prog.graffiti,
      state.astroHoloSkinUnlocked,
    );
    this.studio.scene.add(this.machineVisuals.root);
  }

  private playUpgradeCelebrationFX(part: keyof MachineVisualRefs['partGroups']): void {
    this.spawnConfettiBurst({ x: 0, y: 2.2, z: -0.5 }, 28);
    this.studio.addTrauma(0.28);
    soundSynth.playStarUp();
    if (this.machineVisuals) {
      const grp = this.machineVisuals.partGroups[part];
      if (grp) {
        grp.scale.setScalar(1.12);
        setTimeout(() => {
          if (!this.disposed) grp.scale.setScalar(1.0);
        }, 220);
      }
    }
  }

  private buildAimRig(): void {
    this.aimGroup = new THREE.Group();
    this.aimGroup.position.set(0, DROP_Y, this.getDropZ());

    const beamGeo = new THREE.CylinderGeometry(0.06, 0.26, 3.0, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FF8FAB',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = -1.55;
    this.aimGroup.add(beam);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 24),
      new THREE.MeshBasicMaterial({
        color: '#FF5D8F',
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -DROP_Y + this.physics.deckYAtZ(this.getDropZ()) + 0.08;
    this.aimGroup.add(ring);

    this.studio.scene.add(this.aimGroup);
  }

  private refreshAimPreview(colorIndex: number, tier: 1 | 2): void {
    const key = `${colorIndex}-${tier}`;
    if (this.aimPreviewKey === key && this.aimPreviewChip) return;
    if (this.aimPreviewChip) {
      this.aimGroup.remove(this.aimPreviewChip);
    }
    this.aimPreviewChip = createVinylChipMesh(colorIndex, tier);
    this.aimPreviewChip.position.y = 0;
    this.aimGroup.add(this.aimPreviewChip);
    this.aimPreviewKey = key;
  }

  /**
   * V2.0 FTUE Pre-Loaded Board (Doc Section 6.2 & Appendix B):
   * - 1 Heavy Blind Box teetering near front edge
   * - Pink Lv.1 & Mint Lv.1 right behind it for guaranteed Drop 1 & Drop 2 merge shockwaves
   * - 14 pastel Lv.1 chips + 1 Gold Brick
   */
  public populateFtueBoard(): void {
    this.clearAllVisualEntities();
    this.physics.clearDynamicEntities();

    const hb = FTUE_INITIAL_BOARD.heavyBox;
    this.spawnHeavyBoxVisual(hb.x, this.physics.deckYAtZ(hb.z) + 0.6, hb.z);

    for (const c of FTUE_INITIAL_BOARD.chips) {
      this.spawnChipVisual(c.colorIndex, c.tier, c.x, this.physics.deckYAtZ(c.z) + 0.16, c.z);
    }

    for (const gb of FTUE_INITIAL_BOARD.goldBricks) {
      this.spawnSpecialVisual('gold_brick', gb.x, this.physics.deckYAtZ(gb.z) + 0.22, gb.z);
    }
  }

  /** Standard balanced board for M01–M04 after FTUE or machine switch */
  public populateStandardBoard(): void {
    this.clearAllVisualEntities();
    this.physics.clearDynamicEntities();

    // 1 Heavy Boss Blind Box in the rear-mid zone (strictly controlled pacing)
    this.spawnHeavyBoxVisual((Math.random() - 0.5) * 1.4, this.physics.deckYAtZ(0.8) + 0.65, 0.8);

    // 18 pastel Lv.1 chips spread cleanly across the deck
    for (let i = 0; i < 18; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const x = -2.1 + col * 0.84 + (Math.random() - 0.5) * 0.18;
      const z = 0.6 + row * 1.1 + (Math.random() - 0.5) * 0.2;
      const colorIdx = (i + row) % 4;
      this.spawnChipVisual(colorIdx, 1, x, this.physics.deckYAtZ(z) + 0.18, z);
    }

    // 1 Gold Brick on deck
    this.spawnSpecialVisual('gold_brick', 1.25, this.physics.deckYAtZ(2.2) + 0.22, 2.2);
  }

  private clearAllVisualEntities(): void {
    for (const v of this.visuals.values()) {
      this.studio.scene.remove(v.mesh);
    }
    this.visuals.clear();
  }

  private spawnChipVisual(
    colorIndex: number,
    tier: ChipTier,
    x: number,
    y: number,
    z: number,
    springPop = false,
  ): DynamicEntity {
    const entity = this.physics.spawnChip(colorIndex, tier, { x, y, z });
    const mesh = createVinylChipMesh(colorIndex, tier);
    mesh.position.set(x, y, z);
    if (springPop) mesh.scale.setScalar(0.25);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: springPop ? 0.3 : 0, targetScale: 1 });
    return entity;
  }

  private spawnHeavyBoxVisual(x: number, y: number, z: number): DynamicEntity {
    const entity = this.physics.spawnHeavyBlindBox({ x, y, z });
    const mesh = createHeavyBlindBoxMesh();
    mesh.position.set(x, y, z);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: 0.25, targetScale: 1 });
    return entity;
  }

  private spawnSpecialVisual(
    kind: 'event_block' | 'shield_token' | 'gold_brick' | 'fever_bean',
    x: number,
    y: number,
    z: number,
    forcedEvent?: 'graffiti' | 'sweep',
  ): DynamicEntity {
    const entity = this.physics.spawnSpecialBlock(kind, { x, y, z }, forcedEvent);
    const mesh =
      kind === 'event_block'
        ? createVisitEventBlockMesh()
        : kind === 'shield_token'
          ? createShieldTokenMesh()
          : kind === 'gold_brick'
            ? createGoldBrickMesh()
            : createFeverBeanMesh();
    mesh.position.set(x, y, z);
    this.studio.scene.add(mesh);
    this.visuals.set(entity.id, { mesh, springTimer: 0.22, targetScale: 1 });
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

    const isBlockedByUI = () => {
      const s = useGameStore.getState();
      return (
        s.activeModal !== 'none' ||
        Boolean(s.activeUnbox) ||
        Boolean(s.activeSocialEvent) ||
        Boolean(s.machineCompletedBanner) ||
        s.ftueSessionEndOpen
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isBlockedByUI()) return;
      soundSynth.unlock();
      this.isPointerDown = true;
      updateAimFromClient(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isBlockedByUI()) return;
      if (this.isPointerDown || e.pointerType === 'mouse') {
        updateAimFromClient(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      updateAimFromClient(e.clientX, e.clientY);
      this.tryDropCurrentChip();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    this.unbindEvents = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }

  public tryDropCurrentChip(): boolean {
    if (!this.ready || !this.physics.isReady()) return false;
    const now = performance.now();
    if (now - this.lastDropTime < 220) return false;

    const store = useGameStore.getState();
    const res = store.consumeDropTokens();
    if (!res.ok) {
      store.pushToast('兑换币用完啦！每 2 分钟自动恢复 1 枚，或点顶部「+15」补币', 'pink');
      soundSynth.playUiTap();
      return false;
    }

    this.lastDropTime = now;
    const dropZ = this.getDropZ() + (Math.random() - 0.5) * 0.1;
    const dropY = this.currentMachineId === 'M02' ? 3.55 : DROP_Y;

    this.spawnChipVisual(res.chip.colorIndex, res.chip.tier, this.aimX, dropY, dropZ, false);
    soundSynth.playDropRelease();
    platformAdapter.haptic('light');

    this.handlePostDropSpawnsAndFtue(res.dropNumber);
    return true;
  }

  /**
   * Handles both FTUE scripted spawns (drops 3, 4, 7, 10, 11, 19)
   * and ongoing V2.0 regular deck pacing (Heavy Box cap 2, Event Block /9, Shield /7, Gold Brick /6).
   */
  private handlePostDropSpawnsAndFtue(dropNum: number): void {
    const s = useGameStore.getState();

    // FTUE fallback #1: Guarantee first Heavy Blind Box drops by drop #3
    if (dropNum === FTUE_DROP_OVERRIDES.guaranteeFirstBoxByDrop && s.totalBoxesCollected === 0) {
      setTimeout(() => {
        if (!this.disposed && useGameStore.getState().totalBoxesCollected === 0) {
          this.physics.nudgeHeavyBoxesForward(7.2);
        }
      }, 450);
    }

    // FTUE fallback #2: Guarantee >= 250 Build Coins by drop #4 so player upgrades Pusher Lv.1 smoothly
    if (dropNum === 4 && s.buildCoins < 250) {
      setTimeout(() => {
        if (!this.disposed && useGameStore.getState().buildCoins < 250) {
          this.physics.nudgeGoldBricksForward(6.5);
        }
      }, 400);
    }

    // FTUE Scripted Event Spawns (drops 7, 10, 11)
    if (dropNum === 7 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('event_block', 0.25, 2.8, 1.45, 'graffiti');
      s.pushToast('🎨 串门事件块空降！推落它即可拜访好友机台', 'pink');
      return;
    }
    if (dropNum === 10 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('shield_token', -0.35, 2.8, 1.55);
      s.pushToast('🛡️ 防尘亚克力罩空降！推落它保护你的机台', 'mint');
      return;
    }
    if (dropNum === 11 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('event_block', 0.15, 2.8, 1.4, 'sweep');
      s.pushToast('📦 新的串门事件块空降！推落开启仓库大扫货', 'gold');
      return;
    }

    // FTUE Drop #19: Friendly Shield Defense Demo (Abu launches paintball bounced by player's shield!)
    if (dropNum === FTUE_DROP_OVERRIDES.demoIncomingPrankAtDrop && s.ftueStep !== 'FTUE_COMPLETE') {
      const abu = getShopkeeperById('ai_abu');
      const res = s.applyIncomingFriendPrank(abu);
      if (res.blockedByShield) {
        soundSynth.playMergeChime(2, 2);
        s.advanceFtueStep('FTUE_08_SHIELD_DEFENSE_DEMO');
        s.pushToast('🛡️ 防尘亚克力罩滑稽弹飞了阿布的涂鸦球！试试切换 2x 倍率！', 'mint');
      }
      return;
    }

    // Standard Pacing Spawns (respecting hard caps)
    let heavyBoxCount = 0;
    let eventBlockCount = 0;
    let shieldCount = 0;
    let goldBrickCount = 0;
    for (const ent of this.physics.getEntities()) {
      if (ent.kind === 'heavy_box') heavyBoxCount++;
      else if (ent.kind === 'event_block') eventBlockCount++;
      else if (ent.kind === 'shield_token') shieldCount++;
      else if (ent.kind === 'gold_brick') goldBrickCount++;
    }

    // Heavy Blind Box: max 2, 2nd spawns every 10 drops into the REAR half
    if (
      dropNum > 5 &&
      dropNum % DECK_BALANCE.heavyBox.secondBoxSpawnEveryDrops === 0 &&
      heavyBoxCount < DECK_BALANCE.heavyBox.maxOnDeck
    ) {
      this.spawnHeavyBoxVisual((Math.random() - 0.5) * 2.4, 3.0, -1.05);
    }

    // Visit Event Block every 9 drops (max 1)
    if (
      dropNum > 12 &&
      dropNum % DECK_BALANCE.specialBlocks.eventBlockEveryDrops === 0 &&
      eventBlockCount < DECK_BALANCE.specialBlocks.eventMaxOnDeck
    ) {
      this.spawnSpecialVisual('event_block', (Math.random() - 0.5) * 2.6, 2.9, -0.8);
    }

    // Shield Token every 7 drops when shields < 3 (max 1 on deck)
    if (
      dropNum > 12 &&
      dropNum % DECK_BALANCE.specialBlocks.shieldEveryDrops === 0 &&
      s.shields < DECK_BALANCE.specialBlocks.shieldMaxInventory &&
      shieldCount === 0
    ) {
      this.spawnSpecialVisual('shield_token', (Math.random() - 0.5) * 2.6, 2.9, -0.7);
    }

    // Gold Brick every 6 drops (max 2 on deck)
    if (
      dropNum > 4 &&
      dropNum % DECK_BALANCE.specialBlocks.goldBrickEveryDrops === 0 &&
      goldBrickCount < DECK_BALANCE.specialBlocks.goldBrickMaxOnDeck
    ) {
      this.spawnSpecialVisual('gold_brick', (Math.random() - 0.5) * 2.8, 2.9, -0.85);
    }
  }

  /** Debug hook: force spawn a Heavy Blind Box on deck */
  public debugForceSpawnHeavyBox(): void {
    this.spawnHeavyBoxVisual((Math.random() - 0.5) * 1.4, 3.1, 0.35);
    useGameStore.getState().pushToast('🎁 已空投 1 个重型实体盲盒', 'gold');
  }

  private spawnShockwaveFX(origin: { x: number; y: number; z: number }, radius: number, colorHex: string): void {
    const ringGeo = new THREE.RingGeometry(0.2, 0.42, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, this.physics.deckYAtZ(origin.z) + 0.14, origin.z);
    this.studio.scene.add(mesh);
    this.shockwaveRings.push({ mesh, age: 0, maxAge: 0.48, maxRadius: radius });

    this.spawnConfettiBurst(origin, 16);
  }

  private spawnConfettiBurst(origin: { x: number; y: number; z: number }, count: number): void {
    for (let i = 0; i < count; i++) {
      const col = this.confettiColors[i % this.confettiColors.length];
      const pMesh = new THREE.Mesh(this.confettiGeo, new THREE.MeshBasicMaterial({ color: col }));
      pMesh.position.set(origin.x, origin.y + 0.3, origin.z);
      this.studio.scene.add(pMesh);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const speed = 2.4 + Math.random() * 3.0;
      this.confetti.push({
        mesh: pMesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.2 + Math.random() * 2.8, Math.sin(angle) * speed + 0.8),
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        age: 0,
        maxAge: 0.85 + Math.random() * 0.35,
      });
    }
  }

  private handleCollisions(
    entityPairs: ReturnType<PhysicsWorld['step']>['entityPairs'],
    surfaceHits: ReturnType<PhysicsWorld['step']>['surfaceHits'],
  ): void {
    const mergedIds = new Set<number>();
    const store = useGameStore.getState();

    // 1. Surface & M03 Plinko Bumper Peg Hits
    for (const hit of surfaceHits) {
      if (hit.hitPlinkoPegIndex >= 0 && hit.speed > 0.8) {
        const cfg = MACHINES_CONFIG[this.currentMachineId];
        const pegCoins = Math.round(
          (cfg.physics.plinko?.coinPerPegHitBase ?? 15) * cfg.eraScale * store.multiplier,
        );
        store.addBuildCoins(pegCoins);
        soundSynth.playCoinCollect();

        // Flash the glowing neon peg!
        const pegMesh = this.machineVisuals?.plinkoPegMeshes[hit.hitPlinkoPegIndex];
        if (pegMesh) {
          const mat = pegMesh.material as THREE.MeshStandardMaterial;
          mat.emissive.set('#FFD166');
          mat.emissiveIntensity = 1.6;
          setTimeout(() => {
            if (!this.disposed) {
              mat.emissive.set('#2EC4B6');
              mat.emissiveIntensity = 0.75;
            }
          }, 180);
        }
      } else if (hit.speed > 1.4) {
        soundSynth.playPlasticClack(hit.speed, hit.entity.mass >= 2.0);
      }
    }

    // 2. Entity-to-Entity Contacts: Same-Color & Same-Tier Vinyl Chip Merge!
    for (const pair of entityPairs) {
      const { entityA, entityB, relSpeed } = pair;
      if (mergedIds.has(entityA.id) || mergedIds.has(entityB.id)) continue;

      if (relSpeed > 1.2) {
        soundSynth.playPlasticClack(relSpeed, entityA.mass >= 2.0 || entityB.mass >= 2.0);
      }

      if (
        entityA.kind === 'chip' &&
        entityB.kind === 'chip' &&
        entityA.colorIndex !== undefined &&
        entityA.colorIndex === entityB.colorIndex &&
        entityA.chipTier !== undefined &&
        entityA.chipTier === entityB.chipTier &&
        entityA.chipTier < 4 &&
        relSpeed > 0.16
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

        const nextTier = (entityA.chipTier + 1) as ChipTier;
        const tierSpec = CHIP_TIERS[nextTier];
        const colorStyle = CHIP_COLORS[entityA.colorIndex];

        this.removeEntityBoth(entityA.id);
        this.removeEntityBoth(entityB.id);
        this.spawnChipVisual(entityA.colorIndex, nextTier, mid.x, mid.y, mid.z, true);

        // Emit Radial Physics Shockwave pushing heavy boxes toward front cliff!
        this.physics.applyShockwave(mid, tierSpec.shockRadius, tierSpec.shockImpulse, 1.0);
        this.spawnShockwaveFX(mid, tierSpec.shockRadius, colorStyle.accentHex);

        // Micro hit-stop (30ms), camera shake, ascending chime
        this.hitStopTimer = 0.03;
        this.comboResetTimer = 5.0;
        this.studio.addTrauma(0.35 + nextTier * 0.06);
        store.recordMerge();

        const updated = useGameStore.getState();
        soundSynth.playMergeChime(updated.combo, nextTier);
        platformAdapter.haptic('medium');

        store.pushToast(
          `✨ ${colorStyle.symbol} 合成 Lv.${nextTier} 冲击波！${updated.combo > 1 ? ` ${updated.combo} 连击！` : ''}`,
          'pink',
        );
      }
    }
  }

  private checkDropOffsAndReplenish(dt: number): void {
    const store = useGameStore.getState();
    const eraScale = store.getEraScale();
    const mult = store.multiplier;

    const toRemove: DynamicEntity[] = [];
    let activeChips = 0;
    let activeHeavyBoxes = 0;

    for (const ent of this.physics.getEntities()) {
      const p = ent.body.translation();
      if (ent.kind === 'chip') activeChips++;
      if (ent.kind === 'heavy_box') activeHeavyBoxes++;
      if (p.y < -1.2) {
        toRemove.push(ent);
      }
    }

    for (const ent of toRemove) {
      const p = ent.body.translation();
      const isFrontCollect = p.z > 2.1 && Math.abs(p.x) < TABLE_WIDTH / 2 + 0.7;

      if (isFrontCollect) {
        if (ent.kind === 'chip' && ent.chipTier) {
          const spec = CHIP_TIERS[ent.chipTier];
          const coins = Math.round(spec.coinBase * eraScale * mult);
          store.addBuildCoins(coins);
          const fRes = store.addFever(spec.feverPts);
          soundSynth.playCoinCollect();
          if (fRes.triggeredFever) {
            this.startFeverCelebration();
          }
        } else if (ent.kind === 'heavy_box') {
          // Non-interrupting collection straight into bottom pulsing Unbox Tray!
          store.collectHeavyBox('normal');
          soundSynth.playBoxCollect(true);
          platformAdapter.haptic('heavy');
          store.pushToast('🎁 重型实体盲盒落袋！随时点底部托盘摇盒拆袋', 'gold');
        } else if (ent.kind === 'gold_brick') {
          const coins = Math.round(DECK_BALANCE.specialBlocks.goldBrickCoinBase * eraScale * mult);
          store.addBuildCoins(coins);
          const fRes = store.addFever(DECK_BALANCE.specialBlocks.goldBrickFeverPts);
          soundSynth.playCoinCollect();
          store.pushToast(`🧱 建设金砖落袋 +${coins.toLocaleString()} 建设金！`, 'gold');
          if (fRes.triggeredFever) this.startFeverCelebration();
        } else if (ent.kind === 'fever_bean') {
          const coins = Math.round(DECK_BALANCE.fever.rainCoinBaseValue * eraScale * mult);
          store.addBuildCoins(coins);
          soundSynth.playCoinCollect();
        } else if (ent.kind === 'shield_token') {
          const res = store.addShield(1);
          soundSynth.playBoxPop();
          if (res.added) {
            store.pushToast('🛡️ 获得防尘亚克力罩！可弹飞好友涂鸦恶作剧', 'mint');
          } else {
            store.pushToast(`🛡️ 防尘罩已满，自动转化 +${res.overflowCoins} 建设金`, 'gold');
          }
        } else if (ent.kind === 'event_block') {
          soundSynth.playBoxCollect(true);
          if (ent.forcedEvent === 'graffiti') {
            store.advanceFtueStep('FTUE_04_FIRST_GRAFFITI');
            store.triggerSocialEvent('graffiti', FTUE_DROP_OVERRIDES.firstGraffitiOverride.shopkeeperId, true);
          } else if (ent.forcedEvent === 'sweep') {
            store.advanceFtueStep('FTUE_06_FIRST_SWEEP');
            store.triggerSocialEvent('sweep', FTUE_DROP_OVERRIDES.firstSweepOverride.shopkeeperId, true);
          } else {
            store.triggerSocialEvent();
          }
        }
      }

      this.removeEntityBoth(ent.id);
    }

    // Dynamic Deck Replenishment
    this.replenishTimer += dt;
    if (this.replenishTimer > 1.2) {
      this.replenishTimer = 0;

      // Always keep at least 1 Heavy Blind Box on deck (max 2) — always rear half!
      if (activeHeavyBoxes < 1 && store.totalDrops >= 3) {
        this.spawnHeavyBoxVisual((Math.random() - 0.5) * 2.2, 3.0, -1.15);
      }

      // Deck fullness safety net: if active chips < 14, drop 4 free Lv.1 chips at rear
      if (activeChips < DECK_BALANCE.minActiveChips) {
        for (let i = 0; i < DECK_BALANCE.refillChipCount; i++) {
          const x = -1.8 + i * 1.2 + (Math.random() - 0.5) * 0.25;
          const z = -1.4 + Math.random() * 0.55;
          this.spawnChipVisual(Math.floor(Math.random() * 4), 1, x, 2.3 + i * 0.25, z);
        }
      }
    }
  }

  private startFeverCelebration(): void {
    this.feverRainWavesLeft = 5;
    this.feverRainTimer = 0.2;
    this.studio.addTrauma(0.5);
    soundSynth.playRarityFanfare('SR');
    useGameStore.getState().pushToast('🔥 狂热模式开启！10 秒加速推台 + 防漏挡板 + 金豆雨！', 'gold');
  }

  private updateFX(dt: number, feverActive: boolean): void {
    // Fever 5-wave Build Coin Bean Rain (10 beans total)
    if (feverActive && this.feverRainWavesLeft > 0) {
      this.feverRainTimer -= dt;
      if (this.feverRainTimer <= 0) {
        this.feverRainWavesLeft--;
        this.feverRainTimer = 1.65;
        for (let i = 0; i < 2; i++) {
          const x = (Math.random() - 0.5) * 3.8;
          const z = 0.8 + Math.random() * 1.8;
          this.spawnSpecialVisual('fever_bean', x, 3.2 + i * 0.4, z);
        }
      }
    }

    // Reset fever meter once Fever finishes
    if (this.wasFeverActive && !feverActive) {
      useGameStore.setState({ fever: 0 });
    }
    this.wasFeverActive = feverActive;

    // Spin M01..M04 Lv.3 Holographic Marquee topper
    if (this.machineVisuals?.topSignSpinner) {
      this.machineVisuals.topSignSpinner.rotation.y += dt * 1.8;
    }

    // Shockwave rings
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const fx = this.shockwaveRings[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.maxAge);
      fx.mesh.scale.setScalar(0.55 + t * fx.maxRadius * 2.0);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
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
      c.vel.y -= 10.2 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.scale.setScalar(Math.max(0.01, 1 - c.age / c.maxAge));
      if (c.age >= c.maxAge) {
        this.studio.scene.remove(c.mesh);
        (c.mesh.material as THREE.Material).dispose();
        this.confetti.splice(i, 1);
      }
    }

    // Gentle idle spin on aim preview chip
    if (this.aimPreviewChip) {
      this.aimPreviewChip.rotation.y += dt * 1.6;
      this.aimPreviewChip.position.y = Math.sin(this.elapsedSec * 3.5) * 0.06;
    }
  }

  private syncPhysicsToVisuals(dt: number): void {
    if (!this.machineVisuals) return;

    const pt = this.physics.getPusherTransform();
    this.machineVisuals.pusherMesh.position.set(pt.x, pt.y, pt.z);
    soundSynth.updatePusherHum(pt.speedNorm);

    const upt = this.physics.getUpperPusherTransform();
    if (upt && this.machineVisuals.upperPusherMesh) {
      this.machineVisuals.upperPusherMesh.position.set(upt.x, upt.y, upt.z);
    }

    const lift = this.physics.getSideRailLift();
    const railY = -1.15 + lift * 1.72;
    this.machineVisuals.leftFeverRail.position.y = railY;
    this.machineVisuals.rightFeverRail.position.y = railY;
    this.machineVisuals.leftFeverRail.visible = lift > 0.02;
    this.machineVisuals.rightFeverRail.visible = lift > 0.02;

    for (const ent of this.physics.getEntities()) {
      const vis = this.visuals.get(ent.id);
      if (!vis) continue;
      const t = ent.body.translation();
      const r = ent.body.rotation();
      vis.mesh.position.set(t.x, t.y, t.z);
      vis.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (vis.springTimer > 0) {
        vis.springTimer = Math.max(0, vis.springTimer - dt);
        const p = 1 - vis.springTimer / 0.3;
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
    const pausedByModal =
      state.activeModal !== 'none' ||
      Boolean(state.activeUnbox) ||
      Boolean(state.activeSocialEvent);

    if (!pausedByModal && this.physics.isReady()) {
      const feverActive = state.feverUntil > Date.now();

      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= rawDt;
      } else {
        const { entityPairs, surfaceHits } = this.physics.step(rawDt, feverActive);
        this.handleCollisions(entityPairs, surfaceHits);
        this.checkDropOffsAndReplenish(rawDt);
      }

      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= rawDt;
        if (this.comboResetTimer <= 0 && state.combo > 0) {
          state.setCombo(0);
        }
      }

      this.syncPhysicsToVisuals(rawDt);
      this.updateFX(rawDt, feverActive);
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
