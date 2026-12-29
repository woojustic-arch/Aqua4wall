import { Creature, MovementMode } from '../types/aquarium';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const CLOWNFISH_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140" fill="none">
  <defs>
    <linearGradient id="cf-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffb347"/>
      <stop offset="55%" stop-color="#ff6b2b"/>
      <stop offset="100%" stop-color="#e84118"/>
    </linearGradient>
    <linearGradient id="cf-fin" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ff944d"/>
      <stop offset="100%" stop-color="#d63b14"/>
    </linearGradient>
  </defs>
  <!-- Tail -->
  <path d="M52 70 C24 38, 12 42, 16 70 C12 98, 24 102, 52 70 Z" fill="url(#cf-fin)" stroke="#7c2d12" stroke-width="4" stroke-linejoin="round"/>
  <!-- Top dorsal fin -->
  <path d="M78 40 C92 14, 134 12, 148 38" fill="url(#cf-fin)" stroke="#7c2d12" stroke-width="4" stroke-linecap="round"/>
  <!-- Bottom fins -->
  <path d="M84 98 C90 120, 114 122, 120 100" fill="url(#cf-fin)" stroke="#7c2d12" stroke-width="4"/>
  <!-- Body -->
  <ellipse cx="122" cy="70" rx="72" ry="42" fill="url(#cf-body)" stroke="#7c2d12" stroke-width="4.5"/>
  <!-- White stripes -->
  <path d="M98 30 C110 52, 110 88, 98 110 L82 106 C94 86, 94 54, 82 34 Z" fill="#fffaf0" stroke="#7c2d12" stroke-width="3.5"/>
  <path d="M142 32 C154 50, 154 90, 142 108 L128 109 C139 88, 139 52, 128 31 Z" fill="#fffaf0" stroke="#7c2d12" stroke-width="3.5"/>
  <path d="M62 46 C69 58, 69 82, 62 94 L52 88 C58 76, 58 64, 52 52 Z" fill="#fffaf0" stroke="#7c2d12" stroke-width="3"/>
  <!-- Cute side fin -->
  <ellipse cx="118" cy="79" rx="16" ry="11" transform="rotate(-18 118 79)" fill="#ff9f43" stroke="#7c2d12" stroke-width="3.5"/>
  <!-- Eye -->
  <circle cx="166" cy="58" r="11" fill="#ffffff" stroke="#7c2d12" stroke-width="3.5"/>
  <circle cx="169" cy="58" r="6" fill="#0f172a"/>
  <circle cx="171.5" cy="55" r="2.2" fill="#ffffff"/>
  <!-- Cheek blush -->
  <ellipse cx="162" cy="76" rx="8" ry="5" fill="#fecdd3" opacity="0.75"/>
  <!-- Smile -->
  <path d="M180 71 Q186 76 178 80" stroke="#7c2d12" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Top shine -->
  <ellipse cx="122" cy="44" rx="22" ry="6" fill="#ffffff" opacity="0.32"/>
</svg>
`);

export const JELLYFISH_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 220" fill="none">
  <defs>
    <radialGradient id="jf-bell" cx="42%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#fde4ff"/>
      <stop offset="50%" stop-color="#f0abfc"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </radialGradient>
  </defs>
  <!-- Flowing tentacles -->
  <path d="M52 112 C42 138, 62 156, 48 184 C42 196, 48 205, 52 210" stroke="#d946ef" stroke-width="7" stroke-linecap="round" opacity="0.85"/>
  <path d="M74 116 C64 146, 86 168, 72 198 C68 206, 72 212, 74 214" stroke="#f0abfc" stroke-width="8" stroke-linecap="round"/>
  <path d="M98 118 C110 148, 86 172, 102 204" stroke="#e879f9" stroke-width="8" stroke-linecap="round"/>
  <path d="M122 114 C132 142, 114 164, 128 192 C132 200, 128 208, 126 212" stroke="#c084fc" stroke-width="7" stroke-linecap="round" opacity="0.9"/>
  <!-- Soft inner ribbon -->
  <path d="M88 116 C78 138, 96 156, 84 182" stroke="#fff0f6" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
  <!-- Bell body -->
  <path d="M26 106 C24 44, 58 18, 90 18 C122 18, 156 44, 154 106 C144 120, 124 112, 112 118 C98 124, 82 124, 68 118 C56 112, 36 120, 26 106 Z" fill="url(#jf-bell)" stroke="#701a75" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Glossy dome dots -->
  <circle cx="62" cy="54" r="9" fill="#ffffff" opacity="0.45"/>
  <circle cx="48" cy="70" r="5" fill="#ffffff" opacity="0.4"/>
  <circle cx="122" cy="56" r="7" fill="#fdf4ff" opacity="0.35"/>
  <!-- Cute face -->
  <circle cx="72" cy="84" r="7" fill="#3b0764"/>
  <circle cx="74" cy="81.5" r="2.5" fill="#ffffff"/>
  <circle cx="108" cy="84" r="7" fill="#3b0764"/>
  <circle cx="110" cy="81.5" r="2.5" fill="#ffffff"/>
  <ellipse cx="58" cy="94" rx="7" ry="4.5" fill="#f9a8d4" opacity="0.8"/>
  <ellipse cx="122" cy="94" rx="7" ry="4.5" fill="#f9a8d4" opacity="0.8"/>
  <path d="M84 91 Q90 98 96 91" stroke="#581c87" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`);

