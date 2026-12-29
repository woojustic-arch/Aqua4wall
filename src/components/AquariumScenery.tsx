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
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${(i * 4.3 + (i % 3) * 1.7) % 98}%`,
        size: 6 + (i % 5) * 4.5,
        duration: `${7.5 + (i % 7) * 1.8}s`,
        delay: `-${(i * 1.3) % 10}s`,
        sway: `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 7)}px`,
      })),
    []
  );

  const motes = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        left: `${(i * 5.7 + 3) % 96}%`,
        top: `${10 + ((i * 9.3) % 72)}%`,
        size: 3 + (i % 3) * 2.5,
        duration: `${5.5 + (i % 5) * 1.6}s`,
        delay: `-${(i * 0.9) % 6}s`,
      })),
    []
  );

  const waterGradient = useMemo(() => {
    if (isNight) {
      if (theme === 'shipwreck') {
        return 'linear-gradient(180deg, #071a33 0%, #0a2240 42%, #07192e 78%, #040d1a 100%)';
      }
      if (theme === 'kelp') {
        return 'linear-gradient(180deg, #042029 0%, #063038 45%, #052229 80%, #021217 100%)';
      }
      return 'linear-gradient(180deg, #082447 0%, #0c3563 40%, #082140 78%, #041024 100%)';
    }

    if (theme === 'shipwreck') {
      return 'linear-gradient(180deg, #22b8cf 0%, #0c8599 35%, #0b5d7a 72%, #083b54 100%)';
    }
    if (theme === 'kelp') {
      return 'linear-gradient(180deg, #38d9c0 0%, #0fa3a8 36%, #0d7480 72%, #084a54 100%)';
    }
    return 'linear-gradient(180deg, #48dbfb 0%, #0abde3 32%, #0984e3 68%, #06529c 100%)';
  }, [theme, isNight]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden transition-all duration-1000"
      style={{ background: waterGradient }}
    >
      {/* Animated Surface Wave Highlight */}
      <div className="absolute inset-x-0 top-0 h-20 opacity-65">
        <div className="aqua-surface-track flex w-[200%] h-full">
          <svg viewBox="0 0 1200 100" preserveAspectRatio="none" className="h-full w-1/2">
            <path
              d="M0,45 C150,82 300,12 450,46 C600,80 750,14 900,48 C1050,80 1125,20 1200,45 L1200,0 L0,0 Z"
              fill={isNight ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.34)'}
            />
          </svg>
          <svg viewBox="0 0 1200 100" preserveAspectRatio="none" className="h-full w-1/2">
            <path
              d="M0,45 C150,82 300,12 450,46 C600,80 750,14 900,48 C1050,80 1125,20 1200,45 L1200,0 L0,0 Z"
              fill={isNight ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.34)'}
            />
          </svg>
        </div>
      </div>

      {/* Sunlight / Moonlight God Rays */}
      <div className="absolute inset-0 overflow-hidden">
        {[
          { left: '8%', width: '13%', dur: '7.5s', delay: '0s' },
          { left: '28%', width: '18%', dur: '9.2s', delay: '-2.2s' },
          { left: '54%', width: '14%', dur: '8.4s', delay: '-4.1s' },
          { left: '76%', width: '16%', dur: '10s', delay: '-1.5s' },
        ].map((ray, idx) => (
          <div
            key={idx}
            className="aqua-ray absolute -top-12 h-[82%]"
            style={
              {
                left: ray.left,
                width: ray.width,
                background: isNight
                  ? 'linear-gradient(180deg, rgba(125, 211, 252, 0.16) 0%, rgba(56, 189, 248, 0.04) 55%, rgba(56, 189, 248, 0) 100%)'
                  : 'linear-gradient(180deg, rgba(255, 255, 255, 0.38) 0%, rgba(186, 230, 253, 0.12) 55%, rgba(255, 255, 255, 0) 100%)',
                '--ray-dur': ray.dur,
                '--ray-delay': ray.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Distant Silhouetted Reef Mountains */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[6%] h-[34%] w-full transition-opacity duration-1000"
      >
        <path
          d="M0,190 Q140,120 290,175 T620,155 T960,180 T1280,140 L1440,170 L1440,320 L0,320 Z"
          fill={isNight ? 'rgba(6, 30, 56, 0.72)' : 'rgba(6, 82, 156, 0.32)'}
        />
        <path
          d="M0,225 Q180,170 380,218 T760,196 T1120,222 T1440,188 L1440,320 L0,320 Z"
          fill={isNight ? 'rgba(5, 23, 44, 0.85)' : 'rgba(4, 65, 128, 0.42)'}
        />
      </svg>

      {/* Theme-Specific Midground Props */}
      {theme === 'coral' && <CoralReefDecor isNight={isNight} />}
      {theme === 'shipwreck' && <ShipwreckDecor isNight={isNight} />}
      {theme === 'kelp' && <KelpForestDecor isNight={isNight} />}

      {/* Floating Plankton / Bioluminescent Motes */}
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
                backgroundColor: isNight ? '#5eead4' : '#e0f2fe',
                boxShadow: isNight ? '0 0 10px 2px rgba(94, 234, 212, 0.75)' : 'none',
                '--mote-dur': m.duration,
                '--mote-delay': m.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Sandy Ocean Floor */}
      <div className="absolute inset-x-0 bottom-0 h-[15%] min-h-[76px]">
        <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="sand-back" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={isNight ? '#334155' : '#f6d58e'} />
              <stop offset="100%" stopColor={isNight ? '#1e293b' : '#e3b35c'} />
            </linearGradient>
            <linearGradient id="sand-front" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={isNight ? '#475569' : '#fbe3aa'} />
              <stop offset="100%" stopColor={isNight ? '#0f172a' : '#d9a44a'} />
            </linearGradient>
          </defs>
          <path
            d="M0,56 Q220,24 440,56 T920,52 T1440,42 L1440,160 L0,160 Z"
            fill="url(#sand-back)"
          />
          <path
            d="M0,84 Q280,58 580,88 T1180,76 L1440,90 L1440,160 L0,160 Z"
            fill="url(#sand-front)"
          />
          {/* Cute Pebbles */}
          <ellipse cx="140" cy="122" rx="18" ry="8" fill={isNight ? '#1e293b' : '#c98e38'} opacity="0.55" />
          <ellipse cx="420" cy="116" rx="14" ry="6" fill={isNight ? '#334155' : '#cb9442'} opacity="0.5" />
          <ellipse cx="780" cy="128" rx="22" ry="8" fill={isNight ? '#1e293b' : '#c48a34'} opacity="0.45" />
          <ellipse cx="1110" cy="118" rx="16" ry="7" fill={isNight ? '#334155' : '#d19b48'} opacity="0.5" />
          <ellipse cx="1310" cy="130" rx="20" ry="8" fill={isNight ? '#1e293b' : '#b88030'} opacity="0.5" />
          {/* Little Starfish on the sand */}
          <g transform="translate(270, 108) scale(0.75)">
            <path
              d="M0,-18 L5,-6 L18,-5 L8,4 L11,17 L0,10 L-11,17 L-8,4 L-18,-5 L-5,-6 Z"
              fill={isNight ? '#f472b6' : '#ff6b6b'}
              opacity={isNight ? '0.85' : '0.92'}
            />
          </g>
        </svg>
      </div>

      {/* Gently Rising Ambient Bubbles */}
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
                borderColor: isNight ? 'rgba(125, 211, 252, 0.5)' : 'rgba(255, 255, 255, 0.72)',
                background: isNight
                  ? 'radial-gradient(circle at 30% 30%, rgba(186,230,253,0.45), rgba(14,165,233,0.08))'
                  : 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.85), rgba(255,255,255,0.12))',
                '--duration': b.duration,
                '--delay': b.delay,
                '--sway': b.sway,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Subtle Vignette Frame */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: isNight
            ? 'inset 0 0 120px rgba(2, 6, 23, 0.7)'
            : 'inset 0 0 90px rgba(3, 105, 161, 0.28)',
        }}
      />
    </div>
  );
};

const CoralReefDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => (
  <>
    {/* Left Coral Cluster */}
    <svg
      viewBox="0 0 320 340"
      className="absolute bottom-[7%] left-[-10px] h-[44%] w-auto max-w-[34%]"
      fill="none"
    >
      {/* Seaweed */}
      <g className="aqua-sway" style={{ '--sway-dur': '4.8s' } as React.CSSProperties}>
        <path
          d="M58 330 C44 260, 74 200, 52 120 C48 100, 56 80, 62 70"
          stroke={isNight ? '#2dd4bf' : '#10b981'}
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M84 330 C102 270, 68 220, 96 146"
          stroke={isNight ? '#34d399' : '#34d399'}
          strokeWidth="13"
          strokeLinecap="round"
        />
      </g>
      {/* Branching pink coral */}
      <g className={isNight ? 'aqua-glow' : ''}>
        <path
          d="M148 330 L148 220 M148 258 L112 216 M112 216 L98 186 M112 216 L124 190 M148 238 L184 198 M184 198 L200 174 M148 220 L142 178"
          stroke={isNight ? '#f472b6' : '#ff6b81'}
          strokeWidth="22"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      {/* Orange brain coral */}
      <ellipse cx="222" cy="306" rx="54" ry="38" fill={isNight ? '#fb923c' : '#ff9f43'} />
      <path
        d="M192 298 Q206 286 220 298 T250 298"
        stroke={isNight ? '#ffedd5' : '#fff3cd'}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M198 314 Q212 302 226 314 T252 314"
        stroke={isNight ? '#ffedd5' : '#fff3cd'}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>

    {/* Right Coral Cluster */}
    <svg
      viewBox="0 0 340 340"
      className="absolute bottom-[7%] right-[-10px] h-[46%] w-auto max-w-[36%]"
      fill="none"
    >
      {/* Tall Seaweed */}
      <g className="aqua-sway" style={{ '--sway-dur': '5.6s', '--sway-delay': '-1.4s' } as React.CSSProperties}>
        <path
          d="M270 330 C294 250, 246 190, 276 92"
          stroke={isNight ? '#2dd4bf' : '#059669'}
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M236 330 C216 266, 250 212, 224 140"
          stroke={isNight ? '#5eead4' : '#34d399'}
          strokeWidth="14"
          strokeLinecap="round"
        />
      </g>
      {/* Purple tube coral */}
      <g className={isNight ? 'aqua-glow' : ''}>
        <rect x="136" y="218" width="24" height="106" rx="12" fill={isNight ? '#c084fc' : '#a855f7'} />
        <rect x="166" y="182" width="28" height="142" rx="14" fill={isNight ? '#e879f9' : '#c084fc'} />
        <rect x="198" y="232" width="22" height="92" rx="11" fill={isNight ? '#a78bfa' : '#9333ea'} />
        <ellipse cx="148" cy="218" rx="9" ry="4" fill="#581c87" />
        <ellipse cx="180" cy="182" rx="11" ry="4.5" fill="#581c87" />
        <ellipse cx="209" cy="232" rx="8" ry="3.5" fill="#581c87" />
      </g>
      {/* Yellow fan coral */}
      <ellipse cx="96" cy="306" rx="46" ry="32" fill={isNight ? '#facc15' : '#fbbf24'} />
      <circle cx="80" cy="296" r="6" fill="#fef9c3" opacity="0.7" />
      <circle cx="102" cy="290" r="5" fill="#fef9c3" opacity="0.7" />
      <circle cx="116" cy="304" r="6" fill="#fef9c3" opacity="0.7" />
    </svg>
  </>
);

const ShipwreckDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => (
  <>
    {/* Sunken Ship Silhouette */}
    <svg
      viewBox="0 0 600 340"
      className="absolute bottom-[8%] left-[8%] h-[48%] w-auto max-w-[65%]"
      fill="none"
    >
      <g transform="rotate(-7 300 220)">
        {/* Mast */}
        <rect x="260" y="34" width="16" height="220" rx="6" fill={isNight ? '#1e293b' : '#5c3d2e'} />
        <rect x="176" y="88" width="184" height="12" rx="5" fill={isNight ? '#1e293b' : '#6f4a38'} />
        {/* Tattered Sail */}
        <path
          d="M192 98 C206 146, 200 176, 224 190 L256 172 L286 192 L322 170 L346 184 C340 144, 344 114, 348 98 Z"
          fill={isNight ? '#334155' : '#d6d3d1'}
          opacity={isNight ? '0.45' : '0.68'}
        />
        {/* Wooden Hull */}
        <path
          d="M84 206 L516 206 L468 308 L138 308 Z"
          fill={isNight ? '#1e293b' : '#6f432c'}
          stroke={isNight ? '#0f172a' : '#4a2a19'}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {/* Portholes */}
        {[190, 260, 330, 400].map((cx) => (
          <circle
            key={cx}
            cx={cx}
            cy="252"
            r="16"
            fill={isNight ? '#38bdf8' : '#0c4a6e'}
            opacity={isNight ? '0.45' : '0.72'}
            stroke={isNight ? '#475569' : '#9a6b49'}
            strokeWidth="5"
          />
        ))}
      </g>
    </svg>

    {/* Treasure Chest */}
    <svg
      viewBox="0 0 180 140"
      className="absolute bottom-[8%] right-[12%] h-[22%] w-auto"
      fill="none"
    >
      <path d="M24 66 L156 66 L150 124 L30 124 Z" fill="#7c4a2d" stroke="#451a03" strokeWidth="5" />
      <path d="M20 66 C26 24, 154 24, 160 66 Z" fill="#925835" stroke="#451a03" strokeWidth="5" />
      {/* Gold trim & lock */}
      <rect x="78" y="60" width="24" height="28" rx="4" fill="#fbbf24" stroke="#78350f" strokeWidth="3.5" />
      <circle
        cx="90"
        cy="74"
        r="5"
        fill="#78350f"
      />
      {/* Glowing Treasure Sparkle */}
      <circle
        cx="90"
        cy="56"
        r="24"
        fill="#fef08a"
        opacity={isNight ? '0.35' : '0.25'}
        className="aqua-glow"
      />
    </svg>
  </>
);

const KelpForestDecor: React.FC<{ isNight: boolean }> = ({ isNight }) => {
  const stalks = [
    { left: '4%', height: '78%', dur: '5.4s', delay: '0s', color: isNight ? '#2dd4bf' : '#10b981' },
    { left: '12%', height: '62%', dur: '6.2s', delay: '-1.5s', color: isNight ? '#34d399' : '#059669' },
    { left: '22%', height: '70%', dur: '5.8s', delay: '-2.3s', color: isNight ? '#5eead4' : '#34d399' },
    { left: '72%', height: '66%', dur: '6.0s', delay: '-0.8s', color: isNight ? '#34d399' : '#059669' },
    { left: '84%', height: '82%', dur: '5.1s', delay: '-2.9s', color: isNight ? '#2dd4bf' : '#10b981' },
    { left: '92%', height: '68%', dur: '6.5s', delay: '-1.1s', color: isNight ? '#5eead4' : '#34d399' },
  ];

  return (
    <>
      {stalks.map((s, idx) => (
        <div
          key={idx}
          className="aqua-sway absolute bottom-[8%]"
          style={
            {
              left: s.left,
              height: s.height,
              width: '54px',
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
              opacity={isNight ? '0.8' : '0.88'}
            />
            {[60, 115, 175, 235, 285].map((y, i) => (
              <ellipse
                key={y}
                cx={i % 2 === 0 ? 16 : 44}
                cy={y}
                rx="16"
                ry="8"
                transform={`rotate(${i % 2 === 0 ? -24 : 24} ${i % 2 === 0 ? 16 : 44} ${y})`}
                fill={s.color}
                opacity="0.82"
              />
            ))}
          </svg>
        </div>
      ))}
    </>
  );
};
