// src/data/ftueScript.ts
// 《POP DROP! 潮玩推推盒》V2.0 前 10 分钟 FTUE 剧本状态机配置

import type { SweepBadgeId } from './balance';

export type FtueStepId =
  | 'FTUE_00_AIM_FIRST_DROP'
  | 'FTUE_01_SECOND_MERGE_FOR_BOX'
  | 'FTUE_02_TAP_FIRST_UNBOX'
  | 'FTUE_03_FIRST_UPGRADE'
  | 'FTUE_04_FIRST_GRAFFITI'
  | 'FTUE_05_FIRST_SHIELD'
  | 'FTUE_06_FIRST_SWEEP'
  | 'FTUE_07_FIRST_FEVER_AND_SR'
  | 'FTUE_08_SHIELD_DEFENSE_DEMO'
  | 'FTUE_COMPLETE';

export interface FtueBubbleRule {
  step: FtueStepId;
  blocking: boolean;
  targetUiKey?: 'aimRail' | 'unboxTray' | 'buildBtn' | 'buildPusherLv1' | 'showcaseBtn' | 'multiplierBtn';
  bubbleText: string;
  autoDismissMs?: number;
}

/** HUD 渐进式解锁阈值（避免开局信息过载） */
export const FTUE_HUD_UNLOCKS = {
  unboxTrayAtDrop: 2,
  showcaseBtnAfterUnbox: 1,
  buildBtnAtCoins: 250,
  shieldAndFeverAtDrop: 10,
  multiplierBtnAtDrop: 16,
} as const;

/** 开局 M01 预置台面坐标：
 * 100% 静态平衡（推板前缘行程上限 z = -0.40；全部预置物件位于 z >= +0.18，且重型盲盒稳坐崖内 z = 3.15）。
 * 挂机 0 投时纹丝不动；玩家一旦从投放区投出首球即推撞合成并引爆前推！
 */
export const FTUE_INITIAL_BOARD = {
  heavyBox: { x: 0.0, y: 0.6, z: 3.12 },
  chips: [
    // Pink Lv.1 sitting just in front of the pusher's max extension (-0.40) so Drop #1 pushes straight into it!
    { colorIndex: 0, tier: 1 as const, x: 0.0, z: 0.22 },
    // Mint Lv.1 slightly left so Drop #2 merges cleanly!
    { colorIndex: 1, tier: 1 as const, x: -0.78, z: 0.32 },
    // Stable front-half chip bed (all safely inside cliff edge z = 3.90)
    { colorIndex: 2, tier: 1 as const, x: 0.88, z: 0.42 },
    { colorIndex: 3, tier: 1 as const, x: -1.55, z: 0.85 },
    { colorIndex: 0, tier: 1 as const, x: 1.55, z: 0.92 },
    { colorIndex: 1, tier: 1 as const, x: -0.35, z: 1.18 },
    { colorIndex: 2, tier: 1 as const, x: 0.48, z: 1.24 },
    { colorIndex: 3, tier: 1 as const, x: -1.18, z: 1.75 },
    { colorIndex: 0, tier: 1 as const, x: 0.05, z: 1.92 },
    { colorIndex: 1, tier: 1 as const, x: 1.25, z: 1.88 },
    { colorIndex: 2, tier: 1 as const, x: -1.65, z: 2.55 },
    { colorIndex: 3, tier: 1 as const, x: -0.82, z: 2.75 },
    { colorIndex: 0, tier: 1 as const, x: 0.92, z: 2.78 },
    { colorIndex: 1, tier: 1 as const, x: 1.72, z: 2.58 },
  ],
  goldBricks: [{ x: 1.18, z: 2.18 }],
} as const;