export const RAY_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 150" fill="none">
  <defs>
    <linearGradient id="ray-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7dd3fc"/>
      <stop offset="55%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="ray-belly" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f0f9ff"/>
      <stop offset="100%" stop-color="#bae6fd"/>
    </linearGradient>
  </defs>
  <!-- Long graceful tail -->
  <path d="M96 86 C58 90, 32 106, 12 96" stroke="#0c4a6e" stroke-width="7" stroke-linecap="round"/>
  <path d="M96 86 C58 90, 32 106, 12 96" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Far wing -->
  <path d="M92 68 C118 22, 168 18, 214 54 C192 68, 162 78, 120 82 Z" fill="url(#ray-body)" stroke="#0c4a6e" stroke-width="4" stroke-linejoin="round"/>
  <!-- Main gliding body -->
  <path d="M86 82 C110 42, 186 38, 238 72 C246 77, 244 85, 232 90 C190 108, 126 112, 86 82 Z" fill="url(#ray-body)" stroke="#0c4a6e" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Near sweeping wing -->
  <path d="M108 78 C134 102, 174 134, 212 118 C194 98, 168 82, 134 76 Z" fill="url(#ray-body)" stroke="#0c4a6e" stroke-width="4" stroke-linejoin="round"/>
  <!-- Soft belly rim -->
  <path d="M148 90 C176 96, 206 94, 228 84" stroke="url(#ray-belly)" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
  <!-- Cute spots -->
  <circle cx="148" cy="64" r="5" fill="#e0f2fe" opacity="0.7"/>
  <circle cx="168" cy="56" r="4" fill="#e0f2fe" opacity="0.6"/>
  <circle cx="132" cy="70" r="3.5" fill="#e0f2fe" opacity="0.6"/>
  <circle cx="182" cy="66" r="4.5" fill="#bae6fd" opacity="0.6"/>
  <!-- Eye -->
  <circle cx="210" cy="68" r="8" fill="#ffffff" stroke="#0c4a6e" stroke-width="3"/>
  <circle cx="212" cy="68" r="4.5" fill="#0f172a"/>
  <circle cx="213.5" cy="66" r="1.7" fill="#ffffff"/>
  <!-- Smile -->
  <path d="M224 81 Q230 84 222 87" stroke="#0c4a6e" stroke-width="3" stroke-linecap="round"/>
</svg>
`);

export const SEAHORSE_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 220" fill="none">
  <defs>
    <linearGradient id="sh-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="50%" stop-color="#fbbf24"/>
      <stop offset="100%" stop-color="#f97316"/>
    </linearGradient>
  </defs>
  <!-- Cute back fin -->
  <path d="M52 104 C28 96, 26 124, 52 130 Z" fill="#fef08a" stroke="#9a3412" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Crown spikes -->
  <path d="M62 34 L68 18 L80 28 L94 18 L98 34" fill="#fde047" stroke="#9a3412" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Body + curled tail -->
  <path d="M88 32 C112 32, 122 54, 114 68 L138 74 C144 76, 144 86, 136 86 L108 82 C104 92, 118 112, 114 138 C110 164, 92 178, 86 190 C80 202, 62 204, 58 190 C54 176, 70 168, 76 178 C72 170, 56 168, 52 146 C48 122, 56 102, 60 88 C52 72, 58 34, 88 32 Z" fill="url(#sh-body)" stroke="#9a3412" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Belly ridges -->
  <path d="M98 112 Q108 116 102 124" stroke="#fef9c3" stroke-width="4" stroke-linecap="round"/>
  <path d="M96 130 Q108 134 100 144" stroke="#fef9c3" stroke-width="4" stroke-linecap="round"/>
  <path d="M88 150 Q100 154 92 162" stroke="#fef9c3" stroke-width="4" stroke-linecap="round"/>
  <!-- Eye -->
  <circle cx="96" cy="58" r="9.5" fill="#ffffff" stroke="#9a3412" stroke-width="3"/>
  <circle cx="99" cy="58" r="5" fill="#0f172a"/>
  <circle cx="101" cy="55.5" r="2" fill="#ffffff"/>
  <!-- Blush -->
  <ellipse cx="90" cy="73" rx="6.5" ry="4" fill="#fca5a5" opacity="0.8"/>
</svg>
`);

