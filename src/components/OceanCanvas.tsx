import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AquariumTheme, TimeOfDay, WATERLINE_RATIO } from '../types/aquarium';

export interface OceanCanvasHandle {
  triggerSplash: (xPx: number, intensity?: number) => void;
}

interface OceanCanvasProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
  /** Normalized parallax offset from mouse or phone gyro (-1..1) */
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  /** Renders foreground blurred seaweed & reef edges ABOVE creatures (layer 5, factor 0.6) */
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
  width: number;
}

// Color interpolation helpers for silky-smooth Day <-> Night transitions
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number, alpha = 1): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function generateRandomSurfaceProps(): SurfaceProp[] {
  const props: SurfaceProp[] = [];
  const islandCount = Math.random() > 0.4 ? 2 : 1;
  for (let i = 0; i < islandCount; i++) {
    props.push({
      kind: i === 0 ? 'island' : 'rock',
      x: i === 0 ? 0.14 + Math.random() * 0.22 : 0.48 + Math.random() * 0.24,
      scale: 0.78 + Math.random() * 0.42,
      driftSpeed: 0,
      phase: Math.random() * Math.PI * 2,
      hasPalm: Math.random() > 0.25,
    });
  }
  props.push({
    kind: 'bottle',
    x: 0.2 + Math.random() * 0.6,
    scale: 0.92 + Math.random() * 0.22,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.0045 + Math.random() * 0.004),
    phase: Math.random() * Math.PI * 2,
  });
  props.push({
    kind: Math.random() > 0.35 ? 'pokebobber' : 'buoy',
    x: 0.18 + Math.random() * 0.64,
    scale: 0.85 + Math.random() * 0.25,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.003 + Math.random() * 0.0035),
    phase: Math.random() * Math.PI * 2,
  });
  return props;
}

