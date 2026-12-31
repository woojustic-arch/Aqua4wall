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

/** Growth duration (hours from baby size ~0.55x to full adult 1.0x) */
export type GrowthCurveHours = 6 | 24 | 72;

export type AquariumTheme = 'dave_pixel' | 'winds_waves' | 'abyss' | 'volcano' | 'aurora' | 'sakura' | 'ruins' | 'mangrove';

export type TimeMode = 'auto' | 'day' | 'sunset' | 'night';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type ScreenOrientation = 'landscape' | 'portrait';

export type FacingDirection = 'left' | 'right';

export interface Creature {
  id: string;
  name: string;
  imageUrl: string;
  dexId?: number;
  isShiny?: boolean;
  types?: string[];
  trivia?: string;
  growthHours?: GrowthCurveHours;
  soundId?: string;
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
  maxVisibleCreatures: number; // 4..55, default 14
  floatingPropCount: number; // 0..12, default 6
  powerSaveMode: boolean; // 30fps battery saver toggle
  disabledGenerations: number[]; // persisted hidden Pokémon generations (1..9)
}

export interface MovementModeMeta {
  id: MovementMode;
  label: string;
  animal: string;
  zoneLabel: string;
  description: string;
  accentColor: string;
}

export interface BerryMeta {
  id: string;
  name: string;
  imageUrl: string;
}

export const WATERLINE_RATIO = 0.25; // Top 25% is open sky & distant land horizon above the water surface

export interface SurfaceItemMeta {
  id: string;
  name: string;
  kind: 'ball' | 'item';
  imageUrl: string;
}

/** Official PokeAPI pixel item sprites for floating surface Poké Balls & ocean treasures */
export const SURFACE_POKEBALLS: SurfaceItemMeta[] = [
  {
    id: 'poke-ball',
    name: '精靈球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png',
  },
  {
    id: 'great-ball',
    name: '超級球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/great-ball.png',
  },
  {
    id: 'ultra-ball',
    name: '高級球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/ultra-ball.png',
  },
  {
    id: 'dive-ball',
    name: '潛水球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/dive-ball.png',
  },
  {
    id: 'net-ball',
    name: '捕網球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/net-ball.png',
  },
  {
    id: 'lure-ball',
    name: '誘餌球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/lure-ball.png',
  },
  {
    id: 'premier-ball',
    name: '紀念球',
    kind: 'ball',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/premier-ball.png',
  },
];

export const SURFACE_OCEAN_ITEMS: SurfaceItemMeta[] = [
  {
    id: 'mystic-water',
    name: '神秘水滴',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/mystic-water.png',
  },
  {
    id: 'pearl',
    name: '珍珠',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/pearl.png',
  },
  {
    id: 'big-pearl',
    name: '大珍珠',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/big-pearl.png',
  },
  {
    id: 'heart-scale',
    name: '心之鱗片',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/heart-scale.png',
  },
  {
    id: 'shell-bell',
    name: '貝殼之鈴',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/shell-bell.png',
  },
  {
    id: 'shoal-shell',
    name: '淺灘貝殼',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/shoal-shell.png',
  },
  {
    id: 'water-stone',
    name: '水之石',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/water-stone.png',
  },
  {
    id: 'star-piece',
    name: '星星碎片',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/star-piece.png',
  },
  {
    id: 'prism-scale',
    name: '美麗鱗片',
    kind: 'item',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/prism-scale.png',
  },
];

export const POKEMON_BERRIES: BerryMeta[] = [
  {
    id: 'oran',
    name: '橙橙果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/oran-berry.png',
  },
  {
    id: 'pecha',
    name: '桃桃果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/pecha-berry.png',
  },
  {
    id: 'cheri',
    name: '莓莓果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/cheri-berry.png',
  },
  {
    id: 'aspear',
    name: '櫻子果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/aspear-berry.png',
  },
  {
    id: 'sitrus',
    name: '文柚果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/sitrus-berry.png',
  },
  {
    id: 'rawst',
    name: '莓橘果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/rawst-berry.png',
  },
  {
    id: 'chesto',
    name: '零餘果',
    imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/chesto-berry.png',
  },
];

