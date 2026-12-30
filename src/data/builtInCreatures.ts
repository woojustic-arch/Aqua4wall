import { Creature, MovementMode } from '../types/aquarium';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

// 鯉魚王 (Magikarp) — facing RIGHT
export const MAGIKARP_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 170" fill="none">
  <defs>
    <linearGradient id="mk-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ff6b35"/>
      <stop offset="55%" stop-color="#ea4335"/>
      <stop offset="100%" stop-color="#b91c1c"/>
    </linearGradient>
    <linearGradient id="mk-belly" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <!-- White tail fin -->
  <path d="M58 84 L12 46 C18 64, 24 72, 22 84 C24 96, 18 104, 12 122 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
  <path d="M58 84 L20 66 M58 84 L20 102 M58 84 L22 84" stroke="#cbd5e1" stroke-width="2.5"/>
  <!-- Golden crown dorsal fin -->
  <path d="M98 42 L110 8 L130 34 L148 10 L158 42 Z" fill="#facc15" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
  <!-- Bottom golden fin -->
  <path d="M108 124 L118 156 L138 134 L148 150 L158 122 Z" fill="#facc15" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
  <!-- Body -->
  <path d="M54 84 C68 38, 146 28, 206 58 C228 70, 232 96, 206 112 C148 142, 70 130, 54 84 Z" fill="url(#mk-body)" stroke="#1e293b" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Cream/gold lower belly highlight -->
  <path d="M74 102 C110 124, 166 124, 200 102 C164 114, 114 114, 74 102 Z" fill="url(#mk-belly)" opacity="0.85"/>
  <!-- Scales -->
  <path d="M110 66 Q120 78 110 90 M132 60 Q142 74 132 88 M154 66 Q164 78 154 92 M92 74 Q100 84 92 94" stroke="#991b1b" stroke-width="2.8" stroke-linecap="round" opacity="0.55"/>
  <!-- White pectoral side fin -->
  <path d="M148 92 C126 96, 118 122, 138 124 C156 126, 164 104, 148 92 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Iconic gaping mouth & lips -->
  <path d="M210 78 Q232 88 214 104 Q202 98 206 86 Z" fill="#fef3c7" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
  <ellipse cx="215" cy="91" rx="6" ry="8" fill="#7f1d1d"/>
  <!-- Golden whiskers -->
  <path d="M204 82 C226 62, 246 72, 250 104" stroke="#facc15" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M204 82 C226 62, 246 72, 250 104" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" opacity="0.4"/>
  <!-- Sharp Magikarp eye -->
  <circle cx="182" cy="68" r="11.5" fill="#ffffff" stroke="#1e293b" stroke-width="3.5"/>
  <circle cx="184" cy="68" r="3.5" fill="#0f172a"/>
  <!-- Top gloss -->
  <path d="M100 48 C134 36, 168 40, 194 54" stroke="#fed7aa" stroke-width="5" stroke-linecap="round" opacity="0.45"/>
</svg>
`);

// 瑪瑙水母 (Tentacool) — jellyfish
export const TENTACOOL_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 230" fill="none">
  <defs>
    <linearGradient id="tc-bell" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60a5fa"/>
      <stop offset="55%" stop-color="#2563eb"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
    <radialGradient id="tc-gem" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#fca5a5"/>
      <stop offset="45%" stop-color="#ef4444"/>
      <stop offset="100%" stop-color="#991b1b"/>
    </radialGradient>
  </defs>
  <!-- Trailing tentacles -->
  <path d="M56 124 C42 156, 66 184, 48 218" stroke="#64748b" stroke-width="10" stroke-linecap="round"/>
  <path d="M56 124 C42 156, 66 184, 48 218" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
  <path d="M124 124 C138 156, 114 184, 132 218" stroke="#64748b" stroke-width="10" stroke-linecap="round"/>
  <path d="M124 124 C138 156, 114 184, 132 218" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
  <path d="M78 128 C72 158, 92 178, 82 206" stroke="#475569" stroke-width="7" stroke-linecap="round"/>
  <path d="M102 128 C108 158, 88 178, 98 206" stroke="#475569" stroke-width="7" stroke-linecap="round"/>
  <!-- Bell dome -->
  <path d="M28 104 C26 42, 56 16, 90 16 C124 16, 154 42, 152 104 C150 124, 132 132, 90 132 C48 132, 30 124, 28 104 Z" fill="url(#tc-bell)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Lower dark collar -->
  <path d="M40 112 C62 126, 118 126, 140 112 L134 130 C106 142, 74 142, 46 130 Z" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
  <!-- Iconic twin glowing red gems -->
  <ellipse cx="48" cy="70" rx="22" ry="26" fill="url(#tc-gem)" stroke="#0f172a" stroke-width="4"/>
  <ellipse cx="132" cy="70" rx="22" ry="26" fill="url(#tc-gem)" stroke="#0f172a" stroke-width="4"/>
  <!-- Top center gem -->
  <ellipse cx="90" cy="36" rx="14" ry="11" fill="url(#tc-gem)" stroke="#0f172a" stroke-width="3.5"/>
  <!-- Specular highlights on gems -->
  <ellipse cx="42" cy="58" rx="6" ry="9" fill="#fee2e2" opacity="0.65" transform="rotate(-15 42 58)"/>
  <ellipse cx="126" cy="58" rx="6" ry="9" fill="#fee2e2" opacity="0.65" transform="rotate(-15 126 58)"/>
  <!-- Fierce eyes -->
  <path d="M62 100 L80 106 L64 114 Z" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
  <path d="M118 100 L100 106 L116 114 Z" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
</svg>
`);

