export type Rarity = 'R' | 'SR' | 'SSR' | 'UR';

export type MaterialTier =
  | 'Tier1_PVC'
  | 'Tier2_Jelly'
  | 'Tier2_Pearl'
  | 'Tier3_Chrome'
  | 'Tier4_Glitter';

export type PassiveKey =
  | 'balanced'
  | 'landing_nudge'
  | 'low_friction'
  | 'high_bounce'
  | 'low_com'
  | 'wide_body'
  | 'side_flick'
  | 'wide_shockwave'
  | 'double_bounce'
  | 'merge_boost'
  | 'pusher_surge'
  | 'coin_magnet'
  | 'landing_shockwave'
  | 'ultimate_bulldozer';

export interface ToyAccessories {
  head: string;
  back: string;
  handR: string;
}

export interface ToyConfig {
  id: string;
  name: string;
  enName: string;
  rarity: Rarity;
  materialTier: MaterialTier;
  baseColor: string;
  accentColor: string;
  accessories: ToyAccessories;
  mass: number;
  restitution: number;
  passiveKey: PassiveKey;
  passiveTitle: string;
  passiveDesc: string;
  faceIndex: number; // 0..15 in 4x4 procedural kawaii face atlas
  baseWeight: number; // Pull weight within its rarity pool or global
  isHidden: boolean;
  glbUrl?: string; // Optional hot-swap URL for external Blender .glb export
}