export const GROWTH_CURVES: Array<{
  hours: GrowthCurveHours;
  label: string;
  hint: string;
}> = [
  { hours: 6, label: '快速', hint: '6 小時長成' },
  { hours: 24, label: '標準', hint: '24 小時長成' },
  { hours: 72, label: '緩慢', hint: '72 小時長成' },
];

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
    animal: '大舌貝',
    zoneLabel: '深海海床',
    description: '沿著底部岩沙表面慢慢移動，偶爾停下來小幅張合',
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
    id: 'ray',
    label: '大型滑翔',
    animal: '滑翔型',
    zoneLabel: '中下層海域',
    description: '寬大滑翔軌跡，低頻率上下起伏，姿態沉穩優雅',
    accentColor: '#0ea5e9',
  },
  {
    id: 'glass_cleaner',
    label: '沙地探頭',
    animal: '海地鼠',
    zoneLabel: '海底沙地',
    description: '從海底沙地探出頭來，固定原地輕柔搖曳不會移動',
    accentColor: '#34d399',
  },
  {
    id: 'coral',
    label: '珊瑚固著',
    animal: '太陽珊瑚',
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
    scale: 0.85,
    speedMultiplier: 1.26,
  },
  M: {
    label: '中',
    shortLabel: 'M',
    speedHint: '節奏適中・優雅平穩',
    scale: 1.08,
    speedMultiplier: 1.0,
  },
  L: {
    label: '大',
    shortLabel: 'L',
    speedHint: '沉穩大方・游速較慢',
    scale: 1.42,
    speedMultiplier: 0.74,
  },
};

export const THEME_META: Record<
  AquariumTheme,
  { label: string; subtitle: string; badge: string }
> = {
  dave_pixel: {
    label: '暮水鎮海域',
    subtitle: '清澈碧藍海域與溫暖焦散光束',
    badge: '🪸',
  },
  winds_waves: {
    label: '城都群島海域',
    subtitle: '翠綠群島、白沙淺灘與活潑湧浪',
    badge: '🏝️',
  },
  abyss: {
    label: '豐緣深淵',
    subtitle: '靜謐暗藍海溝與沉睡傳說巨獸',
    badge: '🌌',
  },
  volcano: {
    label: '神奧火山地帶',
    subtitle: '海底熱泉煙囪、熔岩微光與巨獸',
    badge: '🌋',
  },
  aurora: {
    label: '雙子島冰窟',
    subtitle: '極光絲帶、冰藍冰山與飄落細雪',
    badge: '🧊',
  },
  sakura: {
    label: '釜炎鎮秘泉',
    subtitle: '飄落櫻瓣、翡翠卵石與溫暖霧氣',
    badge: '🌸',
  },
  ruins: {
    label: '合眾海底遺跡',
    subtitle: '青玉石柱、鎏金古文字與聖光',
    badge: '🏛️',
  },
  mangrove: {
    label: '波尼島紅樹林',
    subtitle: '琥珀暖陽、盤根水草與靜謐河口',
    badge: '🌿',
  },
};

export const DEFAULT_SETTINGS: AquariumSettings = {
  soundEnabled: true,
  timeMode: 'auto',
  theme: 'dave_pixel',
  orientation: 'landscape',
  showCreatures: true,
  maxVisibleCreatures: 14,
  floatingPropCount: 6,
  powerSaveMode: true,
  disabledGenerations: [2, 3, 4, 5, 6, 7, 8, 9],
};

export function resolveTimeOfDay(mode: TimeMode): TimeOfDay {
  if (mode === 'day' || mode === 'sunset' || mode === 'night') return mode;
  const hour = new Date().getHours();
  if (hour >= 17 && hour < 19) return 'sunset';
  return hour >= 6 && hour < 17 ? 'day' : 'night';
}

/**
 * Calculates growth multiplier (0.55 on Hour 0 → 1.0 at `growthHours`)
 * and returns human-readable age/progress for Pokédex mini-cards.
 */
export function getGrowthProgress(creature: Creature): {
  multiplier: number;
  percent: number;
  hoursElapsed: number;
  isAdult: boolean;
} {
  if (creature.isSample || !creature.growthHours) {
    return { multiplier: 1, percent: 100, hoursElapsed: 999, isAdult: true };
  }
  const createdMs = Date.parse(creature.createdAt);
  if (Number.isNaN(createdMs)) {
    return { multiplier: 1, percent: 100, hoursElapsed: 999, isAdult: true };
  }
  const hoursElapsed = Math.max(0, (Date.now() - createdMs) / 3_600_000);
  const ratio = Math.min(1, hoursElapsed / creature.growthHours);
  const multiplier = 0.55 + ratio * 0.45;
  return {
    multiplier,
    percent: Math.round(ratio * 100),
    hoursElapsed,
    isAdult: ratio >= 1,
  };
}
