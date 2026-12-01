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
  private ftueBeaconGroup!: THREE.Group;
  private ftueTargetRing!: THREE.Mesh;
  private ftueDropArrow!: THREE.Mesh;
  private ftueBoxHalo!: THREE.Mesh;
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
  private comboResetTimer = 0;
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
    if (this.currentMachineId === 'M02') return -2.15; // Upper dessert pusher deck
    if (this.currentMachineId === 'M03') return -2.1; // Tilted Plinko pegboard
    return -0.85; // M01 & M04 rear pusher lane (just ahead of pusher mid-stroke)
  }

  public async start(): Promise<void> {
    const initial = useGameStore.getState();
    this.currentMachineId = initial.activeMachineId;

    await this.physics.init(this.currentMachineId);
    if (this.disposed || !this.physics.isReady()) return;

    this.rebuildMachineVisuals();
    this.buildAimRig();
    this.buildFtueBeacons();

    // Initial board is spawned ONCE on fresh start (never auto-refilled!)
    if (initial.totalDrops === 0 && initial.activeMachineId === 'M01') {
      this.populateFtueBoard();
      this.studio.playIntroReveal();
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
    this.spawnConfettiBurst({ x: 0, y: 2.3, z: -0.6 }, 30);
    this.studio.addTrauma(0.28);
    soundSynth.playStarUp();
    if (this.machineVisuals) {
      const grp = this.machineVisuals.partGroups[part];
      if (grp) {
        grp.scale.setScalar(1.12);
        setTimeout(() => {
          if (!this.disposed) grp.scale.setScalar(1.0);
        }, 240);
      }
    }
  }

  private buildAimRig(): void {
    this.aimGroup = new THREE.Group();
    this.aimGroup.position.set(0, DROP_Y, this.getDropZ());

    const beamGeo = new THREE.CylinderGeometry(0.06, 0.24, 3.0, 16, 1, true);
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
    ring.position.y = -DROP_Y + 0.08;
    this.aimGroup.add(ring);

    this.studio.scene.add(this.aimGroup);
  }

  /** Layer A: 3D World-Space FTUE Target Ring, Bobbing Drop Arrow & Boss Blind-Box Halo */
  private buildFtueBeacons(): void {
    this.ftueBeaconGroup = new THREE.Group();

    this.ftueTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 32),
      new THREE.MeshBasicMaterial({
        color: '#FF477E',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ftueTargetRing.rotation.x = -Math.PI / 2;
    this.ftueTargetRing.position.set(0, 0.08, 0.22);
    this.ftueBeaconGroup.add(this.ftueTargetRing);

    this.ftueDropArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.48, 12),
      new THREE.MeshStandardMaterial({
        color: '#FF5D8F',
        emissive: '#FF5D8F',
        emissiveIntensity: 0.75,
        roughness: 0.2,
      }),
    );
    this.ftueDropArrow.rotation.x = Math.PI; // points downward
    this.ftueDropArrow.position.set(0, 1.55, -0.85);
    this.ftueBeaconGroup.add(this.ftueDropArrow);

    this.ftueBoxHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.86, 32),
      new THREE.MeshBasicMaterial({
        color: '#FFD166',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ftueBoxHalo.rotation.x = -Math.PI / 2;
    this.ftueBoxHalo.position.set(0, 0.09, FTUE_INITIAL_BOARD.heavyBox.z);
    this.ftueBeaconGroup.add(this.ftueBoxHalo);

    this.studio.scene.add(this.ftueBeaconGroup);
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
   * Spawned ONCE on fresh FTUE launch.
   * 100% static equilibrium until the player spends tokens (all items sit on 0° flat deck at z >= +0.22).
   */
  public populateFtueBoard(): void {
    this.clearAllVisualEntities();
    this.physics.clearDynamicEntities();

    const hb = FTUE_INITIAL_BOARD.heavyBox;
    this.spawnHeavyBoxVisual(hb.x, 0.595, hb.z);

    for (const c of FTUE_INITIAL_BOARD.chips) {
      this.spawnChipVisual(c.colorIndex, c.tier, c.x, 0.13, c.z);
    }

    for (const gb of FTUE_INITIAL_BOARD.goldBricks) {
      this.spawnSpecialVisual('gold_brick', gb.x, 0.18, gb.z);
    }
  }

  /** Spawned ONCE on machine switch or reload — 100% static equilibrium when AFK */
  public populateStandardBoard(): void {
    this.clearAllVisualEntities();
    this.physics.clearDynamicEntities();

    // 1 Heavy Boss Blind Box solidly placed in front-mid (never self-slides on 0° deck)
    this.spawnHeavyBoxVisual(0.0, 0.595, 2.55);

    // 16 pastel Lv.1 chips neatly arranged ahead of pusher's max travel (-0.40) and safely inside cliff (3.90)
    const rows = [
      { z: 0.42, count: 5 },
      { z: 1.28, count: 6 },
      { z: 2.18, count: 5 },
    ];
    let idx = 0;
    for (const row of rows) {
      for (let i = 0; i < row.count; i++) {
        const x = (i - (row.count - 1) / 2) * 0.96;
        if (Math.abs(x) < 0.7 && Math.abs(row.z - 2.55) < 0.75) continue;
        this.spawnChipVisual(idx % 4, 1, x, 0.13, row.z);
        idx++;
      }
    }

    // 1 Gold Brick cleanly placed at right-front
    this.spawnSpecialVisual('gold_brick', 1.45, 0.18, 2.75);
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
    kind: 'event_block' | 'shield_token' | 'gold_brick',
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
          : createGoldBrickMesh();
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
      const ftueBlocking =
        s.ftueStep === 'FTUE_02_TAP_FIRST_UNBOX' || s.ftueStep === 'FTUE_03_FIRST_UPGRADE';
      return (
        ftueBlocking ||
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

  /**
   * THE ONLY WAY new chips or special blocks enter the pusher machine:
   * Player actively spends `tokens`!
   */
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
    const dropZ = this.getDropZ() + (Math.random() - 0.5) * 0.08;
    const dropY = this.currentMachineId === 'M02' ? 3.55 : DROP_Y;

    // Gentle FTUE Aim Assist for Drops 1 & 2 so first tap reliably triggers thrilling Lv.2 merge!
    let dropX = this.aimX;
    if (res.dropNumber === 1 && Math.abs(dropX - 0.0) <= 1.25) {
      dropX = 0.0;
      this.aimX = 0.0;
      this.aimGroup.position.x = 0.0;
    } else if (res.dropNumber === 2 && Math.abs(dropX - -0.78) <= 1.15) {
      dropX = -0.78;
      this.aimX = -0.78;
      this.aimGroup.position.x = -0.78;
    }

    this.spawnChipVisual(res.chip.colorIndex, res.chip.tier, dropX, dropY, dropZ, false);
    soundSynth.playDropRelease();
    platformAdapter.haptic('light');

    // ALL special spawns are bound strictly to this player-paid drop callback!
    this.handlePostDropSpawnsAndFtue(res.dropNumber);
    return true;
  }

  /**
   * Strictly drop-driven spawning (ZERO timer-based or AFK auto-spawns).
   * Drops at most ONE special object per player drop at a clean non-overlapping position.
   */
  private handlePostDropSpawnsAndFtue(dropNum: number): void {
    const s = useGameStore.getState();

    // FTUE fallback #1: Guarantee first Heavy Blind Box drops by drop #3 if player aimed off-center
    if (dropNum === FTUE_DROP_OVERRIDES.guaranteeFirstBoxByDrop && s.totalBoxesCollected === 0) {
      setTimeout(() => {
        if (!this.disposed && useGameStore.getState().totalBoxesCollected === 0) {
          this.physics.nudgeHeavyBoxesForward(8.5);
        }
      }, 500);
    }

    // FTUE fallback #2: Guarantee >= 250 Build Coins by drop #4 so player upgrades Pusher Lv.1
    if (dropNum === 4 && s.buildCoins < 250) {
      setTimeout(() => {
        if (!this.disposed && useGameStore.getState().buildCoins < 250) {
          this.physics.nudgeGoldBricksForward(7.5);
        }
      }, 450);
    }

    // FTUE Scripted Event Spawns (drops 7, 10, 11, 19)
    if (dropNum === 7 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('event_block', 0.4, 2.2, 0.35, 'graffiti');
      s.pushToast('🎨 串门事件块空降！推落它即可拜访好友机台', 'pink');
      return;
    }
    if (dropNum === 10 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('shield_token', -0.45, 2.2, 0.35);
      s.pushToast('🛡️ 防尘亚克力罩空降！推落它保护你的机台', 'mint');
      return;
    }
    if (dropNum === 11 && s.ftueStep !== 'FTUE_COMPLETE') {
      this.spawnSpecialVisual('event_block', 0.2, 2.2, 0.35, 'sweep');
      s.pushToast('📦 新的串门事件块空降！推落开启仓库大扫货', 'gold');
      return;
    }
    if (dropNum === FTUE_DROP_OVERRIDES.demoIncomingPrankAtDrop && s.ftueStep !== 'FTUE_COMPLETE') {
      const abu = getShopkeeperById('ai_abu');
      const res = s.applyIncomingFriendPrank(abu);
      if (res.blockedByShield) {
        soundSynth.playMergeChime(2, 2);
        s.advanceFtueStep('FTUE_08_SHIELD_DEFENSE_DEMO');
        s.pushToast('🛡️ 防尘罩弹飞了阿布的涂鸦球！试试切换 2x 倍率！', 'mint');
      }
      return;
    }

    // Count existing special items on deck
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

    // Cleanly spawn AT MOST ONE special object per player-paid drop (no vertical mid-air stacks!)
    const safeX = ((dropNum * 1.37) % 3.2) - 1.6;
    const rearZ = -0.35;

    if (heavyBoxCount === 0 && dropNum >= 4) {
      this.spawnHeavyBoxVisual(safeX * 0.7, 2.3, rearZ);
    } else if (
      dropNum > 5 &&
      dropNum % DECK_BALANCE.heavyBox.secondBoxSpawnEveryDrops === 0 &&
      heavyBoxCount < DECK_BALANCE.heavyBox.maxOnDeck
    ) {
      this.spawnHeavyBoxVisual(safeX * 0.7, 2.3, rearZ);
    } else if (
      dropNum > 12 &&
      dropNum % DECK_BALANCE.specialBlocks.eventBlockEveryDrops === 0 &&
      eventBlockCount < DECK_BALANCE.specialBlocks.eventMaxOnDeck
    ) {
      this.spawnSpecialVisual('event_block', safeX, 2.2, rearZ);
    } else if (
      dropNum > 12 &&
      dropNum % DECK_BALANCE.specialBlocks.shieldEveryDrops === 0 &&
      s.shields < DECK_BALANCE.specialBlocks.shieldMaxInventory &&
      shieldCount === 0
    ) {
      this.spawnSpecialVisual('shield_token', safeX, 2.2, rearZ);
    } else if (
      dropNum > 4 &&
      dropNum % DECK_BALANCE.specialBlocks.goldBrickEveryDrops === 0 &&
      goldBrickCount < DECK_BALANCE.specialBlocks.goldBrickMaxOnDeck
    ) {
      this.spawnSpecialVisual('gold_brick', safeX, 2.2, rearZ);
    }
  }

  /** Debug hook: force spawn 1 Heavy Blind Box cleanly */
  public debugForceSpawnHeavyBox(): void {
    this.spawnHeavyBoxVisual((Math.random() - 0.5) * 1.4, 2.4, 0.25);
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
    mesh.position.set(origin.x, 0.14, origin.z);
    this.studio.scene.add(mesh);
    this.shockwaveRings.push({ mesh, age: 0, maxAge: 0.48, maxRadius: radius });

    this.spawnConfettiBurst(origin, 14);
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
    feverActive: boolean,
  ): void {
    const mergedIds = new Set<number>();
    const store = useGameStore.getState();
    const feverMult = feverActive ? DECK_BALANCE.fever.coinMultiplier : 1;

    // 1. Surface & M03 Plinko Bumper Peg Hits
    for (const hit of surfaceHits) {
      if (hit.hitPlinkoPegIndex >= 0 && hit.speed > 0.8) {
        const cfg = MACHINES_CONFIG[this.currentMachineId];
        const pegCoins = Math.round(
          (cfg.physics.plinko?.coinPerPegHitBase ?? 15) * cfg.eraScale * store.multiplier * feverMult,
        );
        store.addBuildCoins(pegCoins);
        store.pushFloatingPop(`+${pegCoins}`, 'gold');
        soundSynth.playCoinCollect();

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
      } else if (hit.speed > 1.6) {
        soundSynth.playPlasticClack(hit.speed, hit.entity.mass >= 2.0);
      }
    }

    // 2. Same-Color & Same-Tier Vinyl Chip Merge!
    for (const pair of entityPairs) {
      const { entityA, entityB, relSpeed } = pair;
      if (mergedIds.has(entityA.id) || mergedIds.has(entityB.id)) continue;

      if (relSpeed > 1.3) {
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
        relSpeed > 0.22
      ) {
        mergedIds.add(entityA.id);
        mergedIds.add(entityB.id);

        const pA = entityA.body.translation();
        const pB = entityB.body.translation();
        const mid = {
          x: (pA.x + pB.x) * 0.5,
          y: Math.max(pA.y, pB.y) + 0.14,
          z: (pA.z + pB.z) * 0.5,
        };

        const nextTier = (entityA.chipTier + 1) as ChipTier;
        const tierSpec = CHIP_TIERS[nextTier];
        const colorStyle = CHIP_COLORS[entityA.colorIndex];

        this.removeEntityBoth(entityA.id);
        this.removeEntityBoth(entityB.id);
        this.spawnChipVisual(entityA.colorIndex, nextTier, mid.x, mid.y, mid.z, true);

        this.physics.applyShockwave(mid, tierSpec.shockRadius, tierSpec.shockImpulse, 1.0);
        this.spawnShockwaveFX(mid, tierSpec.shockRadius, colorStyle.accentHex);

        this.hitStopTimer = 0.03;
        this.comboResetTimer = 4.5;
        this.studio.addTrauma(0.32 + nextTier * 0.06);
        store.recordMerge();

        const updated = useGameStore.getState();
        soundSynth.playMergeChime(updated.combo, nextTier);
        platformAdapter.haptic('medium');
        store.pushFloatingPop(`✨ Lv.${nextTier} 冲击波!`, 'pink');
      }
    }
  }

  /**
   * Drop-off collection ONLY (ZERO timer-based free chip/box auto-spawning!)
   */
  private checkDropOffs(feverActive: boolean): void {
    const store = useGameStore.getState();
    const eraScale = store.getEraScale();
    const mult = store.multiplier;
    const feverMult = feverActive ? DECK_BALANCE.fever.coinMultiplier : 1;

    const toRemove: DynamicEntity[] = [];
    for (const ent of this.physics.getEntities()) {
      const p = ent.body.translation();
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
          const coins = Math.round(spec.coinBase * eraScale * mult * feverMult);
          store.addBuildCoins(coins);
          store.pushFloatingPop(`+${coins.toLocaleString()}`, feverActive ? 'pink' : 'gold');
          const fRes = store.addFever(spec.feverPts);
          soundSynth.playCoinCollect();
          if (fRes.triggeredFever) {
            this.startFeverCelebration();
          }
        } else if (ent.kind === 'heavy_box') {
          store.collectHeavyBox('normal');
          soundSynth.playBoxCollect(true);
          platformAdapter.haptic('heavy');
          store.pushFloatingPop('🎁 +1 重型盲盒!', 'pink');
          store.pushToast('🎁 重型盲盒落袋！点击底部托盘摇盒拆袋', 'gold');
        } else if (ent.kind === 'gold_brick') {
          const coins = Math.round(DECK_BALANCE.specialBlocks.goldBrickCoinBase * eraScale * mult * feverMult);
          store.addBuildCoins(coins);
          store.pushFloatingPop(`🧱 +${coins.toLocaleString()}`, 'gold');
          const fRes = store.addFever(DECK_BALANCE.specialBlocks.goldBrickFeverPts);
          soundSynth.playCoinCollect();
          if (fRes.triggeredFever) this.startFeverCelebration();
        } else if (ent.kind === 'shield_token') {
          const res = store.addShield(1);
          soundSynth.playBoxPop();
          if (res.added) {
            store.pushFloatingPop('🛡️ +1 防尘罩', 'mint');
          } else {
            const bonus = res.overflowCoins * feverMult;
            if (feverMult > 1) store.addBuildCoins(res.overflowCoins);
            store.pushFloatingPop(`🛡️ +${bonus}`, 'gold');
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
  }

  private startFeverCelebration(): void {
    // NO free coin rain! Fever = glowing side guard rails + 1.3x pusher speed + 2x Build Coins on active drops!
    this.studio.addTrauma(0.42);
    soundSynth.playRarityFanfare('SR');
    useGameStore.getState().pushToast('🔥 10 秒狂热模式！护栏升起 · 推板 1.3x · 全部产金 2x！', 'gold');
  }

  private updateFX(dt: number, feverActive: boolean): void {
    if (this.wasFeverActive && !feverActive) {
      useGameStore.setState({ fever: 0 });
    }
    this.wasFeverActive = feverActive;

    if (this.machineVisuals?.topSignSpinner) {
      this.machineVisuals.topSignSpinner.rotation.y += dt * 1.8;
    }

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

    if (this.aimPreviewChip) {
      this.aimPreviewChip.rotation.y += dt * 1.6;
      this.aimPreviewChip.position.y = Math.sin(this.elapsedSec * 3.5) * 0.06;
    }

    // Animate 3D FTUE World-Space Beacons during Drops 0 & 1
    if (this.ftueBeaconGroup) {
      const step = useGameStore.getState().ftueStep;
      const showBeacon =
        this.currentMachineId === 'M01' &&
        (step === 'FTUE_00_AIM_FIRST_DROP' || step === 'FTUE_01_SECOND_MERGE_FOR_BOX');
      this.ftueBeaconGroup.visible = showBeacon;
      if (showBeacon) {
        const isFirst = step === 'FTUE_00_AIM_FIRST_DROP';
        const tx = isFirst ? 0.0 : -0.78;
        const tz = isFirst ? 0.22 : 0.32;
        const pulse = 1 + Math.sin(this.elapsedSec * 5.2) * 0.16;

        this.ftueTargetRing.position.set(tx, 0.08, tz);
        this.ftueTargetRing.scale.setScalar(pulse);
        (this.ftueTargetRing.material as THREE.MeshBasicMaterial).color.set(
          isFirst ? '#FF477E' : '#2EC4B6',
        );

        this.ftueDropArrow.position.set(tx, 1.55 + Math.sin(this.elapsedSec * 6.0) * 0.22, -0.85);
        this.ftueDropArrow.rotation.y += dt * 2.2;

        this.ftueBoxHalo.scale.setScalar(1 + Math.sin(this.elapsedSec * 4.0) * 0.12);
      }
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
    // Keep 3D machine LIVE when `activeModal === 'builder'` so upgrades animate visibly in upper viewport!
    const pausedByModal =
      (state.activeModal !== 'none' && state.activeModal !== 'builder') ||
      Boolean(state.activeUnbox) ||
      Boolean(state.activeSocialEvent);

    if (!pausedByModal && this.physics.isReady()) {
      const feverActive = state.feverUntil > Date.now();

      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= rawDt;
      } else {
        const { entityPairs, surfaceHits } = this.physics.step(rawDt, feverActive);
        this.handleCollisions(entityPairs, surfaceHits, feverActive);
        this.checkDropOffs(feverActive);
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
