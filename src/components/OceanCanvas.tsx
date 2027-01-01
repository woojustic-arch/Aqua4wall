import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  AquariumTheme,
  SURFACE_OCEAN_ITEMS,
  SURFACE_POKEBALLS,
  SurfaceItemMeta,
  TimeOfDay,
  WATERLINE_RATIO,
} from '../types/aquarium';

export interface OceanCanvasHandle {
  triggerSplash: (xPx: number, intensity?: number) => void;
  startTankTransition: (nextTheme: AquariumTheme) => void;
  spawnBubble: (xPct: number, yPct: number, count?: number, sizeScale?: number) => void;
  triggerMagmaFlare: () => void;
  boostWaterfall: () => void;
}

interface OceanCanvasProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
  floatingPropCount: number;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  waterLevelPctRef: React.MutableRefObject<number>;
  backdropRef?: React.RefObject<HTMLDivElement | null>;
  midgroundRef?: React.RefObject<HTMLDivElement | null>;
  onSwapBackdropTheme: (nextTheme: AquariumTheme) => void;
  onTransitionComplete: () => void;
  onPouringChange?: (pouring: boolean) => void;
  onSpouterVisibleChange?: (visible: boolean) => void;
  powerSaveMode?: boolean;
  isPouringOverlay?: boolean;
  transparentSky?: boolean;
  foregroundOnly?: boolean;
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface WaveImpulse {
  x: number;
  age: number;
  strength: number;
}

interface Bubble {
  x: number; // 0..1 viewport width
  y: number; // 0..1 viewport height
  r: number;
  speed: number;
  swayAmp: number;
  swayPhase: number;
  alpha: number;
  tier: 'mid' | 'giant';
}

interface CloudPuff {
  ox: number; // -0.5..0.5 fraction of width
  oy: number; // px offset from cloud base
  rx: number; // fraction of width
  ry: number; // px
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  speed: number;
  kind: 'cumulus' | 'stratocumulus' | 'cirrus';
  puffs: CloudPuff[];
  layer: 'far' | 'near';
}

interface Seabird {
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  wingPhase: number;
  scale: number;
}

interface SurfaceLandmass {
  kind: 'island' | 'rock';
  x: number;
  scale: number;
  hasPalm?: boolean;
  hasLighthouse?: boolean;
  palmLean?: number;
  rockSeed: number;
}

interface FloatingProp {
  id: string;
  item: SurfaceItemMeta;
  x: number;
  scale: number;
  driftSpeed: number;
  phase: number;
}

interface FishSchool {
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  members: Array<{ ox: number; oy: number; s: number }>;
}

interface KelpBlade {
  x: number;
  height: number;
  segments: number;
  phase: number;
  stemWidth: number;
  leafScale: number;
  speed: number;
}

interface CausticPatch {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function mix3(
  dayVal: [number, number, number],
  sunsetVal: [number, number, number],
  nightVal: [number, number, number],
  wDay: number,
  wSunset: number,
  wNight: number,
  alpha = 1
): string {
  const r = Math.round(dayVal[0] * wDay + sunsetVal[0] * wSunset + nightVal[0] * wNight);
  const g = Math.round(dayVal[1] * wDay + sunsetVal[1] * wSunset + nightVal[1] * wNight);
  const b = Math.round(dayVal[2] * wDay + sunsetVal[2] * wSunset + nightVal[2] * wNight);
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDiverseClouds(layer: 'far' | 'near', count: number): Cloud[] {
  const clouds: Cloud[] = [];
  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    const kind: Cloud['kind'] =
      layer === 'far'
        ? roll < 0.45
          ? 'cirrus'
          : roll < 0.78
          ? 'stratocumulus'
          : 'cumulus'
        : roll < 0.65
        ? 'cumulus'
        : 'stratocumulus';

    const puffs: CloudPuff[] = [];
    if (kind === 'cumulus') {
      const n = 4 + Math.floor(Math.random() * 4);
      const peakIdx = Math.floor(Math.random() * n);
      for (let p = 0; p < n; p++) {
        const t = n === 1 ? 0 : p / (n - 1) - 0.5;
        const distFromPeak = Math.abs(p - peakIdx) / n;
        const hFactor = Math.max(0.38, 1 - distFromPeak * 1.45);
        puffs.push({
          ox: t * (0.72 + Math.random() * 0.14),
          oy: -hFactor * (11 + Math.random() * 7),
          rx: 0.16 + Math.random() * 0.14,
          ry: 9 + hFactor * (11 + Math.random() * 7),
        });
      }
    } else if (kind === 'stratocumulus') {
      const n = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < n; p++) {
        const t = p / (n - 1) - 0.5;
        puffs.push({
          ox: t * 0.76 + (Math.random() - 0.5) * 0.08,
          oy: (Math.random() - 0.5) * 5 - 3,
          rx: 0.22 + Math.random() * 0.16,
          ry: 6 + Math.random() * 6,
        });
      }
    } else {
      // wispy cirrus streaks
      const n = 3 + Math.floor(Math.random() * 2);
      for (let p = 0; p < n; p++) {
        puffs.push({
          ox: (p - n / 2) * 0.26 + (Math.random() - 0.5) * 0.1,
          oy: (Math.random() - 0.5) * 9,
          rx: 0.28 + Math.random() * 0.2,
          ry: 2.2 + Math.random() * 2.5,
        });
      }
    }

    clouds.push({
      x: (i / count + Math.random() * 0.12) % 1.2 - 0.1,
      y: layer === 'far' ? 0.022 + Math.random() * 0.055 : 0.05 + Math.random() * 0.055,
      w: kind === 'cirrus' ? 140 + Math.random() * 120 : 92 + Math.random() * 118,
      speed: layer === 'far' ? 0.0018 + Math.random() * 0.0018 : 0.004 + Math.random() * 0.0032,
      kind,
      puffs,
      layer,
    });
  }
  return clouds;
}

function generateSurfaceLandmasses(): SurfaceLandmass[] {
  return [
    {
      kind: 'island',
      x: 0.17 + Math.random() * 0.12,
      scale: 0.86 + Math.random() * 0.24,
      hasPalm: true,
      hasLighthouse: Math.random() > 0.45,
      palmLean: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 10),
      rockSeed: Math.random() * 100,
    },
    {
      kind: 'rock',
      x: 0.56 + Math.random() * 0.16,
      scale: 0.8 + Math.random() * 0.28,
      rockSeed: Math.random() * 100,
    },
    {
      kind: 'rock',
      x: 0.82 + Math.random() * 0.09,
      scale: 0.55 + Math.random() * 0.24,
      rockSeed: Math.random() * 100,
    },
  ];
}

function pickSurfaceItems(targetCount: number): SurfaceItemMeta[] {
  if (targetCount <= 0) return [];
  const balls = shuffle(SURFACE_POKEBALLS);
  const items = shuffle(SURFACE_OCEAN_ITEMS);
  const result: SurfaceItemMeta[] = [];

  // Guarantee varied Poké Balls (up to 3 when count >= 3, or fill all if <= 3)
  const guaranteedBalls = Math.min(3, targetCount);
  for (let i = 0; i < guaranteedBalls; i++) {
    result.push(balls[i % balls.length]);
  }

  // Remaining slots mix varied official ocean items + extra distinct Poké Balls
  const extras = shuffle([...items, ...balls.slice(3)]);
  let idx = 0;
  while (result.length < targetCount) {
    result.push(extras[idx % extras.length]);
    idx++;
  }
  return shuffle(result);
}