/** 前 15 投发牌队列与事件精准排程 */
export const FTUE_DROP_OVERRIDES = {
  scriptedQueue: {
    1: { colorIndex: 0, tier: 1 as const },
    2: { colorIndex: 1, tier: 1 as const },
    3: { colorIndex: 0, tier: 2 as const },
  } as Record<number, { colorIndex: number; tier: 1 | 2 }>,

  guaranteeFirstBoxByDrop: 3,

  scriptedSpawns: {
    7: { type: 'eventBlock' as const, forcedEvent: 'graffiti' as const, spawnZ: 1.45 },
    10: { type: 'shieldToken' as const, spawnZ: 1.55 },
    11: { type: 'eventBlock' as const, forcedEvent: 'sweep' as const, spawnZ: 1.4 },
  },

  scriptedUnboxIds: {
    1: 'S01-01', // 奶糖宇航员 (R)
    2: 'S01-10', // 冰透蜜桃灵 (SR 半透果冻)
  } as Record<number, string>,

  firstGraffitiOverride: {
    shopkeeperId: 'ai_abu',
    forceShielded: false,
  },

  firstSweepOverride: {
    shopkeeperId: 'ai_pudding',
    scriptedTapSequence: [
      'sticker',
      'hiddenCrown',
      'holoCard',
      'sticker',
      'hiddenCrown',
      'hiddenCrown',
    ] as readonly SweepBadgeId[],
  },

  demoIncomingPrankAtDrop: 19,
} as const;

export const FTUE_BUBBLES: Record<Exclude<FtueStepId, 'FTUE_COMPLETE'>, FtueBubbleRule> = {
  FTUE_00_AIM_FIRST_DROP: {
    step: 'FTUE_00_AIM_FIRST_DROP',
    blocking: false,
    targetUiKey: 'aimRail',
    bubbleText: '左右滑动瞄准同色潮玩块，撞一起就能合成冲击波！',
  },
  FTUE_01_SECOND_MERGE_FOR_BOX: {
    step: 'FTUE_01_SECOND_MERGE_FOR_BOX',
    blocking: false,
    bubbleText: '砰！盲盒被震到悬崖边了，再来一次合成推下去！',
    autoDismissMs: 2800,
  },
  FTUE_02_TAP_FIRST_UNBOX: {
    step: 'FTUE_02_TAP_FIRST_UNBOX',
    blocking: true,
    targetUiKey: 'unboxTray',
    bubbleText: '首个重型盲盒到手！点开摇一摇拆袋✨',
  },
  FTUE_03_FIRST_UPGRADE: {
    step: 'FTUE_03_FIRST_UPGRADE',
    blocking: true,
    targetUiKey: 'buildBtn',
    bubbleText: '建设金够啦！给你的推板升级发光灯带⚡',
  },
  FTUE_04_FIRST_GRAFFITI: {
    step: 'FTUE_04_FIRST_GRAFFITI',
    blocking: false,
    bubbleText: '串门时间！选一个部件糊上搞怪涂鸦，拿大额建设金🎨',
    autoDismissMs: 3200,
  },
  FTUE_05_FIRST_SHIELD: {
    step: 'FTUE_05_FIRST_SHIELD',
    blocking: false,
    bubbleText: '获得防尘亚克力罩！有人来涂鸦恶作剧直接弹飞他🛡️',
    autoDismissMs: 2800,
  },
  FTUE_06_FIRST_SWEEP: {
    step: 'FTUE_06_FIRST_SWEEP',
    blocking: false,
    bubbleText: '溜进补货仓啦！戳开快递箱，凑齐 3 个同款带走大奖📦',
    autoDismissMs: 3200,
  },
  FTUE_07_FIRST_FEVER_AND_SR: {
    step: 'FTUE_07_FIRST_FEVER_AND_SR',
    blocking: false,
    targetUiKey: 'showcaseBtn',
    bubbleText: '抽中稀有半透果冻款！快去 3D 娃柜 360° 赏娃💎',
    autoDismissMs: 3600,
  },
  FTUE_08_SHIELD_DEFENSE_DEMO: {
    step: 'FTUE_08_SHIELD_DEFENSE_DEMO',
    blocking: false,
    targetUiKey: 'multiplierBtn',
    bubbleText: '防尘罩弹飞了阿布的涂鸦！试试切换 2x 倍率，扫货收益翻倍！',
    autoDismissMs: 3600,
  },
};
