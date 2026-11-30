import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DECK_BALANCE,
  ECONOMY_AND_COLLECTION,
  GACHA_PITY_BALANCE,
  MACHINE_ORDER,
  MACHINES_CONFIG,
  PART_ORDER,
  getPartCleanupCost,
  type ChipTier,
  type MachineId,
  type PartKey,
} from '../data/balance';
import {
  FTUE_DROP_OVERRIDES,
  type FtueStepId,
} from '../data/ftueScript';
import {
  getShopkeeperById,
  pickRandomShopkeeper,
  type AIShopkeeper,
} from '../data/aiShopkeepers';
import {
  COSMETIC_VARIANT_META,
  COSMETIC_VARIANT_ORDER,
  SERIES_01_TOYS,
  getToyById,
  type CosmeticVariant,
  type Rarity,
  type ShowcaseThemeId,
} from '../data/series01';
import {
  generateFreshGroupCase,
  type GroupCasePayload,
} from '../social/ViralManager';

export interface InventoryEntry {
  toyId: string;
  count: number;
  spares: number; // duplicates available for 1:1 Swap OR Cosmetic Custom Paint
  variant: CosmeticVariant; // pure visual flex in 3D Showcase
  holoSerial?: string; // e.g. "#042" when upgraded to holo
  tradable: boolean;
  firstObtainedAt: number;
}

export interface QueuedChip {
  colorIndex: number; // 0..3
  tier: 1 | 2;
}

export interface PendingBox {
  uid: string;
  type: 'normal' | 'golden' | 'ssr_bonus';
  preRolledToyId?: string;
  guaranteedMinRarity?: 'R' | 'SR';
  luckBoost?: number;
}

export interface GraffitiMark {
  by: string;
  color: string;
  sticker: string;
  at: number;
}

export interface MachineProgress {
  parts: Record<PartKey, number>; // 0..3
  graffiti: Record<PartKey, GraffitiMark | null>;
  completed: boolean;
  completionRewardClaimed: boolean;
}

export interface ActiveSocialEvent {
  uid: string;
  type: 'graffiti' | 'sweep';
  target: AIShopkeeper;
  multiplierSnapshot: 1 | 2 | 3;
  forcedUnshielded?: boolean;
  scriptedSweep?: boolean;
}

export interface SocialLogEntry {
  id: string;
  text: string;
  at: number;
  actorId?: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'gold' | 'pink' | 'mint';
}

export interface FloatingCoinPop {
  id: string;
  text: string;
  xPercent: number; // 20..80 across bottom collector lip
  tone: 'gold' | 'pink' | 'mint';
}

export interface PhysicsTuningOverride {
  pusherAmplitudeMult: number;
  pusherPeriodMult: number;
  deckFrictionMult: number;
  shockwaveForceMult: number;
}

interface PersistedV2State {
  // Strict Dual-Currency (Scheme A)
  tokens: number; // Drop Tokens (Scarce Stamina)
  lastTokenRegenAt: number;
  multiplier: 1 | 2 | 3;
  buildCoins: number; // Abundant Soft Currency

  // Daily External Supply Caps
  dailyDate: string;
  dailyAdClaims: number;
  dailySocialClaims: number;

  // Shields (Acrylic Dust Cover, max 3)
  shields: number;

  // Chip Drop Queue
  currentChip: QueuedChip;
  nextChip: QueuedChip;

  // 4-Machine Progression
  activeMachineId: MachineId;
  unlockedMachines: MachineId[];
  machines: Record<MachineId, MachineProgress>;
  astroHoloSkinUnlocked: boolean;

  // Zero-Stat Blind-Box Collection & Pity
  inventory: Record<string, InventoryEntry>;
  claimedMilestones: string[];
  totalPulls: number;
  pitySSR: number;
  pityUR: number;
  pendingBoxes: PendingBox[];

  // Social Group Case & Logs
  groupCase: GroupCasePayload;
  groupCaseFreeOpensLeft: number;
  groupCaseBonusClaimed: boolean;
  socialLog: SocialLogEntry[];

  // Showcase Theme
  showcaseTheme: ShowcaseThemeId;
  unlockedThemes: ShowcaseThemeId[];

  // FTUE & DDA Tracking
  ftueStep: FtueStepId;
  totalDrops: number;
  totalMerges: number;
  totalBoxesCollected: number;
  dropsSinceLastBox: number;
  soundMuted: boolean;
}

export interface GameState extends PersistedV2State {
  // Transient runtime state
  combo: number;
  fever: number; // 0..100
  feverUntil: number;
  activeUnbox: PendingBox | null;
  activeSocialEvent: ActiveSocialEvent | null;
  activeModal: 'none' | 'showcase' | 'builder' | 'social';
  machineCompletedBanner: { machineId: MachineId; nextMachineId?: MachineId } | null;
  ftueSessionEndOpen: boolean;
  toasts: ToastMessage[];
  floatingPops: FloatingCoinPop[];
  ddaActive: boolean;
  physicsOverride: PhysicsTuningOverride;
  upgradeFxSignal: { part: PartKey; level: number; at: number } | null;

  // Currency & Drop Actions
  tickTokenRegen: () => void;
  cycleMultiplier: () => void;
  setMultiplier: (m: 1 | 2 | 3) => void;
  consumeDropTokens: () => { ok: boolean; spent: number; dropNumber: number; chip: QueuedChip };
  grantTokens: (amount: number, reason?: string) => void;
  addBuildCoins: (amount: number) => void;
  addShield: (amount?: number) => { added: boolean; overflowCoins: number };
  consumeShield: () => boolean;
  addFever: (points: number) => { triggeredFever: boolean };
  setCombo: (combo: number) => void;
  recordMerge: () => void;

