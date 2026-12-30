export type MovementMode =
  | 'swimmer'
  | 'jellyfish'
  | 'ray'
  | 'seahorse'
  | 'shrimp'
  | 'bottom_crawler'
  | 'glass_cleaner';

export type CreatureSize = 'S' | 'M' | 'L';

export type AquariumTheme = 'coral' | 'shipwreck' | 'kelp';

export type TimeOfDay = 'day' | 'night';

export type ScreenOrientation = 'landscape' | 'portrait';

export type FacingDirection = 'left' | 'right';

export interface Creature {
  id: string;
  name: string;
  imageUrl: string;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
  visible: boolean;
  isSample?: boolean;
  createdAt: string;
}

export interface AquariumSettings {
  soundEnabled: boolean;
  timeOfDay: TimeOfDay;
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

export const MOVEMENT_MODES: MovementModeMeta[] = [
  {
    id: 'swimmer',
    label: '平穩巡游',
    animal: '鯉魚王',
    zoneLabel: '中層海域',
    description: '左右平穩巡游，邊緣平滑轉向，帶出深海擺尾感',
    accentColor: '#fb923c',
  },
  {
    id: 'jellyfish',
    label: '律動漂浮',
    animal: '瑪瑙水母',
    zoneLabel: '中上層海域',
    description: '收縮噴射上升、舒張緩慢下沉，伴隨微幅左右漂移',
    accentColor: '#f43f5e',
  },
  {
    id: 'ray',
    label: '深海滑翔',
    animal: '拉普拉斯',
    zoneLabel: '中下層海域',
    description: '寬大滑翔軌跡，低頻率上下起伏，姿態沉穩優雅',
    accentColor: '#38bdf8',
  },
  {
    id: 'seahorse',
    label: '直立浮動',
    animal: '墨海馬',
    zoneLabel: '中層／海藻旁',
    description: '身體保持直立微傾，小幅度上下浮動與慢速平移',
    accentColor: '#60a5fa',
  },
  {
    id: 'shrimp',
    label: '噴射躍進',
    animal: '菊石獸',
    zoneLabel: '中下層海域',
    description: '平時緩慢漂移，偶爾噴射衝刺躍進後再短暫停頓',
    accentColor: '#a78bfa',
  },
  {
    id: 'bottom_crawler',
    label: '海床漫步',
    animal: '大鉗蟹',
    zoneLabel: '深海海床',
    description: '沿著底部岩沙表面左右橫行，偶爾停下來小幅警戒',
    accentColor: '#f59e0b',
  },
  {
    id: 'glass_cleaner',
    label: '貼壁巡弋',
    animal: '寶石海星',
    zoneLabel: '底部與邊緣',
    description: '緩慢貼近底部或左右兩側邊緣移動，偶爾短暫停頓',
    accentColor: '#c084fc',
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
    scale: 0.78,
    speedMultiplier: 1.32,
  },
  M: {
    label: '中',
    shortLabel: 'M',
    speedHint: '節奏適中・優雅平穩',
    scale: 1.0,
    speedMultiplier: 1.0,
  },
  L: {
    label: '大',
    shortLabel: 'L',
    speedHint: '沉穩大方・游速較慢',
    scale: 1.28,
    speedMultiplier: 0.72,
  },
};

export const THEME_META: Record<
  AquariumTheme,
  { label: string; subtitle: string; badge: string }
> = {
  coral: {
    label: '豐緣珊瑚深谷',
    subtitle: '層次深邃的藍海峽谷與發光海晶',
    badge: '💎',
  },
  shipwreck: {
    label: '古代神殿遺跡',
    subtitle: '沉沒石柱、古老木船與深海寶藏',
    badge: '🏛️',
  },
  kelp: {
    label: '海藻幽谷森林',
    subtitle: '伸向深淵的翠綠巨型海帶秘境',
    badge: '🌊',
  },
};

export const DEFAULT_SETTINGS: AquariumSettings = {
  soundEnabled: true,
  timeOfDay: 'day',
  theme: 'coral',
  orientation: 'landscape',
  showCreatures: true,
};
