import React from 'react';
import { RefreshCw, Droplets } from 'lucide-react';

interface DirtyTankOverlayProps {
  active: boolean;
  onReload: () => void;
}

/**
 * Renders realistic murky green algae stains clinging to the glass
 * plus a persistent top-center prompt asking the trainer to change the water.
 */
export const DirtyTankOverlay: React.FC<DirtyTankOverlayProps> = ({ active, onReload }) => {
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {/* Subtle Murky Greenish Water Film */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(74, 124, 52, 0.14) 0%, rgba(54, 98, 42, 0.34) 72%, rgba(36, 70, 28, 0.56) 100%)',
        }}
      />

      {/* Organic Green Algae Stains on Glass Corners & Edges */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-75"
      >
        <defs>
          <radialGradient id="algae-1" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4d7c0f" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#3f6212" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#365314" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="algae-2" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#65a30d" stopOpacity="0.52" />
            <stop offset="60%" stopColor="#4d7c0f" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#365314" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Top-left mossy cluster */}
        <ellipse cx="90" cy="70" rx="220" ry="140" fill="url(#algae-1)" />
        <circle cx="240" cy="95" r="78" fill="url(#algae-2)" />
        <circle cx="150" cy="195" r="64" fill="url(#algae-2)" />

        {/* Top-right algae patch */}
        <ellipse cx="1350" cy="90" rx="210" ry="130" fill="url(#algae-1)" />
        <circle cx="1180" cy="80" r="72" fill="url(#algae-2)" />
        <circle cx="1320" cy="230" r="88" fill="url(#algae-2)" />

        {/* Left glass vertical smear */}
        <ellipse cx="32" cy="480" rx="115" ry="260" fill="url(#algae-1)" />
        <circle cx="120" cy="610" r="70" fill="url(#algae-2)" />

        {/* Right glass vertical smear */}
        <ellipse cx="1410" cy="520" rx="125" ry="270" fill="url(#algae-1)" />
        <circle cx="1300" cy="660" r="76" fill="url(#algae-2)" />

        {/* Bottom rim thick green buildup */}
        <ellipse cx="320" cy="880" rx="340" ry="110" fill="url(#algae-1)" />
        <ellipse cx="780" cy="890" rx="380" ry="120" fill="url(#algae-1)" />
        <ellipse cx="1190" cy="875" rx="310" ry="105" fill="url(#algae-1)" />

        {/* Subtle algae speck dots across the glass */}
        {[
          [210, 290, 14],
          [380, 140, 10],
          [520, 760, 16],
          [890, 180, 11],
          [1060, 710, 18],
          [1220, 380, 12],
          [690, 620, 10],
          [310, 520, 9],
          [980, 460, 11],
        ].map(([cx, cy, r], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} fill="#65a30d" opacity="0.32" />
        ))}
      </svg>

      {/* Persistent Top-Center Update Banner */}
      <div className="pointer-events-auto fixed top-4 left-1/2 z-[110] flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-lime-300/60 bg-slate-950/88 px-4 py-2.5 text-white shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-md">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-500/25 text-lime-300">
          <Droplets className="h-5 w-5 animate-pulse" />
        </div>
        <div className="min-w-0">
          <div className="font-display text-sm font-black tracking-wide text-lime-200 whitespace-nowrap">
            需要訓練家換水！
          </div>
          <div className="text-[11px] text-slate-300 whitespace-nowrap">
            偵測到水族箱有新版本，請重新整理
          </div>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="ml-1 flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 px-3.5 py-2 text-xs font-black text-slate-950 shadow-md transition hover:brightness-110 active:scale-95 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          立即換水
        </button>
      </div>
    </div>
  );
};