export const SERIES_01_TOYS: ToyConfig[] = [
  {
    id: 'S01-01',
    name: '奶糖宇航员',
    enName: 'Milk Candy Astro',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#FFF5E4',
    accentColor: '#FFB4A2',
    accessories: { head: 'Bubble Helmet', back: 'Mini JetPack', handR: 'Lollipop' },
    mass: 1.0,
    restitution: 0.35,
    passiveKey: 'balanced',
    passiveTitle: '均衡基准款',
    passiveDesc: '全能稳定推台，落点精准不易偏移',
    faceIndex: 0,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-02',
    name: '草莓熊软糖',
    enName: 'Strawberry Gummy Bear',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#FFCAD4',
    accentColor: '#FF5D8F',
    accessories: { head: 'Bear Hood', back: 'Ribbon', handR: 'Strawberry Bag' },
    mass: 1.1,
    restitution: 0.45,
    passiveKey: 'landing_nudge',
    passiveTitle: '落地微弹',
    passiveDesc: '触地瞬间产生轻微震荡，微推周围盒子',
    faceIndex: 1,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-03',
    name: '抹茶布丁猫',
    enName: 'Matcha Pudding Cat',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#D8E2DC',
    accentColor: '#95D5B2',
    accessories: { head: 'Cat Headphones', back: 'Pudding Cap', handR: 'Spoon' },
    mass: 0.9,
    restitution: 0.4,
    passiveKey: 'low_friction',
    passiveTitle: '顺滑低阻',
    passiveDesc: '本体滑动摩擦降低 15%，推台切入更顺滑',
    faceIndex: 2,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-04',
    name: '蓝莓苏打兔',
    enName: 'Blueberry Soda Bunny',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#BDE0FE',
    accentColor: '#A2D2FF',
    accessories: { head: 'Floppy Bunny Ears', back: 'Bubble', handR: 'Soda Bottle' },
    mass: 0.95,
    restitution: 0.55,
    passiveKey: 'high_bounce',
    passiveTitle: '高弹连跳',
    passiveDesc: '高弹性连跳，擅长打散卡死堆叠',
    faceIndex: 3,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-05',
    name: '焦糖吐司狗',
    enName: 'Caramel Toast Pup',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#E6CCB2',
    accentColor: '#DDB892',
    accessories: { head: 'Toast Frame', back: 'Butter Pat', handR: 'Bone' },
    mass: 1.3,
    restitution: 0.25,
    passiveKey: 'low_com',
    passiveTitle: '低心稳重',
    passiveDesc: '超低重心不易翻倒滚偏，稳定顶推盲盒',
    faceIndex: 4,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-06',
    name: '芋泥云朵羊',
    enName: 'Taro Cloud Lamb',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#E0C3FC',
    accentColor: '#C8B6FF',
    accessories: { head: 'Ram Horns', back: 'Cloud Cape', handR: 'Mini Cloud' },
    mass: 1.05,
    restitution: 0.5,
    passiveKey: 'wide_body',
    passiveTitle: '蓬松排挤',
    passiveDesc: '碰撞体积横向 +10%，一次排挤更多盲盒',
    faceIndex: 5,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-07',
    name: '柠檬海盐鸭',
    enName: 'Lemon Sea-Salt Duck',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#FFF3B0',
    accentColor: '#72EFDD',
    accessories: { head: 'Sunglasses', back: 'Duck Floatie', handR: 'Popsicle' },
    mass: 1.0,
    restitution: 0.45,
    passiveKey: 'side_flick',
    passiveTitle: '侧滑拨动',
    passiveDesc: '碰撞产生小幅侧向拨力，松动角落盲盒',
    faceIndex: 6,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-08',
    name: '葡萄奶盖狐',
    enName: 'Grape Boba Fox',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#D8BBFF',
    accentColor: '#9D4EDD',
    accessories: { head: 'Fox Mask', back: 'Tail', handR: 'Boba Cup' },
    mass: 0.95,
    restitution: 0.35,
    passiveKey: 'wide_shockwave',
    passiveTitle: '聚能冲击',
    passiveDesc: '碰撞合成冲击波范围 +10%',
    faceIndex: 7,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-09',
    name: '芝士星星蛙',
    enName: 'Cheese Star Frog',
    rarity: 'R',
    materialTier: 'Tier1_PVC',
    baseColor: '#FDFFB6',
    accentColor: '#CAFFBF',
    accessories: { head: 'Mini Crown', back: 'Star Back', handR: 'Star Wand' },
    mass: 1.0,
    restitution: 0.6,
    passiveKey: 'double_bounce',
    passiveTitle: '二次弹跳',
    passiveDesc: '落地后自动触发二次小跳，产生双判推力',
    faceIndex: 8,
    baseWeight: 74 / 9,
    isHidden: false,
  },
  {
    id: 'S01-10',
    name: '冰透蜜桃灵',
    enName: 'Crystal Peach Sprite',
    rarity: 'SR',
    materialTier: 'Tier2_Jelly',
    baseColor: '#FFAFCC',
    accentColor: '#FF758F',
    accessories: { head: 'Peach Halo', back: 'Crystal Wings', handR: 'Glow Heart' },
    mass: 1.25,
    restitution: 0.4,
    passiveKey: 'merge_boost',
    passiveTitle: '合体爆发',
    passiveDesc: '碰撞合成冲击推力 +25%，轻松引发雪崩',
    faceIndex: 9,
    baseWeight: 7,
    isHidden: false,
  },
  {
    id: 'S01-11',
    name: '珠光极光鲸',
    enName: 'Aurora Pearl Whale',
    rarity: 'SR',
    materialTier: 'Tier2_Pearl',
    baseColor: '#A0C4FF',
    accentColor: '#BDB2FF',
    accessories: { head: 'Whale Hat', back: 'Saturn Ring', handR: 'Pearl Orb' },
    mass: 1.5,
    restitution: 0.3,
    passiveKey: 'pusher_surge',
    passiveTitle: '重装压迫',
    passiveDesc: '接触推板时获得额外 20% 向前推力',
    faceIndex: 10,
    baseWeight: 7,
    isHidden: false,
  },
  {
    id: 'S01-12',
    name: '糖霜霓虹兔',
    enName: 'Frosted Neon Bunny',
    rarity: 'SR',
    materialTier: 'Tier2_Jelly',
    baseColor: '#80FFDB',
    accentColor: '#F72585',
    accessories: { head: 'Cyber Bunny Ears', back: 'Neon Tube', handR: 'Glow Stick' },
    mass: 1.15,
    restitution: 0.5,
    passiveKey: 'coin_magnet',
    passiveTitle: '电磁微吸',
    passiveDesc: '推进或落槽时牵引周围能量币一起掉落',
    faceIndex: 11,
    baseWeight: 7,
    isHidden: false,
  },
  {
    id: 'S01-13',
    name: '液态银星使',
    enName: 'Liquid Chrome Angel',
    rarity: 'SSR',
    materialTier: 'Tier3_Chrome',
    baseColor: '#E2E8F0',
    accentColor: '#C084FC',
    accessories: { head: 'Floating Halo', back: 'Chrome Wings', handR: 'Silver Star' },
    mass: 1.8,
    restitution: 0.35,
    passiveKey: 'landing_shockwave',
    passiveTitle: '引力震荡',
    passiveDesc: '落地瞬间释放 1 次迷你冲击波震松全场',
    faceIndex: 12,
    baseWeight: 4,
    isHidden: true,
  },
  {
    id: 'S01-14',
    name: '星云晶钻王',
    enName: 'Nebula Diamond King',
    rarity: 'UR',
    materialTier: 'Tier4_Glitter',
    baseColor: '#60A5FA',
    accentColor: '#F472B6',
    accessories: { head: 'Galaxy Crown', back: 'Orbit Rings', handR: 'Diamond Scepter' },
    mass: 2.0,
    restitution: 0.4,
    passiveKey: 'ultimate_bulldozer',
    passiveTitle: '终极推土机',
    passiveDesc: '合成触发超级强震 + 双倍掉币收益',
    faceIndex: 13,
    baseWeight: 1,
    isHidden: true,
  },
];