export const SHRIMP_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140" fill="none">
  <defs>
    <linearGradient id="sr-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fda4af"/>
      <stop offset="55%" stop-color="#fb7185"/>
      <stop offset="100%" stop-color="#e11d48"/>
    </linearGradient>
  </defs>
  <!-- Antennae -->
  <path d="M168 48 C186 24, 206 20, 214 28" stroke="#be123c" stroke-width="3" stroke-linecap="round"/>
  <path d="M172 56 C192 44, 208 46, 216 54" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Little legs -->
  <path d="M110 92 L106 112" stroke="#be123c" stroke-width="4" stroke-linecap="round"/>
  <path d="M128 94 L126 114" stroke="#be123c" stroke-width="4" stroke-linecap="round"/>
  <path d="M146 90 L148 110" stroke="#be123c" stroke-width="4" stroke-linecap="round"/>
  <!-- Tail fan -->
  <path d="M44 82 C20 68, 12 80, 26 92 C14 102, 24 114, 48 96 Z" fill="#fb7185" stroke="#881337" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Curved segmented body -->
  <path d="M42 84 C60 44, 128 28, 174 58 C188 68, 182 88, 162 90 C134 94, 114 78, 86 84 C70 88, 56 96, 44 92 Z" fill="url(#sr-body)" stroke="#881337" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Segment lines -->
  <path d="M84 52 C88 66, 86 78, 80 86" stroke="#fff1f2" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>
  <path d="M112 44 C118 60, 116 74, 110 86" stroke="#fff1f2" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>
  <path d="M140 46 C146 62, 144 76, 138 88" stroke="#fff1f2" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>
  <!-- Eye -->
  <circle cx="164" cy="64" r="8" fill="#ffffff" stroke="#881337" stroke-width="3"/>
  <circle cx="166.5" cy="64" r="4.5" fill="#0f172a"/>
  <circle cx="168" cy="62" r="1.7" fill="#ffffff"/>
  <ellipse cx="158" cy="77" rx="5.5" ry="3.5" fill="#fecdd3" opacity="0.85"/>
</svg>
`);

export const HERMIT_CRAB_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 170" fill="none">
  <defs>
    <linearGradient id="hc-shell" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="45%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
    <linearGradient id="hc-crab" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#ea580c"/>
    </linearGradient>
  </defs>
  <!-- Shell -->
  <path d="M22 108 C22 58, 66 28, 114 44 C142 54, 152 86, 142 114 C122 132, 46 132, 22 108 Z" fill="url(#hc-shell)" stroke="#78350f" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Shell spiral lines -->
  <path d="M52 118 C48 76, 78 46, 112 58" stroke="#fef3c7" stroke-width="6" stroke-linecap="round" opacity="0.75"/>
  <path d="M84 122 C82 88, 104 68, 128 76" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M112 120 C112 100, 124 92, 138 96" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Legs -->
  <path d="M116 128 L108 150 L118 154" stroke="#9a3412" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M138 128 L138 152 L148 154" stroke="#9a3412" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M158 124 L172 146 L180 144" stroke="#9a3412" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Cute crab body -->
  <ellipse cx="144" cy="112" rx="34" ry="24" fill="url(#hc-crab)" stroke="#7c2d12" stroke-width="4"/>
  <!-- Big cute claw -->
  <path d="M168 104 C194 94, 200 118, 180 124 C174 126, 168 120, 168 114 Z" fill="#f97316" stroke="#7c2d12" stroke-width="4" stroke-linejoin="round"/>
  <path d="M180 111 L194 111" stroke="#7c2d12" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Eye stalks -->
  <path d="M142 92 L140 72" stroke="#9a3412" stroke-width="4" stroke-linecap="round"/>
  <path d="M162 94 L166 74" stroke="#9a3412" stroke-width="4" stroke-linecap="round"/>
  <circle cx="140" cy="69" r="8.5" fill="#ffffff" stroke="#7c2d12" stroke-width="3"/>
  <circle cx="142" cy="69" r="4.5" fill="#0f172a"/>
  <circle cx="143.5" cy="67" r="1.7" fill="#ffffff"/>
  <circle cx="166" cy="71" r="8.5" fill="#ffffff" stroke="#7c2d12" stroke-width="3"/>
  <circle cx="168" cy="71" r="4.5" fill="#0f172a"/>
  <circle cx="169.5" cy="69" r="1.7" fill="#ffffff"/>
  <!-- Smile -->
  <path d="M144 112 Q152 119 160 112" stroke="#7c2d12" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`);

