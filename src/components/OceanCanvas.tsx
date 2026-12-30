import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AquariumTheme, TimeOfDay, WATERLINE_RATIO } from '../types/aquarium';

export interface OceanCanvasHandle {
  triggerSplash: (xPx: number, intensity?: number) => void;
}

interface OceanCanvasProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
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

const BACKDROP_URLS: Record<AquariumTheme, string> = {
  dave_pixel: '/backgrounds/reef-day.jpg',
  winds_waves: '/backgrounds/tropical-lagoon.jpg',
  abyss: '/backgrounds/abyss-trench.jpg',
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

/**
 * Draws an image with CSS `background-size: cover` semantics into a target rectangle.
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.52;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export const OceanCanvas = forwardRef<OceanCanvasHandle, OceanCanvasProps>(
  ({ theme, timeOfDay, parallaxRef, foregroundOnly = false }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const themeRef = useRef(theme);
    const timeRef = useRef(timeOfDay);

    themeRef.current = theme;
    timeRef.current = timeOfDay;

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

      // Preload all 3 breathtaking creature-free illustrated ocean backdrops!
      const images: Record<AquariumTheme, HTMLImageElement> = {
        dave_pixel: new Image(),
        winds_waves: new Image(),
        abyss: new Image(),
      };
      (Object.keys(BACKDROP_URLS) as AquariumTheme[]).forEach((k) => {
        images[k].src = BACKDROP_URLS[k];
      });

      const surfaceProps = generateRandomSurfaceProps();
      const clouds = Array.from({ length: 6 }, (_, i) => ({
        x: (i * 0.19 + Math.random() * 0.08) % 1.1,
        y: 0.03 + Math.random() * 0.075,
        w: 80 + Math.random() * 90,
        speed: 0.004 + Math.random() * 0.004,
      }));
      const stars = Array.from({ length: 42 }, () => ({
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

      // Soft organic blurred foreground kelp framing left & right bottom corners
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

      // Smooth 3-phase time blending weights (day / sunset / night)
      let wDay = timeRef.current === 'day' ? 1 : 0;
      let wSunset = timeRef.current === 'sunset' ? 1 : 0;
      let wNight = timeRef.current === 'night' ? 1 : 0;

      // Smooth theme crossfade alpha
      let prevTheme: AquariumTheme = themeRef.current;
      let themeFade = 1;

      let smoothPx = 0;
      let smoothPy = 0;
      let rafId = 0;
      let last = performance.now();

      const getWaveY = (x: number, waterY: number, t: number) => {
        let y =
          waterY +
          Math.sin(x * 0.012 + t * 1.4) * 5.2 +
          Math.sin(x * 0.027 - t * 0.95) * 2.5 +
          Math.sin(x * 0.006 + t * 0.7) * 2.8;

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
        const waterY = height * WATERLINE_RATIO;
        const baseX = k.x * width + offsetX;
        const baseY = height * 1.02 + offsetY;
        const totalH = (height - waterY) * k.height;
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

      /**
       * Mysterious looming Kyogre（蓋歐卡）silhouette in the abyss trench!
       * Every 20 seconds its golden-cyan eye softly illuminates for ~3.4 seconds.
       */
      const drawKyogreSilhouette = (t: number, offsetX: number, offsetY: number) => {
        const cx = width * 0.5 + Math.sin(t * 0.14) * 34 + offsetX * 0.45;
        const cy = height * 0.49 + Math.sin(t * 0.28) * 14 + offsetY * 0.35;
        const sc = Math.min(width, height) / 680;

        // Exact 20-second eye glow cycle!
        const cycle = t % 20;
        let eyeGlow = 0;
        if (cycle < 3.4) {
          eyeGlow = Math.sin((cycle / 3.4) * Math.PI);
          eyeGlow *= eyeGlow;
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);

        // Faint misty presence
        const mistGrad = ctx.createRadialGradient(0, 0, 30, 0, 0, 290);
        mistGrad.addColorStop(0, `rgba(14, 165, 233, ${0.12 + eyeGlow * 0.1})`);
        mistGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 290, 145, 0, 0, Math.PI * 2);
        ctx.fill();

        const wingFlap = Math.sin(t * 0.55) * 14;
        const tailSway = Math.sin(t * 0.72) * 10;

        ctx.fillStyle = 'rgba(2, 10, 26, 0.78)';

        // Far pectoral wing
        ctx.beginPath();
        ctx.moveTo(40, -10);
        ctx.quadraticCurveTo(130, -88 - wingFlap * 0.6, 225, -52 - wingFlap);
        ctx.quadraticCurveTo(190, 6 - wingFlap * 0.4, 92, 18);
        ctx.closePath();
        ctx.fill();

        // Main streamlined body + 4-frond split tail
        ctx.beginPath();
        ctx.moveTo(-185, -8);
        ctx.quadraticCurveTo(-160, -76, -32, -70);
        ctx.quadraticCurveTo(96, -64, 178, -22 + tailSway * 0.5);
        ctx.lineTo(260, -56 + tailSway);
        ctx.lineTo(234, -12 + tailSway * 0.8);
        ctx.lineTo(278, 12 + tailSway);
        ctx.lineTo(228, 22 + tailSway * 0.8);
        ctx.lineTo(252, 54 + tailSway);
        ctx.lineTo(168, 22 + tailSway * 0.5);
        ctx.quadraticCurveTo(60, 64, -76, 56);
        ctx.quadraticCurveTo(-168, 48, -185, -8);
        ctx.closePath();
        ctx.fill();

        // Near sweeping pectoral wing
        ctx.beginPath();
        ctx.moveTo(-64, 12);
        ctx.quadraticCurveTo(-22, 108 + wingFlap, 118, 122 + wingFlap);
        ctx.quadraticCurveTo(66, 62 + wingFlap * 0.5, 42, 8);
        ctx.closePath();
        ctx.fill();

        // Subtle crimson primal markings pulsing gently with the eye!
        const markAlpha = 0.08 + eyeGlow * 0.38;
        ctx.strokeStyle = `rgba(244, 63, 94, ${markAlpha})`;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-125, -24);
        ctx.quadraticCurveTo(-60, -40, 26, -30);
        ctx.quadraticCurveTo(88, -22, 134, -4);
        ctx.moveTo(-26, 28);
        ctx.quadraticCurveTo(22, 72 + wingFlap * 0.5, 86, 98 + wingFlap * 0.85);
        ctx.stroke();

        ctx.fillStyle = `rgba(56, 189, 248, ${0.12 + eyeGlow * 0.36})`;
        ctx.beginPath();
        ctx.arc(102, 110 + wingFlap * 0.9, 6, 0, Math.PI * 2);
        ctx.arc(206, -42 - wingFlap * 0.85, 5, 0, Math.PI * 2);
        ctx.fill();

        // Piercing glowing eye wakes up every 20 seconds!
        if (eyeGlow > 0.01) {
          const ex = -126;
          const ey = -10;
          const glow = ctx.createRadialGradient(ex, ey, 1, ex, ey, 36);
          glow.addColorStop(0, `rgba(254, 240, 138, ${eyeGlow})`);
          glow.addColorStop(0.28, `rgba(251, 191, 36, ${eyeGlow * 0.68})`);
          glow.addColorStop(0.65, `rgba(56, 189, 248, ${eyeGlow * 0.25})`);
          glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ex, ey, 36, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 251, 235, ${eyeGlow})`;
          ctx.beginPath();
          ctx.moveTo(ex - 11, ey + 1);
          ctx.quadraticCurveTo(ex, ey - 6, ex + 10, ey - 2);
          ctx.quadraticCurveTo(ex, ey + 5, ex - 11, ey + 1);
          ctx.fill();
        }

        ctx.restore();
      };

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const t = now * 0.001;

        // Smooth 3-phase time interpolation (day <-> sunset <-> night over ~3s)
        const target = timeRef.current;
        const tDay = target === 'day' ? 1 : 0;
        const tSunset = target === 'sunset' ? 1 : 0;
        const tNight = target === 'night' ? 1 : 0;
        const blendRate = Math.min(1, dt * 1.1);
        wDay += (tDay - wDay) * blendRate;
        wSunset += (tSunset - wSunset) * blendRate;
        wNight += (tNight - wNight) * blendRate;
        const sum = Math.max(0.001, wDay + wSunset + wNight);
        const wd = wDay / sum;
        const ws = wSunset / sum;
        const wn = wNight / sum;

        const curTheme = themeRef.current;
        if (prevTheme !== curTheme && themeFade >= 1) {
          themeFade = 0;
        }
        if (themeFade < 1) {
          themeFade = Math.min(1, themeFade + dt * 1.2);
          if (themeFade >= 1) prevTheme = curTheme;
        }

        // Calm gentle ambient drift + optional mobile gyro (zero mouse jitter!)
        const driftX = Math.sin(t * 0.16) * 0.08;
        smoothPx += (parallaxRef.current.x + driftX - smoothPx) * Math.min(1, dt * 2.5);
        smoothPy += (parallaxRef.current.y - smoothPy) * Math.min(1, dt * 2.5);

        const maxShift = Math.min(30, width * 0.022);
        const pSkyX = -smoothPx * maxShift * 0.05;
        const pSkyY = -smoothPy * maxShift * 0.03;
        const pFarX = -smoothPx * maxShift * 0.15;
        const pFarY = -smoothPy * maxShift * 0.08;
        const pMidX = -smoothPx * maxShift * 0.3;
        const pMidY = -smoothPy * maxShift * 0.14;
        const pFgX = -smoothPx * maxShift * 0.6;
        const pFgY = -smoothPy * maxShift * 0.25;

        const waterY = height * WATERLINE_RATIO;

        // FOREGROUND OVERLAY PASS (Layer 5 — soft blurred organic kelp framing bottom edges)
        if (foregroundOnly) {
          ctx.clearRect(0, 0, width, height);
          ctx.save();
          ctx.globalAlpha = 0.72;
          const stemCol = mix3([8, 68, 68], [46, 36, 52], [3, 14, 28], wd, ws, wn);
          const leafCol = mix3([12, 102, 92], [72, 54, 68], [6, 28, 44], wd, ws, wn);
          const rimCol = mix3([28, 152, 134], [190, 110, 88], [16, 62, 82], wd, ws, wn);

          for (const k of fgKelp) {
            drawOrganicKelp(k, t, pFgX, pFgY, stemCol, leafCol, rimCol);
          }
          ctx.restore();

          // Occasional huge blurred foreground bubble drifting past
          for (const b of bubbles) {
            if (b.tier !== 'giant') continue;
            b.y -= b.speed * dt;
            if (b.y < WATERLINE_RATIO - 0.12) {
              b.y = 1.1 + Math.random() * 0.3;
              b.x = Math.random();
            }
            const bx = (b.x + Math.sin(t * 1.3 + b.swayPhase) * b.swayAmp) * width + pFgX;
            const by = b.y * height;
            ctx.save();
            ctx.strokeStyle = mix3([224, 242, 254], [254, 215, 170], [186, 230, 253], wd, ws, wn, 0.26);
            ctx.lineWidth = 2.4;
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

        // 1. SKY (Day = bright azure, Sunset = golden-amber-coral, Night = starry indigo)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY + 24);
        skyGrad.addColorStop(0, mix3([14, 165, 233], [99, 54, 128], [4, 10, 28], wd, ws, wn));
        skyGrad.addColorStop(0.55, mix3([103, 212, 252], [234, 108, 96], [10, 26, 56], wd, ws, wn));
        skyGrad.addColorStop(1, mix3([224, 242, 254], [253, 186, 116], [18, 48, 88], wd, ws, wn));
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, waterY + 28);

        // Stars at Night (and faintly at late sunset)
        const starVis = Math.min(1, wn + ws * 0.25);
        if (starVis > 0.04) {
          for (const s of stars) {
            const alpha = starVis * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase)));
            ctx.fillStyle = `rgba(226,232,240,${alpha})`;
            ctx.beginPath();
            ctx.arc(s.x * width + pSkyX, s.y * height + pSkyY, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Sun (high in Day, glowing low orange orb at Sunset) / Moon (Night)
        if (wd + ws > 0.04) {
          const sx = width * lerp(0.28, 0.5, ws) + pSkyX;
          const sy = waterY * lerp(0.36, 0.88, ws) + pSkyY;
          const sunGlow = ctx.createRadialGradient(sx, sy, 10, sx, sy, lerp(115, 160, ws));
          sunGlow.addColorStop(0, mix3([255, 251, 235], [255, 237, 213], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.96));
          sunGlow.addColorStop(0.28, mix3([254, 240, 138], [251, 146, 60], [255, 255, 255], wd, ws, 0, (wd + ws) * 0.55));
          sunGlow.addColorStop(0.6, mix3([186, 230, 253], [244, 63, 94], [0, 0, 0], wd, ws, 0, ws * 0.24));
          sunGlow.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, lerp(115, 160, ws), 0, Math.PI * 2);
          ctx.fill();

          if (ws > 0.05) {
            ctx.fillStyle = `rgba(255, 228, 181, ${ws * 0.95})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (wn > 0.04) {
          const mx = width * 0.22 + pSkyX;
          const my = waterY * 0.42 + pSkyY;
          const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 58);
          moonGlow.addColorStop(0, `rgba(254,249,195,${wn * 0.9})`);
          moonGlow.addColorStop(0.4, `rgba(186,230,253,${wn * 0.3})`);
          moonGlow.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = moonGlow;
          ctx.beginPath();
          ctx.arc(mx, my, 58, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(254,249,195,${wn})`;
          ctx.beginPath();
          ctx.arc(mx, my, 17, 0, Math.PI * 2);
          ctx.fill();
        }

        // Drifting clouds (tinted golden-peach during Sunset!)
        if (wd + ws > 0.05) {
          ctx.fillStyle = mix3([255, 255, 255], [254, 202, 160], [203, 213, 225], wd, ws, wn, (wd + ws) * 0.72);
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

        // Surface Islands & Rocks
        for (const p of surfaceProps) {
          if (p.kind !== 'island' && p.kind !== 'rock') continue;
          const px = p.x * width + pSkyX;
          const py = waterY + 4 + pSkyY;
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

        // Fallback ocean gradient while backdrop image loads
        ctx.fillStyle = mix3([6, 82, 138], [52, 48, 96], [4, 16, 38], wd, ws, wn);
        ctx.fillRect(0, waterY - 12, width, height - waterY + 12);

        // Draw gorgeous illustrated creature-free backdrop image with gentle zoom for subtle motion!
        const bleed = 22;
        const bx = -bleed + pFarX;
        const by = waterY - 14 + pFarY;
        const bw = width + bleed * 2;
        const bh = height - waterY + 34;

        const prevImg = images[prevTheme];
        const curImg = images[curTheme];
        if (themeFade < 1 && prevImg.complete && prevImg.naturalWidth > 0) {
          drawImageCover(ctx, prevImg, bx, by, bw, bh);
        }
        if (curImg.complete && curImg.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = themeFade;
          drawImageCover(ctx, curImg, bx, by, bw, bh);
          ctx.restore();
        }

        // Smooth Time-of-Day Atmospheric Tint Glaze over the illustrated backdrop (Day / Sunset / Night!)
        if (ws > 0.01) {
          const sunsetGlaze = ctx.createLinearGradient(0, waterY, 0, height);
          sunsetGlaze.addColorStop(0, `rgba(251, 146, 60, ${ws * 0.42})`);
          sunsetGlaze.addColorStop(0.42, `rgba(244, 63, 94, ${ws * 0.22})`);
          sunsetGlaze.addColorStop(1, `rgba(49, 46, 129, ${ws * 0.36})`);
          ctx.fillStyle = sunsetGlaze;
          ctx.fillRect(0, waterY - 10, width, height - waterY + 10);
        }
        if (wn > 0.01) {
          const nightGlaze = ctx.createLinearGradient(0, waterY, 0, height);
          nightGlaze.addColorStop(0, `rgba(4, 18, 48, ${wn * 0.56})`);
          nightGlaze.addColorStop(0.55, `rgba(6, 14, 38, ${wn * 0.62})`);
          nightGlaze.addColorStop(1, `rgba(2, 6, 20, ${wn * 0.72})`);
          ctx.fillStyle = nightGlaze;
          ctx.fillRect(0, waterY - 10, width, height - waterY + 10);
        }

        // Distant ambient schooling fish silhouettes (tiny subtle depth motion!)
        ctx.fillStyle = mix3([8, 47, 73], [68, 42, 72], [125, 211, 252], wd, ws, wn, lerp(0.16, 0.12, wn));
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

        // Mysterious looming Kyogre silhouette in `abyss` theme (eye glows every 20s!)
        if (curTheme === 'abyss') {
          drawKyogreSilhouette(t, pFarX, pFarY);
        }

        // Animated Breathing ±2° Volumetric Sun / Sunset / Moon God Rays!
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const breath = 0.72 + 0.28 * Math.sin(t * 0.72);
        for (let i = 0; i < 6; i++) {
          const rx = width * (0.1 + i * 0.16) + pMidX;
          const rw = 54 + (i % 3) * 32;
          const swayRad = ((Math.sin(t * 0.48 + i * 1.1) * 2) * Math.PI) / 180;
          const rayAlpha = (wd * 0.22 + ws * 0.25 + wn * 0.09) * breath;

          ctx.save();
          ctx.translate(rx, waterY - 8);
          ctx.rotate(swayRad);
          const rg = ctx.createLinearGradient(0, 0, 50, height * 0.88);
          rg.addColorStop(0, mix3([255, 255, 255], [254, 215, 140], [125, 211, 252], wd, ws, wn, rayAlpha));
          rg.addColorStop(0.55, mix3([186, 230, 253], [251, 146, 60], [56, 189, 248], wd, ws, wn, rayAlpha * 0.4));
          rg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.42, 0);
          ctx.lineTo(rw * 0.42, 0);
          ctx.lineTo(rw * 1.7 + 70, height);
          ctx.lineTo(-rw * 0.35 + 40, height);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Animated Shimmering Caustics light webbing across lower water & sandy floor!
        const causticAlpha = (wd * 0.14 + ws * 0.13 + wn * 0.05) * breath;
        ctx.strokeStyle = mix3([224, 242, 254], [254, 215, 170], [125, 211, 252], wd, ws, wn, causticAlpha);
        ctx.lineWidth = 2.6;
        for (let row = 0; row < 4; row++) {
          const baseY = waterY + 75 + row * ((height - waterY) * 0.21) + pMidY;
          ctx.beginPath();
          for (let x = -40; x <= width + 40; x += 22) {
            const cy =
              baseY +
              Math.sin((x - pMidX) * 0.02 + t * (1.1 + row * 0.18)) * 11 +
              Math.cos((x - pMidX) * 0.036 - t * 0.82 + row) * 6.5;
            if (x === -40) ctx.moveTo(x, cy);
            else ctx.lineTo(x, cy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Marine snow / bioluminescent glowing motes
        for (const m of motes) {
          m.x += m.speedX * dt;
          m.y += m.speedY * dt;
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;
          if (m.y < WATERLINE_RATIO + 0.02) m.y = 0.94;
          if (m.y > 0.95) m.y = WATERLINE_RATIO + 0.04;
          const alpha = lerp(0.32, 0.72, wn) * (0.5 + 0.5 * Math.sin(t * 2 + m.phase));
          ctx.fillStyle = mix3([224, 242, 254], [254, 215, 170], [103, 232, 249], wd, ws, wn, alpha);
          ctx.beginPath();
          ctx.arc(m.x * width + pFarX, m.y * height + pFarY, m.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising ambient & vent bubbles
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
              ? 'rgba(224,242,254,0.32)'
              : mix3([255, 255, 255], [254, 215, 170], [125, 211, 252], wd, ws, wn, 0.65);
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

        // Crisp glowing foam wave crest
        ctx.strokeStyle = mix3([255, 255, 255], [254, 215, 170], [186, 230, 253], wd, ws, wn, lerp(0.88, 0.56, wn));
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const wy = getWaveY(x, waterY, t);
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        // Floating surface props (Message Bottle, Poké-bobber, Buoy)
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