export const TOY_BY_ID: Record<string, ToyConfig> = Object.fromEntries(
  SERIES_01_TOYS.map((t) => [t.id, t]),
);

export function getToyById(id: string): ToyConfig {
  return TOY_BY_ID[id] ?? SERIES_01_TOYS[0];
}

// Star-up duplicate requirements:
// Lv.1->2: 1, Lv.2->3 (unlocks passive): 2, Lv.3->4: 4, Lv.4->5: 6
export const STAR_UP_COSTS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 6,
};

export const MAX_STAR_LEVEL = 5;
export const OVERFLOW_PAINT_COINS = 10;
export const XRAY_CARD_COST = 15;

export interface ShakeClue {
  tier: 'heavy' | 'medium' | 'light';
  badge: string;
  detail: string;
  color: string;
}

export function getShakeClue(toy: ToyConfig): ShakeClue {
  if (toy.mass >= 1.5 || toy.rarity === 'SSR' || toy.rarity === 'UR') {
    return {
      tier: 'heavy',
      badge: '手感沉甸甸的！几乎晃不动！',
      detail: '盒身重心压手，发出低沉闷响，疑似高稀有限定材质',
      color: '#F59E0B',
    };
  }
  if (toy.mass >= 1.15 || toy.rarity === 'SR') {
    return {
      tier: 'medium',
      badge: '盒内空间很满，有配饰轻碰声！',
      detail: '摇晃阻力适中，能隐约听到透亮配饰轻叩内袋',
      color: '#EC4899',
    };
  }
  return {
    tier: 'light',
    badge: '清脆轻巧，晃动空间较大！',
    detail: '盒内有清脆的搪胶轻撞声，经典星糖常规款手感',
    color: '#6366F1',
  };
}

export function getMaterialLabel(tier: MaterialTier): string {
  switch (tier) {
    case 'Tier1_PVC':
      return '磨砂搪胶 PVC';
    case 'Tier2_Jelly':
      return '冰透双层果冻';
    case 'Tier2_Pearl':
      return '珠光极光釉面';
    case 'Tier3_Chrome':
      return '电镀液态液银';
    case 'Tier4_Glitter':
      return '星云晶钻流沙';
  }
}

export type ShowcaseThemeId = 'cream' | 'cyber' | 'starlight';

export interface ShowcaseTheme {
  id: ShowcaseThemeId;
  name: string;
  cost: number;
  bgTop: string;
  bgBottom: string;
  ledColor: string;
  accentLed: string;
  ambientIntensity: number;
  keyColor: string;
}

export const SHOWCASE_THEMES: Record<ShowcaseThemeId, ShowcaseTheme> = {
  cream: {
    id: 'cream',
    name: '奶油日光',
    cost: 0,
    bgTop: '#FAF4EE',
    bgBottom: '#EFE7F5',
    ledColor: '#FFF7E8',
    accentLed: '#FFB4A2',
    ambientIntensity: 0.95,
    keyColor: '#FFF5E8',
  },
  cyber: {
    id: 'cyber',
    name: '赛博粉霓虹',
    cost: 30,
    bgTop: '#241438',
    bgBottom: '#43154B',
    ledColor: '#FF5D8F',
    accentLed: '#72EFDD',
    ambientIntensity: 0.72,
    keyColor: '#FFD6EE',
  },
  starlight: {
    id: 'starlight',
    name: '星夜展柜',
    cost: 50,
    bgTop: '#0E1428',
    bgBottom: '#1F1B44',
    ledColor: '#93C5FD',
    accentLed: '#C084FC',
    ambientIntensity: 0.6,
    keyColor: '#E0F2FE',
  },
};