  // Box & Gacha Actions
  collectHeavyBox: (type?: PendingBox['type'], preRolledToyId?: string, minRarity?: 'R' | 'SR') => void;
  openNextPendingBox: () => void;
  openSpecificBox: (box: PendingBox) => void;
  closeUnbox: () => void;
  rollBlindBox: (options?: {
    forceRarity?: Rarity;
    forceToyId?: string;
    guaranteedMinRarity?: 'R' | 'SR';
  }) => { toyId: string; isNew: boolean; rarity: Rarity };
  commitUnboxedToy: (toyId: string) => {
    isNew: boolean;
    newMilestones: string[];
  };

  // Cosmetic Variant & Swap Actions (Zero Stats!)
  upgradeCosmeticVariant: (toyId: string) => { success: boolean; variant?: CosmeticVariant; serial?: string };
  toggleToyTradable: (toyId: string) => void;
  selectTheme: (theme: ShowcaseThemeId) => void;

  // Machine Upgrade & Graffiti Actions
  switchMachine: (id: MachineId) => void;
  upgradeMachinePart: (part: PartKey) => {
    success: boolean;
    newLevel: number;
    machineCompleted: boolean;
    nextMachineId?: MachineId;
  };
  cleanPartGraffiti: (part: PartKey) => boolean;
  applyIncomingFriendPrank: (shopkeeper?: AIShopkeeper) => { blockedByShield: boolean; part?: PartKey; actor: AIShopkeeper };
  dismissMachineCompletedBanner: () => void;

  // Social Event Actions
  triggerSocialEvent: (forcedType?: 'graffiti' | 'sweep', forcedShopkeeperId?: string, scripted?: boolean) => void;
  closeSocialEvent: () => void;
  appendSocialLog: (text: string, actorId?: string) => void;

  // External Supply (PlatformAdapter)
  claimAdTokens: () => boolean;
  claimSocialShareTokens: () => boolean;

  // Group Case Actions
  resetGroupCase: () => void;
  openGroupCaseSlot: (slotIndex: number, openerName?: string, isFriend?: boolean) => string | null;
  simulateFriendCaseOpen: () => { slotIndex: number; toyId: string } | null;
  claimGroupCaseBonus: () => boolean;

  // FTUE & UI Helpers
  advanceFtueStep: (step: FtueStepId) => void;
  dismissFtueSessionEnd: () => void;
  setActiveModal: (modal: GameState['activeModal']) => void;
  toggleMute: () => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  pushFloatingPop: (text: string, tone?: FloatingCoinPop['tone']) => void;
  setPhysicsOverride: (patch: Partial<PhysicsTuningOverride>) => void;
  getEraScale: () => number;
  resetSave: () => void;
}

const TOKEN_REGEN_MS = ECONOMY_AND_COLLECTION.tokens.regenIntervalSec * 1000;
const TOKEN_CAP = ECONOMY_AND_COLLECTION.tokens.regenCap;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function emptyMachineProgress(): MachineProgress {
  return {
    parts: { pusherBar: 0, sideRails: 0, dropRail: 0, backWall: 0, topSign: 0 },
    graffiti: { pusherBar: null, sideRails: null, dropRail: null, backWall: null, topSign: null },
    completed: false,
    completionRewardClaimed: false,
  };
}

function rollRandomChip(): QueuedChip {
  const colorIndex = Math.floor(Math.random() * 4);
  const tier: 1 | 2 = Math.random() < DECK_BALANCE.queueLv2Chance ? 2 : 1;
  return { colorIndex, tier };
}

function getScriptedOrRandomChip(dropNumber: number): QueuedChip {
  const scripted = FTUE_DROP_OVERRIDES.scriptedQueue[dropNumber];
  if (scripted) {
    return { colorIndex: scripted.colorIndex, tier: scripted.tier };
  }
  return rollRandomChip();
}

