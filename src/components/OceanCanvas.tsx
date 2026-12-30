import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AquariumTheme, TimeOfDay, WATERLINE_RATIO } from '../types/aquarium';

export interface OceanCanvasHandle {
  triggerSplash: (xPx: number, intensity?: number) => void;
  startTankTransition: (nextTheme: AquariumTheme) => void;
}

interface OceanCanvasProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  waterLevelPctRef: React.MutableRefObject<number>;
  onSwapBackdropTheme: (nextTheme: AquariumTheme) => void;
  onTransitionComplete: () => void;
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
  x: number;
  y: number;
  r: number;
  speed: number;
  swayAmp: number;
  swayPhase: number;
  tier: 'far' | 'mid' | 'giant';
  fromVent: boolean;
}

interface SurfaceProp {
  kind: 'island' | 'rock' | 'bottle' | 'buoy' | 'pokebobber';
  x: number;
  scale: number;
  driftSpeed: number;
  phase: number;
  hasPalm?: boolean;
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

function generateRandomSurfaceProps(): SurfaceProp[] {
  const props: SurfaceProp[] = [];
  const islandCount = Math.random() > 0.4 ? 2 : 1;
  for (let i = 0; i < islandCount; i++) {
    props.push({
      kind: i === 0 ? 'island' : 'rock',
      x: i === 0 ? 0.14 + Math.random() * 0.22 : 0.48 + Math.random() * 0.24,
      scale: 0.78 + Math.random() * 0.4,
      driftSpeed: 0,
      phase: Math.random() * Math.PI * 2,
      hasPalm: Math.random() > 0.25,
    });
  }
  props.push({
    kind: 'bottle',
    x: 0.2 + Math.random() * 0.6,
    scale: 0.92 + Math.random() * 0.2,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.0045 + Math.random() * 0.004),
    phase: Math.random() * Math.PI * 2,
  });
  props.push({
    kind: Math.random() > 0.35 ? 'pokebobber' : 'buoy',
    x: 0.18 + Math.random() * 0.64,
    scale: 0.85 + Math.random() * 0.24,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.003 + Math.random() * 0.0035),
    phase: Math.random() * Math.PI * 2,
  });
  return props;
}