// 拉普拉斯 (Lapras) — ray / deep-sea glider, facing RIGHT
export const LAPRAS_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 200" fill="none">
  <defs>
    <linearGradient id="lp-skin" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="60%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>
    <linearGradient id="lp-shell" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="55%" stop-color="#64748b"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
  </defs>
  <!-- Far flipper -->
  <path d="M174 146 L216 168 L194 176 L154 156 Z" fill="#0369a1" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <!-- Shell -->
  <path d="M40 132 C46 72, 118 62, 168 108 L156 144 L48 148 Z" fill="url(#lp-shell)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Shell spikes -->
  <path d="M68 86 L62 68 L84 80 M102 76 L104 54 L120 76 M136 86 L146 68 L150 94" fill="#cbd5e1" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Tail -->
  <path d="M48 144 L14 154 L46 132 Z" fill="url(#lp-skin)" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <!-- Neck & Body -->
  <path d="M48 146 C86 166, 152 164, 192 142 C206 112, 200 72, 212 46 C220 30, 242 30, 250 48 C258 64, 240 72, 224 72 C214 98, 212 132, 196 154 C156 176, 86 176, 48 146 Z" fill="url(#lp-skin)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Cream belly / neck front -->
  <path d="M214 68 C206 102, 204 132, 190 150 C156 166, 108 166, 72 154 C122 158, 174 152, 190 132 C202 114, 204 92, 214 68 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="2.5"/>
  <!-- Forehead horn & curled ear -->
  <path d="M234 32 L242 16 L246 34 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
  <path d="M208 42 C196 32, 194 48, 206 54" fill="#38bdf8" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Near sweeping flipper -->
  <path d="M138 148 L96 184 L126 188 L166 154 Z" fill="url(#lp-skin)" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <path d="M84 152 L54 176 L76 178 L104 156 Z" fill="url(#lp-skin)" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Gentle intelligent eye -->
  <circle cx="232" cy="50" r="6.5" fill="#0f172a"/>
  <circle cx="234" cy="48" r="2.2" fill="#ffffff"/>
</svg>
`);

// 暴鯉龍 (Gyarados) — majestic deep-sea dragon, facing RIGHT
export const GYARADOS_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" fill="none">
  <defs>
    <linearGradient id="gy-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="55%" stop-color="#1d4ed8"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
  </defs>
  <!-- Serpentine tail fin -->
  <path d="M22 104 L6 82 L20 96 L8 118 L28 112 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Dorsal crest fins -->
  <path d="M110 86 L104 54 L126 76 M168 78 L170 46 L186 72 M228 60 L236 22 L254 52" fill="#f8fafc" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <!-- Coiled serpentine body -->
  <path d="M22 106 C56 62, 102 68, 126 112 C148 152, 186 146, 206 102 C218 76, 234 52, 260 54 C276 56, 286 72, 274 88 C258 84, 244 92, 234 114 C208 168, 146 184, 114 128 C94 94, 62 94, 34 124 Z" fill="url(#gy-body)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Cream belly plates -->
  <path d="M118 124 C146 168, 202 162, 228 116 C214 134, 166 156, 130 120 Z" fill="#fde68a" opacity="0.88"/>
  <!-- Head & fierce open jaw -->
  <path d="M250 48 L296 66 L282 78 L302 92 L264 102 L244 82 Z" fill="url(#gy-body)" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <path d="M262 74 L290 78 L272 90 Z" fill="#991b1b"/>
  <!-- Fangs -->
  <path d="M276 74 L278 82 L282 75 M272 88 L276 81 L280 87" fill="#ffffff"/>
  <!-- Flowing blue whiskers -->
  <path d="M270 92 C292 108, 304 126, 294 148" stroke="#60a5fa" stroke-width="5" stroke-linecap="round"/>
  <path d="M262 96 C272 118, 276 138, 262 154" stroke="#93c5fd" stroke-width="4" stroke-linecap="round"/>
  <!-- Glowing fierce eye -->
  <path d="M258 64 L272 68 L260 72 Z" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>
  <!-- Body diamond spots -->
  <path d="M84 92 L92 86 L98 94 L90 100 Z M156 122 L164 116 L170 124 L162 130 Z" fill="#fde047" opacity="0.8"/>
</svg>
`);

