import RAPIER from '@dimforge/rapier3d-compat';
import type { ToyConfig } from '../data/series01';
import { DEFAULT_PHYSICS_TUNING, type PhysicsTuning } from '../store/useGameStore';

export type BodyKind = 'toy' | 'box' | 'golden_box' | 'coin' | 'bomb';

export interface DynamicEntity {
  id: number;
  kind: BodyKind;
  body: RAPIER.RigidBody;
  colliderHandles: number[];
  toyId?: string;
  mergeTier?: number; // 0 = base, 1 = evolved x1.22, 2 = mega x1.42
  passiveActive?: boolean;
  mass: number;
  spawnedAt: number;
  landedOnce?: boolean;
  doubleBounceDone?: boolean;
  bombDetonated?: boolean;
}

export interface CollisionPairEvent {
  entityA: DynamicEntity;
  entityB: DynamicEntity;
  relSpeed: number;
}

export interface SurfaceHitEvent {
  entity: DynamicEntity;
  speed: number;
  hitPusher: boolean;
}

export const TABLE_WIDTH = 6.2;
export const TABLE_DEPTH = 7.8;
export const TABLE_SLOPE_RAD = (2.5 * Math.PI) / 180; // 2.5 degrees downward toward +Z
export const PUSHER_WIDTH = 5.96;
export const PUSHER_HEIGHT = 0.72;
export const PUSHER_DEPTH = 3.1;
export const PUSHER_BASE_Z = -2.15;

export class PhysicsWorld {
  public world!: RAPIER.World;
  public eventQueue!: RAPIER.EventQueue;

  private deckCollider!: RAPIER.Collider;
  private pusherBody!: RAPIER.RigidBody;
  private pusherColliderHandle = -1;
  private leftRailBody!: RAPIER.RigidBody;
  private rightRailBody!: RAPIER.RigidBody;

  private entities = new Map<number, DynamicEntity>();
  private colliderToEntity = new Map<number, DynamicEntity>();
  private nextEntityId = 1;

  private pusherTime = 0;
  private sideRailLift = 0; // 0..1
  private tuning: PhysicsTuning = { ...DEFAULT_PHYSICS_TUNING };
  private ddaFrictionMultiplier = 1.0;

  private static rapierInitPromise: Promise<void> | null = null;
  private initialized = false;
  private disposed = false;

