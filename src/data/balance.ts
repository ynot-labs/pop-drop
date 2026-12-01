// src/data/balance.ts
// 《POP DROP! 潮玩推推盒》V2.0 全局数值平衡总表（单一数据源）

export type MachineId = 'M01' | 'M02' | 'M03' | 'M04';
export type PartKey = 'pusherBar' | 'sideRails' | 'dropRail' | 'backWall' | 'topSign';

export const MACHINE_ORDER: MachineId[] = ['M01', 'M02', 'M03', 'M04'];
export const PART_ORDER: PartKey[] = ['pusherBar', 'sideRails', 'dropRail', 'backWall', 'topSign'];

export interface PartDisplayMeta {
  key: PartKey;
  name: string;
  tierNames: [string, string, string, string];
  icon: string;
}

export const PART_META: Record<PartKey, PartDisplayMeta> = {
  pusherBar: {
    key: 'pusherBar',
    name: '推板机关',
    tierNames: ['基础哑光推板', '霓虹灯带推板', '流光波纹金属推板', '星糖全息脉冲推板'],
    icon: '⚡',
  },
  sideRails: {
    key: 'sideRails',
    name: '侧边护栏与立柱',
    tierNames: ['透明素面护栏', '马卡龙罗马柱', '霓虹能量灯柱', '星环悬浮护栏'],
    icon: '🏛️',
  },
  dropRail: {
    key: 'dropRail',
    name: '顶部投掷滑轨',
    tierNames: ['手动滑轨', '潮玩抓手滑车', '星能定位滑车', '全息激光发射舱'],
    icon: '🎯',
  },
  backWall: {
    key: 'backWall',
    name: '背景展墙',
    tierNames: ['纯色奶油展板', '潮玩贴纸艺术墙', '柔光灯箱背板', '发光迷你展柜背墙'],
    icon: '🖼️',
  },
  topSign: {
    key: 'topSign',
    name: '顶灯与主招牌',
    tierNames: ['基础灯箱牌', '3D 立体霓虹字', '双层糖果冠灯', '旋转全息跑马灯'],
    icon: '✨',
  },
};

export interface ChipColorStyle {
  index: number;
  id: string;
  name: string;
  baseHex: string;
  accentHex: string;
  symbol: string;
  iconUrl: string;
}

export const CHIP_COLORS: ChipColorStyle[] = [
  { index: 0, id: 'strawberry', name: '草莓粉块', baseHex: '#FF9EBB', accentHex: '#FF5D8F', symbol: '🍓', iconUrl: './assets/chip_strawberry.jpg' },
  { index: 1, id: 'matcha', name: '抹茶薄荷', baseHex: '#95EED8', accentHex: '#2EC4B6', symbol: '🍀', iconUrl: './assets/chip_matcha.jpg' },
  { index: 2, id: 'blueberry', name: '蓝莓苏打', baseHex: '#93C5FD', accentHex: '#6366F1', symbol: '🫐', iconUrl: './assets/chip_blueberry.jpg' },
  { index: 3, id: 'lemon', name: '芝士柠檬', baseHex: '#FDE68A', accentHex: '#F59E0B', symbol: '⭐', iconUrl: './assets/chip_lemon.jpg' },
];

export interface MachinePhysicsConfig {
  gravityY: number;
  deckTiltDeg: number;
  deckFriction: number;
  pusherAmplitude: number;
  pusherPeriodSec: number;
  shockwaveLiftMult: number;
  linearDamping: number;
  /** M02 双层瀑布专属 */
  cascade?: {
    upperTiltDeg: number;
    upperAmplitude: number;
    upperPeriodSec: number;
    stepDropHeight: number;
  };
  /** M03 弹珠钉板专属 */
  plinko?: {
    boardTiltDeg: number;
    pegCount: number;
    pegRestitution: number;
    coinPerPegHitBase: number;
  };
}

export interface MachineThemePalette {
  deckColor: string;
  inlayColor: string;
  accentColor: string;
  ledColor: string;
  backdropTop: string;
  backdropBottom: string;
}

export interface MachineConfig {
  id: MachineId;
  name: string;
  subtitle: string;
  eraScale: number;
  /** 每个部件 Lv.1 / Lv.2 / Lv.3 的升级建设金费用 */
  partCosts: Record<PartKey, [number, number, number]>;
  /** 涂鸦擦除费比例（占当前等级费用的 15%） */
  graffitiCleanupRatio: number;
  /** 5 部件全满级后的里程碑奖励 */
  completionReward: {
    tokens: number;
    bonusBoxes: number;
    guaranteedMinRarity?: 'R' | 'SR';
  };
  palette: MachineThemePalette;
  physics: MachinePhysicsConfig;
}

