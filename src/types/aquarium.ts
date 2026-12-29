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

export interface Creature {
  id: string;
  name: string;
  imageUrl: string;
  movementMode: MovementMode;
  size: CreatureSize;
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
    label: '平穩悠游',
    animal: '小丑魚',
    zoneLabel: '中層水域',
    description: '左右平穩游動，邊緣平滑轉向，尾巴輕輕擺動',
    accentColor: '#fb923c',
  },
  {
    id: 'jellyfish',
    label: '律動漂浮',
    animal: '水母',
    zoneLabel: '中上層水域',
    description: '收縮噴射上升、舒張緩慢下沉，伴隨微幅左右漂移',
    accentColor: '#e879f9',
  },
  {
    id: 'ray',
    label: '優雅滑翔',
    animal: '魟魚',
    zoneLabel: '中下層水域',
    description: '寬大滑翔軌跡，低頻率上下起伏，轉向半徑大',
    accentColor: '#38bdf8',
  },
  {
    id: 'seahorse',
    label: '直立浮動',
    animal: '海馬',
    zoneLabel: '中層／水草旁',
    description: '身體保持直立微傾，小幅度上下浮動與慢速平移',
    accentColor: '#facc15',
  },
  {
    id: 'shrimp',
    label: '彈跳衝刺',
    animal: '蝦子',
    zoneLabel: '中下層水域',
    description: '平時緩慢移動，偶爾快速彈跳衝刺後再停頓',
    accentColor: '#f43f5e',
  },
  {
    id: 'bottom_crawler',
    label: '沙地漫步',
    animal: '寄居蟹',
    zoneLabel: '底部沙地',
    description: '沿著底部沙地表面左右爬行，偶爾停下來小幅搖晃',
    accentColor: '#f59e0b',
  },
  {
    id: 'glass_cleaner',
    label: '貼壁清潔',
    animal: '垃圾魚',
    zoneLabel: '底部與邊緣',
    description: '緩慢貼近底部或左右兩側邊緣移動，偶爾短暫停頓',
    accentColor: '#34d399',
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
    label: '熱帶珊瑚礁',
    subtitle: '色彩繽紛的陽光珊瑚海灣',
    badge: '🪸',
  },
  shipwreck: {
    label: '神秘沉船遺跡',
    subtitle: '古老木船與閃亮寶箱海域',
    badge: '⚓',
  },
  kelp: {
    label: '海草森林',
    subtitle: '随波搖曳的翠綠高聳海帶林',
    badge: '🌿',
  },
};

export const DEFAULT_SETTINGS: AquariumSettings = {
  soundEnabled: true,
  timeOfDay: 'day',
  theme: 'coral',
  orientation: 'landscape',
  showCreatures: true,
};