function weightedPick<T>(items: Array<{ item: T; weight: number }>): T {
  const total = items.reduce((acc, x) => acc + Math.max(0.0001, x.weight), 0);
  let r = Math.random() * total;
  for (const entry of items) {
    r -= Math.max(0.0001, entry.weight);
    if (r <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

/**
 * Safe Save Migration from V1 (`popdrop_save_v1`) -> V2 (`popdrop_save_v2`):
 * Preserves owned toy IDs cleanly while initializing fresh V2 dual-currency & machine progression.
 */
function readMigratedV1Inventory(): Record<string, InventoryEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const existingV2 = localStorage.getItem('popdrop_save_v2');
    if (existingV2) return {};
    const rawV1 = localStorage.getItem('popdrop_save_v1');
    if (!rawV1) return {};
    const parsed = JSON.parse(rawV1) as {
      state?: { inventory?: Record<string, { toyId?: string; count?: number; spares?: number; firstObtainedAt?: number }> };
    };
    const v1Inv = parsed?.state?.inventory;
    if (!v1Inv || typeof v1Inv !== 'object') return {};

    const migrated: Record<string, InventoryEntry> = {};
    for (const [id, entry] of Object.entries(v1Inv)) {
      if (!SERIES_01_TOYS.some((t) => t.id === id)) continue;
      migrated[id] = {
        toyId: id,
        count: Math.max(1, entry?.count ?? 1),
        spares: Math.max(0, entry?.spares ?? 0),
        variant: 'standard',
        tradable: (entry?.spares ?? 0) > 0,
        firstObtainedAt: entry?.firstObtainedAt ?? Date.now(),
      };
    }
    return migrated;
  } catch {
    return {};
  }
}

function createInitialV2State(migrateV1 = true): PersistedV2State {
  const migratedInv = migrateV1 ? readMigratedV1Inventory() : {};
  return {
    tokens: ECONOMY_AND_COLLECTION.tokens.initial,
    lastTokenRegenAt: Date.now(),
    multiplier: 1,
    buildCoins: 0,

    dailyDate: todayKey(),
    dailyAdClaims: 0,
    dailySocialClaims: 0,

    shields: 0,

    currentChip: getScriptedOrRandomChip(1),
    nextChip: getScriptedOrRandomChip(2),

    activeMachineId: 'M01',
    unlockedMachines: ['M01'],
    machines: {
      M01: emptyMachineProgress(),
      M02: emptyMachineProgress(),
      M03: emptyMachineProgress(),
      M04: emptyMachineProgress(),
    },
    astroHoloSkinUnlocked: false,

    inventory: migratedInv,
    claimedMilestones: [],
    totalPulls: 0,
    pitySSR: 0,
    pityUR: 0,
    pendingBoxes: [],

    groupCase: generateFreshGroupCase('我'),
    groupCaseFreeOpensLeft: 2,
    groupCaseBonusClaimed: false,
    socialLog: [],

    showcaseTheme: 'cream',
    unlockedThemes: ['cream'],

    ftueStep: 'FTUE_00_AIM_FIRST_DROP',
    totalDrops: 0,
    totalMerges: 0,
    totalBoxesCollected: 0,
    dropsSinceLastBox: 0,
    soundMuted: false,
  };
}

export const DEFAULT_PHYSICS_OVERRIDE: PhysicsTuningOverride = {
  pusherAmplitudeMult: 1.0,
  pusherPeriodMult: 1.0,
  deckFrictionMult: 1.0,
  shockwaveForceMult: 1.0,
};

function clampMultiplierForTokens(desired: 1 | 2 | 3, tokens: number): 1 | 2 | 3 {
  const th = ECONOMY_AND_COLLECTION.tokens.multiplierUnlockThreshold;
  if (desired === 3 && tokens >= th[3]) return 3;
  if (desired >= 2 && tokens >= th[2]) return 2;
  return 1;
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...createInitialV2State(true),

      combo: 0,
      fever: 0,
      feverUntil: 0,
      activeUnbox: null,
      activeSocialEvent: null,
      activeModal: 'none',
      machineCompletedBanner: null,
      ftueSessionEndOpen: false,
      toasts: [],
      floatingPops: [],
      ddaActive: false,
      physicsOverride: { ...DEFAULT_PHYSICS_OVERRIDE },
      upgradeFxSignal: null,

      tickTokenRegen: () => {
        const s = get();
        const now = Date.now();
        const tKey = todayKey();
        if (s.dailyDate !== tKey) {
          set({ dailyDate: tKey, dailyAdClaims: 0, dailySocialClaims: 0 });
        }
        if (s.tokens >= TOKEN_CAP) {
          if (now - s.lastTokenRegenAt > TOKEN_REGEN_MS) {
            set({ lastTokenRegenAt: now });
          }
          return;
        }
        const elapsed = now - s.lastTokenRegenAt;
        if (elapsed >= TOKEN_REGEN_MS) {
          const gained = Math.floor(elapsed / TOKEN_REGEN_MS);
          const nextTokens = Math.min(TOKEN_CAP, s.tokens + gained);
          set({
            tokens: nextTokens,
            lastTokenRegenAt:
              nextTokens >= TOKEN_CAP ? now : s.lastTokenRegenAt + gained * TOKEN_REGEN_MS,
          });
        }
      },

      cycleMultiplier: () => {
        const s = get();
        const th = ECONOMY_AND_COLLECTION.tokens.multiplierUnlockThreshold;
        const order: Array<1 | 2 | 3> = [1, 2, 3];
        const nextIdx = (order.indexOf(s.multiplier) + 1) % order.length;
        const candidate = order[nextIdx];
        if (s.tokens < th[candidate]) {
          if (candidate === 3 && s.multiplier !== 1) {
            set({ multiplier: 1 });
          } else {
            s.pushToast(`持有 ≥ ${th[candidate]} 兑换币解锁 ${candidate}x 倍率`, 'info');
          }
          return;
        }
        set({ multiplier: candidate });
        s.pushToast(`⚡ 已切换至 ${candidate}x 投掷倍率`, 'gold');
      },

      setMultiplier: (m) => {
        const s = get();
        set({ multiplier: clampMultiplierForTokens(m, s.tokens) });
      },

      consumeDropTokens: () => {
        const s = get();
        const activeMult = clampMultiplierForTokens(s.multiplier, s.tokens);
        if (s.tokens < 1) {
          return { ok: false, spent: 0, dropNumber: s.totalDrops, chip: s.currentChip };
        }
        const spend = Math.min(activeMult, s.tokens);
        const wasAtCap = s.tokens >= TOKEN_CAP;
        const nextTokens = s.tokens - spend;
        const nextDropNumber = s.totalDrops + 1;
        const droppedChip = s.currentChip;
        const nextDropsSinceBox = s.dropsSinceLastBox + 1;
        const nextMult = clampMultiplierForTokens(activeMult, nextTokens);

        // Advance FTUE_00 -> FTUE_01 on drop 1
        let nextFtue = s.ftueStep;
        if (s.ftueStep === 'FTUE_00_AIM_FIRST_DROP' && nextDropNumber === 1) {
          nextFtue = 'FTUE_01_SECOND_MERGE_FOR_BOX';
        }

        // End FTUE when tokens hit 0 after the main onboarding beats
        const triggerSessionEnd =
          nextTokens === 0 && s.ftueStep !== 'FTUE_COMPLETE' && nextDropNumber >= 20;
        if (triggerSessionEnd) {
          nextFtue = 'FTUE_COMPLETE';
        }

        set({
          tokens: nextTokens,
          multiplier: nextMult,
          lastTokenRegenAt: wasAtCap ? Date.now() : s.lastTokenRegenAt,
          totalDrops: nextDropNumber,
          dropsSinceLastBox: nextDropsSinceBox,
          ddaActive: nextDropsSinceBox >= DECK_BALANCE.heavyBox.ddaTriggerDrops,
          currentChip: s.nextChip,
          nextChip: getScriptedOrRandomChip(nextDropNumber + 2),
          ftueStep: nextFtue,
          ftueSessionEndOpen: triggerSessionEnd ? true : s.ftueSessionEndOpen,
        });

        return { ok: true, spent: spend, dropNumber: nextDropNumber, chip: droppedChip };
      },

      grantTokens: (amount, reason) => {
        if (amount <= 0) return;
        set((s) => ({ tokens: s.tokens + amount }));
        if (reason) {
          get().pushToast(reason, 'gold');
        }
      },

      addBuildCoins: (amount) => {
        const rounded = Math.round(amount);
        if (rounded <= 0) return;
        set((s) => {
          const nextCoins = s.buildCoins + rounded;
          let nextFtue = s.ftueStep;
          // If first box was unboxed & we just crossed 250 coins, prompt First Upgrade!
          if (
            s.totalPulls >= 1 &&
            s.machines.M01.parts.pusherBar === 0 &&
            nextCoins >= 250 &&
            (s.ftueStep === 'FTUE_02_TAP_FIRST_UNBOX' ||
              s.ftueStep === 'FTUE_01_SECOND_MERGE_FOR_BOX' ||
              s.ftueStep === 'FTUE_00_AIM_FIRST_DROP')
          ) {
            nextFtue = 'FTUE_03_FIRST_UPGRADE';
          }
          return { buildCoins: nextCoins, ftueStep: nextFtue };
        });
      },

      addShield: (amount = 1) => {
        const s = get();
        const max = DECK_BALANCE.specialBlocks.shieldMaxInventory;
        if (s.shields >= max) {
          const overflow = Math.round(
            DECK_BALANCE.specialBlocks.shieldOverflowCoinBase * s.getEraScale() * s.multiplier,
          );
          set({ buildCoins: s.buildCoins + overflow });
          return { added: false, overflowCoins: overflow };
        }
        const nextShields = Math.min(max, s.shields + amount);
        set({
          shields: nextShields,
          ftueStep:
            s.ftueStep === 'FTUE_04_FIRST_GRAFFITI' || s.ftueStep === 'FTUE_05_FIRST_SHIELD'
              ? 'FTUE_05_FIRST_SHIELD'
              : s.ftueStep,
        });
        return { added: true, overflowCoins: 0 };
      },

      consumeShield: () => {
        const s = get();
        if (s.shields <= 0) return false;
        set({ shields: s.shields - 1 });
        return true;
      },

      addFever: (points) => {
        const s = get();
        if (s.feverUntil > Date.now()) {
          return { triggeredFever: false };
        }
        const nextFever = s.fever + points * s.multiplier;
        if (nextFever >= DECK_BALANCE.fever.thresholdPts) {
          set({
            fever: 100,
            feverUntil: Date.now() + DECK_BALANCE.fever.durationSec * 1000,
          });
          return { triggeredFever: true };
        }
        set({ fever: nextFever });
        return { triggeredFever: false };
      },

      setCombo: (combo) => set({ combo }),

      recordMerge: () => {
        set((s) => ({
          totalMerges: s.totalMerges + 1,
          combo: s.combo + 1,
        }));
      },

      collectHeavyBox: (type = 'normal', preRolledToyId, guaranteedMinRarity) => {
        const uid = `HBOX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => {
          const nextCollected = s.totalBoxesCollected + 1;
          let nextFtue = s.ftueStep;
          if (
            nextCollected === 1 &&
            (s.ftueStep === 'FTUE_00_AIM_FIRST_DROP' || s.ftueStep === 'FTUE_01_SECOND_MERGE_FOR_BOX')
          ) {
            nextFtue = 'FTUE_02_TAP_FIRST_UNBOX';
          }
          return {
            pendingBoxes: [
              ...s.pendingBoxes,
              { uid, type, preRolledToyId, guaranteedMinRarity },
            ],
            totalBoxesCollected: nextCollected,
            dropsSinceLastBox: 0,
            ddaActive: false,
            ftueStep: nextFtue,
          };
        });
      },

      openNextPendingBox: () => {
        const s = get();
        if (s.activeUnbox || s.pendingBoxes.length === 0) return;
        const [first, ...rest] = s.pendingBoxes;
        set({ activeUnbox: first, pendingBoxes: rest });
      },

      openSpecificBox: (box) => set({ activeUnbox: box }),

      closeUnbox: () => {
        const s = get();
        let nextFtue = s.ftueStep;
        if (s.ftueStep === 'FTUE_02_TAP_FIRST_UNBOX' && s.totalPulls >= 1) {
          nextFtue = s.buildCoins >= 250 ? 'FTUE_03_FIRST_UPGRADE' : 'FTUE_01_SECOND_MERGE_FOR_BOX';
        }
        set({ activeUnbox: null, ftueStep: nextFtue });
      },

      rollBlindBox: (options) => {
        const s = get();
        const nextPullNum = s.totalPulls + 1;
        const nextPitySSR = s.pitySSR + 1;
        const nextPityUR = s.pityUR + 1;

        let chosenToyId = options?.forceToyId;

        if (!chosenToyId) {
          // FTUE Scripted First 5 Pulls
          if (!options?.forceRarity && !options?.guaranteedMinRarity && FTUE_DROP_OVERRIDES.scriptedUnboxIds[nextPullNum]) {
            chosenToyId = FTUE_DROP_OVERRIDES.scriptedUnboxIds[nextPullNum];
          } else if (!options?.forceRarity && nextPullNum === 5) {
            const unownedSrSsr = SERIES_01_TOYS.filter(
              (t) => (t.rarity === 'SR' || t.rarity === 'SSR') && !s.inventory[t.id],
            );
            const fallback = SERIES_01_TOYS.filter((t) => t.rarity === 'SR' || t.rarity === 'SSR');
            const pool = unownedSrSsr.length > 0 ? unownedSrSsr : fallback;
            chosenToyId = pool[Math.floor(Math.random() * pool.length)].id;
          } else {
            let tier: Rarity;
            if (options?.forceRarity) {
              tier = options.forceRarity;
            } else {
              const urProb =
                nextPityUR <= GACHA_PITY_BALANCE.urSoftPityStart
                  ? GACHA_PITY_BALANCE.baseWeights.UR
                  : nextPityUR >= GACHA_PITY_BALANCE.urHardPity
                    ? 1.0
                    : Math.min(
                        1.0,
                        GACHA_PITY_BALANCE.baseWeights.UR +
                          GACHA_PITY_BALANCE.urSoftPityStep *
                            (nextPityUR - GACHA_PITY_BALANCE.urSoftPityStart),
                      );

              const ssrProb =
                nextPitySSR >= GACHA_PITY_BALANCE.ssrHardPity
                  ? 1.0
                  : nextPitySSR >= GACHA_PITY_BALANCE.ssrSoftPityStart
                    ? Math.min(
                        1.0,
                        GACHA_PITY_BALANCE.baseWeights.SSR +
                          GACHA_PITY_BALANCE.ssrSoftPityStep *
                            (nextPitySSR - GACHA_PITY_BALANCE.ssrSoftPityStart + 1),
                      )
                    : GACHA_PITY_BALANCE.baseWeights.SSR;

              const roll = Math.random();
              if (roll < urProb) {
                tier = 'UR';
              } else if (roll < urProb + ssrProb) {
                tier = 'SSR';
              } else if (options?.guaranteedMinRarity === 'SR') {
                tier = 'SR';
              } else {
                const srShare =
                  GACHA_PITY_BALANCE.baseWeights.SR /
                  (GACHA_PITY_BALANCE.baseWeights.SR + GACHA_PITY_BALANCE.baseWeights.R);
                tier = Math.random() < srShare ? 'SR' : 'R';
              }
            }

            const uniqueRegularOwned = SERIES_01_TOYS.filter(
              (t) => !t.isHidden && Boolean(s.inventory[t.id]),
            ).length;
            const applyUnownedBoost =
              uniqueRegularOwned < GACHA_PITY_BALANCE.unownedBoostThresholdCount;

            const candidates = SERIES_01_TOYS.filter((t) => t.rarity === tier);
            chosenToyId = weightedPick(
              candidates.map((t) => ({
                item: t.id,
                weight:
                  t.baseWeight *
                  (applyUnownedBoost && !s.inventory[t.id]
                    ? GACHA_PITY_BALANCE.unownedWeightBoost
                    : 1.0),
              })),
            );
          }
        }

        const toy = getToyById(chosenToyId);
        return { toyId: toy.id, isNew: !s.inventory[toy.id], rarity: toy.rarity };
      },

      commitUnboxedToy: (toyId) => {
        const s = get();
        const toy = getToyById(toyId);
        const existing = s.inventory[toyId];
        const isNew = !existing;

        const nextEntry: InventoryEntry = existing
          ? {
              ...existing,
              count: existing.count + 1,
              spares: existing.spares + 1,
              tradable: true,
            }
          : {
              toyId,
              count: 1,
              spares: 0,
              variant: 'standard',
              tradable: false,
              firstObtainedAt: Date.now(),
            };

        const nextInventory = { ...s.inventory, [toyId]: nextEntry };
        const ownedIds = Object.keys(nextInventory);

        // Evaluate Series 01 Album Milestones (major Drop Token faucets!)
        const newMilestones: string[] = [];
        const claimed = new Set(s.claimedMilestones);
        let bonusTokens = 0;
        const nextThemes = new Set<ShowcaseThemeId>(s.unlockedThemes);
        let holoSkin = s.astroHoloSkinUnlocked;

        if (!claimed.has('owned5') && ownedIds.length >= 5) {
          claimed.add('owned5');
          bonusTokens += ECONOMY_AND_COLLECTION.albumMilestones.owned5.tokens;
          newMilestones.push(`图鉴收集满 5 款！+${ECONOMY_AND_COLLECTION.albumMilestones.owned5.tokens} 兑换币`);
        }

        const allR = SERIES_01_TOYS.filter((t) => t.rarity === 'R');
        if (!claimed.has('allR9') && allR.every((t) => Boolean(nextInventory[t.id]))) {
          claimed.add('allR9');
          bonusTokens += ECONOMY_AND_COLLECTION.albumMilestones.allR9.tokens;
          nextThemes.add('cyber');
          newMilestones.push(`集齐全部 9 款常规款！+${ECONOMY_AND_COLLECTION.albumMilestones.allR9.tokens} 兑换币 & 解锁「赛博粉霓虹」娃柜`);
        }

        const allSR = SERIES_01_TOYS.filter((t) => t.rarity === 'SR');
        if (!claimed.has('allSR3') && allSR.every((t) => Boolean(nextInventory[t.id]))) {
          claimed.add('allSR3');
          bonusTokens += ECONOMY_AND_COLLECTION.albumMilestones.allSR3.tokens;
          nextThemes.add('starlight');
          newMilestones.push(`集齐全部 3 款稀有 SR！+${ECONOMY_AND_COLLECTION.albumMilestones.allSR3.tokens} 兑换币 & 解锁「星夜展柜」`);
        }

        if (!claimed.has('fullSeries14') && ownedIds.length >= SERIES_01_TOYS.length) {
          claimed.add('fullSeries14');
          bonusTokens += ECONOMY_AND_COLLECTION.albumMilestones.fullSeries14.tokens;
          holoSkin = true;
          newMilestones.push(`🎉 Series 01 全图鉴集齐！+${ECONOMY_AND_COLLECTION.albumMilestones.fullSeries14.tokens} 兑换币 & 永久全息机台皮肤`);
        }

        const resetSSR = toy.rarity === 'SSR' || toy.rarity === 'UR';
        const resetUR = toy.rarity === 'UR';
        const nextPulls = s.totalPulls + 1;

        let nextFtue = s.ftueStep;
        if (nextPulls === 2 && toy.id === 'S01-10' && s.ftueStep !== 'FTUE_COMPLETE') {
          nextFtue = 'FTUE_07_FIRST_FEVER_AND_SR';
        }

        set({
          inventory: nextInventory,
          totalPulls: nextPulls,
          pitySSR: resetSSR ? 0 : s.pitySSR + 1,
          pityUR: resetUR ? 0 : s.pityUR + 1,
          tokens: s.tokens + bonusTokens,
          claimedMilestones: Array.from(claimed),
          unlockedThemes: Array.from(nextThemes),
          astroHoloSkinUnlocked: holoSkin,
          ftueStep: nextFtue,
        });

        for (const msg of newMilestones) {
          get().pushToast(`🏆 ${msg}`, 'gold');
        }

        return { isNew, newMilestones };
      },

      upgradeCosmeticVariant: (toyId) => {
        const s = get();
        const entry = s.inventory[toyId];
        if (!entry) return { success: false };
        const idx = COSMETIC_VARIANT_ORDER.indexOf(entry.variant);
        if (idx < 0 || idx >= COSMETIC_VARIANT_ORDER.length - 1) {
          return { success: false };
        }
        const nextVariant = COSMETIC_VARIANT_ORDER[idx + 1];
        const cost = COSMETIC_VARIANT_META[nextVariant].upgradeCostFromPrev;
        if (entry.spares < cost) return { success: false };

        const serial =
          nextVariant === 'holo'
            ? `#${String(Math.floor(1 + Math.random() * 999)).padStart(3, '0')}`
            : entry.holoSerial;

        set({
          inventory: {
            ...s.inventory,
            [toyId]: {
              ...entry,
              spares: entry.spares - cost,
              variant: nextVariant,
              holoSerial: serial,
            },
          },
        });
        return { success: true, variant: nextVariant, serial };
      },

      toggleToyTradable: (toyId) => {
        set((s) => {
          const entry = s.inventory[toyId];
          if (!entry || entry.spares <= 0) return s;
          return {
            inventory: {
              ...s.inventory,
              [toyId]: { ...entry, tradable: !entry.tradable },
            },
          };
        });
      },

      selectTheme: (theme) => {
        const s = get();
        if (s.unlockedThemes.includes(theme)) {
          set({ showcaseTheme: theme });
        }
      },

      switchMachine: (id) => {
        const s = get();
        if (!s.unlockedMachines.includes(id)) return;
        set({ activeMachineId: id });
      },

      upgradeMachinePart: (part) => {
        const s = get();
        const mId = s.activeMachineId;
        const mCfg = MACHINES_CONFIG[mId];
        const mProg = s.machines[mId];
        const currLv = mProg.parts[part];

        if (currLv >= 3) {
          return { success: false, newLevel: currLv, machineCompleted: mProg.completed };
        }
        if (mProg.graffiti[part]) {
          s.pushToast('请先花费少量建设金把涂鸦擦干净，再升级该部件哦！', 'pink');
          return { success: false, newLevel: currLv, machineCompleted: mProg.completed };
        }

        const cost = mCfg.partCosts[part][currLv];
        if (s.buildCoins < cost) {
          return { success: false, newLevel: currLv, machineCompleted: mProg.completed };
        }

        const nextLv = currLv + 1;
        const nextParts = { ...mProg.parts, [part]: nextLv };
        const allMaxed = PART_ORDER.every((pk) => nextParts[pk] >= 3);

        let nextUnlocked = s.unlockedMachines;
        let nextMachineId: MachineId | undefined;
        let bonusTokens = 0;
        const nextPending = [...s.pendingBoxes];
        let rewardClaimed = mProg.completionRewardClaimed;

        if (allMaxed && !rewardClaimed) {
          rewardClaimed = true;
          bonusTokens = mCfg.completionReward.tokens;
          for (let i = 0; i < mCfg.completionReward.bonusBoxes; i++) {
            nextPending.push({
              uid: `MCOMP-${mId}-${Date.now()}-${i}`,
              type: mCfg.completionReward.guaranteedMinRarity === 'SR' ? 'ssr_bonus' : 'normal',
              guaranteedMinRarity: mCfg.completionReward.guaranteedMinRarity,
            });
          }
          const idx = MACHINE_ORDER.indexOf(mId);
          if (idx >= 0 && idx < MACHINE_ORDER.length - 1) {
            nextMachineId = MACHINE_ORDER[idx + 1];
            if (!nextUnlocked.includes(nextMachineId)) {
              nextUnlocked = [...nextUnlocked, nextMachineId];
            }
          }
        }

        let nextFtue = s.ftueStep;
        if (s.ftueStep === 'FTUE_03_FIRST_UPGRADE') {
          nextFtue = 'FTUE_04_FIRST_GRAFFITI';
        }

        set({
          buildCoins: s.buildCoins - cost,
          tokens: s.tokens + bonusTokens,
          pendingBoxes: nextPending,
          unlockedMachines: nextUnlocked,
          machines: {
            ...s.machines,
            [mId]: {
              ...mProg,
              parts: nextParts,
              completed: allMaxed,
              completionRewardClaimed: rewardClaimed,
            },
          },
          ftueStep: nextFtue,
          upgradeFxSignal: { part, level: nextLv, at: Date.now() },
          machineCompletedBanner:
            allMaxed && !mProg.completed ? { machineId: mId, nextMachineId } : s.machineCompletedBanner,
        });

        return {
          success: true,
          newLevel: nextLv,
          machineCompleted: allMaxed && !mProg.completed,
          nextMachineId,
        };
      },

      cleanPartGraffiti: (part) => {
        const s = get();
        const mId = s.activeMachineId;
        const mProg = s.machines[mId];
        if (!mProg.graffiti[part]) return false;
        const cost = getPartCleanupCost(mId, part, Math.max(1, mProg.parts[part]));
        if (s.buildCoins < cost) {
          s.pushToast(`需要 ${cost} 建设金擦干净涂鸦`, 'pink');
          return false;
        }
        set({
          buildCoins: s.buildCoins - cost,
          machines: {
            ...s.machines,
            [mId]: {
              ...mProg,
              graffiti: { ...mProg.graffiti, [part]: null },
            },
          },
          upgradeFxSignal: { part, level: mProg.parts[part], at: Date.now() },
        });
        return true;
      },

      applyIncomingFriendPrank: (shopkeeper) => {
        const s = get();
        const actor = shopkeeper ?? pickRandomShopkeeper();
        const mId = s.activeMachineId;
        const mProg = s.machines[mId];

        if (s.shields > 0) {
          set({
            shields: s.shields - 1,
            socialLog: [
              {
                id: `LOG-${Date.now()}`,
                text: `🛡️ 防尘亚克力罩弹飞了「${actor.name}」的涂鸦颜料球！`,
                at: Date.now(),
                actorId: actor.id,
              },
              ...s.socialLog.slice(0, 19),
            ],
          });
          return { blockedByShield: true, actor };
        }

        const cleanUpgradedParts = PART_ORDER.filter(
          (pk) => mProg.parts[pk] > 0 && !mProg.graffiti[pk],
        );
        const candidates =
          cleanUpgradedParts.length > 0
            ? cleanUpgradedParts
            : PART_ORDER.filter((pk) => !mProg.graffiti[pk]);
        const targetPart = candidates[Math.floor(Math.random() * candidates.length)] ?? 'pusherBar';
        const palette = ['#FF5D8F', '#F59E0B', '#8B5CF6', '#10B981'];
        const stickers = ['到此一游🎨', '星糖盖章✨', '借点欧气🍀', '贴贴~💖'];

        set({
          machines: {
            ...s.machines,
            [mId]: {
              ...mProg,
              graffiti: {
                ...mProg.graffiti,
                [targetPart]: {
                  by: actor.name,
                  color: palette[Math.floor(Math.random() * palette.length)],
                  sticker: stickers[Math.floor(Math.random() * stickers.length)],
                  at: Date.now(),
                },
              },
            },
          },
          socialLog: [
            {
              id: `LOG-${Date.now()}`,
              text: `🎨 「${actor.name}」来串门，在你的机台上贴了搞怪涂鸦贴纸！`,
              at: Date.now(),
              actorId: actor.id,
            },
            ...s.socialLog.slice(0, 19),
          ],
        });
        return { blockedByShield: false, part: targetPart, actor };
      },

      dismissMachineCompletedBanner: () => set({ machineCompletedBanner: null }),

      triggerSocialEvent: (forcedType, forcedShopkeeperId, scripted = false) => {
        const s = get();
        if (s.activeSocialEvent) return;
        const type =
          forcedType ??
          (Math.random() < 0.6 ? 'graffiti' : 'sweep');
        const target = forcedShopkeeperId
          ? getShopkeeperById(forcedShopkeeperId)
          : pickRandomShopkeeper();

        set({
          activeSocialEvent: {
            uid: `EVT-${Date.now()}`,
            type,
            target,
            multiplierSnapshot: s.multiplier,
            forcedUnshielded: scripted && type === 'graffiti',
            scriptedSweep: scripted && type === 'sweep',
          },
        });
      },

      closeSocialEvent: () => set({ activeSocialEvent: null }),

      appendSocialLog: (text, actorId) => {
        set((s) => ({
          socialLog: [
            { id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text, at: Date.now(), actorId },
            ...s.socialLog.slice(0, 19),
          ],
        }));
      },

      claimAdTokens: () => {
        const s = get();
        const tKey = todayKey();
        const used = s.dailyDate === tKey ? s.dailyAdClaims : 0;
        if (used >= ECONOMY_AND_COLLECTION.tokens.adRefillDailyLimit) return false;
        set({
          dailyDate: tKey,
          dailyAdClaims: used + 1,
          tokens: s.tokens + ECONOMY_AND_COLLECTION.tokens.adRefillAmount,
        });
        return true;
      },

      claimSocialShareTokens: () => {
        const s = get();
        const tKey = todayKey();
        const used = s.dailyDate === tKey ? s.dailySocialClaims : 0;
        if (used >= ECONOMY_AND_COLLECTION.tokens.socialBonusDailyLimit) return false;
        set({
          dailyDate: tKey,
          dailySocialClaims: used + 1,
          tokens: s.tokens + ECONOMY_AND_COLLECTION.tokens.socialBonusAmount,
        });
        return true;
      },

      resetGroupCase: () => {
        set({
          groupCase: generateFreshGroupCase('我'),
          groupCaseFreeOpensLeft: 2,
          groupCaseBonusClaimed: false,
        });
      },

      openGroupCaseSlot: (slotIndex, openerName = '我', isFriend = false) => {
        const s = get();
        const slot = s.groupCase.slots.find((sl) => sl.index === slotIndex);
        if (!slot || slot.openedBy) return null;
        if (!isFriend && s.groupCaseFreeOpensLeft <= 0) return null;

        const nextSlots = s.groupCase.slots.map((sl) =>
          sl.index === slotIndex ? { ...sl, openedBy: openerName } : sl,
        );
        set({
          groupCase: { ...s.groupCase, slots: nextSlots },
          groupCaseFreeOpensLeft: isFriend
            ? s.groupCaseFreeOpensLeft
            : Math.max(0, s.groupCaseFreeOpensLeft - 1),
        });
        return slot.toyId;
      },

      simulateFriendCaseOpen: () => {
        const s = get();
        const unopened = s.groupCase.slots.filter((sl) => !sl.openedBy);
        if (unopened.length === 0) return null;
        const pick = unopened[Math.floor(Math.random() * unopened.length)];
        const names = ['桃桃酱', '星糖阿宇', '栗子布丁', '芝士脆脆', '苏打小兔', '极光喵', '奶茶不加冰', '云朵收集者'];
        const name = names[Math.floor(Math.random() * names.length)];
        const toyId = get().openGroupCaseSlot(pick.index, name, true);
        if (!toyId) return null;
        return { slotIndex: pick.index, toyId };
      },

      claimGroupCaseBonus: () => {
        const s = get();
        const allOpened = s.groupCase.slots.every((sl) => Boolean(sl.openedBy));
        if (!allOpened || s.groupCaseBonusClaimed) return false;
        const hiddenId = Math.random() < 0.25 ? 'S01-14' : 'S01-13';
        set({ groupCaseBonusClaimed: true });
        get().collectHeavyBox('ssr_bonus', hiddenId);
        return true;
      },

      advanceFtueStep: (step) => set({ ftueStep: step }),

      dismissFtueSessionEnd: () => set({ ftueSessionEndOpen: false }),

      setActiveModal: (modal) => set({ activeModal: modal }),

      toggleMute: () => set((s) => ({ soundMuted: !s.soundMuted })),

      pushToast: (text, tone = 'info') => {
        const id = `T-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        set((s) => ({
          toasts: [...s.toasts.slice(-1), { id, text, tone }],
        }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 2600);
      },

      dismissToast: (id) => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },

      pushFloatingPop: (text, tone = 'gold') => {
        const id = `FP-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const xPercent = 24 + Math.random() * 52;
        set((s) => ({
          floatingPops: [...s.floatingPops.slice(-5), { id, text, xPercent, tone }],
        }));
        setTimeout(() => {
          set((s) => ({ floatingPops: s.floatingPops.filter((p) => p.id !== id) }));
        }, 800);
      },

      setPhysicsOverride: (patch) => {
        set((s) => ({ physicsOverride: { ...s.physicsOverride, ...patch } }));
      },

      getEraScale: () => MACHINES_CONFIG[get().activeMachineId].eraScale,

      resetSave: () => {
        try {
          localStorage.removeItem('popdrop_save_v2');
        } catch {
          // ignore
        }
        set({
          ...createInitialV2State(false),
          combo: 0,
          fever: 0,
          feverUntil: 0,
          activeUnbox: null,
          activeSocialEvent: null,
          activeModal: 'none',
          machineCompletedBanner: null,
          ftueSessionEndOpen: false,
          ddaActive: false,
          physicsOverride: { ...DEFAULT_PHYSICS_OVERRIDE },
        });
      },
    }),
    {
      name: 'popdrop_save_v2',
      partialize: (state): PersistedV2State => ({
        tokens: state.tokens,
        lastTokenRegenAt: state.lastTokenRegenAt,
        multiplier: state.multiplier,
        buildCoins: state.buildCoins,
        dailyDate: state.dailyDate,
        dailyAdClaims: state.dailyAdClaims,
        dailySocialClaims: state.dailySocialClaims,
        shields: state.shields,
        currentChip: state.currentChip,
        nextChip: state.nextChip,
        activeMachineId: state.activeMachineId,
        unlockedMachines: state.unlockedMachines,
        machines: state.machines,
        astroHoloSkinUnlocked: state.astroHoloSkinUnlocked,
        inventory: state.inventory,
        claimedMilestones: state.claimedMilestones,
        totalPulls: state.totalPulls,
        pitySSR: state.pitySSR,
        pityUR: state.pityUR,
        pendingBoxes: state.pendingBoxes,
        groupCase: state.groupCase,
        groupCaseFreeOpensLeft: state.groupCaseFreeOpensLeft,
        groupCaseBonusClaimed: state.groupCaseBonusClaimed,
        socialLog: state.socialLog,
        showcaseTheme: state.showcaseTheme,
        unlockedThemes: state.unlockedThemes,
        ftueStep: state.ftueStep,
        totalDrops: state.totalDrops,
        totalMerges: state.totalMerges,
        totalBoxesCollected: state.totalBoxesCollected,
        dropsSinceLastBox: state.dropsSinceLastBox,
        soundMuted: state.soundMuted,
      }),
    },
  ),
);

export type { ChipTier };