export const MACHINES_CONFIG: Record<MachineId, MachineConfig> = {
  M01: {
    id: 'M01',
    name: '星糖经典推台',
    subtitle: '标准微倾平推 · 轻松入门',
    eraScale: 1.0,
    partCosts: {
      pusherBar: [250, 600, 1150],
      sideRails: [300, 650, 1200],
      dropRail: [350, 750, 1300],
      backWall: [400, 850, 1400],
      topSign: [450, 950, 1500],
    },
    graffitiCleanupRatio: 0.15,
    completionReward: { tokens: 25, bonusBoxes: 1, guaranteedMinRarity: 'R' },
    palette: {
      deckColor: '#F5E3F0',
      inlayColor: '#EBD3EC',
      accentColor: '#FF8FAB',
      ledColor: '#FF5D8F',
      backdropTop: '#FAF4EE',
      backdropBottom: '#EFE7F5',
    },
    physics: {
      gravityY: -9.81,
      deckTiltDeg: 0,
      deckFriction: 0.45,
      pusherAmplitude: 1.25,
      pusherPeriodSec: 2.8,
      shockwaveLiftMult: 1.0,
      linearDamping: 0.35,
    },
  },
  M02: {
    id: 'M02',
    name: '甜品双层瀑布台',
    subtitle: '双阶错相推板 · 连锁溅射合成',
    eraScale: 1.5,
    partCosts: {
      pusherBar: [700, 1500, 2600],
      sideRails: [750, 1650, 2800],
      dropRail: [850, 1800, 3050],
      backWall: [950, 2000, 3350],
      topSign: [1050, 2200, 3750],
    },
    graffitiCleanupRatio: 0.15,
    completionReward: { tokens: 30, bonusBoxes: 1, guaranteedMinRarity: 'R' },
    palette: {
      deckColor: '#FDE8D7',
      inlayColor: '#F9D6C4',
      accentColor: '#FB923C',
      ledColor: '#F472B6',
      backdropTop: '#FFF7ED',
      backdropBottom: '#FCE7F3',
    },
    physics: {
      gravityY: -10.2,
      deckTiltDeg: 0,
      deckFriction: 0.45,
      pusherAmplitude: 1.2,
      pusherPeriodSec: 3.0,
      shockwaveLiftMult: 1.05,
      linearDamping: 0.35,
      cascade: {
        upperTiltDeg: 0,
        upperAmplitude: 0.95,
        upperPeriodSec: 2.4,
        stepDropHeight: 1.15,
      },
    },
  },
  M03: {
    id: 'M03',
    name: '霓虹弹珠钉板台',
    subtitle: '高弹撞柱落区 · 撞柱即爆金',
    eraScale: 2.25,
    partCosts: {
      pusherBar: [1400, 3000, 5100],
      sideRails: [1550, 3300, 5550],
      dropRail: [1700, 3600, 6100],
      backWall: [1900, 4000, 6700],
      topSign: [2100, 4400, 7300],
    },
    graffitiCleanupRatio: 0.15,
    completionReward: { tokens: 35, bonusBoxes: 1, guaranteedMinRarity: 'SR' },
    palette: {
      deckColor: '#2D1B4E',
      inlayColor: '#3B2366',
      accentColor: '#72EFDD',
      ledColor: '#F72585',
      backdropTop: '#1E1136',
      backdropBottom: '#32174D',
    },
    physics: {
      gravityY: -9.81,
      deckTiltDeg: 0,
      deckFriction: 0.45,
      pusherAmplitude: 1.25,
      pusherPeriodSec: 2.8,
      shockwaveLiftMult: 1.0,
      linearDamping: 0.35,
      plinko: {
        boardTiltDeg: 22,
        pegCount: 7,
        pegRestitution: 0.75,
        coinPerPegHitBase: 15,
      },
    },
  },
  M04: {
    id: 'M04',
    name: '月球低重力太空台',
    subtitle: '低重慢动作翻滚 · 冲击波浮空',
    eraScale: 3.4,
    partCosts: {
      pusherBar: [2800, 5800, 9900],
      sideRails: [3000, 6300, 10700],
      dropRail: [3300, 7000, 11900],
      backWall: [3700, 7800, 13200],
      topSign: [4100, 8600, 14600],
    },
    graffitiCleanupRatio: 0.15,
    completionReward: { tokens: 45, bonusBoxes: 1, guaranteedMinRarity: 'SR' },
    palette: {
      deckColor: '#1E294B',
      inlayColor: '#283663',
      accentColor: '#93C5FD',
      ledColor: '#C084FC',
      backdropTop: '#0F172A',
      backdropBottom: '#1E1B4B',
    },
    physics: {
      gravityY: -6.4,
      deckTiltDeg: 0,
      deckFriction: 0.45,
      pusherAmplitude: 1.25,
      pusherPeriodSec: 3.1,
      shockwaveLiftMult: 1.4,
      linearDamping: 0.42,
    },
  },
};

