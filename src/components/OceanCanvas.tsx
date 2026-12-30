import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AquariumTheme, TimeOfDay, WATERLINE_RATIO } from '../types/aquarium';

export interface OceanCanvasHandle {
  triggerSplash: (xPx: number, intensity?: number) => void;
}

interface OceanCanvasProps {
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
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
  x: number; // 0..1
  y: number; // WATERLINE..1.05
  r: number;
  speed: number;
  swayAmp: number;
  swayPhase: number;
  fromVent: boolean;
}

interface SurfaceProp {
  kind: 'island' | 'rock' | 'bottle' | 'buoy' | 'pokebobber';
  x: number; // 0..1
  scale: number;
  driftSpeed: number;
  phase: number;
  hasPalm?: boolean;
}

interface FishSchoolMember {
  ox: number;
  oy: number;
  s: number;
}

interface FishSchool {
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  members: FishSchoolMember[];
}

interface KelpBlade {
  x: number; // 0..1
  height: number; // fraction of underwater height
  segments: number;
  phase: number;
  width: number;
}

function generateRandomSurfaceProps(): SurfaceProp[] {
  const props: SurfaceProp[] = [];
  // 1–2 distant islands or sea stacks placed cleanly away from far-right buttons
  const islandCount = Math.random() > 0.45 ? 2 : 1;
  for (let i = 0; i < islandCount; i++) {
    props.push({
      kind: i === 0 ? 'island' : 'rock',
      x: i === 0 ? 0.12 + Math.random() * 0.25 : 0.48 + Math.random() * 0.26,
      scale: 0.78 + Math.random() * 0.42,
      driftSpeed: 0,
      phase: Math.random() * Math.PI * 2,
      hasPalm: Math.random() > 0.25,
    });
  }
  // 1 drifting message bottle (瓶中信)
  props.push({
    kind: 'bottle',
    x: 0.2 + Math.random() * 0.6,
    scale: 0.9 + Math.random() * 0.25,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.0045 + Math.random() * 0.004),
    phase: Math.random() * Math.PI * 2,
  });
  // 1 bonus floating Poké-bobber or buoy
  props.push({
    kind: Math.random() > 0.4 ? 'pokebobber' : 'buoy',
    x: 0.15 + Math.random() * 0.7,
    scale: 0.85 + Math.random() * 0.25,
    driftSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.003 + Math.random() * 0.0035),
    phase: Math.random() * Math.PI * 2,
  });
  return props;
}