export const OceanCanvas = forwardRef<OceanCanvasHandle, OceanCanvasProps>(
  ({ theme, timeOfDay, parallaxRef, foregroundOnly = false }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const themeRef = useRef(theme);
    const targetNightRef = useRef(timeOfDay === 'night' ? 1 : 0);
    const nightBlendRef = useRef(timeOfDay === 'night' ? 1 : 0);

    themeRef.current = theme;
    targetNightRef.current = timeOfDay === 'night' ? 1 : 0;

    const splashesRef = useRef<SplashDroplet[]>([]);
    const waveImpulsesRef = useRef<WaveImpulse[]>([]);

    useImperativeHandle(ref, () => ({
      triggerSplash(xPx: number, intensity = 1) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const h = canvas.clientHeight || window.innerHeight;
        const waterY = h * WATERLINE_RATIO;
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
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const surfaceProps = generateRandomSurfaceProps();
      const clouds = Array.from({ length: 6 }, (_, i) => ({
        x: (i * 0.19 + Math.random() * 0.08) % 1.1,
        y: 0.03 + Math.random() * 0.075,
        w: 80 + Math.random() * 90,
        speed: 0.004 + Math.random() * 0.004,
      }));
      const stars = Array.from({ length: 40 }, () => ({
        x: Math.random(),
        y: Math.random() * (WATERLINE_RATIO - 0.025),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));

      const vents = [0.18 + Math.random() * 0.08, 0.76 + Math.random() * 0.1];
      const bubbles: Bubble[] = Array.from({ length: 46 }, (_, i) => {
        const tier: Bubble['tier'] = i < 16 ? 'far' : i < 42 ? 'mid' : 'giant';
        const fromVent = tier === 'mid' && i < 28;
        const ventX = vents[i % vents.length];
        return {
          x: fromVent ? ventX + (Math.random() - 0.5) * 0.03 : Math.random(),
          y: WATERLINE_RATIO + Math.random() * (1 - WATERLINE_RATIO),
          r:
            tier === 'far'
              ? 1.2 + Math.random() * 1.5
              : tier === 'giant'
              ? 18 + Math.random() * 18
              : 2.8 + Math.random() * 4.5,
          speed:
            tier === 'far'
              ? 0.012 + Math.random() * 0.014
              : tier === 'giant'
              ? 0.055 + Math.random() * 0.03
              : 0.048 + Math.random() * 0.035,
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

      const schools: FishSchool[] = Array.from({ length: 3 }, (_, idx) => {
        const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
        return {
          x: Math.random(),
          y: WATERLINE_RATIO + 0.14 + idx * 0.17 + Math.random() * 0.04,
          speed: 0.014 + Math.random() * 0.01,
          dir,
          members: Array.from({ length: 5 + (idx % 3) }, () => ({
            ox: (Math.random() - 0.5) * 86,
            oy: (Math.random() - 0.5) * 30,
            s: 0.6 + Math.random() * 0.5,
          })),
        };
      });

      const midKelp: KelpBlade[] = [
        { x: 0.06, height: 0.44, segments: 8, phase: 0.3, width: 9 },
        { x: 0.12, height: 0.36, segments: 7, phase: 1.5, width: 8 },
        { x: 0.87, height: 0.42, segments: 8, phase: 0.9, width: 9 },
        { x: 0.93, height: 0.48, segments: 9, phase: 2.1, width: 10 },
      ];

      // Layer 5 foreground enlarged silhouettes (positioned IN FRONT of creatures!)
      const fgKelp: KelpBlade[] = [
        { x: 0.02, height: 0.62, segments: 9, phase: 0.6, width: 28 },
        { x: 0.08, height: 0.38, segments: 7, phase: 2.0, width: 22 },
        { x: 0.91, height: 0.42, segments: 8, phase: 1.3, width: 24 },
        { x: 0.98, height: 0.66, segments: 10, phase: 2.8, width: 32 },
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

      let rafId = 0;
      let last = performance.now();
      let smoothPx = 0;
      let smoothPy = 0;

      const getWaveY = (x: number, waterY: number, t: number) => {
        let y =
          waterY +
          Math.sin(x * 0.012 + t * 1.4) * 5.5 +
          Math.sin(x * 0.027 - t * 0.95) * 2.8 +
          Math.sin(x * 0.006 + t * 0.7) * 3.2;

        for (const imp of waveImpulsesRef.current) {
          const dist = Math.abs(x - imp.x);
          if (dist < 280) {
            const decay = Math.exp(-imp.age * 2.4) * Math.exp(-dist * 0.012);
            y += Math.sin(dist * 0.09 - imp.age * 16) * 14 * imp.strength * decay;
          }
        }
        return y;
      };

      const drawKelp = (k: KelpBlade, t: number, offsetX: number, offsetY: number, color: string) => {
        const waterY = height * WATERLINE_RATIO;
        const baseX = k.x * width + offsetX;
        const baseY = height * 1.03 + offsetY;
        const segH = ((height - waterY) * k.height) / k.segments;
        ctx.strokeStyle = color;
        ctx.lineWidth = k.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        for (let s = 1; s <= k.segments; s++) {
          const sway = Math.sin(t * 0.95 + k.phase + s * 0.45) * (s * (foregroundOnly ? 6 : 4));
          ctx.lineTo(baseX + sway, baseY - s * segH);
        }
        ctx.stroke();
      };

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const t = now * 0.001;

        // Smooth day/night crossfade (~3.5 seconds!)
        const targetNight = targetNightRef.current;
        nightBlendRef.current += (targetNight - nightBlendRef.current) * Math.min(1, dt * 0.85);
        const nb = nightBlendRef.current; // 0 = full day, 1 = full night

        // Smooth pointer/gyro parallax input
        smoothPx += (parallaxRef.current.x - smoothPx) * Math.min(1, dt * 5);
        smoothPy += (parallaxRef.current.y - smoothPy) * Math.min(1, dt * 5);

        const maxShift = Math.min(48, width * 0.04);
        // Exact parallax multipliers specified:
        const pSkyX = -smoothPx * maxShift * 0.05;
        const pSkyY = -smoothPy * maxShift * 0.03;
        const pFarX = -smoothPx * maxShift * 0.15;
        const pFarY = -smoothPy * maxShift * 0.08;
        const pMidX = -smoothPx * maxShift * 0.3;
        const pMidY = -smoothPy * maxShift * 0.14;
        const pFgX = -smoothPx * maxShift * 0.6;
        const pFgY = -smoothPy * maxShift * 0.25;

        const curTheme = themeRef.current;
        const waterY = height * WATERLINE_RATIO;

        // FOREGROUND OVERLAY PASS (Layer 5 — sits IN FRONT of creatures!)
        if (foregroundOnly) {
          ctx.clearRect(0, 0, width, height);

          // Blurred giant kelp framing bottom left & right
          ctx.save();
          ctx.globalAlpha = 0.84;
          const fgColor =
            curTheme === 'winds_waves'
              ? lerpRgb([6, 78, 59], [4, 30, 34], nb)
              : curTheme === 'abyss'
              ? lerpRgb([15, 23, 52], [4, 8, 22], nb)
              : lerpRgb([6, 55, 68], [3, 18, 30], nb);
          for (const k of fgKelp) {
            drawKelp(k, t, pFgX, pFgY, fgColor);
          }

          // Subtle foreground reef corner rock edges
          ctx.fillStyle = fgColor;
          ctx.beginPath();
          ctx.moveTo(-40 + pFgX, height + 20);
          ctx.lineTo(-40 + pFgX, height * 0.78 + pFgY);
          ctx.quadraticCurveTo(width * 0.08 + pFgX, height * 0.86 + pFgY, width * 0.15 + pFgX, height + 20);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(width + 40 + pFgX, height + 20);
          ctx.lineTo(width + 40 + pFgX, height * 0.76 + pFgY);
          ctx.quadraticCurveTo(width * 0.91 + pFgX, height * 0.85 + pFgY, width * 0.84 + pFgX, height + 20);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Occasional huge blurred foreground bubble drifting past!
          for (const b of bubbles) {
            if (b.tier !== 'giant') continue;
            b.y -= b.speed * dt;
            if (b.y < WATERLINE_RATIO - 0.12) {
              b.y = 1.1 + Math.random() * 0.3;
              b.x = Math.random();
            }
            const bx = (b.x + Math.sin(t * 1.4 + b.swayPhase) * b.swayAmp) * width + pFgX * 1.1;
            const by = b.y * height;
            ctx.save();
            ctx.strokeStyle = 'rgba(224,242,254,0.28)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(bx, by, b.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath();
            ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, b.r * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          rafId = requestAnimationFrame(render);
          return;
        }

        // BACKGROUND PASS (Layers 1–3)
        waveImpulsesRef.current = waveImpulsesRef.current
          .map((imp) => ({ ...imp, age: imp.age + dt }))
          .filter((imp) => imp.age < 2.2);

        // 1. LAYER 1: SKY BACKGROUND (parallax 0.05)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY + 24);
        if (curTheme === 'winds_waves') {
          skyGrad.addColorStop(0, lerpRgb([56, 189, 248], [6, 14, 34], nb));
          skyGrad.addColorStop(0.65, lerpRgb([125, 211, 252], [11, 30, 62], nb));
          skyGrad.addColorStop(1, lerpRgb([224, 242, 254], [18, 52, 92], nb));
        } else if (curTheme === 'abyss') {
          skyGrad.addColorStop(0, lerpRgb([15, 32, 68], [3, 7, 20], nb));
          skyGrad.addColorStop(0.65, lerpRgb([30, 64, 110], [8, 18, 42], nb));
          skyGrad.addColorStop(1, lerpRgb([56, 108, 152], [14, 34, 68], nb));
        } else {
          skyGrad.addColorStop(0, lerpRgb([14, 165, 233], [5, 11, 28], nb));
          skyGrad.addColorStop(0.58, lerpRgb([103, 232, 249], [11, 29, 58], nb));
          skyGrad.addColorStop(1, lerpRgb([254, 249, 195], [18, 49, 92], nb));
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, waterY + 28);

        // Stars fade in smoothly at night; Sun & clouds fade out smoothly
        if (nb > 0.05) {
          for (const s of stars) {
            const alpha = nb * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase)));
            ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
            ctx.beginPath();
            ctx.arc(s.x * width + pSkyX, s.y * height + pSkyY, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          const mx = width * 0.22 + pSkyX;
          const my = waterY * 0.42 + pSkyY;
          const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 58);
          moonGlow.addColorStop(0, `rgba(254,249,195,${nb * 0.9})`);
          moonGlow.addColorStop(0.4, `rgba(186,230,253,${nb * 0.3})`);
          moonGlow.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = moonGlow;
          ctx.beginPath();
          ctx.arc(mx, my, 58, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(254,249,195,${nb})`;
          ctx.beginPath();
          ctx.arc(mx, my, 17, 0, Math.PI * 2);
          ctx.fill();
        }
        if (nb < 0.95) {
          const dayA = 1 - nb;
          const sx = width * 0.28 + pSkyX;
          const sy = waterY * 0.38 + pSkyY;
          const sunGlow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
          sunGlow.addColorStop(0, `rgba(255,251,235,${dayA * 0.95})`);
          sunGlow.addColorStop(0.3, `rgba(254,240,138,${dayA * 0.45})`);
          sunGlow.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, 120, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255,255,255,${dayA * 0.72})`;
          for (const c of clouds) {
            c.x += c.speed * dt;
            if (c.x > 1.15) c.x = -0.15;
            const cx = c.x * width + pSkyX * 1.2;
            const cy = c.y * height + pSkyY;
            ctx.beginPath();
            ctx.ellipse(cx, cy, c.w * 0.42, 13, 0, 0, Math.PI * 2);
            ctx.ellipse(cx - c.w * 0.2, cy + 4, c.w * 0.28, 10, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + c.w * 0.22, cy + 4, c.w * 0.3, 10, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Surface Islands & Rocks (Layer 1, factor 0.05)
        for (const p of surfaceProps) {
          if (p.kind !== 'island' && p.kind !== 'rock') continue;
          const px = p.x * width + pSkyX;
          const py = waterY + 4 + pSkyY;
          const sc = p.scale;

          if (p.kind === 'island') {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(sc, sc);
            ctx.fillStyle = lerpRgb(
              curTheme === 'winds_waves' ? [101, 163, 13] : [15, 118, 110],
              [22, 34, 52],
              nb
            );
            ctx.beginPath();
            ctx.ellipse(0, 2, 54, 20, 0, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = lerpRgb([253, 230, 138], [51, 65, 85], nb);
            ctx.beginPath();
            ctx.ellipse(0, 2, 62, 7, 0, Math.PI, 0);
            ctx.fill();
            if (p.hasPalm) {
              ctx.strokeStyle = lerpRgb([120, 53, 15], [15, 23, 42], nb);
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(-6, -12);
              ctx.quadraticCurveTo(4, -34, 14, -42);
              ctx.stroke();
              ctx.fillStyle = lerpRgb([22, 163, 74], [15, 118, 110], nb);
              [-2.2, -1.3, -0.4, 0.5, 1.4].forEach((ang) => {
                ctx.beginPath();
                ctx.ellipse(
                  14 + Math.cos(ang) * 14,
                  -42 + Math.sin(ang) * 8,
                  14,
                  4,
                  ang,
                  0,
                  Math.PI * 2
                );
                ctx.fill();
              });
            }
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(sc, sc);
            ctx.fillStyle = lerpRgb([71, 85, 105], [22, 32, 48], nb);
            ctx.beginPath();
            ctx.moveTo(-36, 4);
            ctx.lineTo(-18, -28);
            ctx.lineTo(10, -34);
            ctx.lineTo(34, 4);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // UNDERWATER CLIPPED REGION
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, height);
        const step = Math.max(12, Math.floor(width / 80));
        for (let x = 0; x <= width + step; x += step) {
          ctx.lineTo(x, getWaveY(x, waterY, t));
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.clip();

        // Depth-gradient water body (smoothly interpolated day <-> night!)
        const oceanGrad = ctx.createLinearGradient(0, waterY, 0, height);
        if (curTheme === 'winds_waves') {
          oceanGrad.addColorStop(0, lerpRgb([34, 211, 238], [14, 79, 112], nb));
          oceanGrad.addColorStop(0.32, lerpRgb([2, 132, 199], [9, 46, 84], nb));
          oceanGrad.addColorStop(0.7, lerpRgb([29, 78, 216], [6, 26, 56], nb));
          oceanGrad.addColorStop(1, lerpRgb([12, 45, 107], [2, 11, 26], nb));
        } else if (curTheme === 'abyss') {
          oceanGrad.addColorStop(0, lerpRgb([2, 132, 199], [10, 31, 68], nb));
          oceanGrad.addColorStop(0.38, lerpRgb([12, 59, 110], [5, 17, 41], nb));
          oceanGrad.addColorStop(1, lerpRgb([3, 11, 31], [1, 5, 15], nb));
        } else {
          // dave_pixel Blue Hole
          oceanGrad.addColorStop(0, lerpRgb([45, 212, 191], [12, 67, 94], nb));
          oceanGrad.addColorStop(0.26, lerpRgb([8, 145, 178], [8, 37, 66], nb));
          oceanGrad.addColorStop(0.62, lerpRgb([14, 77, 122], [5, 20, 40], nb));
          oceanGrad.addColorStop(1, lerpRgb([6, 19, 43], [2, 9, 20], nb));
        }
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, waterY - 20, width, height - waterY + 20);

        // 2. LAYER 2: DISTANT RIDGES & SCHOOLING FISH (parallax 0.15)
        ctx.fillStyle = lerpRgb([6, 36, 74], [4, 15, 34], nb, lerp(0.32, 0.72, nb));
        ctx.beginPath();
        ctx.moveTo(-60 + pFarX, height);
        ctx.lineTo(-60 + pFarX, height * 0.62 + pFarY);
        ctx.lineTo(width * 0.12 + pFarX, height * 0.53 + pFarY);
        ctx.lineTo(width * 0.28 + pFarX, height * 0.66 + pFarY);
        ctx.lineTo(width * 0.45 + pFarX, height * 0.59 + pFarY);
        ctx.lineTo(width * 0.64 + pFarX, height * 0.71 + pFarY);
        ctx.lineTo(width * 0.8 + pFarX, height * 0.56 + pFarY);
        ctx.lineTo(width + 60 + pFarX, height * 0.51 + pFarY);
        ctx.lineTo(width + 60 + pFarX, height);
        ctx.closePath();
        ctx.fill();

        // Distant ambient schooling fish silhouettes
        ctx.fillStyle = lerpRgb([8, 47, 73], [125, 211, 252], nb, lerp(0.24, 0.14, nb));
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

        // Far dust particles (tier 'far')
        for (const m of motes) {
          m.x += m.speedX * dt;
          m.y += m.speedY * dt;
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;
          if (m.y < WATERLINE_RATIO + 0.02) m.y = 0.94;
          if (m.y > 0.95) m.y = WATERLINE_RATIO + 0.04;
          const alpha =
            lerp(0.28, 0.58, nb) * (0.5 + 0.5 * Math.sin(t * 1.8 + m.phase));
          ctx.fillStyle =
            curTheme === 'abyss'
              ? `rgba(103,232,249,${alpha})`
              : `rgba(224,242,254,${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x * width + pFarX, m.y * height + pFarY, m.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. LAYER 3: ±2° SWAYING GOD RAYS + CAUSTICS + MIDGROUND CORAL (parallax 0.3)
        const breath = 0.72 + 0.28 * Math.sin(t * 0.7);
        const rayCount = 6;
        for (let i = 0; i < rayCount; i++) {
          const rx = width * (0.09 + i * 0.16) + pMidX;
          const rw = 58 + (i % 3) * 34;
          const swayRad = ((Math.sin(t * 0.5 + i * 1.1) * 2) * Math.PI) / 180; // exact ±2° gentle sway!
          const rayAlpha = lerp(curTheme === 'winds_waves' ? 0.22 : 0.17, 0.08, nb) * breath;

          ctx.save();
          ctx.translate(rx, waterY - 8);
          ctx.rotate(swayRad);
          const rg = ctx.createLinearGradient(0, 0, 50, height * 0.88);
          rg.addColorStop(0, lerpRgb([255, 255, 255], [125, 211, 252], nb, rayAlpha));
          rg.addColorStop(0.55, lerpRgb([186, 230, 253], [56, 189, 248], nb, rayAlpha * 0.4));
          rg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.4, 0);
          ctx.lineTo(rw * 0.4, 0);
          ctx.lineTo(rw * 1.7 + 70, height);
          ctx.lineTo(-rw * 0.35 + 40, height);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Synchronized Caustics light webbing on seafloor & ridges
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const causticAlpha = lerp(curTheme === 'winds_waves' ? 0.16 : 0.11, 0.05, nb) * breath;
        ctx.strokeStyle = `rgba(224,242,254,${causticAlpha})`;
        ctx.lineWidth = 2.2;
        for (let row = 0; row < 4; row++) {
          const baseY = waterY + 50 + row * ((height - waterY) * 0.22) + pMidY;
          ctx.beginPath();
          for (let x = -40; x <= width + 40; x += 22) {
            const cy =
              baseY +
              Math.sin((x - pMidX) * 0.022 + t * (1.1 + row * 0.18)) * 12 +
              Math.cos((x - pMidX) * 0.036 - t * 0.85 + row) * 7;
            if (x === -40) ctx.moveTo(x, cy);
            else ctx.lineTo(x, cy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Abyss sunken temple monolith
        if (curTheme === 'abyss') {
          const archX = width * 0.5 + pMidX;
          const archBase = height * 0.91 + pMidY;
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          ctx.fillRect(archX - 110, archBase - 220, 32, 220);
          ctx.fillRect(archX + 78, archBase - 220, 32, 220);
          ctx.fillRect(archX - 126, archBase - 244, 252, 28);
          const pulse = 0.55 + 0.4 * Math.sin(t * 2.2);
          ctx.strokeStyle = `rgba(56,189,248,${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(archX, archBase - 125, 28, 0, Math.PI * 2);
          ctx.moveTo(archX - 28, archBase - 125);
          ctx.lineTo(archX + 28, archBase - 125);
          ctx.stroke();
        }

        // Midground Coral / Glowing Crystals
        const crystalPulse = 0.7 + 0.3 * Math.sin(t * 1.9);
        const drawCluster = (cx: number, cy: number, color: string, hScale: number) => {
          ctx.save();
          ctx.translate(cx + pMidX, cy + pMidY);
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = curTheme === 'abyss' || nb > 0.5 ? 14 : 6;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(-4, -52 * hScale);
          ctx.lineTo(8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.lineTo(14, -36 * hScale);
          ctx.lineTo(22, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };

        if (curTheme === 'abyss') {
          drawCluster(width * 0.14, height * 0.89, `rgba(56,189,248,${crystalPulse})`, 1.25);
          drawCluster(width * 0.86, height * 0.9, `rgba(167,139,250,${crystalPulse})`, 1.35);
          drawCluster(width * 0.68, height * 0.91, `rgba(45,212,191,${crystalPulse})`, 0.95);
        } else {
          drawCluster(width * 0.14, height * 0.9, '#fb7185', 1.15);
          drawCluster(width * 0.84, height * 0.91, '#fb923c', 1.2);
          drawCluster(width * 0.24, height * 0.92, '#c084fc', 0.8);
          drawCluster(width * 0.75, height * 0.92, '#34d399', 0.88);
        }

        // Midground Kelp
        const midKelpColor =
          curTheme === 'winds_waves'
            ? lerpRgb([16, 185, 129], [13, 148, 136], nb)
            : '#0f766e';
        for (const k of midKelp) {
          drawKelp(k, t, pMidX, pMidY, midKelpColor);
        }

        // Sandy / Rocky Ocean Floor
        const floorGrad = ctx.createLinearGradient(0, height * 0.84, 0, height);
        if (curTheme === 'winds_waves') {
          floorGrad.addColorStop(0, lerpRgb([194, 155, 97], [20, 48, 76], nb));
          floorGrad.addColorStop(1, lerpRgb([92, 64, 40], [5, 14, 28], nb));
        } else {
          floorGrad.addColorStop(0, lerpRgb([25, 69, 107], [15, 37, 68], nb));
          floorGrad.addColorStop(1, '#040c18');
        }
        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        ctx.moveTo(0, height * 0.9);
        ctx.quadraticCurveTo(width * 0.25, height * 0.84, width * 0.5, height * 0.9);
        ctx.quadraticCurveTo(width * 0.75, height * 0.94, width, height * 0.87);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Bubbles: far slow tiny & near fast mid bubbles
        for (const b of bubbles) {
          if (b.tier === 'giant') continue;
          b.y -= b.speed * dt;
          if (b.y < WATERLINE_RATIO) {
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
              ? 'rgba(224,242,254,0.28)'
              : lerpRgb([255, 255, 255], [125, 211, 252], nb, 0.6);
          ctx.lineWidth = b.tier === 'far' ? 0.9 : 1.3;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Subtle atmospheric corner vignette (wallpaper polish!)
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.52,
          width * 0.22,
          width * 0.5,
          height * 0.52,
          width * 0.72
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, lerpRgb([4, 24, 48], [2, 6, 23], nb, lerp(0.32, 0.68, nb)));
        ctx.fillStyle = vig;
        ctx.fillRect(0, waterY, width, height - waterY);

        ctx.restore(); // End underwater clip

        // Foam Wave Crest
        ctx.strokeStyle = lerpRgb([255, 255, 255], [186, 230, 253], nb, lerp(0.88, 0.55, nb));
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const wy = getWaveY(x, waterY, t);
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        // Floating surface props (Message bottle 瓶中信, Poké-bobber, Buoy)
        for (const p of surfaceProps) {
          if (p.kind === 'island' || p.kind === 'rock') continue;
          p.x += p.driftSpeed * dt;
          if (p.x > 0.96) p.driftSpeed = -Math.abs(p.driftSpeed);
          if (p.x < 0.04) p.driftSpeed = Math.abs(p.driftSpeed);
          const px = p.x * width + pSkyX;
          const py = getWaveY(px, waterY, t);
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

        // Splash droplets (gravity physics)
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
    }, [foregroundOnly, parallaxRef]);

    return (
      <canvas
        ref={canvasRef}
        className={`pointer-events-none absolute inset-0 h-full w-full ${
          foregroundOnly ? 'aqua-fg-blur z-30' : 'z-0'
        }`}
      />
    );
  }
);

OceanCanvas.displayName = 'OceanCanvas';
