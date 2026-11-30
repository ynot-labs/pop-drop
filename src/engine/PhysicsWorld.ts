import RAPIER from '@dimforge/rapier3d-compat';
import {
  CHIP_TIERS,
  DECK_BALANCE,
  MACHINES_CONFIG,
  type ChipTier,
  type MachineId,
} from '../data/balance';
import {
  DEFAULT_PHYSICS_OVERRIDE,
  type PhysicsTuningOverride,
} from '../store/useGameStore';

export type BodyKind =
  | 'chip'
  | 'heavy_box'
  | 'event_block'
  | 'shield_token'
  | 'gold_brick'
  | 'fever_bean';

export interface DynamicEntity {
  id: number;
  kind: BodyKind;
  body: RAPIER.RigidBody;
  colliderHandles: number[];
  colorIndex?: number;
  chipTier?: ChipTier;
  forcedEvent?: 'graffiti' | 'sweep';
  mass: number;
  spawnedAt: number;
}

export interface CollisionPairEvent {
  entityA: DynamicEntity;
  entityB: DynamicEntity;
  relSpeed: number;
}

export interface SurfaceHitEvent {
  entity: DynamicEntity;
  speed: number;
  hitPlinkoPegIndex: number; // -1 if not a Plinko peg
}

export const TABLE_WIDTH = 6.2;
export const TABLE_DEPTH = 7.8;
export const PUSHER_WIDTH = 5.96;
export const PUSHER_HEIGHT = 0.72;
export const PUSHER_DEPTH = 3.1;
export const PUSHER_BASE_Z = -2.15;

export const UPPER_DECK_DEPTH = 3.0;
export const UPPER_PUSHER_DEPTH = 1.65;
export const UPPER_PUSHER_BASE_Z = -3.15;

export function getPlinkoPegPositions(): Array<{ x: number; y: number; z: number }> {
  // 7 staggered bumper pegs across the tilted rear Plinko zone
  return [
    { x: -1.7, y: 2.85, z: -2.05 },
    { x: 0.0, y: 2.85, z: -2.05 },
    { x: 1.7, y: 2.85, z: -2.05 },
    { x: -0.9, y: 2.15, z: -1.78 },
    { x: 0.9, y: 2.15, z: -1.78 },
    { x: -1.8, y: 1.5, z: -1.52 },
    { x: 1.8, y: 1.5, z: -1.52 },
  ];
}

export class PhysicsWorld {
  public world!: RAPIER.World;
  public eventQueue!: RAPIER.EventQueue;

  private machineId: MachineId = 'M01';
  private deckCollider: RAPIER.Collider | null = null;
  private pusherBody: RAPIER.RigidBody | null = null;
  private upperPusherBody: RAPIER.RigidBody | null = null;
  private leftRailBody: RAPIER.RigidBody | null = null;
  private rightRailBody: RAPIER.RigidBody | null = null;
  private plinkoPegHandleToIndex = new Map<number, number>();

  private entities = new Map<number, DynamicEntity>();
  private colliderToEntity = new Map<number, DynamicEntity>();
  private nextEntityId = 1;

  private pusherPhase = 0;
  private upperPusherPhase = Math.PI * 0.7; // out of phase for M02 dual cascade!
  private sideRailLift = 0;
  private override: PhysicsTuningOverride = { ...DEFAULT_PHYSICS_OVERRIDE };
  private ddaActive = false;

  private static rapierInitPromise: Promise<void> | null = null;
  private initialized = false;
  private disposed = false;

  public async init(machineId: MachineId = 'M01'): Promise<void> {
    if (!PhysicsWorld.rapierInitPromise) {
      PhysicsWorld.rapierInitPromise = RAPIER.init();
    }
    await PhysicsWorld.rapierInitPromise;
    if (this.disposed) return;

    this.machineId = machineId;
    this.createWorldForMachine(machineId);
    this.initialized = true;
  }

  public isReady(): boolean {
    return this.initialized && !this.disposed;
  }

  public rebuildForMachine(machineId: MachineId): void {
    if (this.disposed) return;
    this.machineId = machineId;
    this.destroyWorldOnly();
    this.createWorldForMachine(machineId);
    this.initialized = true;
  }

  private destroyWorldOnly(): void {
    this.entities.clear();
    this.colliderToEntity.clear();
    this.plinkoPegHandleToIndex.clear();
    this.deckCollider = null;
    this.pusherBody = null;
    this.upperPusherBody = null;
    this.leftRailBody = null;
    this.rightRailBody = null;
    if (this.eventQueue) {
      try {
        this.eventQueue.free();
      } catch {
        // ignore
      }
    }
    if (this.world) {
      try {
        this.world.free();
      } catch {
        // ignore
      }
    }
  }