export const CLEANER_FISH_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 130" fill="none">
  <defs>
    <linearGradient id="cl-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6ee7b7"/>
      <stop offset="55%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>
  <!-- Tail -->
  <path d="M56 72 L18 46 L26 74 L16 98 L56 80 Z" fill="#059669" stroke="#064e3b" stroke-width="4" stroke-linejoin="round"/>
  <!-- High sail dorsal fin -->
  <path d="M88 54 L104 16 C126 18, 140 30, 146 50" fill="#34d399" stroke="#064e3b" stroke-width="4" stroke-linejoin="round"/>
  <!-- Body -->
  <path d="M52 74 C60 44, 140 38, 186 64 C202 74, 198 92, 178 96 C138 102, 76 100, 52 84 Z" fill="url(#cl-body)" stroke="#064e3b" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Cute stripes/spots -->
  <circle cx="96" cy="70" r="6" fill="#064e3b" opacity="0.32"/>
  <circle cx="118" cy="64" r="7" fill="#064e3b" opacity="0.28"/>
  <circle cx="138" cy="74" r="6" fill="#064e3b" opacity="0.3"/>
  <circle cx="76" cy="78" r="5" fill="#064e3b" opacity="0.32"/>
  <!-- Sucker mouth -->
  <ellipse cx="182" cy="91" rx="12" ry="7" fill="#a7f3d0" stroke="#064e3b" stroke-width="3.5"/>
  <!-- Eye -->
  <circle cx="164" cy="68" r="8.5" fill="#ffffff" stroke="#064e3b" stroke-width="3"/>
  <circle cx="166" cy="68" r="4.5" fill="#0f172a"/>
  <circle cx="167.5" cy="66" r="1.7" fill="#ffffff"/>
  <!-- Side fin -->
  <ellipse cx="128" cy="84" rx="18" ry="8" transform="rotate(14 128 84)" fill="#6ee7b7" stroke="#064e3b" stroke-width="3"/>
</svg>
`);

export const MODE_ICON_SVG: Record<MovementMode, string> = {
  swimmer: CLOWNFISH_SVG,
  jellyfish: JELLYFISH_SVG,
  ray: RAY_SVG,
  seahorse: SEAHORSE_SVG,
  shrimp: SHRIMP_SVG,
  bottom_crawler: HERMIT_CRAB_SVG,
  glass_cleaner: CLEANER_FISH_SVG,
};

export function createSampleCreatures(): Creature[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-clownfish',
      name: '橘子小丑魚',
      imageUrl: CLOWNFISH_SVG,
      movementMode: 'swimmer',
      size: 'M',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-jellyfish',
      name: '泡泡糖水母',
      imageUrl: JELLYFISH_SVG,
      movementMode: 'jellyfish',
      size: 'M',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-ray',
      name: '藍天大魟魚',
      imageUrl: RAY_SVG,
      movementMode: 'ray',
      size: 'L',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-seahorse',
      name: '星星小海馬',
      imageUrl: SEAHORSE_SVG,
      movementMode: 'seahorse',
      size: 'S',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-shrimp',
      name: '彈跳櫻花蝦',
      imageUrl: SHRIMP_SVG,
      movementMode: 'shrimp',
      size: 'S',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-hermit',
      name: '小貝殼寄居蟹',
      imageUrl: HERMIT_CRAB_SVG,
      movementMode: 'bottom_crawler',
      size: 'S',
      visible: true,
      isSample: true,
      createdAt: now,
    },
  ];
}