// 墨海馬 (Horsea) — seahorse, facing RIGHT
export const HORSEA_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 220" fill="none">
  <defs>
    <linearGradient id="hs-body" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7dd3fc"/>
      <stop offset="55%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>
  </defs>
  <!-- Spiked back fin -->
  <path d="M56 104 L26 96 L38 116 L24 128 L56 130 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Head spikes -->
  <path d="M68 48 L48 34 L62 60 M62 66 L44 64 L58 80" fill="#38bdf8" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Body + trumpet snout + curled tail -->
  <path d="M90 36 C116 36, 128 56, 122 72 L152 72 L152 88 L116 86 C114 102, 124 124, 118 148 C112 178, 88 202, 64 196 C46 192, 42 172, 56 164 C68 158, 80 168, 74 178 C70 184, 62 182, 62 176 C84 182, 98 158, 86 144 C70 128, 56 122, 58 92 C58 58, 66 36, 90 36 Z" fill="url(#hs-body)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Cream ribbed belly -->
  <path d="M104 96 C114 114, 114 134, 102 150 C96 136, 96 112, 104 96 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="2.5"/>
  <path d="M100 112 L112 114 M100 126 L112 128 M98 140 L108 142" stroke="#d97706" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Sharp eye -->
  <circle cx="102" cy="64" r="9.5" fill="#ffffff" stroke="#0f172a" stroke-width="3.5"/>
  <circle cx="104" cy="64" r="4.5" fill="#b91c1c"/>
  <circle cx="105.5" cy="62" r="1.8" fill="#ffffff"/>
</svg>
`);

// 菊石獸 (Omanyte) — ancient spiral fossil, darting swimmer
export const OMANYTE_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 175" fill="none">
  <defs>
    <linearGradient id="om-shell" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f5e6c8"/>
      <stop offset="55%" stop-color="#d6b98a"/>
      <stop offset="100%" stop-color="#9a7b4f"/>
    </linearGradient>
  </defs>
  <!-- Trailing tentacles -->
  <path d="M138 112 C164 116, 182 104, 194 114" stroke="#38bdf8" stroke-width="11" stroke-linecap="round"/>
  <path d="M136 126 C166 136, 184 128, 198 140" stroke="#0284c7" stroke-width="11" stroke-linecap="round"/>
  <path d="M126 136 C152 152, 168 158, 184 160" stroke="#38bdf8" stroke-width="10" stroke-linecap="round"/>
  <!-- Inner blue face peeking out -->
  <path d="M104 72 C144 74, 162 114, 144 142 C122 146, 94 134, 92 104 Z" fill="#0ea5e9" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <!-- Big iconic shell -->
  <path d="M24 94 C20 42, 68 14, 118 32 C146 42, 158 76, 144 112 C124 142, 46 146, 24 94 Z" fill="url(#om-shell)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Spiral swirl lines -->
  <path d="M44 92 C44 54, 86 38, 112 62 C126 76, 118 104, 96 106 C76 108, 66 90, 76 76 C84 66, 96 72, 92 84" stroke="#78350f" stroke-width="4.5" stroke-linecap="round"/>
  <!-- Wide glowing eyes -->
  <circle cx="136" cy="98" r="10.5" fill="#ffffff" stroke="#0f172a" stroke-width="3.5"/>
  <circle cx="139" cy="98" r="4.5" fill="#0f172a"/>
  <circle cx="140.5" cy="96" r="1.8" fill="#ffffff"/>
</svg>
`);