export const OceanCanvas = forwardRef<OceanCanvasHandle, OceanCanvasProps>(
  (
    {
      theme,
      timeOfDay,
      parallaxRef,
      waterLevelPctRef,
      onSwapBackdropTheme,
      onTransitionComplete,
      foregroundOnly = false,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const themeRef = useRef(theme);
    const timeRef = useRef(timeOfDay);
    const swapCbRef = useRef(onSwapBackdropTheme);
    const doneCbRef = useRef(onTransitionComplete);

    themeRef.current = theme;
    timeRef.current = timeOfDay;
    swapCbRef.current = onSwapBackdropTheme;
    doneCbRef.current = onTransitionComplete;

    const splashesRef = useRef<SplashDroplet[]>([]);
    const waveImpulsesRef = useRef<WaveImpulse[]>([]);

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
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const surfaceProps = generateRandomSurfaceProps();
      const farClouds = Array.from({ length: 5 }, (_, i) => ({
        x: (i * 0.22 + Math.random() * 0.06) % 1.15,
        y: 0.025 + Math.random() * 0.045,
        w: 110 + Math.random() * 90,
        speed: 0.0022 + Math.random() * 0.002,
      }));
      const nearClouds = Array.from({ length: 4 }, (_, i) => ({
        x: (i * 0.27 + Math.random() * 0.08) % 1.15,
        y: 0.06 + Math.random() * 0.045,
        w: 85 + Math.random() * 75,
        speed: 0.005 + Math.random() * 0.0035,
      }));

      const stars = Array.from({ length: 44 }, () => ({
        x: Math.random(),
        y: Math.random() * (WATERLINE_RATIO - 0.025),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));

      const vents = [0.22 + Math.random() * 0.06, 0.74 + Math.random() * 0.08];
      const bubbles: Bubble[] = Array.from({ length: 44 }, (_, i) => {
        const tier: Bubble['tier'] = i < 14 ? 'far' : i < 40 ? 'mid' : 'giant';
        const fromVent = tier === 'mid' && i < 26;
        const ventX = vents[i % vents.length];
        return {
          x: fromVent ? ventX + (Math.random() - 0.5) * 0.03 : Math.random(),
          y: WATERLINE_RATIO + Math.random() * (1 - WATERLINE_RATIO),
          r:
            tier === 'far'
              ? 1.2 + Math.random() * 1.5
              : tier === 'giant'
              ? 18 + Math.random() * 18
              : 2.6 + Math.random() * 4.2,
          speed:
            tier === 'far'
              ? 0.012 + Math.random() * 0.012
              : tier === 'giant'
              ? 0.048 + Math.random() * 0.026
              : 0.042 + Math.random() * 0.03,
          swayAmp: tier === 'giant' ? 0.015 : 0.005 + Math.random() * 0.006,
          swayPhase: Math.random() * Math.PI * 2,
          tier,
          fromVent,
        };
      });

      const motes = Array.from({ length: 48 }, () => ({
        x: Math.random(),
        y: WATERLINE_RATIO + 0.03 + Math.random() * (0.95 - WATERLINE_RATIO),
        r: 0.9 + Math.random() * 2.1,
        speedX: (Math.random() - 0.5) * 0.006,
        speedY: -0.002 + Math.random() * 0.004,
        phase: Math.random() * Math.PI * 2,
      }));

      const causticPatches: CausticPatch[] = Array.from({ length: 22 }, (_, i) => ({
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
          y: WATERLINE_RATIO + 0.16 + idx * 0.2,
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
        const dpr = Math.min(2, window.devicePixelRatio || 1);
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
        let y =
          waterY +
          (Math.sin(x * 0.012 + t * 1.4) * 5.2 +
            Math.sin(x * 0.027 - t * 0.95) * 2.5 +
            Math.sin(x * 0.006 + t * 0.7) * 2.8) *
            ampScale;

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

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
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

        let isPouring = false;
        let isDrainedWet = false;
        const tr = transRef.current;
        if (!foregroundOnly && tr.active) {
          tr.elapsed += dt;
          if (tr.elapsed < 1.0) {
            const p = easeInOutCubic(tr.elapsed / 1.0);
            waterLevelPctRef.current = lerp(WATERLINE_RATIO * 100, 92, p);
          } else if (tr.elapsed < 1.5) {
            waterLevelPctRef.current = 92;
            isDrainedWet = true;
          } else if (tr.elapsed < 2.5) {
            isPouring = true;
            const p = easeInOutCubic((tr.elapsed - 1.5) / 1.0);
            waterLevelPctRef.current = lerp(92, WATERLINE_RATIO * 100, p);
            if (!tr.swapped && tr.elapsed >= 2.0) {
              tr.swapped = true;
              swapCbRef.current(tr.nextTheme);
            }
            if (Math.random() < 0.78) {
              const wy = height * (waterLevelPctRef.current / 100);
              splashesRef.current.push({
                x: width * (0.25 + Math.random() * 0.5),
                y: wy,
                vx: (Math.random() - 0.5) * 180,
                vy: -90 - Math.random() * 140,
                r: 2.5 + Math.random() * 4.5,
                alpha: 0.9,
              });
            }
          } else {
            waterLevelPctRef.current = WATERLINE_RATIO * 100;
            tr.active = false;
            doneCbRef.current();
          }
        }

        const curTheme = themeRef.current;
        const waterY = height * (waterLevelPctRef.current / 100);
        const skyHeight = height * WATERLINE_RATIO;
        const fullness = Math.max(0, Math.min(1, (92 - waterLevelPctRef.current) / (92 - WATERLINE_RATIO * 100)));

        const driftX = Math.sin(t * 0.16) * 0.08;
        smoothPx += (parallaxRef.current.x + driftX - smoothPx) * Math.min(1, dt * 2.5);
        smoothPy += (parallaxRef.current.y - smoothPy) * Math.min(1, dt * 2.5);

        const maxShift = Math.min(28, width * 0.02);
        const pSkyX = -smoothPx * maxShift * 0.05;
        const pSkyY = -smoothPy * maxShift * 0.03;
        const pFarX = -smoothPx * maxShift * 0.15;
        const pFarY = -smoothPy * maxShift * 0.08;
        const pMidX = -smoothPx * maxShift * 0.3;
        const pMidY = -smoothPy * maxShift * 0.14;
        const pFgX = -smoothPx * maxShift * 0.6;
        const pFgY = -smoothPy * maxShift * 0.25;

        if (foregroundOnly) {
          ctx.clearRect(0, 0, width, height);
          ctx.save();
          ctx.globalAlpha = 0.7;
          const stemCol = mix3([8, 68, 68], [46, 36, 52], [3, 14, 28], wd, ws, wn);
          const leafCol = mix3([12, 102, 92], [72, 54, 68], [6, 28, 44], wd, ws, wn);
          const rimCol = mix3([28, 152, 134], [190, 110, 88], [16, 62, 82], wd, ws, wn);
          for (const k of fgKelp) {
            drawOrganicKelp(k, t, pFgX, pFgY, stemCol, leafCol, rimCol);
          }
          ctx.restore();

          for (const b of bubbles) {
            if (b.tier !== 'giant') continue;
            b.y -= b.speed * dt;
            if (b.y < waterLevelPctRef.current / 100 - 0.08) {
              b.y = 1.1 + Math.random() * 0.3;
              b.x = Math.random();
            }
            if (fullness < 0.25) continue;
            const bx = (b.x + Math.sin(t * 1.3 + b.swayPhase) * b.swayAmp) * width + pFgX;
            const by = b.y * height;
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

          rafId = requestAnimationFrame(render);
          return;
        }

        ctx.clearRect(0, 0, width, height);

        waveImpulsesRef.current = waveImpulsesRef.current
          .map((imp) => ({ ...imp, age: imp.age + dt }))
          .filter((imp) => imp.age < 2.2);

        // 1. SKY BAND (cohesively matched to each underwater theme!)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, skyHeight + 24);
        if (curTheme === 'winds_waves') {
          skyGrad.addColorStop(0, mix3([14, 165, 233], [110, 56, 128], [4, 10, 28], wd, ws, wn));
          skyGrad.addColorStop(0.6, mix3([56, 206, 252], [238, 108, 92], [9, 26, 54], wd, ws, wn));
          skyGrad.addColorStop(1, mix3([224, 250, 255], [253, 186, 116], [16, 48, 86], wd, ws, wn));
        } else if (curTheme === 'abyss') {
          skyGrad.addColorStop(0, mix3([12, 34, 68], [52, 30, 68], [2, 6, 18], wd, ws, wn));
          skyGrad.addColorStop(0.62, mix3([24, 72, 116], [134, 62, 82], [6, 18, 42], wd, ws, wn));
          skyGrad.addColorStop(1, mix3([84, 148, 182], [218, 134, 108], [14, 38, 72], wd, ws, wn));
        } else {
          skyGrad.addColorStop(0, mix3([8, 148, 224], [98, 52, 124], [4, 10, 26], wd, ws, wn));
          skyGrad.addColorStop(0.58, mix3([92, 208, 248], [232, 106, 94], [10, 24, 52], wd, ws, wn));
          skyGrad.addColorStop(1, mix3([214, 244, 252], [253, 184, 112], [18, 46, 84], wd, ws, wn));
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, skyHeight + 24);

        const starVis = Math.min(1, wn + ws * 0.2);
        if (starVis > 0.04) {
          for (const s of stars) {
            const alpha = starVis * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase)));
            ctx.fillStyle = `rgba(226,232,240,${alpha})`;
            ctx.beginPath();
            ctx.arc(s.x * width + pSkyX, s.y * height + pSkyY, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Single clean Sun Orb (NO extra pale disc at Sunset!)
        if (wd + ws > 0.04) {
          const sx = width * lerp(0.28, 0.5, ws) + pSkyX;
          const sy = skyHeight * lerp(0.36, 0.8, ws) + pSkyY;
          const haloR = lerp(120, 175, ws);
          const sunGlow = ctx.createRadialGradient(sx, sy, 4, sx, sy, haloR);
          sunGlow.addColorStop(0, mix3([255, 252, 238], [255, 224, 150], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.96));
          sunGlow.addColorStop(0.22, mix3([254, 240, 138], [251, 146, 60], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.58));
          sunGlow.addColorStop(0.55, mix3([186, 230, 253], [244, 63, 94], [0, 0, 0], wd, ws, 0, wd * 0.16 + ws * 0.28));
          sunGlow.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
          ctx.fill();
        }
        if (wn > 0.04) {
          const mx = width * 0.22 + pSkyX;
          const my = skyHeight * 0.42 + pSkyY;
          const moonGlow = ctx.createRadialGradient(mx, my, 6, mx, my, 62);
          moonGlow.addColorStop(0, `rgba(241,245,255,${wn * 0.9})`);
          moonGlow.addColorStop(0.35, `rgba(186,230,253,${wn * 0.28})`);
          moonGlow.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = moonGlow;
          ctx.beginPath();
          ctx.arc(mx, my, 62, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(248,250,255,${wn})`;
          ctx.beginPath();
          ctx.arc(mx, my, 15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Two-layer sky clouds
        if (wd + ws > 0.05) {
          const drawCloudLayer = (
            list: typeof farClouds,
            alphaScale: number,
            topCol: string,
            botCol: string
          ) => {
            for (const c of list) {
              c.x += c.speed * dt;
              if (c.x > 1.15) c.x = -0.15;
              const cx = c.x * width + pSkyX * (alphaScale > 0.6 ? 1.4 : 0.7);
              const cy = c.y * height + pSkyY;
              const cg = ctx.createLinearGradient(cx, cy - 16, cx, cy + 16);
              cg.addColorStop(0, topCol);
              cg.addColorStop(1, botCol);
              ctx.save();
              ctx.globalAlpha = (wd + ws) * alphaScale;
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.ellipse(cx, cy, c.w * 0.44, 13, 0, 0, Math.PI * 2);
              ctx.ellipse(cx - c.w * 0.22, cy + 4, c.w * 0.28, 10, 0, 0, Math.PI * 2);
              ctx.ellipse(cx + c.w * 0.24, cy + 4, c.w * 0.3, 10, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          };

          drawCloudLayer(
            farClouds,
            0.46,
            mix3([255, 255, 255], [254, 215, 170], [148, 163, 184], wd, ws, wn),
            mix3([186, 230, 253], [244, 114, 116], [71, 85, 105], wd, ws, wn)
          );
          drawCloudLayer(
            nearClouds,
            0.78,
            mix3([255, 255, 255], [255, 237, 213], [203, 213, 225], wd, ws, wn),
            mix3([214, 240, 255], [251, 146, 102], [100, 116, 139], wd, ws, wn)
          );
        }

        // Surface Islands & Rocks
        for (const p of surfaceProps) {
          if (p.kind !== 'island' && p.kind !== 'rock') continue;
          const px = p.x * width + pSkyX;
          const py = skyHeight + 4 + pSkyY;
          const sc = p.scale;

          if (p.kind === 'island') {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(sc, sc);
            ctx.fillStyle = mix3([15, 118, 110], [88, 52, 68], [22, 34, 52], wd, ws, wn);
            ctx.beginPath();
            ctx.ellipse(0, 2, 54, 20, 0, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = mix3([253, 230, 138], [251, 176, 128], [51, 65, 85], wd, ws, wn);
            ctx.beginPath();
            ctx.ellipse(0, 2, 62, 7, 0, Math.PI, 0);
            ctx.fill();
            if (p.hasPalm) {
              ctx.strokeStyle = mix3([120, 53, 15], [68, 30, 38], [15, 23, 42], wd, ws, wn);
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(-6, -12);
              ctx.quadraticCurveTo(4, -34, 14, -42);
              ctx.stroke();
              ctx.fillStyle = mix3([22, 163, 74], [82, 68, 54], [15, 76, 70], wd, ws, wn);
              [-2.2, -1.3, -0.4, 0.5, 1.4].forEach((ang) => {
                ctx.beginPath();
                ctx.ellipse(14 + Math.cos(ang) * 14, -42 + Math.sin(ang) * 8, 14, 4, ang, 0, Math.PI * 2);
                ctx.fill();
              });
            }
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(sc, sc);
            ctx.fillStyle = mix3([71, 85, 105], [96, 62, 76], [22, 32, 48], wd, ws, wn);
            ctx.beginPath();
            ctx.moveTo(-36, 4);
            ctx.quadraticCurveTo(-22, -30, 0, -34);
            ctx.quadraticCurveTo(22, -26, 36, 4);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // Exposed air haze during tank drain
        if (waterY > skyHeight + 2) {
          const exposedGrad = ctx.createLinearGradient(0, skyHeight, 0, waterY);
          exposedGrad.addColorStop(0, mix3([186, 230, 253], [253, 186, 116], [15, 23, 42], wd, ws, wn, 0.42));
          exposedGrad.addColorStop(1, mix3([224, 242, 254], [254, 215, 170], [30, 41, 59], wd, ws, wn, 0.14));
          ctx.fillStyle = exposedGrad;
          ctx.fillRect(0, skyHeight, width, waterY - skyHeight);
        }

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
          const pourGrad = ctx.createLinearGradient(width * 0.3, skyHeight, width * 0.7, waterY);
          pourGrad.addColorStop(0, 'rgba(224,242,254,0.82)');
          pourGrad.addColorStop(0.5, 'rgba(125,211,252,0.48)');
          pourGrad.addColorStop(1, 'rgba(240,249,255,0.92)');
          ctx.fillStyle = pourGrad;
          ctx.fillRect(width * 0.42 + Math.sin(t * 14) * 6, skyHeight, width * 0.16, Math.max(0, waterY - skyHeight));
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 3;
          for (let i = 0; i < 6; i++) {
            const lx = width * (0.43 + i * 0.028) + Math.sin(t * 18 + i) * 4;
            ctx.beginPath();
            ctx.moveTo(lx, skyHeight);
            ctx.lineTo(lx, waterY);
            ctx.stroke();
          }
        }

        // UNDERWATER EFFECTS CLIPPED TO LIVE WATERLINE
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, height);
        const step = Math.max(12, Math.floor(width / 80));
        for (let x = 0; x <= width + step; x += step) {
          ctx.lineTo(x, getWaveY(x, waterY, t, 0.7 + fullness * 0.3));
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.clip();

        if (ws > 0.01) {
          const sunsetGlaze = ctx.createLinearGradient(0, waterY, 0, height);
          sunsetGlaze.addColorStop(0, `rgba(251,146,60,${ws * 0.38})`);
          sunsetGlaze.addColorStop(0.45, `rgba(244,63,94,${ws * 0.18})`);
          sunsetGlaze.addColorStop(1, `rgba(49,46,129,${ws * 0.34})`);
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

        // Soft Feathered ±2° God Rays (6s breathing cycle, Night = 20% of Day cool moonlight!)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const breath6s = 0.65 + 0.35 * Math.sin((t * Math.PI * 2) / 6);
        const dayRayStrength = 0.24;
        const nightRayStrength = dayRayStrength * 0.2;
        const rayAlpha = (wd * dayRayStrength + ws * 0.26 + wn * nightRayStrength) * breath6s * fullness;

        for (let i = 0; i < 6; i++) {
          const rx = width * (0.09 + i * 0.165) + pMidX;
          const rw = 82 + (i % 3) * 44;
          const swayRad = ((Math.sin(t * 0.55 + i * 1.1) * 2) * Math.PI) / 180;

          ctx.save();
          ctx.translate(rx, waterY - 12);
          ctx.rotate(swayRad);

          const hGrad = ctx.createLinearGradient(-rw, 0, rw, 0);
          const colStr = mix3([255, 255, 255], [255, 210, 130], [226, 238, 255], wd, ws, wn, rayAlpha);
          hGrad.addColorStop(0, 'rgba(255,255,255,0)');
          hGrad.addColorStop(0.28, colStr);
          hGrad.addColorStop(0.5, colStr);
          hGrad.addColorStop(0.72, colStr);
          hGrad.addColorStop(1, 'rgba(255,255,255,0)');

          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.55, 0);
          ctx.lineTo(rw * 0.55, 0);
          ctx.lineTo(rw * 1.65 + 40, height * 0.88);
          ctx.lineTo(-rw * 1.15 + 20, height * 0.88);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Dynamic Cellular Caustics bright webbing patches drifting across seabed!
        const cAlpha = (wd * 0.22 + ws * 0.18 + wn * 0.06) * breath6s * fullness;
        for (const cp of causticPatches) {
          const px = ((cp.cx + Math.sin(t * cp.speed * 0.6 + cp.phase) * 0.045) % 1) * width + pMidX;
          const py = (cp.cy + Math.cos(t * cp.speed * 0.5 + cp.phase) * 0.025) * height + pMidY;
          const pulse = 0.55 + 0.45 * Math.sin(t * cp.speed * 1.4 + cp.phase);
          const rx = cp.rx * width * (0.85 + pulse * 0.3);
          const ry = cp.ry * height * (0.85 + pulse * 0.3);

          ctx.save();
          ctx.translate(px, py);
          ctx.scale(1, ry / Math.max(1, rx));
          const cg = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
          const cCol = mix3([236, 254, 255], [254, 226, 170], [210, 234, 255], wd, ws, wn, cAlpha * pulse);
          cg.addColorStop(0, 'rgba(255,255,255,0)');
          cg.addColorStop(0.55, cCol);
          cg.addColorStop(0.82, cCol);
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Marine snow motes
        for (const m of motes) {
          m.x += m.speedX * dt;
          m.y += m.speedY * dt;
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;
          if (m.y < WATERLINE_RATIO + 0.02) m.y = 0.94;
          if (m.y > 0.95) m.y = WATERLINE_RATIO + 0.04;
          const alpha = lerp(0.32, 0.72, wn) * (0.5 + 0.5 * Math.sin(t * 2 + m.phase)) * fullness;
          ctx.fillStyle = mix3([224, 242, 254], [254, 215, 170], [165, 243, 252], wd, ws, wn, alpha);
          ctx.beginPath();
          ctx.arc(m.x * width + pFarX, m.y * height + pFarY, m.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising ambient & vent bubbles
        for (const b of bubbles) {
          if (b.tier === 'giant') continue;
          b.y -= b.speed * dt;
          if (b.y < waterLevelPctRef.current / 100) {
            b.y = b.fromVent ? 0.9 : 0.93 + Math.random() * 0.04;
            b.x = b.fromVent
              ? vents[Math.floor(Math.random() * vents.length)] + (Math.random() - 0.5) * 0.03
              : Math.random();
          }
          const px = b.tier === 'far' ? pFarX : pMidX;
          const bx = (b.x + Math.sin(t * 2.1 + b.swayPhase) * b.swayAmp) * width + px;
          const by = b.y * height;
          ctx.strokeStyle =
            b.tier === 'far'
              ? `rgba(224,242,254,${0.3 * fullness})`
              : mix3([255, 255, 255], [254, 215, 170], [186, 230, 253], wd, ws, wn, 0.62 * fullness);
          ctx.lineWidth = b.tier === 'far' ? 0.9 : 1.3;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.stroke();
        }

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

        ctx.restore();

        // Crisp foam wave crest along live waterline
        ctx.strokeStyle = mix3([255, 255, 255], [254, 215, 170], [210, 234, 255], wd, ws, wn, lerp(0.9, 0.6, wn));
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const wy = getWaveY(x, waterY, t, 0.7 + fullness * 0.3);
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        // Floating surface props ride live waterline
        for (const p of surfaceProps) {
          if (p.kind === 'island' || p.kind === 'rock') continue;
          p.x += p.driftSpeed * dt;
          if (p.x > 0.96) p.driftSpeed = -Math.abs(p.driftSpeed);
          if (p.x < 0.04) p.driftSpeed = Math.abs(p.driftSpeed);
          const px = p.x * width + pSkyX;
          const py = getWaveY(px, waterY, t, 0.7 + fullness * 0.3);
          const tilt = Math.sin(t * 2.1 + p.phase) * 0.2;

          ctx.save();
          ctx.translate(px, py - 2);
          ctx.rotate(tilt);
          ctx.scale(p.scale, p.scale);
          if (p.kind === 'bottle') {
            ctx.fillStyle = 'rgba(167,243,208,0.75)';
            ctx.strokeStyle = 'rgba(15,118,110,0.9)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(-7, -14, 14, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillRect(-3.5, -21, 7, 7);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(-3.5, -25, 7, 5);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-3.5, -10, 7, 11);
          } else if (p.kind === 'pokebobber') {
            ctx.beginPath();
            ctx.arc(0, -2, 11, Math.PI, 0);
            ctx.fillStyle = '#ef4444';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, -2, 11, 0, Math.PI);
            ctx.fillStyle = '#f8fafc';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, -2, 11, 0, Math.PI * 2);
            ctx.moveTo(-11, -2);
            ctx.lineTo(11, -2);
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(0, -2, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(0, -4, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef2f2';
            ctx.fillRect(-9, -6, 18, 4);
          }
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
    }, [foregroundOnly, parallaxRef, waterLevelPctRef]);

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
