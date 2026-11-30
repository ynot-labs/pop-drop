import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  MAX_STAR_LEVEL,
  OVERFLOW_PAINT_COINS,
  SERIES_01_TOYS,
  SHOWCASE_THEMES,
  STAR_UP_COSTS,
  XRAY_CARD_COST,
  getToyById,
  type Rarity,
  type ShowcaseThemeId,
} from '../data/series01';
import {
  generateFreshGroupCase,
  type GroupCasePayload,
} from '../social/ViralManager';

export interface InventoryEntry {
  toyId: string;
  count: number; // total ever obtained
  spares: number; // unused duplicate copies available for star-up or trade
  level: number; // 1..5 (Lv.3 unlocks physical passive)
  firstObtainedAt: number;
}

export interface PendingBox {
  uid: string;
  type: 'normal' | 'golden' | 'ssr_bonus';
  preRolledToyId?: string;
  luckBoost?: number;
}

export interface GoldenBoxState {
  id: string;
  luckBoost: number; // 0..100 (+25% per friend shake)
  helpers: string[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'gold' | 'pink' | 'mint';
}

export interface PhysicsTuning {
  pusherAmplitude: number;
  pusherPeriod: number;
  deckFriction: number;
  shockwaveForce: number;
  shockwaveRadius: number;
}

interface PersistedState {
  tokens: number;
  lastTokenRegenAt: number;
  dailyAdDate: string;
  dailyAdClaims: number;
  shareBonusClaimedToday: boolean;
  paintCoins: number;
  xrayCards: number;
  inventory: Record<string, InventoryEntry>;
  equippedToyId: string;
  totalPulls: number;
  pitySSR: number;
  pityUR: number;
  pendingBoxes: PendingBox[];
  goldenBox: GoldenBoxState | null;
  groupCase: GroupCasePayload;
  groupCaseFreeOpensLeft: number;
  groupCaseBonusClaimed: boolean;
  showcaseTheme: ShowcaseThemeId;
  unlockedThemes: ShowcaseThemeId[];
  totalBoxesDropped: number;
  totalMerges: number;
  ftueCompleted: boolean;
  soundMuted: boolean;
  consecutiveDryDrops: number;
}

export interface GameState extends PersistedState {
  // Transient runtime state
  combo: number;
  fever: number; // 0..100
  sideRailsUntil: number;
  activeUnbox: PendingBox | null;
  activeModal: 'none' | 'showcase' | 'social';
  toasts: ToastMessage[];
  physicsTuning: PhysicsTuning;
  ddaActive: boolean;

  // Actions
  tickTokenRegen: () => void;
  consumeToken: () => boolean;
  refundToken: (amount?: number) => void;
  addPaintCoins: (amount: number) => void;
  recordDropAttempt: () => void;
  enqueueBox: (type: PendingBox['type'], preRolledToyId?: string, luckBoost?: number) => void;
  openNextPendingBox: () => void;
  openSpecificBox: (box: PendingBox) => void;
  closeUnbox: () => void;
  rollBlindBox: (options?: { forceRarity?: Rarity; luckBoost?: number; forceToyId?: string }) => {
    toyId: string;
    isNew: boolean;
    rarity: Rarity;
  };
  commitUnboxedToy: (toyId: string) => {
    isNew: boolean;
    overflowCoins: number;
    newLevel: number;
  };
  starUpToy: (toyId: string) => { success: boolean; unlockedPassive: boolean; newLevel: number };
  equipToy: (toyId: string) => void;
  buyXrayCard: () => boolean;
  consumeXrayCard: () => boolean;
  unlockTheme: (theme: ShowcaseThemeId) => boolean;
  selectTheme: (theme: ShowcaseThemeId) => void;
  activateSideRails: (durationSec?: number) => void;
  claimAdTokens: () => boolean;
  claimShareBonus: () => boolean;
  setComboAndFever: (combo: number, feverDelta: number) => void;
  recordMerge: () => void;
  setActiveModal: (modal: 'none' | 'showcase' | 'social') => void;
  toggleMute: () => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  setPhysicsTuning: (patch: Partial<PhysicsTuning>) => void;