export const CHIP_TIERS = {
  1: { radius: 0.36, mass: 1.0, coinBase: 40, feverPts: 6, shockRadius: 0, shockImpulse: 0 },
  2: { radius: 0.43, mass: 1.3, coinBase: 100, feverPts: 12, shockRadius: 2.2, shockImpulse: 4.5 },
  3: { radius: 0.5, mass: 1.7, coinBase: 240, feverPts: 22, shockRadius: 2.7, shockImpulse: 6.5 },
  4: { radius: 0.58, mass: 2.2, coinBase: 580, feverPts: 35, shockRadius: 3.3, shockImpulse: 9.0 },
} as const;

export type ChipTier = keyof typeof CHIP_TIERS;

export const DECK_BALANCE = {
  /** 队列发牌概率：Lv.1 88%, Lv.2 12% */
  queueLv2Chance: 0.12,
  chipFriction: 0.42,
  chipRestitution: 0.16,
  chipLinearDamping: 0.35,
  chipAngularDamping: 0.45,

  heavyBox: {
    maxOnDeck: 2,
    mass: 2.8,
    friction: 0.48,
    scaleMultiplier: 1.35,
    secondBoxSpawnEveryDrops: 10,
    ddaTriggerDrops: 12,
    ddaFrictionMultiplier: 0.88,
    ddaPusherBoost: 1.1,
  },

  specialBlocks: {
    eventBlockEveryDrops: 9,
    eventMaxOnDeck: 1,
    shieldEveryDrops: 7,
    shieldMaxInventory: 3,
    shieldOverflowCoinBase: 120,
    goldBrickEveryDrops: 6,
    goldBrickMaxOnDeck: 2,
    goldBrickCoinBase: 180,
    goldBrickFeverPts: 10,
  },

  fever: {
    thresholdPts: 100,
    durationSec: 10,
    pusherSpeedMult: 1.3,
    coinMultiplier: 2,
  },
} as const;

export const SOCIAL_EVENTS_BALANCE = {
  /** 推落串门事件块后的分发权重 */
  graffitiChance: 0.6,
  sweepChance: 0.4,

  graffiti: {
    aiShieldRate: 0.35,
    unshieldedCoinBase: 900,
    shieldedCoinBase: 400,
  },

  warehouseSweep: {
    parcelCount: 12,
    tiers: [
      { id: 'sticker', label: '潮玩贴纸', emoji: '🏷️', weight: 0.5, coinBase: 600, bonusTokens: 0 },
      { id: 'holoCard', label: '镭射闪卡', emoji: '🃏', weight: 0.32, coinBase: 1400, bonusTokens: 0 },
      { id: 'hiddenCrown', label: '隐藏皇冠', emoji: '👑', weight: 0.18, coinBase: 2800, bonusTokens: 5 },
    ],
  },
} as const;

export type SweepBadgeId = (typeof SOCIAL_EVENTS_BALANCE.warehouseSweep.tiers)[number]['id'];

export const GACHA_PITY_BALANCE = {
  baseWeights: { R: 0.74, SR: 0.21, SSR: 0.04, UR: 0.01 },
  unownedWeightBoost: 1.6,
  unownedBoostThresholdCount: 8,
  ssrSoftPityStart: 20,
  ssrSoftPityStep: 0.08,
  ssrHardPity: 30,
  urSoftPityStart: 40,
  urSoftPityStep: 0.05,
  urHardPity: 60,
} as const;

export const ECONOMY_AND_COLLECTION = {
  tokens: {
    initial: 30,
    regenIntervalSec: 120,
    regenCap: 30,
    multiplierUnlockThreshold: { 1: 0, 2: 10, 3: 25 } as Record<1 | 2 | 3, number>,
    adRefillAmount: 15,
    adRefillDailyLimit: 5,
    socialBonusAmount: 10,
    socialBonusDailyLimit: 3,
  },
  albumMilestones: {
    owned5: { id: 'owned5', label: '集满 5 款星糖公仔', tokens: 15 },
    allR9: { id: 'allR9', label: '集齐全部 9 款常规款 (R)', tokens: 40, unlockTheme: 'cyber' as const },
    allSR3: { id: 'allSR3', label: '集齐全部 3 款稀有款 (SR)', tokens: 60, unlockTheme: 'starlight' as const },
    fullSeries14: { id: 'fullSeries14', label: '集齐 Series 01 全图鉴 (14/14)', tokens: 150, unlockSkin: 'astro_holo_machine' },
  },
  /** 重复公仔纯外观改娃升阶消耗（零数值） */
  cosmeticVariantCosts: {
    toPearl: 2,
    toChrome: 4,
    toSerializedHolo: 6,
  },
} as const;

export function getPartCleanupCost(machineId: MachineId, part: PartKey, currentLevel: number): number {
  const cfg = MACHINES_CONFIG[machineId];
  const levelIdx = Math.max(0, Math.min(2, currentLevel - 1));
  const baseCost = cfg.partCosts[part][levelIdx];
  return Math.max(30, Math.round(baseCost * cfg.graffitiCleanupRatio));
}