  private createWorldForMachine(machineId: MachineId): void {
    const cfg = MACHINES_CONFIG[machineId];
    this.world = new RAPIER.World({ x: 0, y: cfg.physics.gravityY, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);
    this.pusherPhase = 0;
    this.upperPusherPhase = Math.PI * 0.75;
    this.buildMachineStaticColliders();
  }

  public setOverride(override: PhysicsTuningOverride): void {
    this.override = { ...override };
    this.applyDeckFriction();
  }

  public setDdaActive(active: boolean): void {
    this.ddaActive = active;
    this.applyDeckFriction();
  }

  private applyDeckFriction(): void {
    if (!this.deckCollider) return;
    const base = MACHINES_CONFIG[this.machineId].physics.deckFriction;
    const ddaMult = this.ddaActive ? DECK_BALANCE.heavyBox.ddaFrictionMultiplier : 1.0;
    this.deckCollider.setFriction(base * ddaMult * this.override.deckFrictionMult);
  }

  public deckYAtZ(z: number): number {
    const tiltRad = (MACHINES_CONFIG[this.machineId].physics.deckTiltDeg * Math.PI) / 180;
    return -Math.sin(tiltRad) * z;
  }

  private buildMachineStaticColliders(): void {
    const cfg = MACHINES_CONFIG[this.machineId];
    const tiltRad = (cfg.physics.deckTiltDeg * Math.PI) / 180;
    const deckRot = new RAPIER.Quaternion(Math.sin(tiltRad / 2), 0, 0, Math.cos(tiltRad / 2));

    // 1. Main pusher deck
    const deckBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0).setRotation(deckRot),
    );
    this.deckCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(TABLE_WIDTH / 2, 0.25, TABLE_DEPTH / 2)
        .setFriction(cfg.physics.deckFriction)
        .setRestitution(0.16),
      deckBody,
    );
    this.applyDeckFriction();

    // 2. Side gutter lips
    const lipHalfW = 0.08;
    const lipHalfH = 0.09;
    const lipHalfD = (TABLE_DEPTH - 0.5) / 2;
    [-1, 1].forEach((side) => {
      const lipBody = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(side * (TABLE_WIDTH / 2 + lipHalfW * 0.5), 0.07, -0.15)
          .setRotation(deckRot),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(lipHalfW, lipHalfH, lipHalfD)
          .setFriction(0.18)
          .setRestitution(0.25),
        lipBody,
      );
    });

    // 3. Rear retaining backstop wall
    const backBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, 2.3, -TABLE_DEPTH / 2 - 0.25),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(TABLE_WIDTH / 2 + 0.6, 3.2, 0.25).setFriction(0.15),
      backBody,
    );

    // 4. Lower Reciprocating Pusher Bar (kinematic)
    const pStartY = this.deckYAtZ(PUSHER_BASE_Z) + PUSHER_HEIGHT / 2 + 0.01;
    this.pusherBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(0, pStartY, PUSHER_BASE_Z)
        .setRotation(deckRot),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(PUSHER_WIDTH / 2, PUSHER_HEIGHT / 2, PUSHER_DEPTH / 2)
        .setFriction(0.28)
        .setRestitution(0.12),
      this.pusherBody,
    );

    // 5. Machine-specific colliders: M02 Dual-Cascade Upper Deck & Upper Pusher
    if (cfg.physics.cascade) {
      const stepH = cfg.physics.cascade.stepDropHeight;
      const upperTilt = (cfg.physics.cascade.upperTiltDeg * Math.PI) / 180;
      const upperRot = new RAPIER.Quaternion(
        Math.sin(upperTilt / 2),
        0,
        0,
        Math.cos(upperTilt / 2),
      );

      const upperDeckBody = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(0, stepH - 0.17, -2.25).setRotation(upperRot),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid((TABLE_WIDTH - 0.08) / 2, 0.17, UPPER_DECK_DEPTH / 2)
          .setFriction(0.2)
          .setRestitution(0.18),
        upperDeckBody,
      );

      this.upperPusherBody = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(0, stepH + 0.3, UPPER_PUSHER_BASE_Z)
          .setRotation(upperRot),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid((PUSHER_WIDTH - 0.1) / 2, 0.28, UPPER_PUSHER_DEPTH / 2)
          .setFriction(0.26)
          .setRestitution(0.15),
        this.upperPusherBody,
      );
    }

    // 6. Machine-specific colliders: M03 Plinko Pegboard & 7 Elastic Bumpers
    if (cfg.physics.plinko) {
      const boardTilt = (cfg.physics.plinko.boardTiltDeg * Math.PI) / 180;
      const boardRot = new RAPIER.Quaternion(
        -Math.sin(boardTilt / 2),
        0,
        0,
        Math.cos(boardTilt / 2),
      );
      const boardBody = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(0, 2.15, -2.45).setRotation(boardRot),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid((TABLE_WIDTH - 0.2) / 2, 1.25, 0.09)
          .setFriction(0.12)
          .setRestitution(0.35),
        boardBody,
      );

      const pegRotAngle = Math.PI / 2 - boardTilt;
      const pegRot = new RAPIER.Quaternion(
        Math.sin(pegRotAngle / 2),
        0,
        0,
        Math.cos(pegRotAngle / 2),
      );
      const pegs = getPlinkoPegPositions();
      pegs.forEach((p, idx) => {
        const pegBody = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(pegRot),
        );
        const col = this.world.createCollider(
          RAPIER.ColliderDesc.cylinder(0.24, 0.18)
            .setRestitution(cfg.physics.plinko!.pegRestitution)
            .setFriction(0.08),
          pegBody,
        );
        this.plinkoPegHandleToIndex.set(col.handle, idx);
      });
    }

    // 7. Auto-Raised Fever Guard Rails (kinematic)
    this.leftRailBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(-(TABLE_WIDTH / 2 + 0.06), -1.2, 0)
        .setRotation(deckRot),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.08, 0.72, TABLE_DEPTH / 2).setFriction(0.1).setRestitution(0.35),
      this.leftRailBody,
    );

    this.rightRailBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(TABLE_WIDTH / 2 + 0.06, -1.2, 0)
        .setRotation(deckRot),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.08, 0.72, TABLE_DEPTH / 2).setFriction(0.1).setRestitution(0.35),
      this.rightRailBody,
    );
  }

  public getPusherTransform(): { x: number; y: number; z: number; speedNorm: number } {
    if (!this.pusherBody) return { x: 0, y: 0, z: PUSHER_BASE_Z, speedNorm: 0 };
    const t = this.pusherBody.translation();
    return { x: t.x, y: t.y, z: t.z, speedNorm: Math.abs(Math.cos(this.pusherPhase)) };
  }

  public getUpperPusherTransform(): { x: number; y: number; z: number } | null {
    if (!this.upperPusherBody) return null;
    const t = this.upperPusherBody.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  public getSideRailLift(): number {
    return this.sideRailLift;
  }

  /** Layer 1: Spawn Mergeable Vinyl Chip (low COM rounded puck, CCD enabled) */
  public spawnChip(
    colorIndex: number,
    tier: ChipTier,
    pos: { x: number; y: number; z: number },
  ): DynamicEntity {
    const spec = CHIP_TIERS[tier];
    const h = 0.24 + (tier - 1) * 0.04;
    const damping = MACHINES_CONFIG[this.machineId].physics.linearDamping;

    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        .setLinearDamping(damping + 0.14)
        .setAngularDamping(1.1),
    );

    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(h / 2, spec.radius)
        .setMass(spec.mass)
        .setFriction(DECK_BALANCE.chipFriction)
        .setRestitution(DECK_BALANCE.chipRestitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    // Bias center of mass slightly downward so chips slide & stack without flipping erratically
    body.setAdditionalMassProperties(
      spec.mass * 0.25,
      { x: 0, y: -h * 0.22, z: 0 },
      { x: 0.12, y: 0.1, z: 0.12 },
      { x: 0, y: 0, z: 0, w: 1 },
      true,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: 'chip',
      body,
      colliderHandles: [col.handle],
      colorIndex,
      chipTier: tier,
      mass: spec.mass,
      spawnedAt: performance.now(),
    };
    this.registerEntity(entity);
    return entity;
  }

  /** Layer 2: Heavy Boss Physical Blind Box (mass 2.8, friction 0.34, 1.35x size) */
  public spawnHeavyBlindBox(pos: { x: number; y: number; z: number }): DynamicEntity {
    const sc = DECK_BALANCE.heavyBox.scaleMultiplier;
    const damping = MACHINES_CONFIG[this.machineId].physics.linearDamping;

    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        .setLinearDamping(damping + 0.22)
        .setAngularDamping(0.95),
    );

    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.38 * sc, 0.44 * sc, 0.38 * sc)
        .setMass(DECK_BALANCE.heavyBox.mass)
        .setFriction(DECK_BALANCE.heavyBox.friction)
        .setRestitution(0.12)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: 'heavy_box',
      body,
      colliderHandles: [col.handle],
      mass: DECK_BALANCE.heavyBox.mass,
      spawnedAt: performance.now(),
    };
    this.registerEntity(entity);
    return entity;
  }

  /** Layer 3: Visit Event Block / Shield Token / Gold Brick / Fever Bean */
  public spawnSpecialBlock(
    kind: 'event_block' | 'shield_token' | 'gold_brick' | 'fever_bean',
    pos: { x: number; y: number; z: number },
    forcedEvent?: 'graffiti' | 'sweep',
  ): DynamicEntity {
    const damping = MACHINES_CONFIG[this.machineId].physics.linearDamping;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        .setLinearDamping(damping + 0.16)
        .setAngularDamping(0.85),
    );

    let desc: RAPIER.ColliderDesc;
    let mass = 1.2;

    if (kind === 'event_block') {
      mass = 1.5;
      desc = RAPIER.ColliderDesc.cuboid(0.36, 0.36, 0.36)
        .setMass(mass)
        .setFriction(0.26)
        .setRestitution(0.2);
    } else if (kind === 'shield_token') {
      mass = 1.2;
      desc = RAPIER.ColliderDesc.cylinder(0.14, 0.38)
        .setMass(mass)
        .setFriction(0.24)
        .setRestitution(0.24);
    } else if (kind === 'gold_brick') {
      mass = 1.8;
      desc = RAPIER.ColliderDesc.cuboid(0.43, 0.17, 0.24)
        .setMass(mass)
        .setFriction(0.28)
        .setRestitution(0.16);
    } else {
      mass = 0.5;
      desc = RAPIER.ColliderDesc.cylinder(0.05, 0.24)
        .setMass(mass)
        .setFriction(0.22)
        .setRestitution(0.28);
    }

    const col = this.world.createCollider(
      desc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind,
      body,
      colliderHandles: [col.handle],
      forcedEvent,
      mass,
      spawnedAt: performance.now(),
    };
    this.registerEntity(entity);
    return entity;
  }

  private registerEntity(entity: DynamicEntity): void {
    this.entities.set(entity.id, entity);
    for (const h of entity.colliderHandles) {
      this.colliderToEntity.set(h, entity);
    }
  }

  public removeEntity(entityId: number): void {
    if (!this.initialized || this.disposed) return;
    const entity = this.entities.get(entityId);
    if (!entity) return;
    for (const h of entity.colliderHandles) {
      this.colliderToEntity.delete(h);
    }
    this.entities.delete(entityId);
    this.world.removeRigidBody(entity.body);
  }

  public getEntities(): IterableIterator<DynamicEntity> {
    return this.entities.values();
  }

  /** Radial Physics Shockwave (scaled by machine shockwaveLiftMult & override) */
  public applyShockwave(
    origin: { x: number; y: number; z: number },
    radius: number,
    impulse: number,
    forwardBias = 0.95,
  ): void {
    if (!this.initialized || this.disposed) return;
    const liftMult = MACHINES_CONFIG[this.machineId].physics.shockwaveLiftMult;
    const strength = impulse * this.override.shockwaveForceMult;

    for (const entity of this.entities.values()) {
      const p = entity.body.translation();
      const dx = p.x - origin.x;
      const dy = p.y - origin.y;
      const dz = p.z - origin.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > radius) continue;

      const falloff = 1 - (dist / radius) * 0.6;
      const invDist = dist > 0.001 ? 1 / dist : 0;

      // Heavy boxes get slightly extra forward push so shockwaves feel impactful on Boss targets
      const boxBonus = entity.kind === 'heavy_box' ? 1.25 : 1.0;

      const ix = dx * invDist * strength * 0.42 * falloff;
      const iy = strength * 0.42 * liftMult * falloff;
      const iz = (dz * invDist * 0.5 + forwardBias) * strength * falloff * boxBonus;

      entity.body.applyImpulse({ x: ix, y: iy, z: iz }, true);
    }
  }

  /** Gentle forward nudge used solely by FTUE fallback drop #3 if player aimed way off */
  public nudgeHeavyBoxesForward(impulseZ = 6.5): void {
    for (const entity of this.entities.values()) {
      if (entity.kind === 'heavy_box') {
        entity.body.applyImpulse({ x: 0, y: 1.4, z: impulseZ }, true);
      }
    }
  }

  public nudgeGoldBricksForward(impulseZ = 5.5): void {
    for (const entity of this.entities.values()) {
      if (entity.kind === 'gold_brick') {
        entity.body.applyImpulse({ x: 0, y: 1.0, z: impulseZ }, true);
      }
    }
  }

  public step(
    dt: number,
    feverActive: boolean,
  ): {
    entityPairs: CollisionPairEvent[];
    surfaceHits: SurfaceHitEvent[];
  } {
    if (!this.initialized || this.disposed) {
      return { entityPairs: [], surfaceHits: [] };
    }
    const clampedDt = Math.min(dt, 1 / 30);
    const cfg = MACHINES_CONFIG[this.machineId].physics;

    const speedMult =
      (feverActive ? DECK_BALANCE.fever.pusherSpeedMult : 1.0) *
      (this.ddaActive ? DECK_BALANCE.heavyBox.ddaPusherBoost : 1.0);

    // 1. Update lower kinematic pusher
    const period = Math.max(0.8, cfg.pusherPeriodSec * this.override.pusherPeriodMult);
    this.pusherPhase += ((Math.PI * 2) / period) * speedMult * clampedDt;
    const amp = cfg.pusherAmplitude * this.override.pusherAmplitudeMult;
    const nextZ = PUSHER_BASE_Z + Math.sin(this.pusherPhase) * amp;
    const nextY = this.deckYAtZ(nextZ) + PUSHER_HEIGHT / 2 + 0.01;
    this.pusherBody?.setNextKinematicTranslation({ x: 0, y: nextY, z: nextZ });

    // 2. Update M02 upper cascade pusher (out of phase)
    if (cfg.cascade && this.upperPusherBody) {
      const upPeriod = Math.max(0.8, cfg.cascade.upperPeriodSec * this.override.pusherPeriodMult);
      this.upperPusherPhase += ((Math.PI * 2) / upPeriod) * speedMult * clampedDt;
      const upZ = UPPER_PUSHER_BASE_Z + Math.sin(this.upperPusherPhase) * cfg.cascade.upperAmplitude;
      const upTilt = (cfg.cascade.upperTiltDeg * Math.PI) / 180;
      const upY = cfg.cascade.stepDropHeight + 0.3 - Math.sin(upTilt) * (upZ + 2.25);
      this.upperPusherBody.setNextKinematicTranslation({ x: 0, y: upY, z: upZ });
    }

    // 3. Auto-raise glowing guard rails during Fever Mode
    const targetLift = feverActive ? 1 : 0;
    this.sideRailLift += (targetLift - this.sideRailLift) * Math.min(1, clampedDt * 8);
    const railY = -1.15 + this.sideRailLift * 1.72;
    this.leftRailBody?.setNextKinematicTranslation({ x: -(TABLE_WIDTH / 2 + 0.06), y: railY, z: 0 });
    this.rightRailBody?.setNextKinematicTranslation({ x: TABLE_WIDTH / 2 + 0.06, y: railY, z: 0 });

    // 4. Step Rapier world
    this.world.timestep = clampedDt;
    this.world.step(this.eventQueue);

    // 5. Drain collision handles WITHOUT calling WASM methods inside callback
    const rawStarted: Array<[number, number]> = [];
    this.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (started) rawStarted.push([h1, h2]);
    });

    const entityPairs: CollisionPairEvent[] = [];
    const surfaceHits: SurfaceHitEvent[] = [];

    for (let i = 0; i < rawStarted.length; i++) {
      const [h1, h2] = rawStarted[i];
      const entA = this.colliderToEntity.get(h1);
      const entB = this.colliderToEntity.get(h2);

      if (entA && entB && entA.id !== entB.id) {
        const vA = entA.body.linvel();
        const vB = entB.body.linvel();
        const relSpeed = Math.hypot(vA.x - vB.x, vA.y - vB.y, vA.z - vB.z);
        entityPairs.push({ entityA: entA, entityB: entB, relSpeed });
      } else if (entA || entB) {
        const ent = (entA ?? entB)!;
        const otherHandle = entA ? h2 : h1;
        const v = ent.body.linvel();
        const speed = Math.hypot(v.x, v.y, v.z);
        const pegIdx = this.plinkoPegHandleToIndex.get(otherHandle) ?? -1;
        surfaceHits.push({ entity: ent, speed, hitPlinkoPegIndex: pegIdx });
      }
    }

    return { entityPairs, surfaceHits };
  }

  public clearDynamicEntities(): void {
    if (!this.initialized || this.disposed) return;
    const ids = Array.from(this.entities.keys());
    for (const id of ids) {
      this.removeEntity(id);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;
    this.destroyWorldOnly();
  }
}