  // Group Case & Borrow Luck
  resetGroupCase: () => void;
  openGroupCaseSlot: (slotIndex: number, openerName?: string, isFriend?: boolean) => string | null;
  simulateFriendCaseOpen: () => { slotIndex: number; toyId: string } | null;
  claimGroupCaseBonus: () => boolean;
  addBorrowLuckHelper: (helperName: string) => void;
  openGoldenBoxNow: () => void;

  // Helpers
  isPassiveUnlocked: (toyId: string) => boolean;
  getUniqueOwnedCount: () => number;
  resetSave: () => void;
}

const TOKEN_REGEN_MS = 120_000;
const TOKEN_CAP = 30;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function createInitialPersistedState(): PersistedState {
  return {
    tokens: 30,
    lastTokenRegenAt: Date.now(),
    dailyAdDate: todayKey(),
    dailyAdClaims: 0,
    shareBonusClaimedToday: false,
    paintCoins: 20,
    xrayCards: 1,
    inventory: {},
    equippedToyId: 'S01-01',
    totalPulls: 0,
    pitySSR: 0,
    pityUR: 0,
    pendingBoxes: [],
    goldenBox: null,
    groupCase: generateFreshGroupCase('我'),
    groupCaseFreeOpensLeft: 2,
    groupCaseBonusClaimed: false,
    showcaseTheme: 'cream',
    unlockedThemes: ['cream'],
    totalBoxesDropped: 0,
    totalMerges: 0,
    ftueCompleted: false,
    soundMuted: false,
    consecutiveDryDrops: 0,
  };
}

export const DEFAULT_PHYSICS_TUNING: PhysicsTuning = {
  pusherAmplitude: 1.45,
  pusherPeriod: 2.8,
  deckFriction: 0.22,
  shockwaveForce: 6.4,
  shockwaveRadius: 2.6,
};

function weightedPick<T>(items: Array<{ item: T; weight: number }>): T {
  const total = items.reduce((acc, x) => acc + Math.max(0.0001, x.weight), 0);
  let r = Math.random() * total;
  for (const entry of items) {
    r -= Math.max(0.0001, entry.weight);
    if (r <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...createInitialPersistedState(),

      combo: 0,
      fever: 0,
      sideRailsUntil: 0,
      activeUnbox: null,
      activeModal: 'none',
      toasts: [],
      physicsTuning: { ...DEFAULT_PHYSICS_TUNING },
      ddaActive: false,

      tickTokenRegen: () => {
        const state = get();
        const now = Date.now();
        // Daily reset check
        const tKey = todayKey();
        if (state.dailyAdDate !== tKey) {
          set({ dailyAdDate: tKey, dailyAdClaims: 0, shareBonusClaimedToday: false });
        }
        if (state.tokens >= TOKEN_CAP) {
          if (now - state.lastTokenRegenAt > TOKEN_REGEN_MS) {
            set({ lastTokenRegenAt: now });
          }
          return;
        }
        const elapsed = now - state.lastTokenRegenAt;
        if (elapsed >= TOKEN_REGEN_MS) {
          const gained = Math.floor(elapsed / TOKEN_REGEN_MS);
          const nextTokens = Math.min(TOKEN_CAP, state.tokens + gained);
          set({
            tokens: nextTokens,
            lastTokenRegenAt:
              nextTokens >= TOKEN_CAP ? now : state.lastTokenRegenAt + gained * TOKEN_REGEN_MS,
          });
        }
      },

      consumeToken: () => {
        const state = get();
        if (state.tokens <= 0) return false;
        const wasAtCap = state.tokens >= TOKEN_CAP;
        set({
          tokens: state.tokens - 1,
          lastTokenRegenAt: wasAtCap ? Date.now() : state.lastTokenRegenAt,
        });
        return true;
      },

      refundToken: (amount = 1) => {
        set((s) => ({ tokens: s.tokens + amount }));
      },

      addPaintCoins: (amount) => {
        set((s) => ({ paintCoins: s.paintCoins + amount }));
      },

      recordDropAttempt: () => {
        set((s) => {
          const nextDry = s.consecutiveDryDrops + 1;
          return {
            consecutiveDryDrops: nextDry,
            ddaActive: nextDry >= 8,
          };
        });
      },

      enqueueBox: (type, preRolledToyId, luckBoost) => {
        const uid = `BOX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => {
          const nextPending =
            type === 'golden' && !s.goldenBox
              ? s.pendingBoxes
              : [...s.pendingBoxes, { uid, type, preRolledToyId, luckBoost }];

          const nextGolden =
            type === 'golden' && !s.goldenBox
              ? { id: uid, luckBoost: luckBoost ?? 0, helpers: [] }
              : s.goldenBox;

          return {
            pendingBoxes: nextPending,
            goldenBox: nextGolden,
            totalBoxesDropped: s.totalBoxesDropped + 1,
            consecutiveDryDrops: 0,
            ddaActive: false,
            ftueCompleted: s.totalBoxesDropped + 1 >= 2 ? true : s.ftueCompleted,
          };
        });
      },

      openNextPendingBox: () => {
        const s = get();
        if (s.activeUnbox || s.pendingBoxes.length === 0) return;
        const [first, ...rest] = s.pendingBoxes;
        set({ activeUnbox: first, pendingBoxes: rest });
      },

      openSpecificBox: (box) => {
        set({ activeUnbox: box });
      },

      closeUnbox: () => {
        set({ activeUnbox: null });
      },

      rollBlindBox: (options) => {
        const s = get();
        const nextPullNum = s.totalPulls + 1;
        const nextPitySSR = s.pitySSR + 1;
        const nextPityUR = s.pityUR + 1;

        let chosenToyId = options?.forceToyId;

        if (!chosenToyId) {
          // FTUE Scripted First 5 Pulls (when not forced)
          if (!options?.forceRarity && nextPullNum === 1) {
            chosenToyId = 'S01-01';
          } else if (!options?.forceRarity && nextPullNum === 2) {
            chosenToyId = 'S01-10';
          } else if (!options?.forceRarity && nextPullNum === 5) {
            const unownedSrSsr = SERIES_01_TOYS.filter(
              (t) => (t.rarity === 'SR' || t.rarity === 'SSR') && !s.inventory[t.id],
            );
            const fallback = SERIES_01_TOYS.filter((t) => t.rarity === 'SR' || t.rarity === 'SSR');
            const pool = unownedSrSsr.length > 0 ? unownedSrSsr : fallback;
            chosenToyId = pool[Math.floor(Math.random() * pool.length)].id;
          } else {
            // Determine rarity tier using exact Soft & Hard Pity formulas
            let tier: Rarity;
            if (options?.forceRarity) {
              tier = options.forceRarity;
            } else {
              const luckBonus = (options?.luckBoost ?? 0) / 100; // e.g. +0.25 from Borrow Luck

              // UR Pity formula from spec:
              // n <= 40 ? 0.01 : n >= 60 ? 1.0 : Math.min(1.0, 0.01 + 0.05 * (n - 40))
              const baseUrProb =
                nextPityUR <= 40
                  ? 0.01
                  : nextPityUR >= 60
                    ? 1.0
                    : Math.min(1.0, 0.01 + 0.05 * (nextPityUR - 40));
              const urProb = Math.min(1.0, baseUrProb + luckBonus * 0.15);

              // SSR Soft Pity starts at pull 20 (+8% per pull), Hard Pity at 30
              const baseSsrProb =
                nextPitySSR >= 30
                  ? 1.0
                  : nextPitySSR >= 20
                    ? Math.min(1.0, 0.04 + 0.08 * (nextPitySSR - 19))
                    : 0.04;
              const ssrProb = Math.min(1.0, baseSsrProb + luckBonus * 0.35);

              const roll = Math.random();
              if (roll < urProb) {
                tier = 'UR';
              } else if (roll < urProb + ssrProb) {
                tier = 'SSR';
              } else {
                // Remaining split between SR (21%) and R (74%)
                const srShare = 21 / (21 + 74);
                tier = Math.random() < srShare + luckBonus * 0.12 ? 'SR' : 'R';
              }
            }

            // Pick figure within chosen tier, applying 1.6x unowned boost when unique regular < 8/12
            const uniqueRegularOwned = SERIES_01_TOYS.filter(
              (t) => !t.isHidden && Boolean(s.inventory[t.id]),
            ).length;
            const applyUnownedBoost = uniqueRegularOwned < 8;

            const candidates = SERIES_01_TOYS.filter((t) => t.rarity === tier);
            chosenToyId = weightedPick(
              candidates.map((t) => ({
                item: t.id,
                weight: t.baseWeight * (applyUnownedBoost && !s.inventory[t.id] ? 1.6 : 1.0),
              })),
            );
          }
        }

        const toy = getToyById(chosenToyId);
        const isNew = !s.inventory[chosenToyId];

        return { toyId: toy.id, isNew, rarity: toy.rarity };
      },

      commitUnboxedToy: (toyId) => {
        const s = get();
        const toy = getToyById(toyId);
        const existing = s.inventory[toyId];
        const isNew = !existing;

        let overflowCoins = 0;
        let nextEntry: InventoryEntry;

        if (!existing) {
          nextEntry = {
            toyId,
            count: 1,
            spares: 0,
            level: 1,
            firstObtainedAt: Date.now(),
          };
        } else if (existing.level >= MAX_STAR_LEVEL) {
          overflowCoins = OVERFLOW_PAINT_COINS;
          nextEntry = {
            ...existing,
            count: existing.count + 1,
          };
        } else {
          nextEntry = {
            ...existing,
            count: existing.count + 1,
            spares: existing.spares + 1,
          };
        }

        const resetSSR = toy.rarity === 'SSR' || toy.rarity === 'UR';
        const resetUR = toy.rarity === 'UR';

        set({
          inventory: {
            ...s.inventory,
            [toyId]: nextEntry,
          },
          totalPulls: s.totalPulls + 1,
          pitySSR: resetSSR ? 0 : s.pitySSR + 1,
          pityUR: resetUR ? 0 : s.pityUR + 1,
          paintCoins: s.paintCoins + overflowCoins,
        });

        return { isNew, overflowCoins, newLevel: nextEntry.level };
      },

      starUpToy: (toyId) => {
        const s = get();
        const entry = s.inventory[toyId];
        if (!entry || entry.level >= MAX_STAR_LEVEL) {
          return { success: false, unlockedPassive: false, newLevel: entry?.level ?? 1 };
        }
        const cost = STAR_UP_COSTS[entry.level] ?? 99;
        if (entry.spares < cost) {
          return { success: false, unlockedPassive: false, newLevel: entry.level };
        }
        const nextLevel = entry.level + 1;
        set({
          inventory: {
            ...s.inventory,
            [toyId]: {
              ...entry,
              spares: entry.spares - cost,
              level: nextLevel,
            },
          },
        });
        return {
          success: true,
          unlockedPassive: nextLevel === 3,
          newLevel: nextLevel,
        };
      },

      equipToy: (toyId) => {
        set({ equippedToyId: toyId });
      },

      buyXrayCard: () => {
        const s = get();
        if (s.paintCoins < XRAY_CARD_COST) return false;
        set({
          paintCoins: s.paintCoins - XRAY_CARD_COST,
          xrayCards: s.xrayCards + 1,
        });
        return true;
      },

      consumeXrayCard: () => {
        const s = get();
        if (s.xrayCards <= 0) return false;
        set({ xrayCards: s.xrayCards - 1 });
        return true;
      },

      unlockTheme: (theme) => {
        const s = get();
        if (s.unlockedThemes.includes(theme)) {
          set({ showcaseTheme: theme });
          return true;
        }
        const cost = SHOWCASE_THEMES[theme].cost;
        if (s.paintCoins < cost) return false;
        set({
          paintCoins: s.paintCoins - cost,
          unlockedThemes: [...s.unlockedThemes, theme],
          showcaseTheme: theme,
        });
        return true;
      },

      selectTheme: (theme) => {
        const s = get();
        if (s.unlockedThemes.includes(theme)) {
          set({ showcaseTheme: theme });
        }
      },

      activateSideRails: (durationSec = 30) => {
        set({ sideRailsUntil: Date.now() + durationSec * 1000 });
      },

      claimAdTokens: () => {
        const s = get();
        const tKey = todayKey();
        const used = s.dailyAdDate === tKey ? s.dailyAdClaims : 0;
        if (used >= 5) return false;
        set({
          dailyAdDate: tKey,
          dailyAdClaims: used + 1,
          tokens: s.tokens + 15,
        });
        return true;
      },

      claimShareBonus: () => {
        const s = get();
        const tKey = todayKey();
        if (s.dailyAdDate === tKey && s.shareBonusClaimedToday) return false;
        set({
          dailyAdDate: tKey,
          shareBonusClaimedToday: true,
          tokens: s.tokens + 10,
        });
        return true;
      },

      setComboAndFever: (combo, feverDelta) => {
        set((s) => ({
          combo,
          fever: Math.min(100, Math.max(0, s.fever + feverDelta)),
        }));
      },

      recordMerge: () => {
        set((s) => ({
          totalMerges: s.totalMerges + 1,
          combo: s.combo + 1,
          fever: Math.min(100, s.fever + 24),
        }));
      },

      setActiveModal: (modal) => set({ activeModal: modal }),

      toggleMute: () => set((s) => ({ soundMuted: !s.soundMuted })),

      pushToast: (text, tone = 'info') => {
        const id = `T-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        set((s) => ({
          toasts: [...s.toasts.slice(-3), { id, text, tone }],
        }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 3200);
      },

      dismissToast: (id) => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },

      setPhysicsTuning: (patch) => {
        set((s) => ({ physicsTuning: { ...s.physicsTuning, ...patch } }));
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
        const friendNames = ['桃桃酱', '星糖阿宇', '栗子布丁', '芝士脆脆', '苏打小兔', '极光喵', '奶茶不加冰', '云朵收集者'];
        const name = friendNames[Math.floor(Math.random() * friendNames.length)];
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
        get().enqueueBox('ssr_bonus', hiddenId, 100);
        return true;
      },

      addBorrowLuckHelper: (helperName) => {
        set((s) => {
          const current = s.goldenBox ?? {
            id: 'GOLD-' + Date.now().toString(36).toUpperCase(),
            luckBoost: 0,
            helpers: [],
          };
          return {
            goldenBox: {
              ...current,
              luckBoost: Math.min(100, current.luckBoost + 25),
              helpers: [...current.helpers, helperName],
            },
          };
        });
      },

      openGoldenBoxNow: () => {
        const s = get();
        if (!s.goldenBox) return;
        const gb = s.goldenBox;
        set({
          goldenBox: null,
          activeUnbox: {
            uid: gb.id,
            type: 'golden',
            luckBoost: gb.luckBoost,
          },
        });
      },

      isPassiveUnlocked: (toyId) => {
        const entry = get().inventory[toyId];
        return Boolean(entry && entry.level >= 3);
      },

      getUniqueOwnedCount: () => Object.keys(get().inventory).length,

      resetSave: () => {
        set({
          ...createInitialPersistedState(),
          combo: 0,
          fever: 0,
          sideRailsUntil: 0,
          activeUnbox: null,
          activeModal: 'none',
          ddaActive: false,
        });
      },
    }),
    {
      name: 'popdrop_save_v1',
      partialize: (state): PersistedState => ({
        tokens: state.tokens,
        lastTokenRegenAt: state.lastTokenRegenAt,
        dailyAdDate: state.dailyAdDate,
        dailyAdClaims: state.dailyAdClaims,
        shareBonusClaimedToday: state.shareBonusClaimedToday,
        paintCoins: state.paintCoins,
        xrayCards: state.xrayCards,
        inventory: state.inventory,
        equippedToyId: state.equippedToyId,
        totalPulls: state.totalPulls,
        pitySSR: state.pitySSR,
        pityUR: state.pityUR,
        pendingBoxes: state.pendingBoxes,
        goldenBox: state.goldenBox,
        groupCase: state.groupCase,
        groupCaseFreeOpensLeft: state.groupCaseFreeOpensLeft,
        groupCaseBonusClaimed: state.groupCaseBonusClaimed,
        showcaseTheme: state.showcaseTheme,
        unlockedThemes: state.unlockedThemes,
        totalBoxesDropped: state.totalBoxesDropped,
        totalMerges: state.totalMerges,
        ftueCompleted: state.ftueCompleted,
        soundMuted: state.soundMuted,
        consecutiveDryDrops: state.consecutiveDryDrops,
      }),
    },
  ),
);
