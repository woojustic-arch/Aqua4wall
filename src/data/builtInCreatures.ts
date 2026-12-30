import { Creature, CreatureSize, FacingDirection, MovementMode } from '../types/aquarium';

/**
 * Official high-resolution transparent artwork from PokéAPI sprites repository.
 */
export function getPokemonArtworkUrl(dexId: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexId}.png`;
}

// Placeholder coral SVG (used for the future coral category icon in the upload picker)
function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const CORAL_ICON_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" fill="none">
  <path d="M90 156 L90 78 M90 112 L52 78 M52 78 L38 50 M52 78 L66 52 M90 98 L128 66 M128 66 L144 40 M128 66 L118 42 M90 78 L86 42" stroke="#fb7185" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M90 156 L90 78 M90 112 L52 78 M52 78 L38 50 M90 98 L128 66 M128 66 L144 40" stroke="#fecdd3" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
</svg>
`);

const CLEANER_ICON_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 130" fill="none">
  <path d="M52 68 L18 44 L24 68 L18 92 Z" fill="#10b981" stroke="#064e3b" stroke-width="4" stroke-linejoin="round"/>
  <path d="M48 68 C60 36, 138 32, 178 60 C190 68, 188 86, 168 90 C130 96, 72 92, 48 76 Z" fill="#34d399" stroke="#064e3b" stroke-width="4"/>
  <circle cx="154" cy="64" r="7" fill="#fff" stroke="#064e3b" stroke-width="2.5"/>
  <circle cx="156" cy="64" r="3.5" fill="#0f172a"/>
</svg>
`);

export const MODE_ICON_SVG: Record<MovementMode, string> = {
  swimmer: getPokemonArtworkUrl(129),       // 鯉魚王
  jellyfish: getPokemonArtworkUrl(72),      // 瑪瑙水母
  ray: getPokemonArtworkUrl(131),           // 拉普拉斯
  serpent: getPokemonArtworkUrl(130),       // 暴鯉龍
  seahorse: getPokemonArtworkUrl(116),      // 墨海馬
  shrimp: getPokemonArtworkUrl(138),        // 菊石獸
  bottom_crawler: getPokemonArtworkUrl(98), // 大鉗蟹
  starfish: getPokemonArtworkUrl(120),      // 海星星
  glass_cleaner: CLEANER_ICON_SVG,          // 清潔魚
  coral: CORAL_ICON_SVG,                    // 珊瑚類（預留給未來珊瑚寶可夢）
};

interface Gen1WaterPreset {
  dexId: number;
  name: string;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
}

/**
 * Complete Generation 1 Water-type Pokémon roster (32 species, #007–#141)
 * categorized by authentic underwater habitat & movement style.
 */
const GEN1_WATER_POKEMON: Gen1WaterPreset[] = [
  // 魚類 / 游泳型
  { dexId: 7, name: '傑尼龜', movementMode: 'swimmer', size: 'S', facingDirection: 'left' },
  { dexId: 8, name: '卡咪龜', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 9, name: '水箭龜', movementMode: 'ray', size: 'L', facingDirection: 'left' },
  { dexId: 54, name: '可達鴨', movementMode: 'swimmer', size: 'S', facingDirection: 'left' },
  { dexId: 55, name: '哥達鴨', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 60, name: '蚊香蝌蚪', movementMode: 'swimmer', size: 'S', facingDirection: 'left' },
  { dexId: 61, name: '蚊香君', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 62, name: '蚊香泳士', movementMode: 'swimmer', size: 'L', facingDirection: 'left' },
  { dexId: 86, name: '小海獅', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 118, name: '角金魚', movementMode: 'swimmer', size: 'S', facingDirection: 'left' },
  { dexId: 119, name: '金魚王', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 129, name: '鯉魚王', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 134, name: '水伊布', movementMode: 'swimmer', size: 'M', facingDirection: 'left' },
  { dexId: 141, name: '鐮刀盔', movementMode: 'swimmer', size: 'L', facingDirection: 'left' },

  // 水母型
  { dexId: 72, name: '瑪瑙水母', movementMode: 'jellyfish', size: 'S', facingDirection: 'left' },
  { dexId: 73, name: '毒刺水母', movementMode: 'jellyfish', size: 'L', facingDirection: 'left' },

  // 大型滑翔型
  { dexId: 87, name: '白海獅', movementMode: 'ray', size: 'L', facingDirection: 'left' },
  { dexId: 131, name: '拉普拉斯', movementMode: 'ray', size: 'L', facingDirection: 'left' },

  // 巨龍 / 海蛇型
  { dexId: 130, name: '暴鯉龍', movementMode: 'serpent', size: 'L', facingDirection: 'left' },

  // 海馬型
  { dexId: 116, name: '墨海馬', movementMode: 'seahorse', size: 'S', facingDirection: 'left' },
  { dexId: 117, name: '海刺龍', movementMode: 'seahorse', size: 'M', facingDirection: 'left' },

  // 頭足 / 噴射型
  { dexId: 138, name: '菊石獸', movementMode: 'shrimp', size: 'S', facingDirection: 'left' },
  { dexId: 139, name: '多刺菊石獸', movementMode: 'shrimp', size: 'M', facingDirection: 'left' },

  // 底棲 / 甲殼 / 貝類
  { dexId: 79, name: '呆呆獸', movementMode: 'bottom_crawler', size: 'M', facingDirection: 'left' },
  { dexId: 80, name: '呆殼獸', movementMode: 'bottom_crawler', size: 'L', facingDirection: 'left' },
  { dexId: 90, name: '大舌貝', movementMode: 'bottom_crawler', size: 'S', facingDirection: 'left' },
  { dexId: 91, name: '刺甲貝', movementMode: 'bottom_crawler', size: 'M', facingDirection: 'left' },
  { dexId: 98, name: '大鉗蟹', movementMode: 'bottom_crawler', size: 'S', facingDirection: 'left' },
  { dexId: 99, name: '巨鉗蟹', movementMode: 'bottom_crawler', size: 'L', facingDirection: 'left' },
  { dexId: 140, name: '化石盔', movementMode: 'bottom_crawler', size: 'S', facingDirection: 'left' },

  // 海星類（幾乎貼底、緩慢移動）
  { dexId: 120, name: '海星星', movementMode: 'starfish', size: 'S', facingDirection: 'right' },
  { dexId: 121, name: '寶石海星', movementMode: 'starfish', size: 'M', facingDirection: 'right' },
];

export function createSampleCreatures(): Creature[] {
  const now = new Date().toISOString();
  return GEN1_WATER_POKEMON.map((p) => ({
    id: `sample-pkmn-${p.dexId}`,
    name: p.name,
    imageUrl: getPokemonArtworkUrl(p.dexId),
    movementMode: p.movementMode,
    size: p.size,
    facingDirection: p.facingDirection,
    visible: true,
    isSample: true,
    createdAt: now,
  }));
}