export const OceanCanvas = forwardRef<OceanCanvasHandle, OceanCanvasProps>(
  ({ theme, timeOfDay }, ref) => {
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

      // Seed procedural scene elements once per page load so every refresh feels fresh!
      const surfaceProps = generateRandomSurfaceProps();
      const clouds = Array.from({ length: 6 }, (_, i) => ({
        x: (i * 0.19 + Math.random() * 0.08) % 1.1,
        y: 0.03 + Math.random() * 0.075,
        w: 80 + Math.random() * 90,
        speed: 0.004 + Math.random() * 0.004,
      }));
      const stars = Array.from({ length: 36 }, () => ({
        x: Math.random(),
        y: Math.random() * (WATERLINE_RATIO - 0.025),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));

      const vents = [0.18 + Math.random() * 0.08, 0.76 + Math.random() * 0.1];
      const bubbles: Bubble[] = Array.from({ length: 42 }, (_, i) => {
        const fromVent = i < 16;
        const ventX = vents[i % vents.length];
        return {
          x: fromVent ? ventX + (Math.random() - 0.5) * 0.03 : Math.random(),
          y: WATERLINE_RATIO + Math.random() * (1 - WATERLINE_RATIO),
          r: fromVent ? 2 + Math.random() * 4.5 : 1.5 + Math.random() * 3.8,
          speed: (fromVent ? 0.065 : 0.032) + Math.random() * 0.04,
          swayAmp: 0.004 + Math.random() * 0.006,
          swayPhase: Math.random() * Math.PI * 2,
          fromVent,
        };
      });

      const motes = Array.from({ length: 44 }, () => ({
        x: Math.random(),
        y: WATERLINE_RATIO + 0.03 + Math.random() * (0.95 - WATERLINE_RATIO),
        r: 1 + Math.random() * 2.4,
        speedX: (Math.random() - 0.5) * 0.008,
        speedY: -0.003 + Math.random() * 0.006,
        phase: Math.random() * Math.PI * 2,
      }));

      const schools: FishSchool[] = Array.from({ length: 3 }, (_, idx) => {
        const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
        return {
          x: Math.random(),
          y: WATERLINE_RATIO + 0.14 + idx * 0.16 + Math.random() * 0.05,
          speed: 0.015 + Math.random() * 0.012,
          dir,
          members: Array.from({ length: 5 + (idx % 3) }, () => ({
            ox: (Math.random() - 0.5) * 90,
            oy: (Math.random() - 0.5) * 34,
            s: 0.65 + Math.random() * 0.55,
          })),
        };
      });

      const kelpBlades: KelpBlade[] = [
        { x: 0.04, height: 0.52, segments: 9, phase: 0.2, width: 12 },
        { x: 0.075, height: 0.42, segments: 8, phase: 1.4, width: 10 },
        { x: 0.11, height: 0.36, segments: 7, phase: 2.3, width: 9 },
        { x: 0.87, height: 0.46, segments: 9, phase: 0.8, width: 11 },
        { x: 0.91, height: 0.56, segments: 10, phase: 1.9, width: 13 },
        { x: 0.95, height: 0.38, segments: 7, phase: 3.1, width: 10 },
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

      const getWaveY = (x: number, waterY: number, t: number) => {
        let y =
          waterY +
          Math.sin(x * 0.012 + t * 1.4) * 5.5 +
          Math.sin(x * 0.027 - t * 0.95) * 2.8 +
          Math.sin(x * 0.006 + t * 0.7) * 3.2;

        // Add live splash ripple impulses
        for (const imp of waveImpulsesRef.current) {
          const dist = Math.abs(x - imp.x);
          if (dist < 280) {
            const decay = Math.exp(-imp.age * 2.4) * Math.exp(-dist * 0.012);
            y += Math.sin(dist * 0.09 - imp.age * 16) * 14 * imp.strength * decay;
          }
        }
        return y;
      };

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const t = now * 0.001;

        const curTheme = themeRef.current;
        const isNight = timeRef.current === 'night';
        const waterY = height * WATERLINE_RATIO;

        // Update impulses & droplets
        waveImpulsesRef.current = waveImpulsesRef.current
          .map((imp) => ({ ...imp, age: imp.age + dt }))
          .filter((imp) => imp.age < 2.2);

        // 1. SKY BACKGROUND (above waterline so top controls stay cleanly out of water!)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY + 20);
        if (isNight) {
          skyGrad.addColorStop(0, '#04091a');
          skyGrad.addColorStop(0.65, '#0b1d3a');
          skyGrad.addColorStop(1, '#12315c');
        } else if (curTheme === 'winds_waves') {
          skyGrad.addColorStop(0, '#38bdf8');
          skyGrad.addColorStop(0.6, '#7dd3fc');
          skyGrad.addColorStop(1, '#e0f2fe');
        } else if (curTheme === 'abyss') {
          skyGrad.addColorStop(0, '#0f172a');
          skyGrad.addColorStop(0.65, '#1e3a5f');
          skyGrad.addColorStop(1, '#335d82');
        } else {
          // dave_pixel warm coastal blue-hole sky
          skyGrad.addColorStop(0, '#0ea5e9');
          skyGrad.addColorStop(0.55, '#67e8f9');
          skyGrad.addColorStop(1, '#fef9c3');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, waterY + 24);

        // Sun / Moon & Stars or Clouds
        if (isNight) {
          // Twinkling stars
          for (const s of stars) {
            const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase));
            ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
            ctx.beginPath();
            ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          // Glowing Moon
          const mx = width * 0.22;
          const my = waterY * 0.42;
          const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 58);
          moonGlow.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
          moonGlow.addColorStop(0.35, 'rgba(186, 230, 253, 0.32)');
          moonGlow.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = moonGlow;
          ctx.beginPath();
          ctx.arc(mx, my, 58, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath();
          ctx.arc(mx, my, 18, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Warm Sun Glow
          const sx = width * 0.28;
          const sy = waterY * 0.38;
          const sunGlow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
          sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
          sunGlow.addColorStop(0.25, 'rgba(254, 240, 138, 0.45)');
          sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, 120, 0, Math.PI * 2);
          ctx.fill();

          // Drifting soft clouds
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (const c of clouds) {
            c.x += c.speed * dt;
            if (c.x > 1.15) c.x = -0.15;
            const cx = c.x * width;
            const cy = c.y * height;
            ctx.beginPath();
            ctx.ellipse(cx, cy, c.w * 0.42, 13, 0, 0, Math.PI * 2);
            ctx.ellipse(cx - c.w * 0.2, cy + 4, c.w * 0.28, 10, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + c.w * 0.22, cy + 4, c.w * 0.3, 10, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Random Surface Islands & Rocks (sit behind the wave crest)
        for (const p of surfaceProps) {
          if (p.kind !== 'island' && p.kind !== 'rock') continue;
          const px = p.x * width;
          const py = waterY + 4;
          const sc = p.scale;

          if (p.kind === 'island') {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(sc, sc);
            // Island mound
            ctx.fillStyle = isNight ? '#1e293b' : curTheme === 'winds_waves' ? '#65a30d' : '#0f766e';
            ctx.beginPath();
            ctx.ellipse(0, 2, 54, 20, 0, Math.PI, 0);
            ctx.fill();
            // Sandy rim
            ctx.fillStyle = isNight ? '#334155' : '#fde68a';
            ctx.beginPath();
            ctx.ellipse(0, 2, 62, 7, 0, Math.PI, 0);
            ctx.fill();
            // Little palm tree silhouette
            if (p.hasPalm) {
              ctx.strokeStyle = isNight ? '#0f172a' : '#78350f';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(-6, -12);
              ctx.quadraticCurveTo(4, -34, 14, -42);
              ctx.stroke();
              ctx.fillStyle = isNight ? '#0f766e' : '#16a34a';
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
            ctx.fillStyle = isNight ? '#1e293b' : '#475569';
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

        // 2. UNDERWATER DEPTH-GRADIENT BODY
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

        const oceanGrad = ctx.createLinearGradient(0, waterY, 0, height);
        if (isNight) {
          if (curTheme === 'winds_waves') {
            oceanGrad.addColorStop(0, '#0e4f70');
            oceanGrad.addColorStop(0.35, '#092e54');
            oceanGrad.addColorStop(0.75, '#061a38');
            oceanGrad.addColorStop(1, '#020b1a');
          } else if (curTheme === 'abyss') {
            oceanGrad.addColorStop(0, '#0a1f44');
            oceanGrad.addColorStop(0.45, '#051129');
            oceanGrad.addColorStop(1, '#01050f');
          } else {
            oceanGrad.addColorStop(0, '#0c435e');
            oceanGrad.addColorStop(0.38, '#082542');
            oceanGrad.addColorStop(0.78, '#051428');
            oceanGrad.addColorStop(1, '#020914');
          }
        } else {
          if (curTheme === 'winds_waves') {
            // Bright crystal-clear tropical pelagic ocean
            oceanGrad.addColorStop(0, '#22d3ee');
            oceanGrad.addColorStop(0.28, '#0284c7');
            oceanGrad.addColorStop(0.68, '#1d4ed8');
            oceanGrad.addColorStop(1, '#0c2d6b');
          } else if (curTheme === 'abyss') {
            oceanGrad.addColorStop(0, '#0284c7');
            oceanGrad.addColorStop(0.32, '#0c3b6e');
            oceanGrad.addColorStop(0.72, '#0a1e47');
            oceanGrad.addColorStop(1, '#030b1f');
          } else {
            // Dave the Diver Blue Hole depth bands
            oceanGrad.addColorStop(0, '#2dd4bf');
            oceanGrad.addColorStop(0.22, '#0891b2');
            oceanGrad.addColorStop(0.55, '#0e4d7a');
            oceanGrad.addColorStop(0.84, '#0b254a');
            oceanGrad.addColorStop(1, '#06132b');
          }
        }
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, waterY - 20, width, height - waterY + 20);

        // 3. VOLUMETRIC GOD RAYS (breathing sunlight/moonlight shafts)
        const rayCount = isNight ? 4 : 6;
        for (let i = 0; i < rayCount; i++) {
          const rx = width * (0.08 + i * 0.16) + Math.sin(t * 0.35 + i * 1.3) * 32;
          const rw = 52 + (i % 3) * 38;
          const rayAlpha =
            (isNight ? 0.08 : curTheme === 'winds_waves' ? 0.22 : 0.17) *
            (0.65 + 0.35 * Math.sin(t * 0.7 + i * 1.7));
          const rg = ctx.createLinearGradient(rx, waterY, rx + 85, height * 0.85);
          rg.addColorStop(0, isNight ? `rgba(125,211,252,${rayAlpha})` : `rgba(255,255,255,${rayAlpha})`);
          rg.addColorStop(0.55, isNight ? `rgba(56,189,248,${rayAlpha * 0.35})` : `rgba(186,230,253,${rayAlpha * 0.4})`);
          rg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(rx - rw * 0.45, waterY - 4);
          ctx.lineTo(rx + rw * 0.45, waterY - 4);
          ctx.lineTo(rx + rw * 1.65 + 75, height);
          ctx.lineTo(rx - rw * 0.35 + 40, height);
          ctx.closePath();
          ctx.fill();
        }

        // 4. ANIMATED SHIMMERING CAUSTICS (water light webbing)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const causticAlpha = isNight ? 0.06 : curTheme === 'winds_waves' ? 0.14 : 0.1;
        ctx.strokeStyle = isNight ? `rgba(56,189,248,${causticAlpha})` : `rgba(224,242,254,${causticAlpha})`;
        ctx.lineWidth = 2;
        for (let row = 0; row < 3; row++) {
          const baseY = waterY + 55 + row * ((height - waterY) * 0.24);
          ctx.beginPath();
          for (let x = 0; x <= width; x += 24) {
            const cy =
              baseY +
              Math.sin(x * 0.02 + t * (1.2 + row * 0.2)) * 12 +
              Math.cos(x * 0.035 - t * 0.9 + row) * 7;
            if (x === 0) ctx.moveTo(x, cy);
            else ctx.lineTo(x, cy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // 5. PARALLAX LAYER 1 — Distant Canyon Trench & Arch Silhouette
        ctx.fillStyle = isNight ? 'rgba(4, 15, 34, 0.72)' : 'rgba(6, 36, 74, 0.3)';
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, height * 0.62);
        ctx.lineTo(width * 0.12, height * 0.54);
        ctx.lineTo(width * 0.28, height * 0.68);
        ctx.lineTo(width * 0.45, height * 0.61);
        ctx.lineTo(width * 0.62, height * 0.73);
        ctx.lineTo(width * 0.78, height * 0.58);
        ctx.lineTo(width * 0.92, height * 0.5);
        ctx.lineTo(width, height * 0.56);
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();

        // Distant ambient schooling fish silhouettes
        ctx.fillStyle = isNight ? 'rgba(125,211,252,0.12)' : 'rgba(8,47,73,0.22)';
        for (const sc of schools) {
          sc.x += sc.speed * sc.dir * dt;
          if (sc.x > 1.15) sc.x = -0.15;
          if (sc.x < -0.15) sc.x = 1.15;
          const sx = sc.x * width;
          const sy = sc.y * height + Math.sin(t * 0.8 + sc.y * 10) * 6;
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

        // 6. PARALLAX LAYER 2 — Theme Landmarks (Ruins / Blue Hole Walls / Tropical Reefs)
        if (curTheme === 'abyss') {
          // Ancient sunken temple pillars & glowing relic runes
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          const archX = width * 0.5;
          const archBase = height * 0.9;
          ctx.fillRect(archX - 110, archBase - 220, 32, 220);
          ctx.fillRect(archX + 78, archBase - 220, 32, 220);
          ctx.fillRect(archX - 126, archBase - 244, 252, 28);
          // Glowing cyan runes & Poké-monolith center
          const pulse = 0.55 + 0.4 * Math.sin(t * 2.2);
          ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(archX, archBase - 125, 28, 0, Math.PI * 2);
          ctx.moveTo(archX - 28, archBase - 125);
          ctx.lineTo(archX + 28, archBase - 125);
          ctx.stroke();
        }

        // Side framing cliffs for Blue Hole / deep trench feel
        ctx.fillStyle = isNight ? '#040e1f' : curTheme === 'winds_waves' ? '#0b3c61' : '#082038';
        // Left cliff wall
        ctx.beginPath();
        ctx.moveTo(0, waterY + (height - waterY) * 0.25);
        ctx.lineTo(width * 0.08, height * 0.56);
        ctx.lineTo(width * 0.14, height * 0.78);
        ctx.lineTo(width * 0.24, height * 0.94);
        ctx.lineTo(width * 0.24, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
        // Right cliff wall
        ctx.beginPath();
        ctx.moveTo(width, waterY + (height - waterY) * 0.28);
        ctx.lineTo(width * 0.91, height * 0.58);
        ctx.lineTo(width * 0.85, height * 0.8);
        ctx.lineTo(width * 0.76, height * 0.95);
        ctx.lineTo(width * 0.76, height);
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();

        // Glowing Crystals / Warm Complementary Corals (Dave the Diver contrast rule!)
        const crystalPulse = 0.7 + 0.3 * Math.sin(t * 1.9);
        const drawCoralOrCrystal = (cx: number, cy: number, color: string, hScale: number) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = curTheme === 'abyss' || isNight ? 16 : 6;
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
          drawCoralOrCrystal(width * 0.12, height * 0.89, `rgba(56,189,248,${crystalPulse})`, 1.25);
          drawCoralOrCrystal(width * 0.86, height * 0.9, `rgba(167,139,250,${crystalPulse})`, 1.35);
          drawCoralOrCrystal(width * 0.68, height * 0.91, `rgba(45,212,191,${crystalPulse})`, 0.95);
        } else {
          // Warm coral accents pop beautifully against deep teal/blue!
          drawCoralOrCrystal(width * 0.13, height * 0.9, '#fb7185', 1.15);
          drawCoralOrCrystal(width * 0.85, height * 0.91, '#fb923c', 1.2);
          drawCoralOrCrystal(width * 0.22, height * 0.92, '#c084fc', 0.82);
          drawCoralOrCrystal(width * 0.77, height * 0.92, '#34d399', 0.9);
        }

        // Swaying Deep-Sea Kelp Blades
        for (const k of kelpBlades) {
          const baseX = k.x * width;
          const baseY = height * 0.94;
          const segH = ((height - waterY) * k.height) / k.segments;
          ctx.strokeStyle =
            curTheme === 'winds_waves'
              ? isNight ? '#0d9488' : '#10b981'
              : '#0f766e';
          ctx.lineWidth = k.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          let px = baseX;
          let py = baseY;
          for (let s = 1; s <= k.segments; s++) {
            const sway = Math.sin(t * 1.1 + k.phase + s * 0.45) * (s * 4.5);
            px = baseX + sway;
            py = baseY - s * segH;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // 7. SANDY / ROCKY OCEAN FLOOR
        const floorGrad = ctx.createLinearGradient(0, height * 0.84, 0, height);
        if (curTheme === 'winds_waves' && !isNight) {
          floorGrad.addColorStop(0, '#c29b61');
          floorGrad.addColorStop(1, '#5c4028');
        } else {
          floorGrad.addColorStop(0, isNight ? '#0f2544' : '#19456b');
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

        // 8. MARINE SNOW / BIOLUMINESCENT PLANKTON
        for (const m of motes) {
          m.x += m.speedX * dt;
          m.y += m.speedY * dt;
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;
          if (m.y < WATERLINE_RATIO + 0.02) m.y = 0.94;
          if (m.y > 0.95) m.y = WATERLINE_RATIO + 0.04;
          const alpha = (isNight || curTheme === 'abyss' ? 0.65 : 0.35) * (0.5 + 0.5 * Math.sin(t * 2 + m.phase));
          ctx.fillStyle =
            isNight || curTheme === 'abyss'
              ? `rgba(103, 232, 249, ${alpha})`
              : `rgba(224, 242, 254, ${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 9. RISING AMBIENT & HYDROTHERMAL VENT BUBBLES
        for (const b of bubbles) {
          b.y -= b.speed * dt;
          if (b.y < WATERLINE_RATIO) {
            b.y = b.fromVent ? 0.9 : 0.92 + Math.random() * 0.05;
            b.x = b.fromVent
              ? vents[Math.floor(Math.random() * vents.length)] + (Math.random() - 0.5) * 0.03
              : Math.random();
          }
          const bx = (b.x + Math.sin(t * 2.1 + b.swayPhase) * b.swayAmp) * width;
          const by = b.y * height;
          ctx.strokeStyle = isNight ? 'rgba(125,211,252,0.52)' : 'rgba(255,255,255,0.62)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }

        // Atmospheric Depth Vignette inside water
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.55,
          width * 0.25,
          width * 0.5,
          height * 0.55,
          width * 0.72
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, isNight ? 'rgba(2,6,23,0.62)' : 'rgba(4,24,48,0.28)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, waterY, width, height - waterY);

        ctx.restore(); // End underwater clip

        // 10. CRISP FOAM WAVE CREST LINE
        ctx.strokeStyle = isNight ? 'rgba(186, 230, 253, 0.58)' : 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const wy = getWaveY(x, waterY, t);
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        // 11. FLOATING SURFACE PROPS (Message Bottle 瓶中信 / Buoy / Poké-bobber)
        for (const p of surfaceProps) {
          if (p.kind === 'island' || p.kind === 'rock') continue;
          p.x += p.driftSpeed * dt;
          if (p.x > 0.96) p.driftSpeed = -Math.abs(p.driftSpeed);
          if (p.x < 0.04) p.driftSpeed = Math.abs(p.driftSpeed);
          const px = p.x * width;
          const py = getWaveY(px, waterY, t);
          const tilt = Math.sin(t * 2.1 + p.phase) * 0.2;

          ctx.save();
          ctx.translate(px, py - 2);
          ctx.rotate(tilt);
          ctx.scale(p.scale, p.scale);

          if (p.kind === 'bottle') {
            // Drifting glass message bottle (瓶中信)
            ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
            ctx.strokeStyle = 'rgba(15, 118, 110, 0.9)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(-7, -14, 14, 20, 4);
            ctx.fill();
            ctx.stroke();
            // Bottle neck & cork
            ctx.fillRect(-3.5, -21, 7, 7);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(-3.5, -25, 7, 5);
            // Rolled parchment scroll inside!
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-3.5, -10, 7, 11);
          } else if (p.kind === 'pokebobber') {
            // Cute floating Poké-ball bobber!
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
            // Red/White coastal buoy
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(0, -4, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef2f2';
            ctx.fillRect(-9, -6, 18, 4);
          }
          ctx.restore();
        }

        // 12. REAL-TIME SPLASH DROPLETS (gravity physics above & across waterline)
        splashesRef.current = splashesRef.current.filter((d) => {
          d.vy += 580 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.alpha -= dt * 1.1;
          if (d.alpha <= 0 || d.y > waterY + 26) return false;
          ctx.fillStyle = `rgba(240, 249, 255, ${Math.min(1, d.alpha)})`;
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
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    );
  }
);

OceanCanvas.displayName = 'OceanCanvas';
