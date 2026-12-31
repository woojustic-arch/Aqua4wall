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
  // Gen 6+ Pokémon (dexId > 649) have no Gen 5 BW sprite, so load Showdown animated GIF directly!
  if (creature.dexId > 649) {
    return {
      primary: getShowdownAnimatedUrl(creature.dexId, shiny),
      fallback1: getPokemonArtworkUrl(creature.dexId, shiny),
      fallback2: getPokemonArtworkUrl(creature.dexId, false),
      isPixel: true,
    };
  }
  return {
    primary: getPixelAnimatedUrl(creature.dexId, shiny),
    fallback1: getShowdownAnimatedUrl(creature.dexId, shiny),
    fallback2: getPokemonArtworkUrl(creature.dexId, shiny),
    isPixel: true,
  };
}

export const MODE_ICON_SVG: Record<MovementMode, string> = {
  swimmer: getPixelAnimatedUrl(129),
  jellyfish: getPixelAnimatedUrl(72),
  serpent: getPixelAnimatedUrl(130),
  seahorse: getPixelAnimatedUrl(116),
  shrimp: getPixelAnimatedUrl(138),
  bottom_crawler: getPixelAnimatedUrl(90),
  starfish: getPixelAnimatedUrl(120),
  ray: getPixelAnimatedUrl(226),
  glass_cleaner: getShowdownAnimatedUrl(960), // 海地鼠（沙地探頭・原地搖曳）
  coral: getPixelAnimatedUrl(222), // 太陽珊瑚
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

export type PokemonGeneration = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export function getPokemonGeneration(dexId?: number): PokemonGeneration | null {
  if (!dexId) return null;
  if (dexId <= 151) return 1;
  if (dexId <= 251) return 2;
  if (dexId <= 386) return 3;
  if (dexId <= 493) return 4;
  if (dexId <= 649) return 5;
  if (dexId <= 721) return 6;
  if (dexId <= 809) return 7;
  if (dexId <= 905) return 8;
  return 9;
}

/**
 * 5-tier compressed realistic height scale based on official Pokédex heights
 * so tiny fish (0.2m Wishiwashi) stay cute & readable while giants (12m Dondozo) feel huge!
 */
const TIER_TINY = new Set([60, 72, 90, 116, 138, 140, 170, 211, 223, 366, 456, 489, 602, 686, 690, 692, 746, 751, 771, 846, 852, 871, 960, 978]);
const TIER_SMALL = new Set([118, 120, 129, 139, 222, 224, 318, 339, 340, 349, 369, 370, 458, 550, 618, 779]);
const TIER_MEDIUM = new Set([91, 117, 119, 121, 171, 230, 367, 368, 457, 592, 594, 603, 693, 847, 963, 964, 976]);
const TIER_LARGE = new Set([73, 226, 319, 320, 593, 604, 687, 691, 904]);
const TIER_GIANT = new Set([130, 781, 977]);

export function getRealisticPokemonScale(dexId: number | undefined, fallbackScale: number): number {
  if (!dexId) return fallbackScale;
  if (TIER_GIANT.has(dexId)) return 1.72;
  if (TIER_LARGE.has(dexId)) return 1.42;
  if (TIER_MEDIUM.has(dexId)) return 1.12;
  if (TIER_SMALL.has(dexId)) return 0.9;
  if (TIER_TINY.has(dexId)) return 0.68;
  return fallbackScale;
}

/**
 * Curated 69 pure aquatic Gen 1–9 Water/Ocean Pokémon whose animated sprites
 * look genuinely alive swimming, floating, gliding, or creeping underwater.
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
    movementMode: 'coral',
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
  // ── Gen 3 pure aquatic Water-type Pokémon ──
  {
    dexId: 318,
    name: '利牙魚',
    types: ['水', '惡'],
    trivia: '成群游動的敏捷魚類，鋒利的牙齒連木船船底都能咬穿！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 319,
    name: '巨牙鯊',
    types: ['水', '惡'],
    trivia: '有著「大海惡霸」的稱號，從尾鰭噴射海水時速可超過 120 公里！',
    movementMode: 'swimmer',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 320,
    name: '吼吼鯨',
    types: ['水'],
    trivia: '圓滾滾的身材可愛極了，喜歡大口吸進海水再從頭頂噴出彩虹水柱！',
    movementMode: 'ray',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 339,
    name: '泥泥鰍',
    types: ['水', '地面'],
    trivia: '像水族箱裡的清道夫泥鰍一樣，會用長長的鬍鬚感應周圍、清潔水底！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 340,
    name: '鯰魚王',
    types: ['水', '地面'],
    trivia: '領地意識很強，一旦心情不好用力拍動尾鰭，據說會讓水面掀起動靜。',
    movementMode: 'bottom_crawler',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 349,
    name: '醜醜魚',
    types: ['水'],
    trivia: '雖然外表樸素不起眼，卻非常頑強，能在任何水域自在生存！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 366,
    name: '珍珠貝',
    types: ['水'],
    trivia: '堅硬貝殼中孕育著稀有的美麗珍珠，平時靜靜棲息在深海沙床上。',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 367,
    name: '獵斑魚',
    types: ['水'],
    trivia: '棲息在陽光幾乎照不到的深海，會擺動發光的魚型尾巴吸引小魚靠近。',
    movementMode: 'serpent',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 368,
    name: '櫻花魚',
    types: ['水'],
    trivia: '粉嫩優雅的身體在暖流中特別美麗，是深海裡最耀眼的舞者之一。',
    movementMode: 'serpent',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 369,
    name: '古空棘魚',
    types: ['水', '岩石'],
    trivia: '被稱為活化石，已經有一億年完全沒有改變過模樣的神秘深海魚！',
    movementMode: 'bottom_crawler',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 370,
    name: '愛心魚',
    types: ['水'],
    trivia: '粉紅色愛心造型超討喜，聽說遇見牠的人會得到滿滿的幸福與好運！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  // ── Gen 4 pure aquatic Water-type Pokémon ──
  {
    dexId: 456,
    name: '螢光魚',
    types: ['水'],
    trivia: '被稱作「海之蝴蝶」，兩片尾鰭夜晚會發出迷人的粉藍微光！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 457,
    name: '霓虹魚',
    types: ['水'],
    trivia: '會在深海優雅拍動閃亮胸鰭，彷彿黑暗海底中緩慢飛舞的光蝶。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 458,
    name: '小球飛魚',
    types: ['水', '飛行'],
    trivia: '個性活潑親人，背上的花紋會依出生地的海域展現不同變化喔！',
    movementMode: 'ray',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 489,
    name: '霏歐納',
    types: ['水'],
    trivia: '海溫升高時會成群漂浮於海上，頭頂的浮囊像透明藍寶石一樣可愛！',
    movementMode: 'jellyfish',
    size: 'S',
    facingDirection: 'left',
  },
  // ── Gen 5 pure aquatic Pokémon (Unova) ──
  {
    dexId: 550,
    name: '野蠻鱸魚',
    types: ['水'],
    trivia: '泳姿非常俐落敏捷，常在清澈的河流與淺海裡成群迅速穿梭。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 592,
    name: '輕飄飄',
    types: ['水', '幽靈'],
    trivia: '宛如漂浮在深海裡的透明水母貴族，粉藍配色在夜晚特別顯眼！',
    movementMode: 'jellyfish',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 593,
    name: '胖嘟嘟',
    types: ['水', '幽靈'],
    trivia: '體型蓬鬆優雅，會像皇家氣球一樣緩緩漂浮於深海海域之中。',
    movementMode: 'jellyfish',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 594,
    name: '保姆曼波',
    types: ['水'],
    trivia: '個性非常溫柔善良，遇到受傷的海洋夥伴時會用特殊黏膜細心照顧牠！',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 602,
    name: '麻麻小魚',
    types: ['電'],
    trivia: '雖然體型小小一隻，但成群像白銀絲帶一樣漂浮在深海裡非常可愛。',
    movementMode: 'serpent',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 603,
    name: '麻麻鰻',
    types: ['電'],
    trivia: '身體側面的圓形斑點是發電器官，在水中扭動遊行時會微微閃光。',
    movementMode: 'serpent',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 604,
    name: '麻麻鰻魚王',
    types: ['電'],
    trivia: '靠著發達的臂力在水中自由蜿蜒穿梭，是氣勢十足的深海電鰻王者！',
    movementMode: 'serpent',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 618,
    name: '泥巴魚',
    types: ['地面', '電'],
    trivia: '扁扁地貼在沙地上幾乎看不見，被踩到或驚嚇時會露出超呆萌的微笑！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  // ── Gen 6 pure aquatic Pokémon (Kalos) ──
  {
    dexId: 686,
    name: '好啦魷',
    types: ['惡', '超能力'],
    trivia: '會閃爍頭頂的發光體跟夥伴溝通，在深海裡像倒掛的小燈籠一樣漂浮！',
    movementMode: 'jellyfish',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 687,
    name: '烏賊王',
    types: ['惡', '超能力'],
    trivia: '倒立漂浮的神秘深海烏賊，擁有一種令人著迷的催眠閃光能力。',
    movementMode: 'jellyfish',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 690,
    name: '垃垃藻',
    types: ['毒', '水'],
    trivia: '外觀長得跟腐爛海藻幾乎一模一樣，最喜歡躲在搖曳的海草森林旁漂浮！',
    movementMode: 'seahorse',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 691,
    name: '毒藻龍',
    types: ['毒', '龍'],
    trivia: '優雅如海底珊瑚與海藻融為一體的龍魚，靜靜飄蕩時宛如深海藝術品。',
    movementMode: 'seahorse',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 692,
    name: '鐵臂槍蝦',
    types: ['水'],
    trivia: '右邊巨大的鉗子能像手槍一樣壓縮海水，發射出威力驚人的高速水彈！',
    movementMode: 'shrimp',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 693,
    name: '鋼炮臂蝦',
    types: ['水'],
    trivia: '巨鉗尾端會噴射推進水流，在海底滑翔衝刺的速度快到讓人措手不及！',
    movementMode: 'shrimp',
    size: 'M',
    facingDirection: 'left',
  },
  // ── Gen 7 pure aquatic Pokémon (Alola) ──
  {
    dexId: 746,
    name: '弱丁魚',
    types: ['水'],
    trivia: '單獨一隻時膽小嬌小，據說危機時眼神會閃亮並召集夥伴組成巨大魚群！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 751,
    name: '滴蛛',
    types: ['水', '蟲'],
    trivia: '頭上戴著透明的水泡泡頭盔，在清澈淺海裡輕輕漂浮非常可愛。',
    movementMode: 'jellyfish',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 771,
    name: '拳海參',
    types: ['水'],
    trivia: '個性超級執著，最喜歡呆萌地停在海床上，即使被搬開也會慢慢滾回原位！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 779,
    name: '磨牙彩皮魚',
    types: ['水', '超能力'],
    trivia: '擁有繽紛熱帶花紋，頭頂突起的器官會悄悄放出淡淡超能力波紋。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 781,
    name: '破破舵輪',
    types: ['幽靈', '草'],
    trivia: '附著在古老沉船船錨上的深海海藻，神秘地在海底悠悠漂移！',
    movementMode: 'coral',
    size: 'L',
    facingDirection: 'left',
  },
  // ── Gen 8 pure aquatic Pokémon (Galar / Hisui) ──
  {
    dexId: 846,
    name: '刺梭魚',
    types: ['水'],
    trivia: '有著流線型尖尖嘴巴，游得筆直又迅速，在水箱裡超級俐落！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 847,
    name: '梭魚王',
    types: ['水'],
    trivia: '尾鰭像螺旋槳般高速旋轉，衝刺起來如同藍色魚雷般帥氣！',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 852,
    name: '拳拳蛸',
    types: ['格鬥'],
    trivia: '好奇心旺盛的小章魚，喜歡用軟軟的觸手到處摸索海底新事物！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 871,
    name: '啪嚓海膽',
    types: ['電'],
    trivia: '圓滾滾的紫黑海膽，刺尖尖端總是蓄著一點點可愛的黃色靜電！',
    movementMode: 'starfish',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 904,
    name: '萬針魚',
    types: ['惡', '毒'],
    trivia: '千針魚進化而成的深海刺球巨霸，身上的尖刺氣勢十足！',
    movementMode: 'swimmer',
    size: 'L',
    facingDirection: 'left',
  },
  // ── Gen 9 pure aquatic Pokémon (Paldea) ──
  {
    dexId: 960,
    name: '海地鼠',
    types: ['水'],
    trivia: '長得細細長長超可愛，嗅覺非常靈敏，會隨著水流輕柔擺動身體！',
    movementMode: 'glass_cleaner',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 963,
    name: '波普海豚',
    types: ['水'],
    trivia: '尾巴的白色水環讓牠游起來充滿活力，最喜歡和夥伴在水裡玩跳圈圈！',
    movementMode: 'swimmer',
    size: 'S',
    facingDirection: 'left',
  },
  {
    dexId: 964,
    name: '海豚俠',
    types: ['水'],
    trivia: '聽到夥伴呼喚時就會展現驚人泳速與正義感的海洋英雄海豚！',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 976,
    name: '輕身鱈',
    types: ['水'],
    trivia: '動作俐落又輕盈，在深海裡像銀白閃電一樣優雅滑行。',
    movementMode: 'swimmer',
    size: 'M',
    facingDirection: 'left',
  },
  {
    dexId: 977,
    name: '吃吼霸',
    types: ['水'],
    trivia: '溫和又巨大的深海巨鯰，最喜歡帶著小小一隻米立龍一起悠閒巡游！',
    movementMode: 'ray',
    size: 'L',
    facingDirection: 'left',
  },
  {
    dexId: 978,
    name: '米立龍',
    types: ['龍', '水'],
    trivia: '外型像可愛握壽司的小龍魚，非常聰明，常黏在吃吼霸身邊一起行動！',
    movementMode: 'bottom_crawler',
    size: 'S',
    facingDirection: 'left',
  },
];

export function createSampleCreatures(): Creature[] {
  const now = new Date().toISOString();
  const shinyCount = Math.random() > 0.45 ? 8 : 6;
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