  public async init(): Promise<void> {
    if (!PhysicsWorld.rapierInitPromise) {
      PhysicsWorld.rapierInitPromise = RAPIER.init();
    }
    await PhysicsWorld.rapierInitPromise;
    if (this.disposed) return;

    this.world = new RAPIER.World({ x: 0, y: -15.5, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);
    this.buildMachineStaticColliders();
    this.initialized = true;
  }

  public isReady(): boolean {
    return this.initialized && !this.disposed;
  }

  public setTuning(tuning: PhysicsTuning): void {
    this.tuning = { ...tuning };
    this.applyDeckFriction();
  }

  public setDdaActive(active: boolean): void {
    this.ddaFrictionMultiplier = active ? 0.85 : 1.0;
    this.applyDeckFriction();
  }

  private applyDeckFriction(): void {
    if (this.deckCollider) {
      this.deckCollider.setFriction(this.tuning.deckFriction * this.ddaFrictionMultiplier);
    }
  }

  /** Helper: deck surface Y at any Z position given the 2.5 deg downward slope */
  public static deckYAtZ(z: number): number {
    return -Math.sin(TABLE_SLOPE_RAD) * z;
  }

  private buildMachineStaticColliders(): void {
    // 1. Main glossy acrylic pusher deck (6.2 x 7.8 sloped 2.5 deg toward +Z)
    const deckRot = new RAPIER.Quaternion(
      Math.sin(TABLE_SLOPE_RAD / 2),
      0,
      0,
      Math.cos(TABLE_SLOPE_RAD / 2),
    );
    const deckBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0).setRotation(deckRot),
    );
    this.deckCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(TABLE_WIDTH / 2, 0.25, TABLE_DEPTH / 2)
        .setFriction(this.tuning.deckFriction)
        .setRestitution(0.18),
      deckBody,
    );

    // 2. Low side gutter lips (height 0.14) so items can still spill sideways unless Side Rails are active
    const lipHalfW = 0.08;
    const lipHalfH = 0.08;
    const lipHalfD = (TABLE_DEPTH - 0.5) / 2;
    [-1, 1].forEach((side) => {
      const lipBody = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(side * (TABLE_WIDTH / 2 + lipHalfW * 0.5), 0.06, -0.15)
          .setRotation(deckRot),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(lipHalfW, lipHalfH, lipHalfD)
          .setFriction(0.18)
          .setRestitution(0.25),
        lipBody,
      );
    });

    // 3. Rear acrylic backstop wall so nothing drops behind the pusher
    const backBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, 2.2, -TABLE_DEPTH / 2 - 0.25),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(TABLE_WIDTH / 2 + 0.6, 3.0, 0.25).setFriction(0.15),
      backBody,
    );

    // 4. Kinematic reciprocating pusher bar (sinusoidal along Z, tilted with deck)
    const pusherStartZ = PUSHER_BASE_Z;
    const pusherStartY = PhysicsWorld.deckYAtZ(pusherStartZ) + PUSHER_HEIGHT / 2 + 0.01;
    this.pusherBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(0, pusherStartY, pusherStartZ)
        .setRotation(deckRot),
    );
    const pusherCol = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(PUSHER_WIDTH / 2, PUSHER_HEIGHT / 2, PUSHER_DEPTH / 2)
        .setFriction(0.28)
        .setRestitution(0.12),
      this.pusherBody,
    );
    this.pusherColliderHandle = pusherCol.handle;

    // 5. Kinematic Side Rails (Power-Up 防滑漏挡板) — hidden below deck when inactive, animated upward when active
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
    const t = this.pusherBody.translation();
    const omega = (Math.PI * 2) / Math.max(0.8, this.tuning.pusherPeriod);
    const speedNorm = Math.abs(Math.cos(this.pusherTime * omega));
    return { x: t.x, y: t.y, z: t.z, speedNorm };
  }

  public getSideRailLift(): number {
    return this.sideRailLift;
  }

  /**
   * Spawn a Toy with MANDATORY uniform compound collider (no trimesh):
   *   Head: Ball(r = 0.37) at local y = 0.64
   *   Body: Capsule(halfHeight = 0.14, r = 0.26) at local y = 0.26
   *   Downward-biased Center of Mass at y = 0.22 for adorable roly-poly stability.
   *   CCD enabled to prevent tunneling.
   */
  public spawnToy(
    toy: ToyConfig,
    pos: { x: number; y: number; z: number },
    mergeTier = 0,
    passiveActive = false,
  ): DynamicEntity {
    const tierScale = mergeTier === 0 ? 1.0 : mergeTier === 1 ? 1.2 : 1.38;
    const widthBoost = passiveActive && toy.passiveKey === 'wide_body' ? 1.1 : 1.0;
    const friction =
      passiveActive && toy.passiveKey === 'low_friction' ? 0.22 * 0.85 : 0.32;
    const restitution =
      passiveActive && toy.passiveKey === 'high_bounce'
        ? Math.min(0.75, toy.restitution + 0.16)
        : toy.restitution;

    const totalMass = toy.mass * (1 + mergeTier * 0.45);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z)
      .setCcdEnabled(true)
      .setLinearDamping(0.28)
      .setAngularDamping(passiveActive && toy.passiveKey === 'low_com' ? 1.65 : 0.95);

    const body = this.world.createRigidBody(bodyDesc);

    // Head collider: Ball(r = 0.37) at local y = 0.64 (lighter density so COM biases downward)
    const headCol = this.world.createCollider(
      RAPIER.ColliderDesc.ball(0.37 * tierScale)
        .setTranslation(0, 0.64 * tierScale, 0)
        .setMass(totalMass * 0.22)
        .setFriction(friction)
        .setRestitution(restitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    // Body collider: Capsule(halfHeight = 0.14, r = 0.26) at local y = 0.26 (heavier lower weight)
    const bodyCol = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.14 * tierScale, 0.26 * tierScale * widthBoost)
        .setTranslation(0, 0.26 * tierScale, 0)
        .setMass(totalMass * 0.78)
        .setFriction(friction)
        .setRestitution(restitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    // Explicit downward COM bias toward y = 0.22 (even lower for S01-05 low_com passive)
    const comY = (passiveActive && toy.passiveKey === 'low_com' ? 0.16 : 0.22) * tierScale;
    body.setAdditionalMassProperties(
      totalMass * 0.35,
      { x: 0, y: comY, z: 0 },
      { x: 0.14 * tierScale, y: 0.12 * tierScale, z: 0.14 * tierScale },
      { x: 0, y: 0, z: 0, w: 1 },
      true,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: 'toy',
      body,
      colliderHandles: [headCol.handle, bodyCol.handle],
      toyId: toy.id,
      mergeTier,
      passiveActive,
      mass: totalMass,
      spawnedAt: performance.now(),
    };

    this.registerEntity(entity);
    return entity;
  }

  public spawnBlindBox(
    pos: { x: number; y: number; z: number },
    isGolden = false,
  ): DynamicEntity {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        .setLinearDamping(0.24)
        .setAngularDamping(0.65),
    );

    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.38, 0.44, 0.38)
        .setMass(isGolden ? 1.15 : 0.92)
        .setFriction(0.26)
        .setRestitution(0.15)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: isGolden ? 'golden_box' : 'box',
      body,
      colliderHandles: [col.handle],
      mass: isGolden ? 1.15 : 0.92,
      spawnedAt: performance.now(),
    };
    this.registerEntity(entity);
    return entity;
  }

  public spawnCoin(pos: { x: number; y: number; z: number }): DynamicEntity {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true)
        .setLinearDamping(0.22)
        .setAngularDamping(0.55),
    );

    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.045, 0.28)
        .setMass(0.45)
        .setFriction(0.24)
        .setRestitution(0.3),
      body,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: 'coin',
      body,
      colliderHandles: [col.handle],
      mass: 0.45,
      spawnedAt: performance.now(),
    };
    this.registerEntity(entity);
    return entity;
  }

  public spawnRaidBomb(pos: { x: number; y: number; z: number }): DynamicEntity {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setCcdEnabled(true),
    );

    const col = this.world.createCollider(
      RAPIER.ColliderDesc.ball(0.46)
        .setMass(2.4)
        .setFriction(0.3)
        .setRestitution(0.25)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );

    const entity: DynamicEntity = {
      id: this.nextEntityId++,
      kind: 'bomb',
      body,
      colliderHandles: [col.handle],
      mass: 2.4,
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

  /**
   * Radial Physics Shockwave: applies upward + forward (+Z) impulse to all dynamic
   * bodies within radius (default 2.6, modified by toy passives).
   */
  public applyShockwave(
    origin: { x: number; y: number; z: number },
    radius = this.tuning.shockwaveRadius,
    strength = this.tuning.shockwaveForce,
    forwardBias = 0.92,
  ): number {
    let affected = 0;
    for (const entity of this.entities.values()) {
      const p = entity.body.translation();
      const dx = p.x - origin.x;
      const dy = p.y - origin.y;
      const dz = p.z - origin.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > radius) continue;

      const falloff = 1 - (dist / radius) * 0.65;
      const invDist = dist > 0.001 ? 1 / dist : 0;

      const ix = dx * invDist * strength * 0.45 * falloff;
      const iy = strength * 0.48 * falloff;
      const iz = (dz * invDist * 0.55 + forwardBias) * strength * falloff;

      entity.body.applyImpulse({ x: ix, y: iy, z: iz }, true);
      entity.body.applyTorqueImpulse(
        { x: (Math.random() - 0.5) * 0.6, y: 0, z: (Math.random() - 0.5) * 0.6 },
        true,
      );
      affected++;
    }
    return affected;
  }

  /** Pull nearby energy coins forward toward drop-off (S01-12 coin_magnet passive) */
  public attractCoinsNear(origin: { x: number; y: number; z: number }, radius = 2.5): void {
    for (const entity of this.entities.values()) {
      if (entity.kind !== 'coin') continue;
      const p = entity.body.translation();
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      if (dx * dx + dz * dz <= radius * radius) {
        entity.body.applyImpulse({ x: 0, y: 0.45, z: 2.2 }, true);
      }
    }
  }

  public step(
    dt: number,
    sideRailsActive: boolean,
  ): {
    entityPairs: CollisionPairEvent[];
    surfaceHits: SurfaceHitEvent[];
  } {
    const clampedDt = Math.min(dt, 1 / 30);

    // 1. Update kinematic sinusoidal pusher
    this.pusherTime += clampedDt;
    const omega = (Math.PI * 2) / Math.max(0.8, this.tuning.pusherPeriod);
    const zOffset = Math.sin(this.pusherTime * omega) * this.tuning.pusherAmplitude;
    const nextZ = PUSHER_BASE_Z + zOffset;
    const nextY = PhysicsWorld.deckYAtZ(nextZ) + PUSHER_HEIGHT / 2 + 0.01;
    this.pusherBody.setNextKinematicTranslation({ x: 0, y: nextY, z: nextZ });

    // 2. Smoothly animate Side Rails up/down
    const targetLift = sideRailsActive ? 1 : 0;
    this.sideRailLift += (targetLift - this.sideRailLift) * Math.min(1, clampedDt * 8);
    const railY = -1.15 + this.sideRailLift * 1.72;
    this.leftRailBody.setNextKinematicTranslation({ x: -(TABLE_WIDTH / 2 + 0.06), y: railY, z: 0 });
    this.rightRailBody.setNextKinematicTranslation({ x: TABLE_WIDTH / 2 + 0.06, y: railY, z: 0 });

    // 3. Step Rapier world
    if (!this.initialized || this.disposed) {
      return { entityPairs: [], surfaceHits: [] };
    }
    this.world.timestep = clampedDt;
    this.world.step(this.eventQueue);

    // 4. Drain collision events WITHOUT calling any WASM body methods inside the callback
    //    (prevents wasm-bindgen recursive borrow / unsafe aliasing errors)
    const rawStartedPairs: Array<[number, number]> = [];
    this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      if (started) {
        rawStartedPairs.push([handle1, handle2]);
      }
    });

    const entityPairs: CollisionPairEvent[] = [];
    const surfaceHits: SurfaceHitEvent[] = [];

    for (let i = 0; i < rawStartedPairs.length; i++) {
      const [handle1, handle2] = rawStartedPairs[i];
      const entA = this.colliderToEntity.get(handle1);
      const entB = this.colliderToEntity.get(handle2);

      if (entA && entB && entA.id !== entB.id) {
        const vA = entA.body.linvel();
        const vB = entB.body.linvel();
        const relSpeed = Math.hypot(vA.x - vB.x, vA.y - vB.y, vA.z - vB.z);
        entityPairs.push({ entityA: entA, entityB: entB, relSpeed });
      } else if (entA || entB) {
        const ent = (entA ?? entB)!;
        const otherHandle = entA ? handle2 : handle1;
        const v = ent.body.linvel();
        const speed = Math.hypot(v.x, v.y, v.z);
        surfaceHits.push({
          entity: ent,
          speed,
          hitPusher: otherHandle === this.pusherColliderHandle,
        });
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
    if (!this.initialized) return;
    this.initialized = false;
    const ids = Array.from(this.entities.keys());
    for (const id of ids) {
      const entity = this.entities.get(id);
      if (entity) {
        for (const h of entity.colliderHandles) {
          this.colliderToEntity.delete(h);
        }
        this.entities.delete(id);
      }
    }
    try {
      this.eventQueue?.free();
      this.world?.free();
    } catch {
      // Ignore double-free during hot reload
    }
  }
}
