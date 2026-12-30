import React, { useMemo } from 'react';
import { AquariumTheme, TimeOfDay } from '../types/aquarium';

interface AquariumSceneryProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
}

export const AquariumScenery: React.FC<AquariumSceneryProps> = ({ theme, timeOfDay }) => {
  const isNight = timeOfDay === 'night';

  const bubbles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 3.7 + (i % 4) * 1.4) % 98}%`,
        size: 4 + (i % 5) * 3.8,
        duration: `${8.5 + (i % 7) * 2.1}s`,
        delay: `-${(i * 1.4) % 12}s`,
        sway: `${(i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 6)}px`,
      })),
    []
  );

  const motes = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        id: i,
        left: `${(i * 4.9 + 2) % 97}%`,
        top: `${8 + ((i * 8.7) % 78)}%`,
        size: 2 + (i % 3) * 2,
        duration: `${6 + (i % 6) * 1.8}s`,
        delay: `-${(i * 0.8) % 8}s`,
      })),
    []
  );

  const waterGradient = useMemo(() => {
    if (isNight) {
      if (theme === 'shipwreck') {
        return 'radial-gradient(ellipse at 50% 0%, #0e3a5c 0%, #071e38 42%, #041124 78%, #020812 100%)';
      }
      if (theme === 'kelp') {
        return 'radial-gradient(ellipse at 50% 0%, #0a424d 0%, #052530 44%, #03151d 80%, #010a0f 100%)';
      }
      return 'radial-gradient(ellipse at 50% 0%, #103d6e 0%, #072042 40%, #041229 76%, #020817 100%)';
    }

    if (theme === 'shipwreck') {
      return 'radial-gradient(ellipse at 50% -10%, #2dd4bf 0%, #0e7490 28%, #0c4a6e 62%, #06253d 100%)';
    }
    if (theme === 'kelp') {
      return 'radial-gradient(ellipse at 50% -10%, #34d399 0%, #0d9488 26%, #115e59 58%, #042f2e 100%)';
    }
    return 'radial-gradient(ellipse at 50% -10%, #38bdf8 0%, #0369a1 32%, #1e3a8a 68%, #081c38 100%)';
  }, [theme, isNight]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden transition-all duration-1000"
      style={{ background: waterGradient }}
    >
      {/* Distant Shimmering Surface Portal */}
      <div
        className="absolute inset-x-0 top-0 h-[28%] opacity-75"
        style={{
          background: isNight
            ? 'radial-gradient(ellipse at 50% -20%, rgba(125,211,252,0.28) 0%, rgba(14,165,233,0.08) 45%, transparent 75%)'
            : 'radial-gradient(ellipse at 50% -20%, rgba(224,242,254,0.68) 0%, rgba(56,189,248,0.24) 48%, transparent 78%)',
        }}
      />

      {/* Dramatic Volumetric Deep-Sea God Rays */}
      <div className="absolute inset-0 overflow-hidden">
        {[
          { left: '6%', width: '11%', dur: '8.5s', delay: '0s' },
          { left: '22%', width: '16%', dur: '10.2s', delay: '-2.6s' },
          { left: '44%', width: '20%', dur: '9.4s', delay: '-4.2s' },
          { left: '68%', width: '14%', dur: '11s', delay: '-1.5s' },
          { left: '84%', width: '10%', dur: '8.8s', delay: '-3.1s' },
        ].map((ray, idx) => (
          <div
            key={idx}
            className="aqua-ray absolute -top-16 h-[92%]"
            style={
              {
                left: ray.left,
                width: ray.width,
                background: isNight
                  ? 'linear-gradient(180deg, rgba(125, 211, 252, 0.2) 0%, rgba(45, 212, 191, 0.05) 55%, rgba(14, 165, 233, 0) 100%)'
                  : 'linear-gradient(180deg, rgba(224, 242, 254, 0.42) 0%, rgba(56, 189, 248, 0.14) 55%, rgba(14, 165, 233, 0) 100%)',
                '--ray-dur': ray.dur,
                '--ray-delay': ray.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Far Distant Underwater Canyon / Trench Horizon (Parallax Layer 1) */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[6%] h-[52%] w-full opacity-90"
      >
        <path
          d="M0,120 L110,90 L210,165 L350,145 L460,210 L610,195 L740,235 L890,180 L1020,215 L1170,130 L1320,160 L1440,95 L1440,420 L0,420 Z"
          fill={isNight ? 'rgba(6, 20, 44, 0.72)' : 'rgba(8, 47, 94, 0.34)'}
        />
        {/* Distant underwater rock arch silhouette */}
        <path
          d="M520,295 C560,195 660,175 760,210 C820,232 855,268 880,315 L810,320 C790,262 735,232 668,242 C618,248 590,272 575,320 Z"
          fill={isNight ? 'rgba(5, 16, 36, 0.72)' : 'rgba(7, 42, 86, 0.28)'}
        />
      </svg>

      {/* Distant Ambient Silhouette Fish Schools (for vast biodiversity scale) */}
      <svg
        viewBox="0 0 1440 500"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-25"
      >
        <g fill={isNight ? '#38bdf8' : '#e0f2fe'}>
          {[
            [180, 145, 0.6],
            [215, 132, 0.45],
            [202, 160, 0.5],
            [240, 152, 0.4],
            [1120, 190, 0.55],
            [1155, 178, 0.42],
            [1142, 206, 0.48],
            [1185, 196, 0.38],
            [680, 110, 0.4],
            [708, 102, 0.34],
            [730, 118, 0.3],
          ].map(([cx, cy, s], i) => (
            <g key={i} transform={`translate(${cx}, ${cy}) scale(${s})`}>
              <path d="M-22,0 C-10,-12 12,-12 24,0 C12,12 -10,12 -22,0 Z M-18,0 L-34,-11 L-30,0 L-34,11 Z" />
            </g>
          ))}
        </g>
      </svg>

      {/* Midground Trench Ridges (Parallax Layer 2) */}
      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[5%] h-[38%] w-full"
      >
        <path
          d="M0,130 Q180,85 330,170 T690,210 T1060,165 T1440,120 L1440,360 L0,360 Z"
          fill={isNight ? 'rgba(4, 15, 34, 0.88)' : 'rgba(6, 38, 74, 0.56)'}
        />
      </svg>

      {/* Theme-Specific Deep-Sea Landmarks */}
      {theme === 'coral' && <HoennCoralCanyonDecor isNight={isNight} />}
      {theme === 'shipwreck' && <AncientRuinsDecor isNight={isNight} />}
      {theme === 'kelp' && <AbyssalKelpDecor isNight={isNight} />}

      {/* Bioluminescent Deep-Sea Plankton / Marine Snow */}
      <div className="absolute inset-0">
        {motes.map((m) => (
          <div
            key={m.id}
            className="aqua-mote absolute rounded-full"
            style={
              {
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                backgroundColor: isNight ? '#38bdf8' : '#bae6fd',
                boxShadow: isNight
                  ? '0 0 10px 2px rgba(56, 189, 248, 0.72)'
                  : '0 0 6px rgba(186, 230, 253, 0.45)',
                '--mote-dur': m.duration,
                '--mote-delay': m.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Deep Sea Rocky-Sandy Floor */}
      <div className="absolute inset-x-0 bottom-0 h-[16%] min-h-[82px]">
        <svg viewBox="0 0 1440 170" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="deep-floor-back" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={isNight ? '#0f2544' : '#1e4a73'} />
              <stop offset="100%" stopColor={isNight ? '#071226' : '#0f2c4a'} />
            </linearGradient>
            <linearGradient id="deep-floor-front" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={isNight ? '#1e3a5f' : '#2d5f85'} />
              <stop offset="100%" stopColor={isNight ? '#060e1c' : '#0b1e33'} />
            </linearGradient>
          </defs>
          <path
            d="M0,48 Q210,18 460,54 T960,46 T1440,34 L1440,170 L0,170 Z"
            fill="url(#deep-floor-back)"
          />
          <path
            d="M0,78 Q290,52 600,88 T1200,72 L1440,86 L1440,170 L0,170 Z"
            fill="url(#deep-floor-front)"
          />
          {/* Deep sea boulders & ridge lines */}
          <ellipse cx="160" cy="126" rx="34" ry="12" fill="#07182c" opacity="0.55" />
          <ellipse cx="470" cy="118" rx="22" ry="9" fill="#0b2440" opacity="0.5" />
          <ellipse cx="830" cy="132" rx="40" ry="13" fill="#07182c" opacity="0.55" />
          <ellipse cx="1170" cy="120" rx="28" ry="10" fill="#0b2440" opacity="0.5" />
          {/* Tiny glowing seafloor crystals */}
          <g className="aqua-glow">
            <polygon points="320,118 326,96 334,118" fill="#38bdf8" opacity="0.85" />
            <polygon points="334,120 342,102 348,120" fill="#2dd4bf" opacity="0.78" />
            <polygon points="1030,116 1036,92 1044,116" fill="#a78bfa" opacity="0.8" />
          </g>
        </svg>
      </div>

      {/* Thermal Vent / Ambient Rising Bubbles */}
      <div className="absolute inset-0 overflow-hidden">
        {bubbles.map((b) => (
          <div
            key={b.id}
            className="aqua-bubble absolute bottom-[-24px] rounded-full border"
            style={
              {
                left: b.left,
                width: b.size,
                height: b.size,
                borderColor: isNight ? 'rgba(56, 189, 248, 0.5)' : 'rgba(224, 242, 254, 0.58)',
                background: isNight
                  ? 'radial-gradient(circle at 30% 30%, rgba(125,211,252,0.5), rgba(14,165,233,0.06))'
                  : 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.75), rgba(186,230,253,0.08))',
                '--duration': b.duration,
                '--delay': b.delay,
                '--sway': b.sway,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Deep-Sea Atmospheric Vignette */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: isNight
            ? 'inset 0 0 180px rgba(2, 6, 23, 0.88)'
            : 'inset 0 0 140px rgba(4, 18, 40, 0.52)',
        }}
      />
    </div>
  );
};

// 豐緣珊瑚深谷 (Hoenn-inspired deep coral canyon with glowing sea crystals)
const HoennCoralCanyonDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => (
  <>
    {/* Left Deep Reef Cliff + Glowing Crystals */}
    <svg
      viewBox="0 0 360 360"
      className="absolute bottom-[6%] left-[-12px] h-[54%] w-auto max-w-[36%]"
      fill="none"
    >
      <path
        d="M0,120 L70,150 L125,210 L185,255 L260,340 L0,340 Z"
        fill={isNight ? '#0a1c36' : '#0f355c'}
      />
      {/* Glowing Sea Crystals */}
      <g className="aqua-glow">
        <polygon points="86,230 108,136 132,226" fill={isNight ? '#22d3ee' : '#38bdf8'} opacity="0.88" />
        <polygon points="118,244 148,176 164,244" fill={isNight ? '#34d399' : '#2dd4bf'} opacity="0.82" />
        <polygon points="58,248 76,188 94,250" fill={isNight ? '#818cf8' : '#60a5fa'} opacity="0.8" />
      </g>
      {/* Swaying Deep Sea Kelp */}
      <g className="aqua-sway" style={{ '--sway-dur': '5.5s' } as React.CSSProperties}>
        <path
          d="M42 340 C26 260, 62 190, 38 92"
          stroke={isNight ? '#0d9488' : '#0f766e'}
          strokeWidth="15"
          strokeLinecap="round"
        />
        <path
          d="M196 340 C216 280, 182 225, 208 164"
          stroke={isNight ? '#14b8a6' : '#0d9488'}
          strokeWidth="11"
          strokeLinecap="round"
        />
      </g>
      {/* Deep Fan Coral */}
      <path
        d="M214 336 L214 274 M214 294 L188 266 M214 286 L242 260"
        stroke={isNight ? '#e879f9' : '#f43f5e'}
        strokeWidth="12"
        strokeLinecap="round"
        opacity={isNight ? '0.82' : '0.78'}
      />
    </svg>

    {/* Right Deep Reef Cliff + Bioluminescent Coral */}
    <svg
      viewBox="0 0 380 360"
      className="absolute bottom-[6%] right-[-12px] h-[56%] w-auto max-w-[38%]"
      fill="none"
    >
      <path
        d="M380,96 L300,148 L242,218 L178,266 L108,340 L380,340 Z"
        fill={isNight ? '#091930' : '#0d2e52'}
      />
      <g className="aqua-glow">
        <polygon points="246,246 270,152 294,244" fill={isNight ? '#a78bfa' : '#818cf8'} opacity="0.88" />
        <polygon points="212,262 234,196 252,260" fill={isNight ? '#38bdf8' : '#22d3ee'} opacity="0.82" />
      </g>
      <g className="aqua-sway" style={{ '--sway-dur': '6.1s', '--sway-delay': '-1.8s' } as React.CSSProperties}>
        <path
          d="M332 340 C354 252, 308 182, 336 74"
          stroke={isNight ? '#0d9488' : '#0f766e'}
          strokeWidth="16"
          strokeLinecap="round"
        />
      </g>
      {/* Glowing Anemone Tubes */}
      <g className={isNight ? 'aqua-glow' : ''}>
        <rect x="148" y="264" width="18" height="72" rx="9" fill="#8b5cf6" opacity="0.85" />
        <rect x="172" y="236" width="20" height="100" rx="10" fill="#a855f7" opacity="0.88" />
        <rect x="198" y="274" width="16" height="62" rx="8" fill="#6366f1" opacity="0.85" />
      </g>
    </svg>
  </>
);

// 古代神殿遺跡 (Sunken ancient temple pillars + shipwreck + glowing relic)
const AncientRuinsDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => (
  <>
    {/* Ancient Submerged Stone Pillars */}
    <svg
      viewBox="0 0 1200 400"
      className="absolute bottom-[8%] left-[4%] h-[58%] w-auto max-w-[92%]"
      fill="none"
    >
      {/* Left Broken Pillar */}
      <rect x="86" y="130" width="46" height="250" rx="6" fill={isNight ? '#1e293b' : '#334155'} opacity="0.86" />
      <rect x="76" y="120" width="66" height="18" rx="4" fill={isNight ? '#334155' : '#475569'} />
      {/* Center Archway Pillars */}
      <rect x="330" y="96" width="52" height="284" rx="6" fill={isNight ? '#1e293b' : '#334155'} opacity="0.82" />
      <rect x="520" y="96" width="52" height="284" rx="6" fill={isNight ? '#1e293b' : '#334155'} opacity="0.82" />
      <rect x="308" y="74" width="286" height="28" rx="6" fill={isNight ? '#334155' : '#475569'} opacity="0.9" />
      {/* Glowing Ancient Rune Lines */}
      <path d="M356 146 L356 216 M546 146 L546 216" stroke="#38bdf8" strokeWidth="4" className="aqua-glow" />
      {/* Sunken Relic Monolith (subtle Poké-inspired emblem) */}
      <circle cx="451" cy="240" r="34" fill={isNight ? '#0f172a' : '#1e293b'} stroke="#38bdf8" strokeWidth="3.5" className="aqua-glow" />
      <path d="M417 240 L485 240" stroke="#38bdf8" strokeWidth="3.5" className="aqua-glow" />
      <circle cx="451" cy="240" r="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="3.5" className="aqua-glow" />
      {/* Distant Sunken Ship Hull */}
      <g transform="translate(760, 155) rotate(-6)">
        <rect x="140" y="10" width="12" height="140" fill="#1e293b" />
        <path d="M24 128 L272 128 L244 206 L52 206 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="5" />
        <circle cx="96" cy="162" r="11" fill="#38bdf8" opacity="0.45" />
        <circle cx="152" cy="162" r="11" fill="#38bdf8" opacity="0.45" />
        <circle cx="208" cy="162" r="11" fill="#38bdf8" opacity="0.45" />
      </g>
    </svg>
  </>
);

// 海藻幽谷森林 (Deep emerald towering kelp forest)
const AbyssalKelpDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => {
  const stalks = [
    { left: '3%', height: '86%', dur: '5.8s', delay: '0s', color: isNight ? '#0d9488' : '#059669' },
    { left: '11%', height: '72%', dur: '6.6s', delay: '-1.5s', color: isNight ? '#14b8a6' : '#0d9488' },
    { left: '20%', height: '78%', dur: '6.1s', delay: '-2.3s', color: isNight ? '#2dd4bf' : '#10b981' },
    { left: '74%', height: '74%', dur: '6.4s', delay: '-0.8s', color: isNight ? '#14b8a6' : '#0d9488' },
    { left: '84%', height: '88%', dur: '5.5s', delay: '-2.9s', color: isNight ? '#0d9488' : '#059669' },
    { left: '92%', height: '76%', dur: '6.8s', delay: '-1.1s', color: isNight ? '#2dd4bf' : '#10b981' },
  ];

  return (
    <>
      {stalks.map((s, idx) => (
        <div
          key={idx}
          className="aqua-sway absolute bottom-[7%]"
          style={
            {
              left: s.left,
              height: s.height,
              width: '58px',
              opacity: isNight ? 0.72 : 0.8,
              '--sway-dur': s.dur,
              '--sway-delay': s.delay,
            } as React.CSSProperties
          }
        >
          <svg viewBox="0 0 60 320" preserveAspectRatio="none" className="h-full w-full">
            <path
              d="M30,320 C12,260 48,200 24,130 C10,90 42,45 30,8"
              stroke={s.color}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
            />
            {[55, 110, 170, 230, 282].map((y, i) => (
              <ellipse
                key={y}
                cx={i % 2 === 0 ? 15 : 45}
                cy={y}
                rx="17"
                ry="8"
                transform={`rotate(${i % 2 === 0 ? -24 : 24} ${i % 2 === 0 ? 15 : 45} ${y})`}
                fill={s.color}
              />
            ))}
          </svg>
        </div>
      ))}
    </>
  );
};