// 大鉗蟹 (Krabby) — bottom crawler
export const KRABBY_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 175" fill="none">
  <defs>
    <linearGradient id="kr-red" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fb7185"/>
      <stop offset="55%" stop-color="#ea580c"/>
      <stop offset="100%" stop-color="#c2410c"/>
    </linearGradient>
  </defs>
  <!-- Tall legs -->
  <path d="M68 124 L42 152 L48 164" stroke="#0f172a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M68 124 L42 152 L48 164" stroke="#fef3c7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M152 124 L178 152 L172 164" stroke="#0f172a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M152 124 L178 152 L172 164" stroke="#fef3c7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M90 132 L78 164 M130 132 L142 164" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
  <path d="M90 132 L78 164 M130 132 L142 164" stroke="#fed7aa" stroke-width="4" stroke-linecap="round"/>
  <!-- Giant Left Pincer -->
  <path d="M68 86 L42 64" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
  <path d="M18 38 C16 14, 52 12, 62 42 L44 46 L58 64 C38 74, 18 62, 18 38 Z" fill="url(#kr-red)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Giant Right Pincer -->
  <path d="M152 86 L178 64" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
  <path d="M202 38 C204 14, 168 12, 158 42 L176 46 L162 64 C182 74, 202 62, 202 38 Z" fill="url(#kr-red)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Body upper red shell -->
  <path d="M58 102 C58 66, 86 52, 110 52 C134 52, 162 66, 162 102 Z" fill="url(#kr-red)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Head spikes -->
  <path d="M84 56 L92 38 L102 54 L110 34 L118 54 L128 38 L136 56" fill="#ea580c" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
  <!-- Cream lower jaw/belly -->
  <path d="M58 102 C68 134, 152 134, 162 102 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Determined Krabby eyes -->
  <path d="M78 88 L98 94 L82 102 Z" fill="#ffffff" stroke="#0f172a" stroke-width="3"/>
  <circle cx="88" cy="94" r="3" fill="#0f172a"/>
  <path d="M142 88 L122 94 L138 102 Z" fill="#ffffff" stroke="#0f172a" stroke-width="3"/>
  <circle cx="132" cy="94" r="3" fill="#0f172a"/>
</svg>
`);

// 寶石海星 (Starmie) — glass_cleaner / edge cruiser
export const STARMIE_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none">
  <defs>
    <linearGradient id="st-purple" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c084fc"/>
      <stop offset="55%" stop-color="#7e22ce"/>
      <stop offset="100%" stop-color="#4c1d95"/>
    </linearGradient>
    <radialGradient id="st-core" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#fda4af"/>
      <stop offset="45%" stop-color="#e11d48"/>
      <stop offset="100%" stop-color="#881337"/>
    </radialGradient>
  </defs>
  <!-- Back offset star -->
  <g transform="rotate(36 100 100)">
    <path d="M100 12 L120 72 L184 74 L134 114 L152 174 L100 138 L48 174 L66 114 L16 74 L80 72 Z" fill="#581c87" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  </g>
  <!-- Front violet star -->
  <path d="M100 10 L122 70 L186 72 L135 112 L154 176 L100 138 L46 176 L65 112 L14 72 L78 70 Z" fill="url(#st-purple)" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
  <!-- Gold octagonal setting -->
  <polygon points="100,60 128,72 140,100 128,128 100,140 72,128 60,100 72,72" fill="#facc15" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  <!-- Glowing crimson gem core -->
  <circle cx="100" cy="100" r="27" fill="url(#st-core)" stroke="#0f172a" stroke-width="3.5"/>
  <!-- Specular glint -->
  <ellipse cx="90" cy="88" rx="7" ry="11" fill="#ffe4e6" opacity="0.72" transform="rotate(-25 90 88)"/>
</svg>
`);

export const MODE_ICON_SVG: Record<MovementMode, string> = {
  swimmer: MAGIKARP_SVG,
  jellyfish: TENTACOOL_SVG,
  ray: LAPRAS_SVG,
  seahorse: HORSEA_SVG,
  shrimp: OMANYTE_SVG,
  bottom_crawler: KRABBY_SVG,
  glass_cleaner: STARMIE_SVG,
};

export function createSampleCreatures(): Creature[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-magikarp',
      name: '鯉魚王',
      imageUrl: MAGIKARP_SVG,
      movementMode: 'swimmer',
      size: 'M',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-tentacool',
      name: '瑪瑙水母',
      imageUrl: TENTACOOL_SVG,
      movementMode: 'jellyfish',
      size: 'M',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-lapras',
      name: '拉普拉斯',
      imageUrl: LAPRAS_SVG,
      movementMode: 'ray',
      size: 'L',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-gyarados',
      name: '暴鯉龍',
      imageUrl: GYARADOS_SVG,
      movementMode: 'ray',
      size: 'L',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-horsea',
      name: '墨海馬',
      imageUrl: HORSEA_SVG,
      movementMode: 'seahorse',
      size: 'S',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-omanyte',
      name: '菊石獸',
      imageUrl: OMANYTE_SVG,
      movementMode: 'shrimp',
      size: 'S',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-krabby',
      name: '大鉗蟹',
      imageUrl: KRABBY_SVG,
      movementMode: 'bottom_crawler',
      size: 'S',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
    {
      id: 'sample-starmie',
      name: '寶石海星',
      imageUrl: STARMIE_SVG,
      movementMode: 'glass_cleaner',
      size: 'M',
      facingDirection: 'right',
      visible: true,
      isSample: true,
      createdAt: now,
    },
  ];
}
