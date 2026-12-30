import { Creature, CreatureSize, FacingDirection, MovementMode } from '../types/aquarium';

/**
 * Gen 5 Black & White animated pixel GIFs — unified across ALL ocean themes!
 */
export function getPixelAnimatedUrl(dexId: number, shiny = false): string {
  const shinyPath = shiny ? 'shiny/' : '';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${shinyPath}${dexId}.gif`;
}

export function getShowdownAnimatedUrl(dexId: number, shiny = false): string {
  const shinyPath = shiny ? 'shiny/' : '';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${shinyPath}${dexId}.gif`;
}

export function getPokemonArtworkUrl(dexId: number, shiny = false): string {
  const shinyPath = shiny ? 'shiny/' : '';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${shinyPath}${dexId}.png`;
}

/**
 * Always returns pixel-art animated GIF uniformly across all themes (with safe fallbacks).
 */
export function getCreatureSpriteUrls(
  creature: Creature
): { primary: string; fallback1: string; fallback2: string; isPixel: boolean } {
  if (!creature.dexId) {
    return {
      primary: creature.imageUrl,
      fallback1: creature.imageUrl,
      fallback2: creature.imageUrl,
      isPixel: true,
    };
  }

  const shiny = Boolean(creature.isShiny);
  return {
    primary: getPixelAnimatedUrl(creature.dexId, shiny),
    fallback1: getShowdownAnimatedUrl(creature.dexId, shiny),
    fallback2: getPokemonArtworkUrl(creature.dexId, shiny),
    isPixel: true,
  };
}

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
  swimmer: getPixelAnimatedUrl(129),
  jellyfish: getPixelAnimatedUrl(72),
  serpent: getPixelAnimatedUrl(130),
  seahorse: getPixelAnimatedUrl(116),
  shrimp: getPixelAnimatedUrl(138),
  bottom_crawler: getPixelAnimatedUrl(90),
  starfish: getPixelAnimatedUrl(120),
  ray: getPixelAnimatedUrl(119),
  glass_cleaner: CLEANER_ICON_SVG,
  coral: CORAL_ICON_SVG,
};

interface Gen1WaterPreset {
  dexId: number;
  name: string;
  types: string[];
  trivia: string;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
}

/**
 * Curated 24 pure aquatic Gen 1 + Gen 2 Water-type Pokémon whose Gen 5 animated pixel sprites
 * look genuinely alive swimming, floating, gliding, or creeping underwater.
 * (All stiff 4-limbed / standing sprites removed per user review!)
 */
const AQUATIC_PRESET_POKEMON: Gen1WaterPreset[] = [
  {
    dexId: 60,
    name: '蚊香蝌蚪',
    types: ['水'],
    trivia: '肚皮上的漩渦其實是透出來的內臟，會隨著呼吸微微起伏喔！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 72,
    name: '瑪瑙水母',
    types: ['水', '毒'],
    trivia: '身體有 99% 是水分，透明的紅寶石發光體在深海像紅燈籠一樣。',
    movementMode: 'jellyfish',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 73,
    name: '毒刺水母',
    types: ['水', '毒'],
    trivia: '擁有高達 80 條能伸縮的觸手，會在深海像大網一樣張開巡弋。',
    movementMode: 'jellyfish',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 90,
    name: '大舌貝',
    types: ['水'],
    trivia: '遇到危險會緊閉貝殼，平時在海底會靠開合噴水慢慢向後滑動。',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 91,
    name: '刺甲貝',
    types: ['水', '冰'],
    trivia: '外殼比鑽石還堅硬，喜歡在深冷海底吸進海水再噴射前進。',
    movementMode: 'bottom_crawler',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 116,
    name: '墨海馬',
    types: ['水'],
    trivia: '受驚嚇會從管狀嘴巴噴出烏黑墨汁，再靈活地躲進海藻森林裡。',
    movementMode: 'seahorse',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 117,
    name: '海刺龍',
    types: ['水'],
    trivia: '背鰭每秒能拍動好幾十次，甚至可以保持優雅姿態「倒退游泳」！',
    movementMode: 'seahorse',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 118,
    name: '角金魚',
    types: ['水'],
    trivia: '尾鰭像舞者的禮服一樣飄逸，有著「水中舞者」的美麗稱號。',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 119,
    name: '金魚王',
    types: ['水'],
    trivia: '秋天會成群逆流而上，在深藍溪流與海域裡展現耀眼的金紅尾鰭。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 120,
    name: '海星星',
    types: ['水'],
    trivia: '夜晚會在海底慢慢移動，身體中央的紅色核心會像星星一樣閃爍發光。',
    movementMode: 'starfish',
    size: 'S',
    facingDirection: 'right',
  },
  {
    dexId: 121,
    name: '寶石海星',
    types: ['水', '超能力'],
    trivia: '幾何對稱的紫色軀體中央鑲嵌七彩寶石，神秘地朝深海發出電波。',
    movementMode: 'starfish',
    size: 'M',
    facingDirection: 'right',
  },
  {
    dexId: 129,
    name: '鯉魚王',
    types: ['水'],
    trivia: '雖然平常只會噗通亂跳，但據說活得夠久竟然能躍過整座大山！',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 130,
    name: '暴鯉龍',
    types: ['水', '飛行'],
    trivia: '由鯉魚王進化而成的深海巨龍，盤旋游動時的氣勢震撼整片海域！',
    movementMode: 'serpent',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 138,
    name: '菊石獸',
    types: ['岩石', '水'],
    trivia: '遠古海洋復活的化石寶可夢，會調整殼裡的空氣量自由升降。',
    movementMode: 'shrimp',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 139,
    name: '多刺菊石獸',
    types: ['岩石', '水'],
    trivia: '背著巨大螺旋殼的遠古獵手，觸手靈活、偶爾會噴射衝刺前進。',
    movementMode: 'shrimp',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 140,
    name: '化石盔',
    types: ['岩石', '水'],
    trivia: '早在三億年前就棲息在深海沙床上，背甲內其實藏著發光的雙眼！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  // ── Gen 2 pure aquatic Water-type Pokémon ──
  {
    dexId: 170,
    name: '燈籠魚',
    types: ['水', '電'],
    trivia: '頭頂兩根觸角能發出微弱電流與柔光，在漆黑深海裡彼此打招呼！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 171,
    name: '電燈怪',
    types: ['水', '電'],
    trivia: '被稱為「深海之星」，發光部位的光芒甚至能穿透 5000 公尺深的海水。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 211,
    name: '千針魚',
    types: ['水', '毒'],
    trivia: '受驚時會大口吸進海水把身體吹成圓滾滾的刺球，模樣十分可愛！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 222,
    name: '太陽珊瑚',
    types: ['水', '岩石'],
    trivia: '喜歡溫暖清澈的海域，頭頂粉紅色的珊瑚枝會隨著季節自然生長。',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 223,
    name: '鐵炮魚',
    types: ['水'],
    trivia: '能從嘴巴噴出高速水柱，甚至會用吸盤魚鰭偷偷搭巨翅飛魚的順風車！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 224,
    name: '章魚桶',
    types: ['水'],
    trivia: '喜歡鑽進岩縫裡休息，遇到敵人會噴出濃密墨汁迅速溜走。',
    movementMode: 'shrimp',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 226,
    name: '巨翅飛魚',
    types: ['水', '飛行'],
    trivia: '優雅地展開寬大魚鰭滑翔於海域中，個性溫和，常有鐵炮魚相伴。',
    movementMode: 'ray',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 230,
    name: '刺龍王',
    types: ['水', '龍'],
    trivia: '平時棲息在極深的海溝裡，打呵欠就會引發海底漩渦的傳說龍魚！',
    movementMode: 'seahorse',
    size: 'L',
    facingDirection: 'left',
  },
];

export function createSampleCreatures(): Creature[] {
  const now = new Date().toISOString();
  const shinyCount = Math.random() > 0.45 ? 4 : 3;
  const indices = Array.from({ length: AQUATIC_PRESET_POKEMON.length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const shinySet = new Set(indices.slice(0, shinyCount));

  return AQUATIC_PRESET_POKEMON.map((p, idx) => ({
    id: `sample-pkmn-${p.dexId}`,
    dexId: p.dexId,
    isShiny: shinySet.has(idx),
    name: p.name,
    types: p.types,
    trivia: p.trivia,
    imageUrl: getPixelAnimatedUrl(p.dexId, shinySet.has(idx)),
    movementMode: p.movementMode,
    size: p.size,
    facingDirection: p.facingDirection,
    visible: true,
    isSample: true,
    createdAt: now,
  }));
}

export function randomizePresetShiniesOnLoad(list: Creature[]): Creature[] {
  const presetIndices = list
    .map((c, idx) => (c.isSample && c.dexId ? idx : -1))
    .filter((idx) => idx >= 0);

  if (presetIndices.length === 0) return list;

  const shinyCount = Math.min(presetIndices.length, Math.random() > 0.45 ? 3 : 2);
  const shuffled = [...presetIndices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const shinySet = new Set(shuffled.slice(0, shinyCount));

  return list.map((c, idx) => {
    if (!c.isSample || !c.dexId) return c;
    return { ...c, isShiny: shinySet.has(idx) };
  });
}