function createFloatingProp(item: SurfaceItemMeta, index: number, total: number): FloatingProp {
  const spread = total <= 1 ? 0.5 : 0.08 + (index / (total - 1)) * 0.84;
  return {
    id: `prop-${item.id}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    item,
    x: Math.max(0.05, Math.min(0.95, spread + (Math.random() - 0.5) * 0.08)),
    scale: item.kind === 'ball' ? 0.96 + Math.random() * 0.2 : 0.92 + Math.random() * 0.24,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.0028 + Math.random() * 0.0038),
    phase: Math.random() * Math.PI * 2,
  };
}

export const OceanCanvas = forwardRef<OceanCanvasHandle, OceanCanvasProps>(
  (
    {
      theme,
      timeOfDay,
      floatingPropCount,
      parallaxRef,
      waterLevelPctRef,
      backdropRef,
      midgroundRef,
      onSwapBackdropTheme,
      onTransitionComplete,
      onPouringChange,
      onSpouterVisibleChange,
      powerSaveMode = false,
      isPouringOverlay = false,
      transparentSky = false,
      foregroundOnly = false,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const themeRef = useRef(theme);
    const timeRef = useRef(timeOfDay);
    const propCountRef = useRef(floatingPropCount);
    const swapCbRef = useRef(onSwapBackdropTheme);
    const doneCbRef = useRef(onTransitionComplete);
    const pourCbRef = useRef(onPouringChange);
    const spouterCbRef = useRef(onSpouterVisibleChange);
    const powerSaveRef = useRef(powerSaveMode);
    const pouringOverlayRef = useRef(isPouringOverlay);
    const lastPouringRef = useRef(false);
    const lastSpouterRef = useRef(false);

    themeRef.current = theme;
    timeRef.current = timeOfDay;
    propCountRef.current = floatingPropCount;
    swapCbRef.current = onSwapBackdropTheme;
    doneCbRef.current = onTransitionComplete;
    pourCbRef.current = onPouringChange;
    spouterCbRef.current = onSpouterVisibleChange;
    powerSaveRef.current = powerSaveMode;
    pouringOverlayRef.current = isPouringOverlay;

    const splashesRef = useRef<SplashDroplet[]>([]);
    const waveSprayRef = useRef<SplashDroplet[]>([]);
    const waveImpulsesRef = useRef<WaveImpulse[]>([]);
    const bubblesRef = useRef<Bubble[]>([]);
    const propsRef = useRef<FloatingProp[]>([]);
    const spriteCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const magmaFlareRef = useRef(0);
    const waterfallBoostRef = useRef(0);

    const transRef = useRef<{
      active: boolean;
      elapsed: number;
      swapped: boolean;
      nextTheme: AquariumTheme;
    }>({
      active: false,
      elapsed: 0,
      swapped: false,
      nextTheme: theme,
    });

    // Preload official PokeAPI item pixel sprites once
    useEffect(() => {
      if (foregroundOnly) return;
      const all = [...SURFACE_POKEBALLS, ...SURFACE_OCEAN_ITEMS];
      for (const item of all) {
        if (spriteCacheRef.current.has(item.id)) continue;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = item.imageUrl;
        spriteCacheRef.current.set(item.id, img);
      }
    }, [foregroundOnly]);

    // Dynamically adjust floating prop pool whenever user changes the slider
    useEffect(() => {
      if (foregroundOnly) return;
      const target = Math.max(0, Math.min(12, Math.round(floatingPropCount)));
      const current = propsRef.current;
      if (target === current.length) return;
      if (target < current.length) {
        propsRef.current = current.slice(0, target);
      } else {
        const picked = pickSurfaceItems(target);
        const next = [...current];
        const existingIds = new Set(current.map((p) => p.item.id));
        const unused = picked.filter((i) => !existingIds.has(i.id));
        const pool = unused.length > 0 ? unused : picked;
        let idx = 0;
        while (next.length < target) {
          const item = pool[idx % pool.length];
          next.push(createFloatingProp(item, next.length, target));
          idx++;
        }
        propsRef.current = next;
      }
    }, [floatingPropCount, foregroundOnly]);

    useImperativeHandle(ref, () => ({
      triggerSplash(xPx: number, intensity = 1) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const h = canvas.clientHeight || window.innerHeight;
        const waterY = h * (waterLevelPctRef.current / 100);
        const count = Math.round(14 + intensity * 14);
        for (let i = 0; i < count; i++) {
          const spread = (Math.random() - 0.5) * 2.0;
          const speed = (120 + Math.random() * 210) * Math.min(1.6, 0.75 + intensity * 0.35);
          splashesRef.current.push({
            x: xPx + (Math.random() - 0.5) * 24,
            y: waterY + 2,
            vx: spread * (85 + Math.random() * 110),
            vy: -speed * (0.55 + Math.random() * 0.55),
            r: 2.5 + Math.random() * 5.2,
            alpha: 0.95,
          });
        }
        waveImpulsesRef.current.push({
          x: xPx,
          age: 0,
          strength: Math.min(1.8, intensity),
        });
      },
      startTankTransition(nextTheme: AquariumTheme) {
        transRef.current = {
          active: true,
          elapsed: 0,
          swapped: false,
          nextTheme,
        };
      },
      spawnBubble(xPct: number, yPct: number, count = 1, sizeScale = 1) {
        if (bubblesRef.current.length > 42) return;
        for (let i = 0; i < count; i++) {
          bubblesRef.current.push({
            x: xPct / 100 + (Math.random() - 0.5) * 0.012,
            y: yPct / 100 + (Math.random() - 0.5) * 0.01,
            r: (1.4 + Math.random() * 2.4) * sizeScale,
            speed: 0.055 + Math.random() * 0.045,
            swayAmp: 0.004 + Math.random() * 0.005,
            swayPhase: Math.random() * Math.PI * 2,
            alpha: 0.58 + Math.random() * 0.32,
            tier: 'mid',
          });
        }
      },
      triggerMagmaFlare() {
        magmaFlareRef.current = 1.0;
      },
      boostWaterfall() {
        waterfallBoostRef.current = 1.0;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight;
        const wy = h * (waterLevelPctRef.current / 100);
        for (let i = 0; i < 16; i++) {
          splashesRef.current.push({
            x: w * (0.6 + Math.random() * 0.28),
            y: wy,
            vx: -120 - Math.random() * 260,
            vy: -130 - Math.random() * 210,
            r: 2.5 + Math.random() * 4.5,
            alpha: 0.96,
          });
        }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const landmasses = generateSurfaceLandmasses();
      if (!foregroundOnly && propsRef.current.length === 0 && propCountRef.current > 0) {
        const picked = pickSurfaceItems(propCountRef.current);
        propsRef.current = picked.map((item, i) => createFloatingProp(item, i, picked.length));
      }

      const farClouds = buildDiverseClouds('far', 5);
      const nearClouds = buildDiverseClouds('near', 4);

      const seabirds: Seabird[] = Array.from({ length: 4 }, (_, i) => ({
        x: Math.random(),
        y: 0.03 + i * 0.022 + Math.random() * 0.015,
        speed: 0.018 + Math.random() * 0.014,
        dir: i % 2 === 0 ? 1 : -1,
        wingPhase: Math.random() * Math.PI * 2,
        scale: 0.65 + Math.random() * 0.4,
      }));

      const stars = Array.from({ length: 52 }, () => ({
        x: Math.random(),
        y: Math.random() * (WATERLINE_RATIO - 0.022),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));
      let shootingStar: { x: number; y: number; vx: number; vy: number; age: number; maxAge: number } | null = null;
      let nextStarIn = 5 + Math.random() * 10;

      // Reduced ambient foreground bubbles so they stay subtle & never distract from fish!
      const giantBubbles: Bubble[] = Array.from({ length: 3 }, () => ({
        x: Math.random(),
        y: WATERLINE_RATIO + Math.random() * (1 - WATERLINE_RATIO),
        r: 16 + Math.random() * 16,
        speed: 0.044 + Math.random() * 0.022,
        swayAmp: 0.015,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.28,
        tier: 'giant',
      }));

      const motes = Array.from({ length: 44 }, () => ({
        x: Math.random(),
        y: WATERLINE_RATIO + 0.03 + Math.random() * (0.95 - WATERLINE_RATIO),
        r: 0.9 + Math.random() * 2.0,
        speedX: (Math.random() - 0.5) * 0.006,
        speedY: -0.002 + Math.random() * 0.004,
        phase: Math.random() * Math.PI * 2,
      }));

      const causticPatches: CausticPatch[] = Array.from({ length: 10 }, (_, i) => ({
        cx: ((i % 7) + 0.5) / 7 + (Math.random() - 0.5) * 0.08,
        cy: 0.68 + Math.floor(i / 7) * 0.1 + (Math.random() - 0.5) * 0.05,
        rx: 0.065 + Math.random() * 0.05,
        ry: 0.026 + Math.random() * 0.018,
        speed: 0.6 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      }));

      const schools: FishSchool[] = Array.from({ length: 2 }, (_, idx) => {
        const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
        return {
          x: Math.random(),
          y: WATERLINE_RATIO + 0.18 + idx * 0.2,
          speed: 0.012 + Math.random() * 0.008,
          dir,
          members: Array.from({ length: 5 }, () => ({
            ox: (Math.random() - 0.5) * 80,
            oy: (Math.random() - 0.5) * 26,
            s: 0.55 + Math.random() * 0.45,
          })),
        };
      });

      const fgKelp: KelpBlade[] = [
        { x: 0.015, height: 0.52, segments: 12, phase: 0.6, stemWidth: 8.5, leafScale: 1.75, speed: 0.85 },
        { x: 0.065, height: 0.34, segments: 9, phase: 2.2, stemWidth: 6.5, leafScale: 1.4, speed: 1.0 },
        { x: 0.935, height: 0.36, segments: 9, phase: 1.3, stemWidth: 6.5, leafScale: 1.45, speed: 0.95 },
        { x: 0.985, height: 0.56, segments: 13, phase: 2.9, stemWidth: 9, leafScale: 1.85, speed: 0.8 },
      ];

      let width = 0;
      let height = 0;
      const resize = () => {
        const rawDpr = window.devicePixelRatio || 1;
        const maxDpr = powerSaveRef.current ? 1.0 : 1.5;
        const dpr = Math.min(maxDpr, rawDpr);
        width = canvas.clientWidth || window.innerWidth;
        height = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);

      let wDay = timeRef.current === 'day' ? 1 : 0;
      let wSunset = timeRef.current === 'sunset' ? 1 : 0;
      let wNight = timeRef.current === 'night' ? 1 : 0;
      let smoothPx = 0;
      let smoothPy = 0;
      let rafId = 0;
      let last = performance.now();

      const getWaveY = (x: number, waterY: number, t: number, ampScale = 1) => {
        // Trochoidal-style wave shaping: sharper rising crests & broader relaxed troughs!
        const s1 = Math.sin(x * 0.011 + t * 1.45);
        const s2 = Math.sin(x * 0.024 - t * 1.05);
        const s3 = Math.sin(x * 0.0055 + t * 0.72);
        const w1 = s1 - 0.34 * s1 * s1;
        const w2 = s2 - 0.28 * s2 * s2;
        let y = waterY + (w1 * 6.4 + w2 * 3.0 + s3 * 3.2) * ampScale;

        for (const imp of waveImpulsesRef.current) {
          const dist = Math.abs(x - imp.x);
          if (dist < 280) {
            const decay = Math.exp(-imp.age * 2.4) * Math.exp(-dist * 0.012);
            y += Math.sin(dist * 0.09 - imp.age * 16) * 14 * imp.strength * decay;
          }
        }
        return y;
      };

      const drawOrganicKelp = (
        k: KelpBlade,
        t: number,
        offsetX: number,
        offsetY: number,
        stemColor: string,
        leafColor: string,
        rimColor: string
      ) => {
        const baseWaterY = height * WATERLINE_RATIO;
        const baseX = k.x * width + offsetX;
        const baseY = height * 1.02 + offsetY;
        const totalH = (height - baseWaterY) * k.height;
        const segH = totalH / k.segments;

        const pts: Array<{ x: number; y: number; ang: number }> = [];
        for (let s = 0; s <= k.segments; s++) {
          const ratio = s / k.segments;
          const sway =
            Math.sin(t * k.speed + k.phase - s * 0.56) * (ratio * ratio * 38) +
            Math.sin(t * 0.42 + k.phase) * (ratio * 10);
          pts.push({ x: baseX + sway, y: baseY - s * segH, ang: 0 });
        }
        for (let s = 0; s < pts.length; s++) {
          const prev = pts[Math.max(0, s - 1)];
          const next = pts[Math.min(pts.length - 1, s + 1)];
          pts[s].ang = Math.atan2(next.y - prev.y, next.x - prev.x);
        }
        for (let s = 2; s <= k.segments; s++) {
          const p = pts[s];
          const side = s % 2 === 0 ? 1 : -1;
          const leafLen = (19 + Math.sin(s * 0.9) * 5) * k.leafScale * (1 - (s / k.segments) * 0.24);
          const leafW = leafLen * 0.34;
          const leafFlutter = Math.sin(t * (k.speed * 1.5) + k.phase - s * 0.75) * 0.2;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.ang + side * 0.92 + leafFlutter);
          ctx.fillStyle = s % 3 === 0 ? rimColor : leafColor;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(leafLen * 0.32, -leafW, leafLen * 0.72, -leafW * 0.65, leafLen, 0);
          ctx.bezierCurveTo(leafLen * 0.72, leafW * 0.65, leafLen * 0.32, leafW, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = stemColor;
        ctx.lineCap = 'round';
        for (let s = 0; s < pts.length - 1; s++) {
          ctx.lineWidth = k.stemWidth * (1 - (s / pts.length) * 0.55);
          ctx.beginPath();
          ctx.moveTo(pts[s].x, pts[s].y);
          ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
          ctx.stroke();
        }
        ctx.restore();
      };

      const drawCloud = (c: Cloud, t: number, pSkyX: number, pSkyY: number, wd: number, ws: number, wn: number) => {
        const cx = c.x * width + pSkyX * (c.layer === 'near' ? 1.3 : 0.7);
        const cy = c.y * height + pSkyY + Math.sin(t * 0.25 + c.y * 20) * 1.8;

        const baseAlpha = c.kind === 'cirrus' ? 0.36 : c.layer === 'near' ? 0.86 : 0.58;
        const alpha = (wd + ws * 0.95 + wn * 0.2) * baseAlpha;
        if (alpha <= 0.03) return;

        const topCol = mix3([255, 255, 255], [255, 232, 198], [148, 163, 184], wd, ws, wn);
        const midCol = mix3([232, 246, 255], [253, 168, 128], [100, 116, 139], wd, ws, wn);
        const botCol = mix3([182, 222, 248], [218, 92, 112], [51, 65, 85], wd, ws, wn);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Soft shaded underside
        const grad = ctx.createLinearGradient(cx, cy - 28, cx, cy + 12);
        grad.addColorStop(0, topCol);
        grad.addColorStop(0.58, midCol);
        grad.addColorStop(1, botCol);
        ctx.fillStyle = grad;

        for (const p of c.puffs) {
          ctx.beginPath();
          ctx.ellipse(cx + p.ox * c.w, cy + p.oy, p.rx * c.w, p.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sunlit top rim highlight for cumulus clouds
        if (c.kind === 'cumulus' && wd + ws > 0.2) {
          ctx.globalAlpha = alpha * 0.65;
          ctx.fillStyle = mix3([255, 255, 255], [255, 244, 214], [203, 213, 225], wd, ws, wn);
          for (const p of c.puffs) {
            ctx.beginPath();
            ctx.ellipse(
              cx + p.ox * c.w - 1,
              cy + p.oy - p.ry * 0.28,
              p.rx * c.w * 0.72,
              p.ry * 0.52,
              0,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
        ctx.restore();
      };

      const drawDistantHorizon = (waterY: number, pSkyX: number, wd: number, ws: number, wn: number) => {
        const curTheme = themeRef.current;
        const mH = Math.min(92, Math.max(54, height * WATERLINE_RATIO * 0.68));
        ctx.save();

        if (curTheme === 'aurora') {
          // Tall jagged snow-capped glacial mountain range
          ctx.fillStyle = mix3([58, 124, 168], [84, 92, 148], [18, 38, 72], wd, ws, wn, 0.72);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.lineTo(width * 0.08 + pSkyX * 0.25, waterY - mH * 0.92);
          ctx.lineTo(width * 0.17 + pSkyX * 0.25, waterY - mH * 0.36);
          ctx.lineTo(width * 0.27 + pSkyX * 0.25, waterY - mH * 1.12);
          ctx.lineTo(width * 0.38 + pSkyX * 0.25, waterY - mH * 0.28);
          ctx.lineTo(width * 0.5 + pSkyX * 0.25, waterY - mH * 0.68);
          ctx.lineTo(width * 0.64 + pSkyX * 0.25, waterY - mH * 0.25);
          ctx.lineTo(width * 0.76 + pSkyX * 0.25, waterY - mH * 1.05);
          ctx.lineTo(width * 0.87 + pSkyX * 0.25, waterY - mH * 0.42);
          ctx.lineTo(width * 0.96 + pSkyX * 0.25, waterY - mH * 0.78);
          ctx.lineTo(width + 40, waterY + 10);
          ctx.closePath();
          ctx.fill();

          // Snow caps along sunlit ridges
          ctx.fillStyle = mix3([240, 249, 255], [224, 218, 252], [186, 222, 248], wd, ws, wn, 0.68);
          [
            [0.08, 0.92],
            [0.27, 1.12],
            [0.76, 1.05],
          ].forEach(([px, hF]) => {
            const tx = width * px + pSkyX * 0.25;
            const ty = waterY - mH * hF;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - 24, ty + 24);
            ctx.lineTo(tx - 6, ty + 16);
            ctx.lineTo(tx + 8, ty + 22);
            ctx.lineTo(tx + 24, ty + 24);
            ctx.closePath();
            ctx.fill();
          });
        } else if (curTheme === 'sakura') {
          // Graceful Mt. Fuji-inspired distant peak flanked by soft misty ridges
          ctx.fillStyle = mix3([136, 168, 178], [184, 128, 148], [32, 42, 64], wd, ws, wn, 0.56);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.quadraticCurveTo(width * 0.14 + pSkyX * 0.22, waterY - mH * 0.62, width * 0.34 + pSkyX * 0.22, waterY - mH * 0.2);
          ctx.lineTo(width * 0.42 + pSkyX * 0.22, waterY + 10);
          ctx.closePath();
          ctx.fill();

          // Hero snow-capped mountain
          const fx = width * 0.66 + pSkyX * 0.28;
          ctx.fillStyle = mix3([108, 142, 168], [156, 102, 134], [28, 38, 62], wd, ws, wn, 0.72);
          ctx.beginPath();
          ctx.moveTo(fx - 155, waterY + 10);
          ctx.quadraticCurveTo(fx - 56, waterY - mH * 0.35, fx - 18, waterY - mH * 1.15);
          ctx.lineTo(fx + 18, waterY - mH * 1.15);
          ctx.quadraticCurveTo(fx + 56, waterY - mH * 0.35, fx + 155, waterY + 10);
          ctx.closePath();
          ctx.fill();

          // Crisp snow cap
          ctx.fillStyle = mix3([255, 250, 252], [254, 224, 228], [214, 228, 248], wd, ws, wn, 0.85);
          ctx.beginPath();
          ctx.moveTo(fx - 18, waterY - mH * 1.15);
          ctx.lineTo(fx + 18, waterY - mH * 1.15);
          ctx.lineTo(fx + 44, waterY - mH * 0.72);
          ctx.lineTo(fx + 18, waterY - mH * 0.82);
          ctx.lineTo(fx, waterY - mH * 0.68);
          ctx.lineTo(fx - 16, waterY - mH * 0.8);
          ctx.lineTo(fx - 44, waterY - mH * 0.72);
          ctx.closePath();
          ctx.fill();
        } else if (curTheme === 'ruins') {
          // Distant sunken temple pyramids & broken stone arches emerging along the horizon
          ctx.fillStyle = mix3([38, 108, 118], [88, 92, 82], [14, 38, 46], wd, ws, wn, 0.66);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.lineTo(width * 0.08 + pSkyX * 0.22, waterY - mH * 0.68);
          ctx.lineTo(width * 0.14 + pSkyX * 0.22, waterY - mH * 0.68);
          ctx.lineTo(width * 0.19 + pSkyX * 0.22, waterY - mH * 0.28);
          ctx.lineTo(width * 0.34 + pSkyX * 0.22, waterY - mH * 0.28);
          ctx.lineTo(width * 0.37 + pSkyX * 0.22, waterY - mH * 0.82);
          ctx.lineTo(width * 0.43 + pSkyX * 0.22, waterY - mH * 0.82);
          ctx.lineTo(width * 0.46 + pSkyX * 0.22, waterY - mH * 0.32);
          ctx.lineTo(width * 0.72 + pSkyX * 0.22, waterY - mH * 0.24);
          ctx.lineTo(width * 0.76 + pSkyX * 0.22, waterY - mH * 0.74);
          ctx.lineTo(width * 0.86 + pSkyX * 0.22, waterY - mH * 0.74);
          ctx.lineTo(width * 0.9 + pSkyX * 0.22, waterY - mH * 0.35);
          ctx.lineTo(width + 40, waterY + 10);
          ctx.closePath();
          ctx.fill();
        } else if (curTheme === 'mangrove') {
          // Layered lush tropical mangrove tree canopy along the distant horizon
          ctx.fillStyle = mix3([42, 112, 92], [116, 78, 58], [16, 42, 38], wd, ws, wn, 0.68);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          for (let x = -40; x <= width + 60; x += 48) {
            const bump = mH * (0.28 + Math.abs(Math.sin(x * 0.013 + 0.7)) * 0.56);
            ctx.quadraticCurveTo(x - 24, waterY - bump - 14, x, waterY - bump * 0.7);
          }
          ctx.lineTo(width + 60, waterY + 10);
          ctx.closePath();
          ctx.fill();
        } else if (curTheme === 'volcano') {
          // Multi-tiered jagged volcanic mountain range framing the horizon
          ctx.fillStyle = mix3([68, 56, 68], [96, 48, 52], [24, 16, 26], wd, ws, wn, 0.74);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.lineTo(width * 0.06 + pSkyX * 0.25, waterY - mH * 0.88);
          ctx.lineTo(width * 0.16 + pSkyX * 0.25, waterY - mH * 0.38);
          ctx.lineTo(width * 0.28 + pSkyX * 0.25, waterY - mH * 0.96);
          ctx.lineTo(width * 0.44 + pSkyX * 0.25, waterY - mH * 0.26);
          ctx.lineTo(width * 0.7 + pSkyX * 0.25, waterY - mH * 0.86);
          ctx.lineTo(width * 0.84 + pSkyX * 0.25, waterY - mH * 0.48);
          ctx.lineTo(width * 0.95 + pSkyX * 0.25, waterY - mH * 0.92);
          ctx.lineTo(width + 40, waterY + 10);
          ctx.closePath();
          ctx.fill();
        } else if (curTheme === 'winds_waves') {
          // Double-layered lush emerald volcanic island peaks!
          ctx.fillStyle = mix3([56, 152, 178], [168, 98, 118], [18, 46, 76], wd, ws, wn, 0.6);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.quadraticCurveTo(width * 0.12 + pSkyX * 0.22, waterY - mH * 0.92, width * 0.26 + pSkyX * 0.22, waterY - mH * 0.28);
          ctx.quadraticCurveTo(width * 0.38 + pSkyX * 0.22, waterY - mH * 0.78, width * 0.5 + pSkyX * 0.22, waterY - mH * 0.14);
          ctx.lineTo(width * 0.54 + pSkyX * 0.22, waterY + 10);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = mix3([38, 134, 158], [142, 78, 102], [14, 38, 66], wd, ws, wn, 0.68);
          ctx.beginPath();
          ctx.moveTo(width * 0.58 + pSkyX * 0.28, waterY + 10);
          ctx.quadraticCurveTo(width * 0.72 + pSkyX * 0.28, waterY - mH * 0.88, width * 0.85 + pSkyX * 0.28, waterY - mH * 0.42);
          ctx.quadraticCurveTo(width * 0.94 + pSkyX * 0.28, waterY - mH * 0.96, width + 40, waterY - mH * 0.24);
          ctx.lineTo(width + 40, waterY + 10);
          ctx.closePath();
          ctx.fill();
        } else {
          // Layered atmospheric coastal mountain ridges for Reef & Abyss!
          ctx.fillStyle = mix3([84, 166, 206], [176, 108, 122], [14, 34, 66], wd, ws, wn, 0.52);
          ctx.beginPath();
          ctx.moveTo(-40, waterY + 10);
          ctx.quadraticCurveTo(width * 0.1 + pSkyX * 0.22, waterY - mH * 0.82, width * 0.22 + pSkyX * 0.22, waterY - mH * 0.34);
          ctx.quadraticCurveTo(width * 0.34 + pSkyX * 0.22, waterY - mH * 0.94, width * 0.46 + pSkyX * 0.22, waterY - mH * 0.22);
          ctx.lineTo(width * 0.52 + pSkyX * 0.22, waterY + 10);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = mix3([68, 146, 188], [148, 84, 106], [12, 28, 54], wd, ws, wn, 0.58);
          ctx.beginPath();
          ctx.moveTo(width * 0.58 + pSkyX * 0.28, waterY + 10);
          ctx.quadraticCurveTo(width * 0.72 + pSkyX * 0.28, waterY - mH * 0.76, width * 0.84 + pSkyX * 0.28, waterY - mH * 0.36);
          ctx.quadraticCurveTo(width * 0.94 + pSkyX * 0.28, waterY - mH * 0.88, width + 40, waterY - mH * 0.24);
          ctx.lineTo(width + 40, waterY + 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };

      const drawLandmass = (
        lm: SurfaceLandmass,
        waterY: number,
        t: number,
        pSkyX: number,
        wd: number,
        ws: number,
        wn: number,
        fullness: number
      ) => {
        const px = lm.x * width + pSkyX;
        const localWaveY = getWaveY(px, waterY, t, 0.7 + fullness * 0.3);
        const sc = lm.scale;
        const halfW = (lm.kind === 'island' ? 76 : 46) * sc;

        // 1. SUBMERGED BLURRED & FADING BASE (eliminates flat horizontal cut!)
        ctx.save();
        ctx.beginPath();
        ctx.rect(px - halfW * 1.4, localWaveY - 2, halfW * 2.8, 92 * sc);
        ctx.clip();

        const subDepth = (lm.kind === 'island' ? 68 : 54) * sc;
        const bands = 10;
        for (let b = 0; b < bands; b++) {
          const frac = b / bands;
          const yBand = localWaveY + frac * subDepth;
          const bandH = subDepth / bands + 3;
          const rippleShift = Math.sin(t * 2.1 + b * 0.85 + lm.rockSeed) * (2.5 + frac * 5.5);
          const alpha = (1 - frac) * (1 - frac) * 0.42;
          const col =
            lm.kind === 'island'
              ? mix3([16, 88, 108], [62, 48, 72], [8, 22, 44], wd, ws, wn, alpha)
              : mix3([24, 72, 98], [58, 42, 66], [10, 20, 40], wd, ws, wn, alpha);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(
            px + rippleShift,
            yBand + 2,
            halfW * (0.98 - frac * 0.16),
            bandH * 1.45,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();

        // 2. ABOVE-WATER DETAILED ILLUSTRATION
        ctx.save();
        ctx.translate(px, localWaveY + 2);
        ctx.scale(sc, sc);

        if (lm.kind === 'island') {
          // Layered grassy hillside
          const hillGrad = ctx.createLinearGradient(-45, -30, 35, 0);
          hillGrad.addColorStop(0, mix3([34, 152, 118], [132, 76, 88], [18, 48, 66], wd, ws, wn));
          hillGrad.addColorStop(1, mix3([15, 98, 92], [72, 42, 64], [10, 28, 46], wd, ws, wn));
          ctx.fillStyle = hillGrad;
          ctx.beginPath();
          ctx.moveTo(-58, 2);
          ctx.bezierCurveTo(-48, -28, -8, -32, 14, -22);
          ctx.bezierCurveTo(36, -14, 52, -12, 60, 2);
          ctx.closePath();
          ctx.fill();

          // Warm sunlit grass crest highlight
          ctx.fillStyle = mix3([74, 212, 158], [218, 128, 96], [28, 72, 92], wd, ws, wn, 0.72);
          ctx.beginPath();
          ctx.ellipse(-14, -18, 28, 7, -0.1, 0, Math.PI * 2);
          ctx.fill();

          // Soft curved sandy beach
          const sandGrad = ctx.createLinearGradient(0, -8, 0, 5);
          sandGrad.addColorStop(0, mix3([254, 236, 158], [254, 188, 128], [68, 84, 108], wd, ws, wn));
          sandGrad.addColorStop(1, mix3([214, 184, 118], [176, 108, 88], [38, 52, 72], wd, ws, wn));
          ctx.fillStyle = sandGrad;
          ctx.beginPath();
          ctx.ellipse(0, 1, 68, 9.5, 0, Math.PI, 0);
          ctx.ellipse(0, 1, 68, 4.5, 0, 0, Math.PI);
          ctx.fill();

          // Small coastal boulder accents
          ctx.fillStyle = mix3([92, 114, 128], [98, 66, 78], [24, 34, 52], wd, ws, wn);
          ctx.beginPath();
          ctx.ellipse(42, -1, 10, 6.5, 0.15, 0, Math.PI * 2);
          ctx.ellipse(50, 0, 6, 4.5, -0.1, 0, Math.PI * 2);
          ctx.fill();

          // Optional charming lighthouse on the left knoll
          if (lm.hasLighthouse) {
            ctx.save();
            ctx.translate(-28, -18);
            // Tower body
            ctx.fillStyle = mix3([248, 250, 252], [254, 224, 198], [148, 163, 184], wd, ws, wn);
            ctx.beginPath();
            ctx.moveTo(-4.5, 0);
            ctx.lineTo(-3, -24);
            ctx.lineTo(3, -24);
            ctx.lineTo(4.5, 0);
            ctx.closePath();
            ctx.fill();
            // Red stripes
            ctx.fillStyle = mix3([225, 29, 72], [190, 48, 72], [127, 29, 45], wd, ws, wn);
            ctx.fillRect(-4.1, -9, 8.2, 4.2);
            ctx.fillRect(-3.4, -19, 6.8, 3.8);
            // Lantern room + roof
            ctx.fillStyle = wn > 0.3 ? '#fef08a' : '#fef9c3';
            ctx.fillRect(-2.6, -28.5, 5.2, 4.5);
            ctx.fillStyle = mix3([185, 28, 28], [127, 29, 45], [76, 18, 32], wd, ws, wn);
            ctx.beginPath();
            ctx.moveTo(-4.2, -28.5);
            ctx.lineTo(0, -34);
            ctx.lineTo(4.2, -28.5);
            ctx.closePath();
            ctx.fill();
            // Night/sunset lighthouse sweeping beam!
            if (wn + ws * 0.6 > 0.25) {
              const sweep = Math.sin(t * 0.9) * 0.4;
              ctx.save();
              ctx.translate(0, -26.5);
              ctx.rotate(sweep);
              const bg = ctx.createLinearGradient(0, 0, 72, 0);
              bg.addColorStop(0, `rgba(254,240,138,${Math.min(0.65, wn * 0.62 + ws * 0.28)})`);
              bg.addColorStop(1, 'rgba(254,240,138,0)');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.moveTo(0, -2);
              ctx.lineTo(72, -16);
              ctx.lineTo(72, 16);
              ctx.lineTo(0, 2);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
            ctx.restore();
          }

          // Graceful curving palm tree with layered fronds
          if (lm.hasPalm) {
            const lean = lm.palmLean ?? 14;
            const sway = Math.sin(t * 1.1 + lm.rockSeed) * 2.5;
            const tx = 14 + lean + sway;
            const ty = -46;

            ctx.strokeStyle = mix3([118, 66, 36], [84, 38, 42], [22, 28, 44], wd, ws, wn);
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(8, -16);
            ctx.quadraticCurveTo(10 + lean * 0.45, -34, tx, ty);
            ctx.stroke();

            // Fronds
            const frondAngles = [-2.55, -1.9, -1.15, -0.45, 0.22, 0.8];
            frondAngles.forEach((ang, idx) => {
              const flutter = Math.sin(t * 1.8 + idx) * 0.08;
              ctx.save();
              ctx.translate(tx, ty);
              ctx.rotate(ang + flutter);
              ctx.fillStyle =
                idx % 2 === 0
                  ? mix3([22, 163, 74], [116, 86, 58], [16, 78, 72], wd, ws, wn)
                  : mix3([34, 197, 94], [168, 118, 64], [22, 96, 86], wd, ws, wn);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.quadraticCurveTo(11, -6.5, 24, 1.5);
              ctx.quadraticCurveTo(12, 1.2, 0, 0);
              ctx.fill();
              ctx.restore();
            });
          }
        } else {
          // Detailed weathered sea-stack rock with lit & shadow facets + moss cap
          const rockGrad = ctx.createLinearGradient(-34, -36, 34, 4);
          rockGrad.addColorStop(0, mix3([114, 134, 152], [136, 86, 98], [32, 46, 68], wd, ws, wn));
          rockGrad.addColorStop(0.55, mix3([74, 92, 112], [92, 58, 74], [20, 32, 48], wd, ws, wn));
          rockGrad.addColorStop(1, mix3([48, 64, 82], [62, 38, 56], [12, 20, 34], wd, ws, wn));
          ctx.fillStyle = rockGrad;
          ctx.beginPath();
          ctx.moveTo(-40, 2);
          ctx.quadraticCurveTo(-30, -24, -10, -34);
          ctx.lineTo(4, -38);
          ctx.quadraticCurveTo(22, -26, 32, -10);
          ctx.lineTo(40, 2);
          ctx.closePath();
          ctx.fill();

          // Highlight facet
          ctx.fillStyle = mix3([168, 196, 214], [228, 152, 138], [64, 88, 118], wd, ws, wn, 0.35);
          ctx.beginPath();
          ctx.moveTo(-26, -4);
          ctx.quadraticCurveTo(-18, -22, -4, -32);
          ctx.lineTo(-2, -4);
          ctx.closePath();
          ctx.fill();

          // Coastal moss cap
          ctx.fillStyle = mix3([22, 148, 112], [116, 78, 74], [14, 58, 64], wd, ws, wn, 0.8);
          ctx.beginPath();
          ctx.ellipse(-4, -31, 13, 5.5, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 3. Soft white sea-foam collar wrapping along the live waterline
        ctx.save();
        const foamGrad = ctx.createRadialGradient(px, localWaveY + 1, halfW * 0.25, px, localWaveY + 1, halfW * 1.12);
        foamGrad.addColorStop(0, mix3([255, 255, 255], [254, 224, 186], [206, 232, 255], wd, ws, wn, 0.62));
        foamGrad.addColorStop(0.65, mix3([224, 246, 255], [254, 200, 156], [164, 204, 240], wd, ws, wn, 0.28));
        foamGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = foamGrad;
        ctx.beginPath();
        ctx.ellipse(px, localWaveY + 1.5, halfW * 1.12, 8 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const render = (now: number) => {
        // Pause heavy canvas redraws automatically while tab/app is hidden in background!
        if (document.hidden) {
          last = now;
          rafId = requestAnimationFrame(render);
          return;
        }
        // Always lock Canvas loops to 30fps globally to prevent mobile overheating!
        if (now - last < 32) {
          rafId = requestAnimationFrame(render);
          return;
        }
        const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000));
        last = now;
        const t = now * 0.001;

        const target = timeRef.current;
        const blendRate = Math.min(1, dt * 1.1);
        wDay += ((target === 'day' ? 1 : 0) - wDay) * blendRate;
        wSunset += ((target === 'sunset' ? 1 : 0) - wSunset) * blendRate;
        wNight += ((target === 'night' ? 1 : 0) - wNight) * blendRate;
        const sum = Math.max(0.001, wDay + wSunset + wNight);
        const wd = wDay / sum;
        const ws = wSunset / sum;
        const wn = wNight / sum;

        if (waterfallBoostRef.current > 0) {
          waterfallBoostRef.current = Math.max(0, waterfallBoostRef.current - dt * 1.4);
        }
        const wfBoost = waterfallBoostRef.current;

        let isPouring = false;
        let isSpouterVisible = false;
        let isDrainedWet = false;
        const tr = transRef.current;
        if (!foregroundOnly && tr.active) {
          tr.elapsed += dt * (1 + wfBoost * 0.85);
          if (tr.elapsed < 0.95) {
            const p = easeInOutCubic(tr.elapsed / 0.95);
            waterLevelPctRef.current = lerp(WATERLINE_RATIO * 100, 92, p);
          } else if (tr.elapsed < 1.55) {
            // Water hit its lowest point → immediately crossfade to the new scene backdrop!
            waterLevelPctRef.current = 92;
            isDrainedWet = true;
            isSpouterVisible = true;
            if (!tr.swapped) {
              tr.swapped = true;
              swapCbRef.current(tr.nextTheme);
            }
          } else if (tr.elapsed < 3.55) {
            // Full 2.0s dramatic Hydro Pump refill so everyone enjoys watching!
            isSpouterVisible = true;
            isPouring = true;
            const p = easeInOutCubic((tr.elapsed - 1.55) / 2.0);
            waterLevelPctRef.current = lerp(92, WATERLINE_RATIO * 100, p);
            if (!tr.swapped) {
              tr.swapped = true;
              swapCbRef.current(tr.nextTheme);
            }
            const wy = height * (waterLevelPctRef.current / 100);
            // Vigorous multi-size splash beads exploding outward from waterfall impact!
            const dropCount = wfBoost > 0.1 ? 5 : 3;
            for (let s = 0; s < dropCount; s++) {
              const isFine = s >= 2;
              splashesRef.current.push({
                x: width * (0.66 + Math.random() * 0.28),
                y: wy + (Math.random() - 0.5) * 6,
                vx: -80 - Math.random() * (isFine ? 340 : 240) * (1 + wfBoost * 0.35),
                vy: -90 - Math.random() * (isFine ? 250 : 180) * (1 + wfBoost * 0.35),
                r: isFine ? 1.8 + Math.random() * 2.8 : 3.4 + Math.random() * 5.2,
                alpha: isFine ? 0.88 : 0.96,
              });
            }
            if (Math.random() < 0.32) {
              waveImpulsesRef.current.push({
                x: width * 0.75,
                age: 0,
                strength: (0.8 + Math.random() * 0.5) * (1 + wfBoost * 0.4),
              });
            }
          } else {
            waterLevelPctRef.current = WATERLINE_RATIO * 100;
            tr.active = false;
            doneCbRef.current();
          }
        }

        if (isSpouterVisible !== lastSpouterRef.current) {
          lastSpouterRef.current = isSpouterVisible;
          spouterCbRef.current?.(isSpouterVisible);
        }

        if (isPouring !== lastPouringRef.current) {
          lastPouringRef.current = isPouring;
          pourCbRef.current?.(isPouring);
        }

        const curTheme = themeRef.current;
        const waterY = height * (waterLevelPctRef.current / 100);
        const skyHeight = height * WATERLINE_RATIO;
        const fullness = Math.max(0, Math.min(1, (92 - waterLevelPctRef.current) / (92 - WATERLINE_RATIO * 100)));

        // Sync underwater backdrop image with live water level & gentle wave bobbing!
        if (!foregroundOnly && backdropRef?.current) {
          const levelShiftPct = Math.max(0, waterLevelPctRef.current - WATERLINE_RATIO * 100);
          const waveBobPx = Math.sin(t * 0.95) * 3.5;
          const waveDriftPx = Math.sin(t * 0.42) * 5;
          const xform = `translate3d(${waveDriftPx.toFixed(1)}px, calc(${levelShiftPct.toFixed(2)}% + ${waveBobPx.toFixed(1)}px), 0) scale(1.03)`;
          backdropRef.current.style.transform = xform;
          if (midgroundRef?.current) {
            midgroundRef.current.style.transform = xform;
          }
        }

        const driftX = Math.sin(t * 0.16) * 0.08;
        smoothPx += (parallaxRef.current.x + driftX - smoothPx) * Math.min(1, dt * 2.5);
        smoothPy += (parallaxRef.current.y - smoothPy) * Math.min(1, dt * 2.5);

        const pSkyX = -smoothPx * 4;
        const pSkyY = -smoothPy * 2;
        const pFarX = -smoothPx * 4;
        const pFarY = -smoothPy * 2;
        const pMidX = -smoothPx * 10;
        const pMidY = -smoothPy * 5;
        const pFgX = -smoothPx * 18;
        const pFgY = -smoothPy * 8;

        if (foregroundOnly) {
          ctx.clearRect(0, 0, width, height);

          // Soft translucent foreground wispy sky clouds (z-30) so distant sky easter eggs
          // (Lugia, Pelipper, Moltres, Articuno, Gastly) feel genuinely veiled behind sky depth!
          ctx.save();
          const skyH = height * WATERLINE_RATIO;
          for (let i = 0; i < 3; i++) {
            const cx = (((i * 0.36 + t * (0.008 + i * 0.003)) % 1.28) - 0.14) * width;
            const cy = skyH * (0.28 + (i % 2) * 0.24);
            const rx = width * (0.11 + (i % 2) * 0.04);
            const ry = skyH * 0.22;
            const cg = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, rx);
            const col = mix3([255, 255, 255], [254, 218, 192], [100, 128, 168], wd, ws, wn, lerp(0.36, 0.22, wn));
            cg.addColorStop(0, col);
            cg.addColorStop(0.65, mix3([240, 249, 255], [254, 198, 168], [72, 98, 138], wd, ws, wn, lerp(0.16, 0.1, wn)));
            cg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Distinct handcrafted foreground framing per theme for real 3D creature occlusion!
          const baseRockY = height + 10;
          const drawBranchCoral = (cx: number, cy: number, scale: number, col: string) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(scale, scale);
            // Soft grounded occlusion mound under coral
            ctx.fillStyle = 'rgba(4, 20, 32, 0.36)';
            ctx.beginPath();
            ctx.ellipse(0, 4, 30, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            // Organic tapered staghorn lobes (non-geometric curved silhouettes)
            const drawLobe = (x0: number, y0: number, cpx: number, cpy: number, x1: number, y1: number, wBase: number, wTip: number) => {
              const ang = Math.atan2(y1 - cpy, x1 - cpx);
              const nx = -Math.sin(ang);
              const ny = Math.cos(ang);
              const grad = ctx.createLinearGradient(x0, y0, x1, y1);
              grad.addColorStop(0, 'rgba(10, 26, 38, 0.62)');
              grad.addColorStop(0.45, col);
              grad.addColorStop(1, 'rgba(255, 236, 224, 0.72)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(x0 - wBase * 0.5, y0);
              ctx.quadraticCurveTo(cpx - wBase * 0.38, cpy, x1 + nx * wTip, y1 + ny * wTip);
              ctx.quadraticCurveTo(x1 + Math.cos(ang) * wTip * 1.4, y1 + Math.sin(ang) * wTip * 1.4, x1 - nx * wTip, y1 - ny * wTip);
              ctx.quadraticCurveTo(cpx + wBase * 0.44, cpy, x0 + wBase * 0.5, y0);
              ctx.closePath();
              ctx.fill();
            };

            drawLobe(-4, 2, -26, -34, -36, -68, 16, 4.5);
            drawLobe(-12, -22, -24, -48, -14, -78, 11, 3.8);
            drawLobe(0, 2, -4, -32, 2, -74, 18, 5);
            drawLobe(4, 2, 24, -36, 36, -78, 16, 4.6);
            drawLobe(14, -30, 24, -56, 12, -88, 10, 3.5);
            drawLobe(-6, -12, -42, -22, -46, -46, 11, 3.2);
            drawLobe(8, -16, 42, -26, 44, -52, 11, 3.2);

            // Subtle polyp texture speckles for painted natural finish
            ctx.fillStyle = 'rgba(255, 248, 240, 0.28)';
            const dots: Array<[number, number, number]> = [
              [-28, -54, 1.8], [-18, -62, 1.5], [2, -56, 2], [22, -60, 1.7],
              [14, -74, 1.4], [-38, -36, 1.5], [34, -40, 1.6], [-4, -36, 1.8],
            ];
            for (const [dx, dy, dr] of dots) {
              ctx.beginPath();
              ctx.arc(dx, dy, dr, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          };

          const drawSeaGrassCluster = (x: number, count: number, hMax: number, col: string, speed: number) => {
            ctx.save();
            for (let i = 0; i < count; i++) {
              const bx = x + (i - count / 2) * 15 + pFgX * 0.45;
              const h = hMax * (0.58 + ((i * 37) % 10) * 0.045);
              const wBase = 7 + (i % 3) * 2.5;
              const sway1 = Math.sin(t * speed + i * 0.85) * (12 + (i % 3) * 5);
              const sway2 = Math.sin(t * speed + i * 0.85 + 0.9) * (20 + (i % 3) * 8);
              const g = ctx.createLinearGradient(bx, baseRockY, bx + sway2, baseRockY - h);
              g.addColorStop(0, 'rgba(6, 28, 34, 0.88)');
              g.addColorStop(0.48, col);
              g.addColorStop(1, 'rgba(180, 245, 214, 0.52)');
              ctx.fillStyle = g;
              // Organic ruffled kelp ribbon with natural S-curve wave
              ctx.beginPath();
              ctx.moveTo(bx - wBase, baseRockY);
              ctx.bezierCurveTo(
                bx - wBase * 0.9 + sway1, baseRockY - h * 0.34,
                bx + wBase * 0.2 + sway2 * 0.65, baseRockY - h * 0.68,
                bx + sway2, baseRockY - h
              );
              ctx.bezierCurveTo(
                bx + wBase * 1.1 + sway2 * 0.72, baseRockY - h * 0.64,
                bx + wBase * 0.8 + sway1, baseRockY - h * 0.3,
                bx + wBase, baseRockY
              );
              ctx.closePath();
              ctx.fill();

              // Delicate central vein highlight
              ctx.strokeStyle = 'rgba(209, 250, 229, 0.22)';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(bx, baseRockY);
              ctx.quadraticCurveTo(bx + sway1, baseRockY - h * 0.5, bx + sway2, baseRockY - h * 0.95);
              ctx.stroke();
            }
            ctx.restore();
          };

          if (curTheme === 'dave_pixel') {
            // 🪸 陽光珊瑚礁: colorful branching corals + reef boulders + lush emerald kelp
            ctx.save();
            ctx.fillStyle = mix3([16, 62, 82], [44, 38, 56], [6, 20, 38], wd, ws, wn, 0.84);
            ctx.beginPath();
            ctx.moveTo(-20 + pFgX * 0.4, baseRockY);
            ctx.quadraticCurveTo(width * 0.05 + pFgX * 0.4, height * 0.72, width * 0.16 + pFgX * 0.4, baseRockY);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(width + 20 + pFgX * 0.4, baseRockY);
            ctx.quadraticCurveTo(width * 0.94 + pFgX * 0.4, height * 0.7, width * 0.84 + pFgX * 0.4, baseRockY);
            ctx.fill();

            drawBranchCoral(width * 0.07 + pFgX * 0.5, height * 0.94, 1.05, mix3([251, 113, 133], [244, 114, 94], [108, 62, 92], wd, ws, wn, 0.8));
            drawBranchCoral(width * 0.13 + pFgX * 0.45, height * 0.97, 0.72, mix3([251, 146, 60], [234, 128, 72], [96, 68, 66], wd, ws, wn, 0.78));
            drawBranchCoral(width * 0.92 + pFgX * 0.5, height * 0.95, 1.12, mix3([45, 212, 191], [192, 138, 128], [42, 108, 128], wd, ws, wn, 0.78));
            ctx.restore();

            ctx.save();
            ctx.globalAlpha = 0.96;
            const stemCol = mix3([8, 68, 68], [46, 36, 52], [3, 14, 28], wd, ws, wn);
            const leafCol = mix3([12, 108, 96], [72, 54, 68], [6, 28, 44], wd, ws, wn);
            const rimCol = mix3([34, 178, 152], [190, 110, 88], [16, 62, 82], wd, ws, wn);
            for (const k of fgKelp) {
              drawOrganicKelp(k, t, pFgX, pFgY, stemCol, leafCol, rimCol);
            }
            ctx.restore();
          } else if (curTheme === 'winds_waves') {
            // 🏝️ 熱帶潟湖海: lively swaying seagrass meadows + sunlit sandy limestone mounds + sea-fan
            ctx.save();
            ctx.fillStyle = mix3([18, 98, 108], [62, 58, 74], [8, 28, 46], wd, ws, wn, 0.78);
            ctx.beginPath();
            ctx.moveTo(-20 + pFgX * 0.4, baseRockY);
            ctx.quadraticCurveTo(width * 0.08 + pFgX * 0.4, height * 0.8, width * 0.2 + pFgX * 0.4, baseRockY);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(width + 20 + pFgX * 0.4, baseRockY);
            ctx.quadraticCurveTo(width * 0.91 + pFgX * 0.4, height * 0.79, width * 0.8 + pFgX * 0.4, baseRockY);
            ctx.fill();
            ctx.restore();

            drawSeaGrassCluster(width * 0.06, 9, height * 0.36, mix3([16, 168, 142], [108, 128, 92], [14, 64, 72], wd, ws, wn, 0.78), 1.65);
            drawSeaGrassCluster(width * 0.93, 9, height * 0.38, mix3([20, 184, 156], [116, 134, 98], [18, 74, 82], wd, ws, wn, 0.76), 1.55);
            drawBranchCoral(width * 0.14 + pFgX * 0.45, height * 0.97, 0.78, mix3([244, 114, 182], [228, 132, 128], [88, 54, 88], wd, ws, wn, 0.65));
          } else if (curTheme === 'abyss') {
            // 🌌 幽藍深海溝: tall jagged abyssal rock spires + glowing cyan/violet crystal clusters
            ctx.save();
            ctx.fillStyle = mix3([8, 18, 38], [18, 16, 38], [3, 6, 18], wd, ws, wn, 0.92);
            ctx.beginPath();
            ctx.moveTo(-20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.03 + pFgX * 0.4, height * 0.56);
            ctx.lineTo(width * 0.08 + pFgX * 0.4, height * 0.74);
            ctx.lineTo(width * 0.13 + pFgX * 0.4, height * 0.68);
            ctx.lineTo(width * 0.19 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(width + 20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.96 + pFgX * 0.4, height * 0.54);
            ctx.lineTo(width * 0.9 + pFgX * 0.4, height * 0.75);
            ctx.lineTo(width * 0.85 + pFgX * 0.4, height * 0.69);
            ctx.lineTo(width * 0.79 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();

            const glow = 0.45 + 0.35 * Math.sin(t * 2.0);
            ctx.fillStyle = `rgba(56,189,248,${glow.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(width * 0.065 + pFgX * 0.4, height * 0.88);
            ctx.lineTo(width * 0.085 + pFgX * 0.4, height * 0.69);
            ctx.lineTo(width * 0.105 + pFgX * 0.4, height * 0.88);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = `rgba(167,139,250,${(glow * 0.9).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(width * 0.88 + pFgX * 0.4, height * 0.9);
            ctx.lineTo(width * 0.905 + pFgX * 0.4, height * 0.7);
            ctx.lineTo(width * 0.93 + pFgX * 0.4, height * 0.9);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else if (curTheme === 'volcano') {
            // 🌋 深海火山: sculpted dark basalt pillars + glowing pulsing magma cracks (NO green kelp!)
            ctx.save();
            ctx.fillStyle = mix3([28, 22, 26], [38, 20, 22], [12, 10, 14], wd, ws, wn, 0.94);
            ctx.beginPath();
            ctx.moveTo(-20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(-10 + pFgX * 0.4, height * 0.52);
            ctx.lineTo(width * 0.06 + pFgX * 0.4, height * 0.66);
            ctx.lineTo(width * 0.11 + pFgX * 0.4, height * 0.78);
            ctx.lineTo(width * 0.18 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(width + 20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width + 8 + pFgX * 0.4, height * 0.5);
            ctx.lineTo(width * 0.93 + pFgX * 0.4, height * 0.68);
            ctx.lineTo(width * 0.88 + pFgX * 0.4, height * 0.79);
            ctx.lineTo(width * 0.81 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();

            const lava = 0.55 + 0.4 * Math.sin(t * 2.4);
            ctx.strokeStyle = `rgba(251,113,52,${lava.toFixed(3)})`;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(width * 0.02 + pFgX * 0.4, height * 0.95);
            ctx.lineTo(width * 0.065 + pFgX * 0.4, height * 0.82);
            ctx.lineTo(width * 0.105 + pFgX * 0.4, height * 0.94);
            ctx.moveTo(width * 0.96 + pFgX * 0.4, height * 0.94);
            ctx.lineTo(width * 0.91 + pFgX * 0.4, height * 0.8);
            ctx.lineTo(width * 0.87 + pFgX * 0.4, height * 0.96);
            ctx.stroke();
            ctx.restore();
          } else if (curTheme === 'aurora') {
            // 🧊 極光冰海: sharp translucent glacial ice prisms & frost edges (NO green kelp!)
            ctx.save();
            const iceGradL = ctx.createLinearGradient(0, height * 0.56, width * 0.2, height);
            iceGradL.addColorStop(0, 'rgba(186,230,253,0.68)');
            iceGradL.addColorStop(0.55, 'rgba(56,189,248,0.52)');
            iceGradL.addColorStop(1, 'rgba(14,116,144,0.75)');
            ctx.fillStyle = iceGradL;
            ctx.beginPath();
            ctx.moveTo(-20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.04 + pFgX * 0.4, height * 0.6);
            ctx.lineTo(width * 0.09 + pFgX * 0.4, height * 0.78);
            ctx.lineTo(width * 0.14 + pFgX * 0.4, height * 0.66);
            ctx.lineTo(width * 0.19 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(width + 20 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.95 + pFgX * 0.4, height * 0.58);
            ctx.lineTo(width * 0.9 + pFgX * 0.4, height * 0.76);
            ctx.lineTo(width * 0.85 + pFgX * 0.4, height * 0.68);
            ctx.lineTo(width * 0.8 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = 'rgba(240,249,255,0.65)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(width * 0.04 + pFgX * 0.4, height * 0.6);
            ctx.lineTo(width * 0.07 + pFgX * 0.4, height * 0.96);
            ctx.moveTo(width * 0.95 + pFgX * 0.4, height * 0.58);
            ctx.lineTo(width * 0.92 + pFgX * 0.4, height * 0.96);
            ctx.stroke();
            ctx.restore();
          } else if (curTheme === 'ruins') {
            // 🏛️ 合眾海底遺跡: carved jade temple pillar fragments + mossy steps + gentle sea moss
            ctx.save();
            ctx.fillStyle = mix3([38, 86, 92], [58, 72, 72], [14, 34, 42], wd, ws, wn, 0.9);
            // Left broken column base
            ctx.beginPath();
            ctx.moveTo(-12 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.1 + pFgX * 0.4, height * 0.8);
            ctx.lineTo(width * 0.13 + pFgX * 0.4, height * 0.86);
            ctx.lineTo(width * 0.17 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();
            // Right stone block & pillar
            ctx.beginPath();
            ctx.moveTo(width + 12 + pFgX * 0.4, baseRockY);
            ctx.lineTo(width * 0.89 + pFgX * 0.4, height * 0.78);
            ctx.lineTo(width * 0.86 + pFgX * 0.4, height * 0.88);
            ctx.lineTo(width * 0.83 + pFgX * 0.4, baseRockY);
            ctx.closePath();
            ctx.fill();
            // Subtle gilded trim lines
            ctx.strokeStyle = 'rgba(251,191,36,0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(width * 0.02 + pFgX * 0.4, height * 0.88);
            ctx.lineTo(width * 0.11 + pFgX * 0.4, height * 0.88);
            ctx.moveTo(width * 0.88 + pFgX * 0.4, height * 0.86);
            ctx.lineTo(width * 0.98 + pFgX * 0.4, height * 0.86);
            ctx.stroke();
            ctx.restore();
            drawSeaGrassCluster(width * 0.06, 6, height * 0.28, mix3([28, 128, 118], [72, 112, 92], [12, 52, 52], wd, ws, wn, 0.72), 0.95);
            drawSeaGrassCluster(width * 0.94, 6, height * 0.3, mix3([32, 134, 122], [76, 116, 94], [14, 56, 56], wd, ws, wn, 0.7), 0.92);
          } else if (curTheme === 'mangrove') {
            // 🌿 波尼島紅樹林: sweeping amber-brown mangrove root arches + emerald reeds
            ctx.save();
            ctx.strokeStyle = mix3([84, 58, 38], [96, 56, 36], [28, 22, 18], wd, ws, wn, 0.88);
            ctx.lineCap = 'round';
            ctx.lineWidth = 14;
            ctx.beginPath();
            ctx.moveTo(-18 + pFgX * 0.4, height * 0.64);
            ctx.quadraticCurveTo(width * 0.09 + pFgX * 0.4, height * 0.74, width * 0.15 + pFgX * 0.4, baseRockY);
            ctx.moveTo(width + 18 + pFgX * 0.4, height * 0.62);
            ctx.quadraticCurveTo(width * 0.91 + pFgX * 0.4, height * 0.72, width * 0.85 + pFgX * 0.4, baseRockY);
            ctx.stroke();
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(-10 + pFgX * 0.4, height * 0.76);
            ctx.quadraticCurveTo(width * 0.05 + pFgX * 0.4, height * 0.84, width * 0.11 + pFgX * 0.4, baseRockY);
            ctx.moveTo(width + 10 + pFgX * 0.4, height * 0.74);
            ctx.quadraticCurveTo(width * 0.94 + pFgX * 0.4, height * 0.82, width * 0.89 + pFgX * 0.4, baseRockY);
            ctx.stroke();
            ctx.restore();
            drawSeaGrassCluster(width * 0.08, 8, height * 0.34, mix3([34, 146, 98], [96, 128, 72], [16, 58, 42], wd, ws, wn, 0.76), 1.0);
            drawSeaGrassCluster(width * 0.92, 8, height * 0.32, mix3([40, 152, 102], [102, 134, 76], [18, 62, 44], wd, ws, wn, 0.74), 0.96);
          } else {
            // 🌸 櫻花溫泉溪: smooth mossy river boulders + arching bamboo stems + jade grass + pink sakura petals
            ctx.save();
            ctx.fillStyle = mix3([38, 72, 68], [62, 62, 66], [18, 32, 34], wd, ws, wn, 0.88);
            ctx.beginPath();
            ctx.ellipse(width * 0.05 + pFgX * 0.4, height * 0.94, width * 0.12, height * 0.13, -0.1, 0, Math.PI * 2);
            ctx.ellipse(width * 0.94 + pFgX * 0.4, height * 0.95, width * 0.11, height * 0.12, 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawSeaGrassCluster(width * 0.08, 7, height * 0.3, mix3([16, 138, 112], [72, 116, 96], [12, 56, 52], wd, ws, wn, 0.72), 1.0);
            drawSeaGrassCluster(width * 0.92, 7, height * 0.32, mix3([20, 148, 118], [76, 122, 102], [14, 62, 56], wd, ws, wn, 0.7), 0.95);

            // Drifting sunken pink sakura petals resting gently in foreground corner
            ctx.save();
            ctx.fillStyle = 'rgba(251,182,206,0.82)';
            for (let i = 0; i < 6; i++) {
              const px = (i % 2 === 0 ? width * (0.04 + i * 0.02) : width * (0.88 + (i - 1) * 0.015)) + Math.sin(t + i) * 4;
              const py = height * (0.86 + (i % 3) * 0.035);
              ctx.beginPath();
              ctx.ellipse(px, py, 6, 3.2, i * 0.6 + Math.sin(t * 0.8 + i) * 0.3, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          const fgWaterY = height * (waterLevelPctRef.current / 100);
          for (const b of giantBubbles) {
            b.y -= b.speed * dt;
            const by = b.y * height;
            // Pop & reset strictly AT the waterline so bubbles NEVER escape into the sky!
            if (by - b.r <= fgWaterY) {
              b.y = 1.08 + Math.random() * 0.25;
              b.x = Math.random();
              continue;
            }
            if (fullness < 0.25) continue;
            const bx = (b.x + Math.sin(t * 1.3 + b.swayPhase) * b.swayAmp) * width + pFgX;
            ctx.save();
            ctx.strokeStyle = mix3([224, 242, 254], [254, 215, 170], [186, 230, 253], wd, ws, wn, 0.26 * fullness);
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(bx, by, b.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${0.12 * fullness})`;
            ctx.beginPath();
            ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, b.r * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Draw the rushing 3D waterfall in the FOREGROUND (z-30) directly IN FRONT of the spouting Pokémon's mouth (z-25)!
          if (pouringOverlayRef.current) {
            const fgWaterY = height * (waterLevelPctRef.current / 100);
            const wfTopY = Math.max(46, height * WATERLINE_RATIO + 2);
            const wfBottomY = Math.max(wfTopY + 18, fgWaterY + 8);
            const wfH = wfBottomY - wfTopY;
            const mouthX = width * 0.86 - 10;
            const impactX = width * 0.68 + Math.sin(t * 9) * 8;

            ctx.save();
            const backGrad = ctx.createLinearGradient(mouthX + 10, wfTopY, width * 0.52, wfBottomY);
            backGrad.addColorStop(0, 'rgba(14,116,144,0.88)');
            backGrad.addColorStop(0.55, 'rgba(56,189,248,0.68)');
            backGrad.addColorStop(1, 'rgba(186,230,253,0.38)');
            ctx.fillStyle = backGrad;
            ctx.beginPath();
            ctx.moveTo(mouthX + 12, wfTopY - 6);
            ctx.lineTo(mouthX - 10, wfTopY + 4);
            ctx.bezierCurveTo(width * 0.72, wfTopY + wfH * 0.28, width * 0.62, wfTopY + wfH * 0.66, width * 0.56 + Math.sin(t * 11) * 10, wfBottomY);
            ctx.lineTo(width * 0.96, wfBottomY);
            ctx.quadraticCurveTo(width * 0.92, wfTopY + wfH * 0.4, mouthX + 12, wfTopY - 6);
            ctx.closePath();
            ctx.fill();

            const midGrad = ctx.createLinearGradient(mouthX, wfTopY, impactX, wfBottomY);
            midGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
            midGrad.addColorStop(0.4, 'rgba(125,211,252,0.88)');
            midGrad.addColorStop(1, 'rgba(255,255,255,0.94)');
            ctx.fillStyle = midGrad;
            ctx.beginPath();
            ctx.moveTo(mouthX + 8, wfTopY - 2);
            ctx.lineTo(mouthX - 6, wfTopY + 6);
            ctx.bezierCurveTo(width * 0.76, wfTopY + wfH * 0.34, width * 0.68, wfTopY + wfH * 0.72, width * 0.63 + Math.sin(t * 14) * 8, wfBottomY);
            ctx.lineTo(width * 0.9, wfBottomY);
            ctx.quadraticCurveTo(width * 0.89, wfTopY + wfH * 0.4, mouthX + 8, wfTopY - 2);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineCap = 'round';
            for (let i = 0; i < 12; i++) {
              const lane = i / 11;
              const segPhase = (t * 4.0 + i * 0.27) % 1;
              const t0 = Math.max(0, segPhase - 0.22);
              const t1 = Math.min(1, segPhase + 0.06);
              const sample = (u: number) => ({
                x: lerp(lerp(mouthX - 6, mouthX + 8, lane), lerp(width * 0.59, width * 0.91, lane), u * u * 0.65 + u * 0.35) - Math.sin(u * Math.PI) * width * 0.05 + Math.sin(t * 15 + i) * 3,
                y: wfTopY + u * wfH,
              });
              const p0 = sample(t0);
              const p1 = sample(t1);
              ctx.lineWidth = i % 3 === 0 ? 4.2 : 2.2;
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
            ctx.restore();

            // METHOD 3: High-pressure glowing hydro orb + spinning concentric shock rings at the mouth!
            ctx.save();
            const orbR = 16 + Math.sin(t * 22) * 3.5 + wfBoost * 8;
            const hg = ctx.createRadialGradient(mouthX, wfTopY + 2, 2, mouthX, wfTopY + 2, orbR * 1.9);
            hg.addColorStop(0, 'rgba(255,255,255,0.98)');
            hg.addColorStop(0.42, 'rgba(125,211,252,0.85)');
            hg.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.arc(mouthX, wfTopY + 2, orbR * 1.9, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(240,249,255,0.88)';
            ctx.lineWidth = 2.4;
            for (let r = 0; r < 2; r++) {
              const rp = (t * 3.2 + r * 0.5) % 1;
              ctx.globalAlpha = (1 - rp) * 0.85;
              ctx.beginPath();
              ctx.ellipse(mouthX - rp * 20, wfTopY + 4 + rp * 26, 12 + rp * 18, 6 + rp * 6, -0.4, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Foreground splash droplets render IN FRONT of diving creatures for real water immersion!
          splashesRef.current = splashesRef.current.filter((d) => {
            d.vy += 580 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.alpha -= dt * 1.15;
            if (d.alpha <= 0 || d.y > fgWaterY + 34) return false;
            ctx.fillStyle = `rgba(240,249,255,${Math.min(1, d.alpha)})`;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r * 1.1, 0, Math.PI * 2);
            ctx.fill();
            return true;
          });

          rafId = requestAnimationFrame(render);
          return;
        }

        ctx.clearRect(0, 0, width, height);

        waveImpulsesRef.current = waveImpulsesRef.current
          .map((imp) => ({ ...imp, age: imp.age + dt }))
          .filter((imp) => imp.age < 2.2);

        // 1. SKY BAND (skipped when CSS sky backdrop handles it so animated sky easter eggs sit BEHIND clouds, islands & volcano!)
        if (!transparentSky) {
          const skyEnd = Math.max(skyHeight + 64, waterY + 96);
          const skyGrad = ctx.createLinearGradient(0, 0, 0, skyEnd);
          if (curTheme === 'winds_waves') {
            skyGrad.addColorStop(0, mix3([14, 165, 233], [110, 56, 128], [4, 10, 28], wd, ws, wn));
            skyGrad.addColorStop(0.5, mix3([56, 206, 252], [238, 108, 92], [9, 26, 54], wd, ws, wn));
            skyGrad.addColorStop(0.78, mix3([186, 242, 255], [253, 186, 116], [16, 48, 86], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.92, mix3([224, 250, 255], [254, 210, 152], [18, 52, 92], wd, ws, wn, 0.48));
            skyGrad.addColorStop(1, mix3([224, 250, 255], [254, 210, 152], [18, 52, 92], wd, ws, wn, 0));
          } else if (curTheme === 'abyss') {
            skyGrad.addColorStop(0, mix3([12, 34, 68], [52, 30, 68], [2, 6, 18], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([24, 72, 116], [134, 62, 82], [6, 18, 42], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([74, 138, 174], [218, 134, 108], [14, 38, 72], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([28, 78, 118], [120, 64, 82], [8, 22, 48], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([28, 78, 118], [120, 64, 82], [8, 22, 48], wd, ws, wn, 0));
          } else if (curTheme === 'volcano') {
            skyGrad.addColorStop(0, mix3([38, 54, 78], [62, 28, 48], [10, 8, 18], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([92, 88, 102], [164, 64, 52], [32, 18, 30], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([182, 136, 118], [238, 114, 64], [74, 30, 28], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([112, 74, 74], [148, 56, 42], [44, 18, 22], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([112, 74, 74], [148, 56, 42], [44, 18, 22], wd, ws, wn, 0));
          } else if (curTheme === 'aurora') {
            skyGrad.addColorStop(0, mix3([10, 38, 72], [28, 26, 68], [4, 10, 28], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([34, 96, 138], [64, 68, 128], [10, 28, 58], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([132, 212, 232], [148, 168, 214], [32, 78, 116], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([168, 228, 242], [134, 152, 196], [20, 56, 88], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([168, 228, 242], [134, 152, 196], [20, 56, 88], wd, ws, wn, 0));
          } else if (curTheme === 'ruins') {
            skyGrad.addColorStop(0, mix3([22, 120, 142], [36, 72, 92], [6, 24, 34], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([72, 184, 192], [122, 136, 104], [14, 50, 64], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([184, 232, 223], [216, 180, 110], [22, 72, 82], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([134, 206, 202], [168, 156, 112], [16, 56, 66], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([134, 206, 202], [168, 156, 112], [16, 56, 66], wd, ws, wn, 0));
          } else if (curTheme === 'mangrove') {
            skyGrad.addColorStop(0, mix3([66, 152, 146], [122, 66, 46], [10, 26, 28], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([152, 212, 168], [216, 132, 70], [20, 50, 48], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([244, 235, 194], [248, 207, 122], [30, 66, 52], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([192, 224, 184], [216, 182, 116], [20, 54, 44], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([192, 224, 184], [216, 182, 116], [20, 54, 44], wd, ws, wn, 0));
          } else if (curTheme === 'sakura') {
            skyGrad.addColorStop(0, mix3([244, 188, 206], [218, 128, 164], [36, 24, 54], wd, ws, wn));
            skyGrad.addColorStop(0.52, mix3([254, 218, 226], [250, 174, 168], [64, 38, 72], wd, ws, wn));
            skyGrad.addColorStop(0.8, mix3([248, 240, 236], [254, 214, 192], [88, 54, 86], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.93, mix3([206, 236, 228], [224, 186, 182], [44, 48, 68], wd, ws, wn, 0.46));
            skyGrad.addColorStop(1, mix3([206, 236, 228], [224, 186, 182], [44, 48, 68], wd, ws, wn, 0));
          } else {
            skyGrad.addColorStop(0, mix3([8, 148, 224], [98, 52, 124], [4, 10, 26], wd, ws, wn));
            skyGrad.addColorStop(0.5, mix3([92, 208, 248], [232, 106, 94], [10, 24, 52], wd, ws, wn));
            skyGrad.addColorStop(0.78, mix3([192, 238, 252], [253, 184, 112], [18, 46, 84], wd, ws, wn, 0.94));
            skyGrad.addColorStop(0.92, mix3([214, 244, 252], [253, 194, 138], [16, 46, 86], wd, ws, wn, 0.48));
            skyGrad.addColorStop(1, mix3([214, 244, 252], [253, 194, 138], [16, 46, 86], wd, ws, wn, 0));
          }
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, width, skyEnd);
        }

        const starVis = Math.min(1, wn + ws * 0.2);
        if (starVis > 0.04) {
          for (const s of stars) {
            const alpha = starVis * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase)));
            ctx.fillStyle = `rgba(226,232,240,${alpha})`;
            ctx.beginPath();
            ctx.arc(s.x * width + pSkyX, s.y * height + pSkyY, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          // 觀賞 1: Occasional wishing shooting star streaking gracefully across the night sky!
          nextStarIn -= dt;
          if (!shootingStar && nextStarIn <= 0) {
            shootingStar = {
              x: width * (0.18 + Math.random() * 0.55),
              y: skyHeight * (0.08 + Math.random() * 0.35),
              vx: 260 + Math.random() * 140,
              vy: 42 + Math.random() * 34,
              age: 0,
              maxAge: 0.72,
            };
            nextStarIn = 9 + Math.random() * 14;
          }
          if (shootingStar) {
            shootingStar.age += dt;
            shootingStar.x += shootingStar.vx * dt;
            shootingStar.y += shootingStar.vy * dt;
            const prog = shootingStar.age / shootingStar.maxAge;
            if (prog >= 1) {
              shootingStar = null;
            } else {
              const sAlpha = Math.sin(prog * Math.PI) * starVis;
              const sg = ctx.createLinearGradient(
                shootingStar.x,
                shootingStar.y,
                shootingStar.x - 68,
                shootingStar.y - 11
              );
              sg.addColorStop(0, `rgba(255,252,235,${sAlpha.toFixed(3)})`);
              sg.addColorStop(0.35, `rgba(186,230,253,${(sAlpha * 0.65).toFixed(3)})`);
              sg.addColorStop(1, 'rgba(186,230,253,0)');
              ctx.save();
              ctx.strokeStyle = sg;
              ctx.lineWidth = 2.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(shootingStar.x, shootingStar.y);
              ctx.lineTo(shootingStar.x - 68, shootingStar.y - 11);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // Single clean Sun Orb (or Moon) + remember X for water shimmer reflection
        let orbX = width * 0.28 + pSkyX;
        if (wd + ws > 0.04) {
          orbX = width * lerp(0.28, 0.5, ws) + pSkyX;
          const sy = Math.min(waterY - 12, skyHeight * lerp(0.36, 0.8, ws)) + pSkyY;
          const haloR = lerp(120, 175, ws);
          const sunGlow = ctx.createRadialGradient(orbX, sy, 4, orbX, sy, haloR);
          sunGlow.addColorStop(0, mix3([255, 250, 232], [255, 224, 150], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.96));
          sunGlow.addColorStop(0.24, mix3([254, 232, 168], [251, 160, 82], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.56));
          sunGlow.addColorStop(0.58, mix3([253, 214, 156], [244, 114, 96], [0, 0, 0], wd, ws, 0, wd * 0.18 + ws * 0.28));
          sunGlow.addColorStop(1, 'rgba(255,220,150,0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(orbX, sy, haloR, 0, Math.PI * 2);
          ctx.fill();
        }
        if (wn > 0.04) {
          orbX = width * 0.22 + pSkyX;
          const my = skyHeight * 0.42 + pSkyY;
          const moonGlow = ctx.createRadialGradient(orbX, my, 6, orbX, my, 62);
          moonGlow.addColorStop(0, `rgba(241,245,255,${wn * 0.9})`);
          moonGlow.addColorStop(0.35, `rgba(186,230,253,${wn * 0.28})`);
          moonGlow.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = moonGlow;
          ctx.beginPath();
          ctx.arc(orbX, my, 62, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(248,250,255,${wn})`;
          ctx.beginPath();
          ctx.arc(orbX, my, 15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Diverse procedural two-layer clouds
        for (const c of farClouds) {
          c.x += c.speed * dt;
          if (c.x > 1.18) c.x = -0.18;
          drawCloud(c, t, pSkyX, pSkyY, wd, ws, wn);
        }
        for (const c of nearClouds) {
          c.x += c.speed * dt;
          if (c.x > 1.18) c.x = -0.18;
          drawCloud(c, t, pSkyX, pSkyY, wd, ws, wn);
        }

        // Swaying Emerald-Violet Aurora Borealis curtains in Aurora Ice Sea!
        if (curTheme === 'aurora') {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let r = 0; r < 3; r++) {
            const baseY = skyHeight * (0.28 + r * 0.18);
            const grad = ctx.createLinearGradient(0, baseY - 26, 0, baseY + 34);
            grad.addColorStop(0, 'rgba(52,211,153,0)');
            grad.addColorStop(0.45, r % 2 === 0 ? 'rgba(52,211,153,0.44)' : 'rgba(167,139,250,0.42)');
            grad.addColorStop(0.75, 'rgba(56,189,248,0.28)');
            grad.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, baseY + 36);
            for (let x = 0; x <= width + 40; x += 40) {
              const wave = Math.sin(x * 0.008 + t * (0.55 + r * 0.16) + r * 2) * 14;
              ctx.lineTo(x, baseY + wave);
            }
            ctx.lineTo(width + 40, baseY + 46);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Gentle falling snowflakes (Aurora) or fluttering pink sakura petals (Sakura)!
        if (curTheme === 'aurora' || curTheme === 'sakura') {
          ctx.save();
          const count = 24;
          for (let i = 0; i < count; i++) {
            const px = ((i * 0.043 + Math.sin(t * 0.4 + i) * 0.03 + t * 0.012) % 1) * width;
            const py = ((i * 0.071 + t * (curTheme === 'aurora' ? 0.032 : 0.025)) % 1) * Math.max(waterY + 12, skyHeight + 18);
            if (curTheme === 'aurora') {
              ctx.fillStyle = 'rgba(240,249,255,0.78)';
              ctx.beginPath();
              ctx.arc(px, py, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(t * 1.4 + i);
              ctx.fillStyle = i % 2 === 0 ? 'rgba(251,182,206,0.88)' : 'rgba(254,226,236,0.92)';
              ctx.beginPath();
              ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          ctx.restore();
        }

        // Drifting golden ancient motes in Abyssal Ruins!
        if (curTheme === 'ruins') {
          ctx.save();
          for (let i = 0; i < 18; i++) {
            const mx = ((i * 0.059 + Math.sin(t * 0.35 + i * 1.4) * 0.025) % 1) * width;
            const my = waterY + 18 + (((i * 0.077 - t * 0.018) % 1 + 1) % 1) * (height - waterY - 28);
            const ma = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.6 + i));
            ctx.fillStyle = `rgba(253,224,71,${ma.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my, 1.4 + (i % 3) * 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Soft glowing fireflies & sunlit pollen motes in Poni Mangrove!
        if (curTheme === 'mangrove') {
          ctx.save();
          const fAlphaScale = 0.35 + ws * 0.45 + wn * 0.65;
          for (let i = 0; i < 14; i++) {
            const fx = ((i * 0.073 + Math.sin(t * 0.45 + i * 2.1) * 0.03) % 1) * width;
            const fy = skyHeight * (0.3 + (i % 5) * 0.14) + Math.sin(t * 0.9 + i) * 10;
            const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.1 + i * 1.7));
            ctx.fillStyle = `rgba(253,230,138,${(pulse * fAlphaScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(fx, fy, 1.8 + (i % 2) * 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Soft warm rising hot-spring steam wisps above the waterline in Sakura Spring!
        if (curTheme === 'sakura') {
          ctx.save();
          for (let s = 0; s < 6; s++) {
            const age = (t * 0.18 + s / 6) % 1;
            const sx = width * (0.12 + s * 0.16) + Math.sin(t * 0.7 + s * 1.5) * 24;
            const sy = waterY + 2 - age * 42;
            const sr = 36 + age * 42;
            const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
            sg.addColorStop(0, `rgba(255,245,248,${((1 - age) * 0.28).toFixed(3)})`);
            sg.addColorStop(1, 'rgba(255,245,248,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.ellipse(sx, sy, sr * 1.4, sr * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Soaring seabirds / Wingull silhouettes (day & sunset)
        if (wd + ws > 0.15) {
          ctx.save();
          ctx.strokeStyle = mix3([30, 58, 92], [88, 38, 62], [148, 163, 184], wd, ws, wn, (wd + ws) * 0.55);
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          for (const bird of seabirds) {
            bird.x += bird.speed * bird.dir * dt;
            if (bird.x > 1.08) bird.x = -0.08;
            if (bird.x < -0.08) bird.x = 1.08;
            const bx = bird.x * width + pSkyX;
            const by = bird.y * height + Math.sin(t * 1.4 + bird.wingPhase) * 4;
            const flap = Math.sin(t * 6.5 + bird.wingPhase) * 4.5 * bird.scale;
            const span = 8.5 * bird.scale;
            ctx.beginPath();
            ctx.moveTo(bx - span, by - flap);
            ctx.quadraticCurveTo(bx - span * 0.45, by - 4 * bird.scale, bx, by);
            ctx.quadraticCurveTo(bx + span * 0.45, by - 4 * bird.scale, bx + span, by - flap);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Soft distant horizon ridges following live waterline!
        drawDistantHorizon(waterY, pSkyX, wd, ws, wn);

        // Sculpted 3D towering volcanic island on the horizon for the Deep-Sea Volcano theme!
        if (curTheme === 'volcano') {
          const vx = width * 0.42 + pSkyX * 0.35;
          const vy = getWaveY(vx, waterY, t, 0.7 + fullness * 0.3) + 2;
          const vH = Math.min(92, Math.max(62, skyHeight * 0.72));
          const vHalfW = 104;

          ctx.save();
          // 1. Submerged blurred volcanic base fading smoothly underwater
          ctx.save();
          ctx.beginPath();
          ctx.rect(vx - vHalfW * 1.25, vy - 2, vHalfW * 2.5, 68);
          ctx.clip();
          for (let b = 0; b < 8; b++) {
            const frac = b / 8;
            const alpha = (1 - frac) * (1 - frac) * 0.42;
            const shift = Math.sin(t * 1.9 + b * 0.8) * (2 + frac * 5);
            ctx.fillStyle = mix3([48, 36, 42], [62, 32, 38], [18, 14, 22], wd, ws, wn, alpha);
            ctx.beginPath();
            ctx.ellipse(vx + shift, vy + frac * 50, vHalfW * (0.96 - frac * 0.14), 10, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // 2. Billowing multi-layered volcanic steam plume (lit warm orange from below!)
          for (let s = 0; s < 7; s++) {
            const pAge = (t * 0.18 + s / 7) % 1;
            const sx = vx - 4 + pAge * 68 + Math.sin(t * 0.85 + s * 1.3) * 10;
            const sy = vy - vH - 6 - pAge * 44;
            const sr = 12 + pAge * 28;
            const sg = ctx.createRadialGradient(sx, sy + sr * 0.25, 2, sx, sy, sr);
            const alpha = (1 - pAge) * 0.46;
            sg.addColorStop(0, `rgba(253,186,116,${(alpha * 0.72).toFixed(3)})`);
            sg.addColorStop(0.5, mix3([214, 208, 218], [236, 152, 128], [108, 92, 112], wd, ws, wn, alpha * 0.78));
            sg.addColorStop(1, 'rgba(120,100,115,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
          }

          // 3. Full shadowed volcanic peak mass
          ctx.fillStyle = mix3([42, 38, 52], [58, 32, 42], [16, 14, 24], wd, ws, wn);
          ctx.beginPath();
          ctx.moveTo(vx - vHalfW, vy + 3);
          ctx.bezierCurveTo(vx - 66, vy - vH * 0.24, vx - 34, vy - vH * 0.68, vx - 18, vy - vH);
          ctx.lineTo(vx - 6, vy - vH + 4);
          ctx.lineTo(vx + 6, vy - vH - 2);
          ctx.lineTo(vx + 18, vy - vH + 5);
          ctx.bezierCurveTo(vx + 36, vy - vH * 0.6, vx + 68, vy - vH * 0.2, vx + vHalfW, vy + 3);
          ctx.closePath();
          ctx.fill();

          // 4. Warm sunlit LEFT rock slope (gives strong 3D volume!)
          const litGrad = ctx.createLinearGradient(vx - vHalfW * 0.85, vy - vH, vx + 8, vy);
          litGrad.addColorStop(0, mix3([136, 102, 98], [186, 98, 72], [58, 38, 46], wd, ws, wn));
          litGrad.addColorStop(0.55, mix3([84, 68, 76], [116, 62, 58], [32, 24, 34], wd, ws, wn));
          litGrad.addColorStop(1, mix3([48, 42, 54], [64, 34, 42], [18, 16, 26], wd, ws, wn));
          ctx.fillStyle = litGrad;
          ctx.beginPath();
          ctx.moveTo(vx - vHalfW, vy + 3);
          ctx.bezierCurveTo(vx - 66, vy - vH * 0.24, vx - 34, vy - vH * 0.68, vx - 18, vy - vH);
          ctx.lineTo(vx - 6, vy - vH + 4);
          ctx.lineTo(vx - 2, vy - vH * 0.56);
          ctx.lineTo(vx - 26, vy - vH * 0.34);
          ctx.lineTo(vx - 14, vy + 3);
          ctx.closePath();
          ctx.fill();

          // 5. Crisp carved ridge highlights & glowing magma fissures down the side
          ctx.strokeStyle = mix3([212, 164, 146], [251, 146, 60], [112, 68, 66], wd, ws, wn, 0.42);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(vx - 15, vy - vH + 2);
          ctx.lineTo(vx - 34, vy - vH * 0.5);
          ctx.lineTo(vx - 62, vy - 8);
          ctx.stroke();

          ctx.strokeStyle = `rgba(251,113,52,${(0.55 + 0.35 * Math.sin(t * 2.4)).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(vx - 6, vy - vH + 4);
          ctx.quadraticCurveTo(vx - 12, vy - vH * 0.72, vx - 4, vy - vH * 0.48);
          ctx.moveTo(vx + 6, vy - vH + 1);
          ctx.quadraticCurveTo(vx + 16, vy - vH * 0.75, vx + 12, vy - vH * 0.54);
          ctx.stroke();

          // 6. Glowing crater rim + white sea-foam base collar
          ctx.fillStyle = `rgba(253,186,116,${(0.68 + 0.28 * Math.sin(t * 2.8)).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(vx, vy - vH + 2, 17, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = mix3([255, 255, 255], [254, 214, 172], [206, 224, 248], wd, ws, wn, 0.42);
          ctx.beginPath();
          ctx.ellipse(vx, vy + 1, vHalfW * 1.04, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Continuous soft mist band straddling live waterY so draining/refilling never shows a cut seam!
        const mistGrad = ctx.createLinearGradient(0, Math.max(0, waterY - 88), 0, waterY + 54);
        mistGrad.addColorStop(0, 'rgba(255,255,255,0)');
        mistGrad.addColorStop(0.58, mix3([212, 244, 255], [254, 204, 152], [24, 56, 98], wd, ws, wn, 0.28));
        mistGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, Math.max(0, waterY - 88), width, 142);

        if (isDrainedWet || fullness < 0.18) {
          const wetAlpha = (1 - Math.min(1, fullness / 0.18)) * 0.35;
          const wg = ctx.createLinearGradient(0, height * 0.84, 0, height);
          wg.addColorStop(0, 'rgba(255,255,255,0)');
          wg.addColorStop(0.5, `rgba(186,230,253,${wetAlpha})`);
          wg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = wg;
          ctx.fillRect(0, height * 0.84, width, height * 0.16);
        }

        if (isPouring) {
          // Waterfall blasts straight out from the water-spouting Pokémon's mouth at upper-right!
          ctx.save();
          const mouthX = width * 0.87;
          const wfTopY = Math.max(24, skyHeight - 4);
          const wfBottomY = Math.max(wfTopY + 18, waterY + 8);
          const wfH = wfBottomY - wfTopY;
          const impactX = width * 0.68 + Math.sin(t * 9) * 8;

          // Layer 1: Deep translucent shadow back-sheet for 3D volume (tapered right at mouth!)
          const backGrad = ctx.createLinearGradient(mouthX + 10, wfTopY, width * 0.52, wfBottomY);
          backGrad.addColorStop(0, 'rgba(14,116,144,0.85)');
          backGrad.addColorStop(0.55, 'rgba(56,189,248,0.62)');
          backGrad.addColorStop(1, 'rgba(186,230,253,0.34)');
          ctx.fillStyle = backGrad;
          ctx.beginPath();
          ctx.moveTo(mouthX + 12, wfTopY - 6);
          ctx.lineTo(mouthX - 10, wfTopY + 4);
          ctx.bezierCurveTo(
            width * 0.72,
            wfTopY + wfH * 0.28,
            width * 0.62,
            wfTopY + wfH * 0.66,
            width * 0.56 + Math.sin(t * 11) * 10,
            wfBottomY
          );
          ctx.lineTo(width * 0.96, wfBottomY);
          ctx.quadraticCurveTo(width * 0.92, wfTopY + wfH * 0.4, mouthX + 12, wfTopY - 6);
          ctx.closePath();
          ctx.fill();

          // Layer 2: Bright cyan-white main cascading jet out of mouth
          const midGrad = ctx.createLinearGradient(mouthX, wfTopY, impactX, wfBottomY);
          midGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
          midGrad.addColorStop(0.38, 'rgba(125,211,252,0.86)');
          midGrad.addColorStop(0.85, 'rgba(240,249,255,0.88)');
          midGrad.addColorStop(1, 'rgba(255,255,255,0.94)');
          ctx.fillStyle = midGrad;
          ctx.beginPath();
          ctx.moveTo(mouthX + 8, wfTopY - 2);
          ctx.lineTo(mouthX - 6, wfTopY + 6);
          ctx.bezierCurveTo(
            width * 0.76,
            wfTopY + wfH * 0.34,
            width * 0.68,
            wfTopY + wfH * 0.72,
            width * 0.63 + Math.sin(t * 14) * 8,
            wfBottomY
          );
          ctx.lineTo(width * 0.9, wfBottomY);
          ctx.quadraticCurveTo(width * 0.89, wfTopY + wfH * 0.4, mouthX + 8, wfTopY - 2);
          ctx.closePath();
          ctx.fill();

          // Layer 3: Animated scrolling white foam ribbons rushing DOWN the arc!
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineCap = 'round';
          for (let i = 0; i < 12; i++) {
            const lane = i / 11;
            const segPhase = (t * 4.0 + i * 0.27) % 1;
            const t0 = Math.max(0, segPhase - 0.22);
            const t1 = Math.min(1, segPhase + 0.06);
            const sample = (u: number) => {
              const topX = lerp(mouthX - 6, mouthX + 8, lane);
              const botX = lerp(width * 0.59, width * 0.91, lane);
              const curve = -Math.sin(u * Math.PI) * width * (0.048 + (1 - lane) * 0.02);
              return {
                x: lerp(topX, botX, u * u * 0.65 + u * 0.35) + curve + Math.sin(t * 15 + i) * 3,
                y: wfTopY + u * wfH,
              };
            };
            const p0 = sample(t0);
            const p1 = sample(t1);
            ctx.lineWidth = i % 3 === 0 ? 4.2 : 2.2;
            ctx.globalAlpha = 0.55 + (i % 2) * 0.32;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          // Billowing multi-puff splash mist & surging white foam cushion at impact!
          for (let m = 0; m < 4; m++) {
            const mx = width * (0.59 + m * 0.1) + Math.sin(t * 10 + m * 1.9) * 14;
            const my = wfBottomY + Math.sin(t * 12 + m) * 5;
            const mr = Math.max(54, width * (0.09 + (m % 2) * 0.045));
            const mg = ctx.createRadialGradient(mx, my, 6, mx, my, mr);
            mg.addColorStop(0, 'rgba(255,255,255,0.92)');
            mg.addColorStop(0.5, 'rgba(224,242,254,0.48)');
            mg.addColorStop(1, 'rgba(224,242,254,0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.ellipse(mx, my, mr * 1.15, mr * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Consistent per-theme wave amplitude used by clip, crest, whitecaps & floating props!
        const isLagoon = curTheme === 'winds_waves';
        const isReef = curTheme === 'dave_pixel';
        const waveAmp = (0.7 + fullness * 0.3) * (isLagoon ? 2.35 : isReef ? 1.75 : 1.0);

        // UNDERWATER EFFECTS CLIPPED TO LIVE WATERLINE
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, height);
        const step = Math.max(12, Math.floor(width / 80));
        for (let x = 0; x <= width + step; x += step) {
          ctx.lineTo(x, getWaveY(x, waterY, t, waveAmp));
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.clip();

        // Smooth top refraction mist band so sky melts into the ocean backdrop!
        const surfaceBlend = ctx.createLinearGradient(0, waterY - 6, 0, waterY + 68);
        surfaceBlend.addColorStop(0, mix3([224, 250, 255], [254, 206, 152], [38, 72, 118], wd, ws, wn, 0.52));
        surfaceBlend.addColorStop(0.35, mix3([125, 211, 252], [251, 146, 60], [18, 42, 82], wd, ws, wn, 0.22));
        surfaceBlend.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = surfaceBlend;
        ctx.fillRect(0, waterY - 6, width, 74);

        if (ws > 0.01) {
          const sunsetGlaze = ctx.createLinearGradient(0, waterY, 0, height);
          sunsetGlaze.addColorStop(0, `rgba(251,146,60,${ws * 0.36})`);
          sunsetGlaze.addColorStop(0.45, `rgba(244,63,94,${ws * 0.16})`);
          sunsetGlaze.addColorStop(1, `rgba(49,46,129,${ws * 0.32})`);
          ctx.fillStyle = sunsetGlaze;
          ctx.fillRect(0, waterY - 10, width, height - waterY + 10);
        }
        if (wn > 0.01) {
          const nightGlaze = ctx.createLinearGradient(0, waterY, 0, height);
          nightGlaze.addColorStop(0, `rgba(4,18,48,${wn * 0.56})`);
          nightGlaze.addColorStop(0.55, `rgba(6,14,38,${wn * 0.62})`);
          nightGlaze.addColorStop(1, `rgba(2,6,20,${wn * 0.72})`);
          ctx.fillStyle = nightGlaze;
          ctx.fillRect(0, waterY - 10, width, height - waterY + 10);
        }

        // Shimmering Sun / Moon reflection column right below orb
        const reflCol = mix3([255, 252, 230], [254, 198, 128], [214, 234, 255], wd, ws, wn);
        for (let r = 0; r < 8; r++) {
          const ry = waterY + 8 + r * 9;
          const rw = (22 + r * 11) * (0.8 + 0.2 * Math.sin(t * 2.4 + r));
          const rx = orbX + Math.sin(t * 2.1 + r * 1.1) * (4 + r * 2);
          ctx.fillStyle = reflCol;
          ctx.globalAlpha = (1 - r / 8) * lerp(0.28, 0.2, wn) * fullness;
          ctx.beginPath();
          ctx.ellipse(rx, ry, rw, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Theme-specific ultra-faint underwater FAR SILHOUETTE BAND (pFarX = 4px parallax!)
        if (fullness > 0.25) {
          ctx.save();
          const farAlpha = lerp(0.16, 0.12, wn) * fullness;
          ctx.fillStyle =
            curTheme === 'volcano'
              ? `rgba(42, 22, 22, ${farAlpha.toFixed(2)})`
              : curTheme === 'abyss'
              ? `rgba(4, 18, 36, ${(farAlpha * 1.4).toFixed(2)})`
              : curTheme === 'sakura'
              ? `rgba(28, 66, 62, ${farAlpha.toFixed(2)})`
              : curTheme === 'aurora'
              ? `rgba(38, 92, 128, ${farAlpha.toFixed(2)})`
              : curTheme === 'ruins'
              ? `rgba(24, 72, 82, ${farAlpha.toFixed(2)})`
              : curTheme === 'mangrove'
              ? `rgba(22, 68, 56, ${farAlpha.toFixed(2)})`
              : `rgba(14, 58, 86, ${farAlpha.toFixed(2)})`;
          ctx.beginPath();
          const baseY = height;
          if (curTheme === 'ruins') {
            // Faint distant sunken obelisks & broken temple columns
            ctx.rect(width * 0.14 + pFarX, height * 0.56, width * 0.04, height * 0.44);
            ctx.rect(width * 0.23 + pFarX, height * 0.62, width * 0.035, height * 0.38);
            ctx.rect(width * 0.72 + pFarX, height * 0.54, width * 0.04, height * 0.46);
            ctx.rect(width * 0.81 + pFarX, height * 0.6, width * 0.045, height * 0.4);
          } else if (curTheme === 'sakura') {
            // Faint underwater bamboo grove silhouettes flanking left & right
            for (const bxPct of [0.06, 0.11, 0.16, 0.84, 0.89, 0.94]) {
              ctx.rect(width * bxPct + pFarX, waterY + 20, 7, height - waterY);
            }
          } else if (curTheme === 'mangrove') {
            // Soft distant prop-root silhouettes curving down into misty lagoon
            for (const rxPct of [0.08, 0.18, 0.82, 0.92]) {
              ctx.moveTo(width * rxPct + pFarX - 18, waterY + 10);
              ctx.quadraticCurveTo(width * rxPct + pFarX, height * 0.62, width * rxPct + pFarX + 24, baseY);
              ctx.lineTo(width * rxPct + pFarX + 10, baseY);
              ctx.quadraticCurveTo(width * rxPct + pFarX - 12, height * 0.62, width * rxPct + pFarX - 28, waterY + 10);
            }
          } else {
            // Organic rolling distant reef / canyon / volcanic ridge across the horizon floor
            ctx.moveTo(-40 + pFarX, baseY);
            ctx.lineTo(-40 + pFarX, height * 0.72);
            ctx.quadraticCurveTo(width * 0.14 + pFarX, height * 0.62, width * 0.32 + pFarX, height * 0.74);
            ctx.quadraticCurveTo(width * 0.5 + pFarX, height * 0.68, width * 0.68 + pFarX, height * 0.75);
            ctx.quadraticCurveTo(width * 0.86 + pFarX, height * 0.61, width + 40 + pFarX, height * 0.71);
            ctx.lineTo(width + 40 + pFarX, baseY);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Distant ambient schooling fish silhouettes
        ctx.fillStyle = mix3([8, 47, 73], [68, 42, 72], [125, 211, 252], wd, ws, wn, lerp(0.14, 0.1, wn) * fullness);
        for (const sc of schools) {
          sc.x += sc.speed * sc.dir * dt;
          if (sc.x > 1.15) sc.x = -0.15;
          if (sc.x < -0.15) sc.x = 1.15;
          const sx = sc.x * width + pFarX;
          const sy = sc.y * height + Math.sin(t * 0.8 + sc.y * 10) * 6 + pFarY;
          for (const m of sc.members) {
            ctx.save();
            ctx.translate(sx + m.ox, sy + m.oy);
            ctx.scale(sc.dir * m.s, m.s);
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.quadraticCurveTo(0, -6, -10, 0);
            ctx.quadraticCurveTo(0, 6, 10, 0);
            ctx.moveTo(-8, 0);
            ctx.lineTo(-16, -5);
            ctx.lineTo(-14, 0);
            ctx.lineTo(-16, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // Soft Feathered ±2° God Rays (vertical fade + warm gold/pale blue tint, no harsh trapezoids!)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const breath6s = 0.68 + 0.32 * Math.sin((t * Math.PI * 2) / 6);
        const dayRayStrength = 0.18;
        const nightRayStrength = dayRayStrength * 0.2;
        const rayAlpha = (wd * dayRayStrength + ws * 0.2 + wn * nightRayStrength) * breath6s * fullness;

        for (let i = 0; i < 6; i++) {
          const rx = width * (0.09 + i * 0.165) + pMidX;
          const rw = 76 + (i % 3) * 40;
          const rayH = height * 0.72;
          const swayRad = ((Math.sin(t * 0.5 + i * 1.1) * 2) * Math.PI) / 180;

          ctx.save();
          ctx.translate(rx, waterY - 8);
          ctx.rotate(swayRad);

          const vGrad = ctx.createLinearGradient(0, 0, 0, rayH);
          const topCol = mix3([255, 248, 224], [255, 214, 150], [210, 230, 255], wd, ws, wn, rayAlpha);
          const midCol = mix3([214, 246, 255], [255, 198, 134], [190, 218, 252], wd, ws, wn, rayAlpha * 0.42);
          vGrad.addColorStop(0, topCol);
          vGrad.addColorStop(0.55, midCol);
          vGrad.addColorStop(1, 'rgba(255,255,255,0)');

          ctx.fillStyle = vGrad;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.5, 0);
          ctx.lineTo(rw * 0.5, 0);
          ctx.lineTo(rw * 1.45 + 32, rayH);
          ctx.lineTo(-rw * 0.95 + 16, rayH);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Dynamic Cellular Caustics shimmering strictly along the SEABED & lower reef (no floating mid-water rings!)
        const cAlpha = (wd * 0.18 + ws * 0.14 + wn * 0.05) * breath6s * fullness;
        for (const cp of causticPatches) {
          const px = ((cp.cx + Math.sin(t * cp.speed * 0.48 + cp.phase) * 0.04) % 1) * width + pMidX;
          const baseBandY = 0.78 + (cp.cy % 0.18);
          const py = (baseBandY + Math.cos(t * cp.speed * 0.4 + cp.phase) * 0.015) * height + pMidY * 0.4;
          const pulse = 0.58 + 0.42 * Math.sin(t * cp.speed * 1.2 + cp.phase);
          const rx = cp.rx * width * (0.7 + pulse * 0.25);
          const ry = Math.max(8, cp.ry * height * 0.42 * (0.75 + pulse * 0.25));

          ctx.save();
          ctx.translate(px, py);
          ctx.scale(1, ry / Math.max(1, rx));
          const cg = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
          const cCol = mix3([232, 252, 255], [254, 224, 168], [202, 228, 255], wd, ws, wn, cAlpha * pulse);
          cg.addColorStop(0, cCol);
          cg.addColorStop(0.65, 'rgba(255,255,255,0)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Subtle marine snow motes (warm glowing amber embers in Volcano theme!)
        const isVolcano = curTheme === 'volcano';
        if (magmaFlareRef.current > 0) {
          magmaFlareRef.current = Math.max(0, magmaFlareRef.current - dt * 1.4);
        }

        if (isVolcano && fullness > 0.15) {
          // 1. Breathing warm molten magma underglow & flare along seabed
          const magmaBreath = 0.65 + 0.35 * Math.sin((t * Math.PI * 2) / 5);
          const flareBoost = magmaFlareRef.current * 0.48;
          const mAlpha = (0.28 * magmaBreath + flareBoost) * fullness;
          const mg = ctx.createLinearGradient(0, height * 0.64, 0, height);
          mg.addColorStop(0, 'rgba(251,146,60,0)');
          mg.addColorStop(0.65, `rgba(234,88,12,${(mAlpha * 0.45).toFixed(3)})`);
          mg.addColorStop(1, `rgba(251,146,60,${Math.min(0.85, mAlpha).toFixed(3)})`);
          ctx.fillStyle = mg;
          ctx.fillRect(0, height * 0.64, width, height * 0.36);

          // 2. Hydrothermal vent plumes rising softly from left & right basalt chimneys
          const ventXs = [width * 0.14 + pMidX, width * 0.86 + pMidX];
          ctx.save();
          for (const vx of ventXs) {
            for (let p = 0; p < 6; p++) {
              const age = (t * 0.32 + p / 6) % 1;
              const px = vx + Math.sin(t * 1.3 + p * 1.7) * (10 + age * 28);
              const py = height * (0.9 - age * 0.48);
              const pr = 18 + age * 52;
              const vg = ctx.createRadialGradient(px, py, 2, px, py, pr);
              const smokeAlpha = (1 - age) * 0.2 * fullness;
              vg.addColorStop(0, `rgba(56,42,46,${smokeAlpha.toFixed(3)})`);
              vg.addColorStop(0.6, `rgba(120,62,42,${(smokeAlpha * 0.55).toFixed(3)})`);
              vg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = vg;
              ctx.beginPath();
              ctx.arc(px, py, pr, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }

        for (const m of motes) {
          m.x += m.speedX * dt;
          m.y += (isVolcano ? -0.018 - Math.abs(m.speedY) * 2.5 : m.speedY) * dt;
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;
          if (m.y < WATERLINE_RATIO + 0.02) m.y = 0.94;
          if (m.y > 0.95) m.y = WATERLINE_RATIO + 0.04;
          const alpha =
            (isVolcano ? 0.5 + 0.5 * Math.sin(t * 3.4 + m.phase) : lerp(0.32, 0.72, wn) * (0.5 + 0.5 * Math.sin(t * 2 + m.phase))) *
            fullness;
          ctx.fillStyle = isVolcano
            ? `rgba(253,${Math.round(166 + Math.sin(m.phase) * 44)},82,${(alpha * 0.85).toFixed(3)})`
            : mix3([224, 242, 254], [254, 215, 170], [165, 243, 252], wd, ws, wn, alpha);
          ctx.beginPath();
          ctx.arc(m.x * width + pFarX, m.y * height + pFarY, isVolcano ? m.r * 1.15 : m.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 觀賞 4: Theme environmental life (Abyss ancient rune glow & Reef pearl bubble stream!)
        if (curTheme === 'abyss' && fullness > 0.3) {
          const runePulse = Math.max(0, Math.sin(t * 0.45));
          if (runePulse > 0.05) {
            const rx = width * 0.5 + pFarX;
            const ry = height * 0.8 + pFarY;
            const rAlpha = runePulse * 0.28 * fullness;
            ctx.save();
            ctx.strokeStyle = `rgba(56,189,248,${rAlpha.toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(rx, ry, 84, 24, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(167,139,250,${(rAlpha * 0.8).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(rx, ry, 54, 15, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        } else if (curTheme === 'dave_pixel' && fullness > 0.3 && Math.random() < 0.04) {
          // Occasional soft shimmering pearl bubble rising from the reef seabed!
          bubblesRef.current.push({
            x: 0.48 + (Math.random() - 0.5) * 0.08,
            y: 0.92,
            r: 4 + Math.random() * 4.5,
            speed: 0.05 + Math.random() * 0.03,
            swayAmp: 0.008,
            swayPhase: Math.random() * Math.PI * 2,
            alpha: 0.85,
            tier: 'mid',
          });
        }

        // Creature-following rising bubbles (no fixed vents!)
        bubblesRef.current = bubblesRef.current.filter((b) => {
          b.y -= b.speed * dt;
          if (b.y < waterLevelPctRef.current / 100) return false;
          const bx = (b.x + Math.sin(t * 3.1 + b.swayPhase) * b.swayAmp) * width + pMidX * 0.5;
          const by = b.y * height;
          ctx.save();
          ctx.strokeStyle = mix3([255, 255, 255], [254, 215, 170], [186, 230, 253], wd, ws, wn, b.alpha * fullness);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(255,255,255,${b.alpha * 0.38 * fullness})`;
          ctx.beginPath();
          ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, Math.max(0.7, b.r * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return true;
        });

        // Subtle atmospheric corner vignette
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.52,
          width * 0.24,
          width * 0.5,
          height * 0.52,
          width * 0.74
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, mix3([4, 24, 48], [38, 22, 48], [2, 6, 23], wd, ws, wn, lerp(0.24, 0.55, wn)));
        ctx.fillStyle = vig;
        ctx.fillRect(0, waterY, width, height - waterY);

        ctx.restore(); // end underwater clip

        // Surface Islands & Rocks now RIDE LIVE `waterY` and softly blur/fade underwater!
        for (const lm of landmasses) {
          drawLandmass(lm, waterY, t, pSkyX, wd, ws, wn, fullness);
        }

        // METHOD 1: 3-Layer Parallax Filled Translucent Wave Bands (Trochoidal sharp crests & broad troughs!)
        const drawFilledWaveBand = (
          yOffset: number,
          freq1: number,
          speed1: number,
          amp1: number,
          topCol: string,
          botCol: string,
          bandH: number
        ) => {
          ctx.save();
          ctx.beginPath();
          for (let x = 0; x <= width + step; x += step) {
            const s = Math.sin(x * freq1 + t * speed1);
            const s2 = Math.sin(x * (freq1 * 1.9) - t * (speed1 * 0.72));
            const wy = waterY + yOffset + ((s - 0.35 * s * s) * amp1 + s2 * (amp1 * 0.38)) * (0.7 + fullness * 0.3);
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.lineTo(width + step, waterY + bandH);
          ctx.lineTo(0, waterY + bandH);
          ctx.closePath();
          const wg = ctx.createLinearGradient(0, waterY + yOffset - amp1, 0, waterY + bandH);
          wg.addColorStop(0, topCol);
          wg.addColorStop(1, botCol);
          ctx.fillStyle = wg;
          ctx.fill();
          ctx.restore();
        };

        // Far wave volume band
        if (isLagoon || isReef) {
          drawFilledWaveBand(
            isLagoon ? -9 : -5,
            0.0085,
            -1.05,
            isLagoon ? 13 : 8.5,
            mix3([14, 165, 214], [244, 142, 118], [16, 48, 86], wd, ws, wn, isLagoon ? 0.56 : 0.38),
            mix3([6, 92, 138], [120, 62, 86], [8, 24, 48], wd, ws, wn, 0),
            isLagoon ? 38 : 26
          );
          // Mid sunlit translucent aqua band
          drawFilledWaveBand(
            isLagoon ? -4 : -2,
            0.013,
            1.4,
            isLagoon ? 11 : 7.2,
            mix3([125, 232, 250], [254, 198, 148], [62, 128, 188], wd, ws, wn, isLagoon ? 0.48 : 0.32),
            mix3([14, 132, 178], [186, 96, 86], [12, 36, 68], wd, ws, wn, 0),
            isLagoon ? 32 : 22
          );
        }

        // Front soft frothy foam edge hugging the sharp Trochoidal wave peaks
        const wavePts: Array<{ x: number; y: number }> = [];
        for (let x = 0; x <= width + step; x += step) {
          wavePts.push({ x, y: getWaveY(x, waterY, t, waveAmp) });
        }

        ctx.save();
        // Translucent thick foam cushion
        ctx.strokeStyle = mix3([224, 250, 255], [254, 224, 186], [186, 222, 250], wd, ws, wn, lerp(0.55, 0.32, wn));
        ctx.lineWidth = isLagoon ? 7.5 : 5.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        wavePts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y + 1.5) : ctx.lineTo(pt.x, pt.y + 1.5)));
        ctx.stroke();

        // Crisp sunlit white crest highlight
        ctx.strokeStyle = mix3([255, 255, 255], [255, 236, 206], [224, 240, 255], wd, ws, wn, lerp(0.92, 0.62, wn));
        ctx.lineWidth = isLagoon ? 2.6 : 2.0;
        ctx.beginPath();
        wavePts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.restore();

        // METHOD 2: Organic Crest-Triggered Spray Droplets & Windblown Sea Mist Particles!
        if ((isLagoon || isReef) && fullness > 0.3 && waveSprayRef.current.length < 48) {
          const spawnChance = isLagoon ? 0.36 : 0.16;
          for (let i = 1; i < wavePts.length - 1; i++) {
            const p0 = wavePts[i - 1];
            const p1 = wavePts[i];
            const p2 = wavePts[i + 1];
            const isPeak = p1.y < p0.y && p1.y <= p2.y && p1.y < waterY - (isLagoon ? 6 : 4);
            if (isPeak && Math.random() < spawnChance) {
              const mistCount = isLagoon ? 2 + Math.floor(Math.random() * 2) : 1;
              for (let k = 0; k < mistCount; k++) {
                const isMist = k === 0 && Math.random() < 0.55;
                waveSprayRef.current.push({
                  x: p1.x + (Math.random() - 0.5) * 18,
                  y: p1.y - 1,
                  vx: 18 + Math.random() * 44, // gently blown sideways by ocean breeze!
                  vy: -24 - Math.random() * (isLagoon ? 48 : 28),
                  r: isMist ? 4.5 + Math.random() * 5.5 : 1.4 + Math.random() * 2.2,
                  alpha: isMist ? 0.34 : 0.82,
                });
              }
            }
          }
        }

        // Update & draw organic spray/mist particles (no repetitive arcs!)
        waveSprayRef.current = waveSprayRef.current.filter((d) => {
          d.vy += (d.r > 4 ? 42 : 170) * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= dt * (d.r > 4 ? 0.65 : 1.25);
          if (d.alpha <= 0.02 || d.y > waterY + 18) return false;
          ctx.fillStyle = mix3([255, 255, 255], [254, 232, 200], [210, 234, 255], wd, ws, wn, d.alpha);
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
          return true;
        });

        // Official PokeAPI Floating Poké Balls & Ocean Items realistically HALF-SUBMERGED inside live waves!
        for (const p of propsRef.current) {
          p.x += p.driftSpeed * dt;
          if (p.x > 0.96) p.driftSpeed = -Math.abs(p.driftSpeed);
          if (p.x < 0.04) p.driftSpeed = Math.abs(p.driftSpeed);
          const px = p.x * width + pSkyX;
          const py = getWaveY(px, waterY, t, waveAmp);
          const tilt = Math.sin(t * 2.1 + p.phase) * 0.24;
          const size = (p.item.kind === 'ball' ? 32 : 30) * p.scale;

          const img = spriteCacheRef.current.get(p.item.id);
          ctx.save();
          ctx.translate(px, py + 2);

          if (img && img.complete && img.naturalWidth > 0) {
            ctx.imageSmoothingEnabled = false;
            // Faint underwater reflection below waterline
            ctx.save();
            ctx.globalAlpha = 0.2;
            ctx.scale(1, -0.45);
            ctx.drawImage(img, -size / 2, -size * 0.5, size, size);
            ctx.restore();

            // Upper body sitting naturally ABOVE wave, lower part softly submerged!
            ctx.save();
            ctx.beginPath();
            ctx.rect(-size, -size, size * 2, size * 1.12);
            ctx.clip();
            ctx.rotate(tilt);
            ctx.drawImage(img, -size / 2, -size * 0.48, size, size);
            ctx.restore();
          } else {
            ctx.fillStyle = p.item.kind === 'ball' ? '#ef4444' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(0, -size * 0.08, size * 0.26, 0, Math.PI * 2);
            ctx.fill();
          }

          // Translucent wave glaze right across the submerged bottom edge so it feels IN the water!
          ctx.fillStyle = mix3([56, 189, 248], [251, 146, 60], [18, 48, 86], wd, ws, wn, 0.34);
          ctx.beginPath();
          ctx.ellipse(0, 3.5, size * 0.44, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Crisp white waterline ring hugging the waist of the floating item
          ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.2 * Math.sin(t * 3 + p.phase)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 1.5, size * 0.46, 3.2, 0, 0, Math.PI);
          ctx.stroke();

          ctx.restore();
        }

        // Splash droplets
        splashesRef.current = splashesRef.current.filter((d) => {
          d.vy += 580 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= dt * 1.1;
          if (d.alpha <= 0 || d.y > waterY + 26) return false;
          ctx.fillStyle = `rgba(240,249,255,${Math.min(1, d.alpha)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
          return true;
        });

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }, [foregroundOnly, parallaxRef, waterLevelPctRef, backdropRef, midgroundRef]);

    return (
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 h-full w-full ${
          foregroundOnly ? 'aqua-fg-blur z-30' : 'z-[2]'
        }`}
      />
    );
  }
);

OceanCanvas.displayName = 'OceanCanvas';
