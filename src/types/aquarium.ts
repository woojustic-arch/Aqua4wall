export type MovementMode =
  | 'swimmer'
  | 'jellyfish'
  | 'ray'
  | 'serpent'
  | 'seahorse'
  | 'shrimp'
  | 'bottom_crawler'
  | 'starfish'
  | 'glass_cleaner'
  | 'coral';

export type CreatureSize = 'S' | 'M' | 'L';

/**
 * 3 distinct cinematic ocean styles:
 * - dave_pixel: 《潛水員戴夫》藍洞像素風 (default, Gen 5 animated pixel GIFs + auto-pixelated uploads)
 * - winds_waves: 《寶可夢 風與波》陽光清透海域 (Showdown 3D animated GIFs)
 * - abyss: 發光深海秘境 (Showdown 3D animated GIFs + bioluminescent abyss)
 */
export type AquariumTheme = 'dave_pixel' | 'winds_waves' | 'abyss';

/**
 * Time mode supports automatic device-clock day/night or manual override.
 */
export type TimeMode = 'auto' | 'day' | 'night';

export type TimeOfDay = 'day' | 'night';

export type ScreenOrientation = 'landscape' | 'portrait';

export type FacingDirection = 'left' | 'right';

export interface Creature {
  id: string;
  name: string;
  imageUrl: string;
  dexId?: number;
  isShiny?: boolean;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
  visible: boolean;
  isSample?: boolean;
  createdAt: string;
}

export interface AquariumSettings {
  soundEnabled: boolean;
  timeMode: TimeMode;
  theme: AquariumTheme;
  orientation: ScreenOrientation;
  showCreatures: boolean;
}

export interface MovementModeMeta {
  id: MovementMode;
  label: string;
  animal: string;
  zoneLabel: string;
  description: string;
  accentColor: string;
}

export const WATERLINE_RATIO = 0.17; // Top 17% is open sky above the water surface

export const MOVEMENT_MODES: MovementModeMeta[] = [
  {
    id: 'swimmer',
    label: '魚類巡游',
    animal: '鯉魚王',
    zoneLabel: '中層海域',
    description: '左右平穩巡游，邊緣平滑轉向，展現生動游姿',
    accentColor: '#fb923c',
  },
  {
    id: 'jellyfish',
    label: '水母漂浮',
    animal: '瑪瑙水母',
    zoneLabel: '中上層海域',
    description: '收縮噴射上升、舒張緩慢下沉，伴隨微幅左右漂移',
    accentColor: '#f43f5e',
  },
  {
    id: 'ray',
    label: '大型滑翔',
    animal: '拉普拉斯',
    zoneLabel: '中下層海域',
    description: '寬大滑翔軌跡，低頻率上下起伏，姿態沉穩優雅',
    accentColor: '#38bdf8',
  },
  {
    id: 'serpent',
    label: '巨龍盤旋',
    animal: '暴鯉龍',
    zoneLabel: '中上深層海域',
    description: '蛇形長波浪悠長推進，威嚴巡視深海領地',
    accentColor: '#60a5fa',
  },
  {
    id: 'seahorse',
    label: '海馬浮動',
    animal: '墨海馬',
    zoneLabel: '中層／海藻旁',
    description: '身體保持直立微傾，小幅度上下浮動與慢速平移',
    accentColor: '#38bdf8',
  },
  {
    id: 'shrimp',
    label: '頭足噴射',
    animal: '菊石獸',
    zoneLabel: '中下層海域',
    description: '平時緩慢漂移，偶爾噴射衝刺躍進後再短暫停頓',
    accentColor: '#a78bfa',
  },
  {
    id: 'bottom_crawler',
    label: '底棲漫步',
    animal: '大鉗蟹',
    zoneLabel: '深海海床',
    description: '沿著底部岩沙表面慢慢移動，偶爾停下來小幅警戒',
    accentColor: '#f59e0b',
  },
  {
    id: 'starfish',
    label: '海星緩移',
    animal: '海星星',
    zoneLabel: '底部岩沙',
    description: '移動速度緩慢，幾乎貼近底部岩沙緩慢滑移與微幅旋轉',
    accentColor: '#c084fc',
  },
  {
    id: 'glass_cleaner',
    label: '貼壁巡弋',
    animal: '清潔魚',
    zoneLabel: '底部與邊緣',
    description: '緩慢貼近底部或左右兩側邊緣移動，偶爾短暫停頓',
    accentColor: '#34d399',
  },
  {
    id: 'coral',
    label: '珊瑚固著',
    animal: '珊瑚類',
    zoneLabel: '海底固定處',
    description: '固定棲息於海底岩沙上，隨洋流輕柔搖曳與微幅呼吸',
    accentColor: '#fb7185',
  },
];

export const MOVEMENT_MODE_MAP: Record<MovementMode, MovementModeMeta> = MOVEMENT_MODES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MovementMode, MovementModeMeta>
);

export const SIZE_META: Record<
  CreatureSize,
  { label: string; shortLabel: string; speedHint: string; scale: number; speedMultiplier: number }
> = {
  S: {
    label: '小',
    shortLabel: 'S',
    speedHint: '輕快靈活・游速較快',
    scale: 0.72,
    speedMultiplier: 1.28,
  },
  M: {
    label: '中',
    shortLabel: 'M',
    speedHint: '節奏適中・優雅平穩',
    scale: 0.94,
    speedMultiplier: 1.0,
  },
  L: {
    label: '大',
    shortLabel: 'L',
    speedHint: '沉穩大方・游速較慢',
    scale: 1.25,
    speedMultiplier: 0.74,
  },
};

export const THEME_META: Record<
  AquariumTheme,
  { label: string; subtitle: string; badge: string; spriteMode: 'pixel' | '3d' }
> = {
  dave_pixel: {
    label: '藍洞像素風',
    subtitle: '《潛水員戴夫》HD-2D 像素生物與動態光影',
    badge: '👾',
    spriteMode: 'pixel',
  },
  winds_waves: {
    label: '風與波群島海',
    subtitle: '《寶可夢 風與波》清透陽光海域與 3D 動畫',
    badge: '🌊',
    spriteMode: '3d',
  },
  abyss: {
    label: '發光深海秘境',
    subtitle: '深淵水晶神殿、發光浮游生物與 3D 動畫',
    badge: '💎',
    spriteMode: '3d',
  },
};

export const DEFAULT_SETTINGS: AquariumSettings = {
  soundEnabled: true,
  timeMode: 'auto',
  theme: 'dave_pixel',
  orientation: 'landscape',
  showCreatures: true,
};

export function resolveTimeOfDay(mode: TimeMode): TimeOfDay {
  if (mode === 'day' || mode === 'night') return mode;
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18 ? 'day' : 'night';
}
