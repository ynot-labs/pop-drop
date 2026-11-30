// src/data/series01.ts
// V2.0 Zero-Stat Pure Aesthetic Series 01 "星糖漫游 (Astro Candy)" Collection

export type Rarity = 'R' | 'SR' | 'SSR' | 'UR';

export type MaterialTier =
  | 'Tier1_PVC'
  | 'Tier2_Jelly'
  | 'Tier2_Pearl'
  | 'Tier3_Chrome'
  | 'Tier4_Glitter';

/** Purely cosmetic shake-unbox weight tier (never used in pusher physics!) */
export type ShakeWeightClass = 'light' | 'solid' | 'medium' | 'heavy' | 'ultra';

/** Purely cosmetic Showcase custom-paint progression ("潮玩改娃升级", zero stats) */
export type CosmeticVariant = 'standard' | 'pearl' | 'chrome' | 'holo';

export const COSMETIC_VARIANT_ORDER: CosmeticVariant[] = ['standard', 'pearl', 'chrome', 'holo'];

export const COSMETIC_VARIANT_META: Record<
  CosmeticVariant,
  { name: string; badge: string; upgradeCostFromPrev: number; gradient: string }
> = {
  standard: {
    name: '原厂标准款',
    badge: '标准',
    upgradeCostFromPrev: 0,
    gradient: 'from-slate-100 to-slate-200',
  },
  pearl: {
    name: '珠光闪耀改娃',
    badge: '珠光',
    upgradeCostFromPrev: 2,
    gradient: 'from-pink-200 via-purple-200 to-sky-200',
  },
  chrome: {
    name: '液态电镀改娃',
    badge: '电镀',
    upgradeCostFromPrev: 4,
    gradient: 'from-slate-200 via-violet-300 to-cyan-200',
  },
  holo: {
    name: '限量编号全息异色',
    badge: '全息限量',
    upgradeCostFromPrev: 6,
    gradient: 'from-blue-400 via-pink-400 to-amber-300',
  },
};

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
  /** Used ONLY for 3-second tactile shake-to-unbox sound & jiggle cues */
  shakeWeightClass: ShakeWeightClass;
  /** Display weight in grams strictly for the tactile unbox inspection feel */
  displayGrams: number;
  faceIndex: number; // 0..15 in 4x4 procedural kawaii face atlas
  baseWeight: number;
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
    shakeWeightClass: 'light',
    displayGrams: 72,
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
    shakeWeightClass: 'light',
    displayGrams: 76,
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
    shakeWeightClass: 'light',
    displayGrams: 68,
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
    shakeWeightClass: 'light',
    displayGrams: 71,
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
    shakeWeightClass: 'solid',
    displayGrams: 88,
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
    shakeWeightClass: 'light',
    displayGrams: 74,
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
    shakeWeightClass: 'light',
    displayGrams: 73,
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
    shakeWeightClass: 'light',
    displayGrams: 70,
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
    shakeWeightClass: 'light',
    displayGrams: 75,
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
    shakeWeightClass: 'medium',
    displayGrams: 98,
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
    shakeWeightClass: 'medium',
    displayGrams: 106,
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
    shakeWeightClass: 'medium',
    displayGrams: 95,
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
    shakeWeightClass: 'heavy',
    displayGrams: 128,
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
    shakeWeightClass: 'ultra',
    displayGrams: 146,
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

export interface ShakeClue {
  tier: 'heavy' | 'medium' | 'light';
  badge: string;
  detail: string;
  color: string;
}

export function getShakeClue(toy: ToyConfig): ShakeClue {
  if (toy.shakeWeightClass === 'ultra') {
    return {
      tier: 'heavy',
      badge: '极沉满盒、微闷回响！',
      detail: '盒内被大尺寸皇冠与星轨完全填满，疑似大隐藏晶钻材质！',
      color: '#F59E0B',
    };
  }
  if (toy.shakeWeightClass === 'heavy') {
    return {
      tier: 'heavy',
      badge: '沉甸甸的！几乎晃不动！',
      detail: '盒身重心压手，发出低沉闷响，疑似电镀隐藏材质！',
      color: '#F59E0B',
    };
  }
  if (toy.shakeWeightClass === 'medium') {
    return {
      tier: 'medium',
      badge: '空间饱满，有配饰轻碰声！',
      detail: '摇晃阻力适中，能隐约听到透亮配饰轻叩内袋！',
      color: '#EC4899',
    };
  }
  if (toy.shakeWeightClass === 'solid') {
    return {
      tier: 'medium',
      badge: '扎实微沉，手感敦实！',
      detail: '造型厚实饱满，盒内晃动余量不大',
      color: '#D97706',
    };
  }
  return {
    tier: 'light',
    badge: '轻巧清脆，晃动空间较大！',
    detail: '盒内有清脆的搪胶轻撞声，经典星糖常规款手感',
    color: '#6366F1',
  };
}

export function getMaterialLabel(tier: MaterialTier): string {
  switch (tier) {
    case 'Tier1_PVC':
      return '磨砂搪胶 PVC';
    case 'Tier2_Jelly':
      return '冰透半透果冻';
    case 'Tier2_Pearl':
      return '珠光渐变釉面';
    case 'Tier3_Chrome':
      return '电镀液态金属';
    case 'Tier4_Glitter':
      return '透明闪片内胆';
  }
}

export type ShowcaseThemeId = 'cream' | 'cyber' | 'starlight';

export interface ShowcaseTheme {
  id: ShowcaseThemeId;
  name: string;
  unlockHint: string;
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
    unlockHint: '初始自带',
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
    unlockHint: '集齐 9 款常规 R 解锁',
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
    unlockHint: '集齐 3 款稀有 SR 解锁',
    bgTop: '#0E1428',
    bgBottom: '#1F1B44',
    ledColor: '#93C5FD',
    accentLed: '#C084FC',
    ambientIntensity: 0.6,
    keyColor: '#E0F2FE',
  },
};
