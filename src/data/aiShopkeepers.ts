// src/data/aiShopkeepers.ts
// 12 charming AI Toy Shopkeepers for immediate cold-start social events

import type { MachineId, PartKey } from './balance';

export interface AIShopkeeper {
  id: string;
  name: string;
  title: string;
  avatarEmoji: string;
  avatarUrl?: string;
  avatarBg: string;
  machineId: MachineId;
  parts: Record<PartKey, number>;
  defaultShielded: boolean;
  tagline: string;
}

export const AI_SHOPKEEPERS: AIShopkeeper[] = [
  {
    id: 'ai_abu',
    name: '熬夜设计师阿布',
    title: '星糖主理人',
    avatarEmoji: '🎨',
    avatarUrl: './assets/avatar_abu.jpg',
    avatarBg: '#FFB4A2',
    machineId: 'M01',
    parts: { pusherBar: 2, sideRails: 2, dropRail: 1, backWall: 2, topSign: 1 },
    defaultShielded: false,
    tagline: '熬夜画新涂装中，防尘罩忘了盖！',
  },
  {
    id: 'ai_pudding',
    name: '甜品屋主布丁猫',
    title: '焦糖补货官',
    avatarEmoji: '🍮',
    avatarUrl: './assets/avatar_pudding.jpg',
    avatarBg: '#FDE68A',
    machineId: 'M02',
    parts: { pusherBar: 2, sideRails: 1, dropRail: 2, backWall: 2, topSign: 2 },
    defaultShielded: false,
    tagline: '刚到一大批甜品盲盒快递箱，欢迎串门！',
  },
  {
    id: 'ai_astro',
    name: '星际手办狂魔',
    title: '液银收藏家',
    avatarEmoji: '🛸',
    avatarUrl: './assets/avatar_astro.jpg',
    avatarBg: '#93C5FD',
    machineId: 'M04',
    parts: { pusherBar: 3, sideRails: 3, dropRail: 2, backWall: 3, topSign: 3 },
    defaultShielded: true,
    tagline: '全套亚克力防尘罩已拉满，欢迎切磋！',
  },
  {
    id: 'ai_retro',
    name: '复古电玩阿宅',
    title: '弹珠台高手',
    avatarEmoji: '🕹️',
    avatarBg: '#C084FC',
    machineId: 'M03',
    parts: { pusherBar: 2, sideRails: 3, dropRail: 2, backWall: 2, topSign: 3 },
    defaultShielded: false,
    tagline: '霓虹钉板手感绝佳，来点涂鸦彩蛋？',
  },
  {
    id: 'ai_peach',
    name: '蜜桃泡泡糖',
    title: '果冻控店长',
    avatarEmoji: '🍑',
    avatarBg: '#FFAFCC',
    machineId: 'M01',
    parts: { pusherBar: 3, sideRails: 2, dropRail: 2, backWall: 3, topSign: 2 },
    defaultShielded: false,
    tagline: '谁有冰透蜜桃灵？来娃柜 1:1 互换呀！',
  },
  {
    id: 'ai_matcha',
    name: '抹茶控小林',
    title: '绿茶系主理',
    avatarEmoji: '🍵',
    avatarBg: '#95D5B2',
    machineId: 'M02',
    parts: { pusherBar: 2, sideRails: 2, dropRail: 2, backWall: 1, topSign: 2 },
    defaultShielded: true,
    tagline: '双层瀑布台刚升级完，擦得锃亮！',
  },
  {
    id: 'ai_soda',
    name: '汽水兔学姐',
    title: '蓝莓补货员',
    avatarEmoji: '🐰',
    avatarBg: '#BDE0FE',
    machineId: 'M01',
    parts: { pusherBar: 1, sideRails: 2, dropRail: 1, backWall: 2, topSign: 1 },
    defaultShielded: false,
    tagline: '今天欧气爆棚，刚端了一整盒！',
  },
  {
    id: 'ai_neon',
    name: '霓虹夜猫子',
    title: '赛博改娃师',
    avatarEmoji: '⚡',
    avatarBg: '#80FFDB',
    machineId: 'M03',
    parts: { pusherBar: 3, sideRails: 2, dropRail: 3, backWall: 3, topSign: 2 },
    defaultShielded: true,
    tagline: '专攻电镀异色改娃，来我展柜看看吧！',
  },
  {
    id: 'ai_taro',
    name: '芋泥波波球',
    title: '软萌陈列师',
    avatarEmoji: '☁️',
    avatarBg: '#E0C3FC',
    machineId: 'M02',
    parts: { pusherBar: 1, sideRails: 2, dropRail: 1, backWall: 2, topSign: 2 },
    defaultShielded: false,
    tagline: '软乎乎的云朵机台，手下留情少贴两张贴纸~',
  },
  {
    id: 'ai_duck',
    name: '海盐冲浪鸭',
    title: '夏日快闪店',
    avatarEmoji: '🦆',
    avatarBg: '#FFF3B0',
    machineId: 'M01',
    parts: { pusherBar: 2, sideRails: 1, dropRail: 2, backWall: 1, topSign: 2 },
    defaultShielded: false,
    tagline: '冰棒与盲盒齐飞，欢迎随时来串门！',
  },
  {
    id: 'ai_boba',
    name: '奶盖狐狸君',
    title: '潮玩快递站长',
    avatarEmoji: '🦊',
    avatarBg: '#D8BBFF',
    machineId: 'M03',
    parts: { pusherBar: 2, sideRails: 2, dropRail: 2, backWall: 2, topSign: 2 },
    defaultShielded: true,
    tagline: '补货仓里堆满盲盒纸箱，等你来扫货！',
  },
  {
    id: 'ai_nebula',
    name: '星云观测员',
    title: '月球馆长',
    avatarEmoji: '🌌',
    avatarBg: '#A5B4FC',
    machineId: 'M04',
    parts: { pusherBar: 3, sideRails: 2, dropRail: 3, backWall: 2, topSign: 3 },
    defaultShielded: false,
    tagline: '低重力漫游模式开启，一起来月球推盒！',
  },
];

export function getShopkeeperById(id: string): AIShopkeeper {
  return AI_SHOPKEEPERS.find((s) => s.id === id) ?? AI_SHOPKEEPERS[0];
}

export function pickRandomShopkeeper(excludeId?: string): AIShopkeeper {
  const pool = excludeId ? AI_SHOPKEEPERS.filter((s) => s.id !== excludeId) : AI_SHOPKEEPERS;
  return pool[Math.floor(Math.random() * pool.length)];
}
