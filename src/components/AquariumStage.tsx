import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Creature, MOVEMENT_MODE_MAP, SIZE_META } from '../types/aquarium';
import { aquaAudio } from '../utils/audio';

interface PhysicsState {
  id: string;
  x: number; // % of stage width (0-100)
  y: number; // % of stage height (0-100)
  vx: number; // % per second
  vy: number; // % per second
  dir: 1 | -1; // 1 = facing right, -1 = facing left
  phase: number;
  timer: number;
  pauseTimer: number;
  dashTimer: number;
  startleTimer: number;
  labelTimer: number;
  // For glass_cleaner edge hugging
  cleanerEdge: 'bottom' | 'left' | 'right';
  // For ray gentle gliding target
  targetY: number;
  // Pop-in arrival animation timer
  spawnTimer: number;
}

interface BurstParticle {
  id: string;
  x: number; // px relative to stage
  y: number; // px relative to stage
  dx: number;
  dy: number;
  size: number;
}

interface RippleItem {
  id: string;
  x: number;
  y: number;
}

interface AquariumStageProps {
  creatures: Creature[];
  showCreatures: boolean;
  uiVisible: boolean;
  newlyAddedId: string | null;
  onClearNewId: () => void;
  onUserInteract: () => void;
}

function getZoneBounds(mode: Creature['movementMode']): { minY: number; maxY: number } {
  switch (mode) {
    case 'jellyfish':
      return { minY: 14, maxY: 48 };
    case 'serpent':
      return { minY: 20, maxY: 58 };
    case 'swimmer':
      return { minY: 20, maxY: 70 };
    case 'seahorse':
      return { minY: 32, maxY: 72 };
    case 'ray':
      return { minY: 38, maxY: 76 };
    case 'shrimp':
      return { minY: 54, maxY: 82 };
    case 'bottom_crawler':
      return { minY: 84, maxY: 90 };
    case 'starfish':
      return { minY: 85, maxY: 91 };
    case 'coral':
      return { minY: 83, maxY: 89 };
    case 'glass_cleaner':
      return { minY: 28, maxY: 90 };
  }
}

function initPhysics(creature: Creature, isNewArrival: boolean): PhysicsState {
  const bounds = getZoneBounds(creature.movementMode);
  const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const x = isNewArrival ? 50 : 8 + Math.random() * 84;
  const y =
    creature.movementMode === 'bottom_crawler' ||
    creature.movementMode === 'starfish' ||
    creature.movementMode === 'coral'
      ? bounds.minY + Math.random() * (bounds.maxY - bounds.minY)
      : isNewArrival && creature.movementMode !== 'glass_cleaner'
      ? bounds.minY + (bounds.maxY - bounds.minY) * 0.35
      : bounds.minY + Math.random() * (bounds.maxY - bounds.minY);

  return {
    id: creature.id,
    x,
    y,
    vx: dir * (3 + Math.random() * 2),
    vy: 0,
    dir,
    phase: Math.random() * Math.PI * 2,
    timer: 1 + Math.random() * 3,
    pauseTimer: 0,
    dashTimer: 0,
    startleTimer: 0,
    labelTimer: isNewArrival ? 4.5 : 0,
    cleanerEdge: 'bottom',
    targetY: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
    spawnTimer: isNewArrival ? 1.4 : 0,
  };
}

export const AquariumStage: React.FC<AquariumStageProps> = ({
  creatures,
  showCreatures,
  uiVisible,
  newlyAddedId,
  onClearNewId,
  onUserInteract,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const physicsRef = useRef<Map<string, PhysicsState>>(new Map());
  const domRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const labelRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const creaturesRef = useRef<Creature[]>(creatures);
  const uiVisibleRef = useRef<boolean>(uiVisible);

  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [toastName, setToastName] = useState<string | null>(null);

  creaturesRef.current = creatures;
  uiVisibleRef.current = uiVisible;

  const spawnBurstAtPx = useCallback((px: number, py: number, count = 8) => {
    const newParticles: BurstParticle[] = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const dist = 28 + Math.random() * 72;
      return {
        id: `${Date.now()}-${i}-${Math.random()}`,
        x: px + (Math.random() - 0.5) * 18,
        y: py + (Math.random() - 0.5) * 12,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 18,
        size: 6 + Math.random() * 12,
      };
    });

    setBursts((prev) => [...prev.slice(-40), ...newParticles]);
    window.setTimeout(() => {
      const ids = new Set(newParticles.map((p) => p.id));
      setBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1000);
  }, []);

  const spawnRippleAtPx = useCallback((px: number, py: number) => {
    const item: RippleItem = { id: `${Date.now()}-${Math.random()}`, x: px, y: py };
    setRipples((prev) => [...prev.slice(-6), item]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== item.id));
    }, 950);
  }, []);

  // Sync physics map whenever creatures list updates
  useEffect(() => {
    const map = physicsRef.current;
    const validIds = new Set(creatures.map((c) => c.id));
    for (const key of map.keys()) {
      if (!validIds.has(key)) map.delete(key);
    }

    for (const c of creatures) {
      if (!map.has(c.id)) {
        const isNew = c.id === newlyAddedId;
        map.set(c.id, initPhysics(c, isNew));
      }
    }

    if (newlyAddedId && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const target = creatures.find((c) => c.id === newlyAddedId);
      if (target) {
        aquaAudio.playSplashWelcome();
        spawnBurstAtPx(rect.width * 0.5, rect.height * 0.45, 16);
        setToastName(`✨ 歡迎「${target.name}」游進水族箱！`);
        window.setTimeout(() => setToastName(null), 3600);
      }
      onClearNewId();
    }
  }, [creatures, newlyAddedId, onClearNewId, spawnBurstAtPx]);

  const handleCreatureInteract = useCallback(
    (creature: Creature, clientX: number, clientY: number, isClick: boolean) => {
      onUserInteract();
      const st = physicsRef.current.get(creature.id);
      if (!st) return;

      // Debounce rapid hover triggers
      if (!isClick && st.startleTimer > 0.35) return;

      st.startleTimer = isClick ? 1.15 : 0.72;
      st.labelTimer = 3.8;
      st.pauseTimer = 0;

      // Flip away from pointer horizontally
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const relX = ((clientX - rect.left) / rect.width) * 100;
        const escapeDir: 1 | -1 = st.x >= relX ? 1 : -1;
        st.dir = escapeDir;
        st.vx = escapeDir * (isClick ? 20 : 12);
        if (creature.movementMode === 'jellyfish' || creature.movementMode === 'swimmer' || creature.movementMode === 'ray') {
          st.vy = -6 - Math.random() * 6;
        }
        spawnBurstAtPx(clientX - rect.left, clientY - rect.top, isClick ? 10 : 5);
      }

      if (isClick) {
        aquaAudio.playCreatureStartle();
      } else {
        aquaAudio.playBubblePop(1.25);
      }
    },
    [onUserInteract, spawnBurstAtPx]
  );

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    onUserInteract();
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    spawnRippleAtPx(px, py);
    spawnBurstAtPx(px, py, 5);
    aquaAudio.playBubblePop(0.95);
  };

  // Main 60fps requestAnimationFrame Physics Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const list = creaturesRef.current;
      const stageUiVisible = uiVisibleRef.current;

      for (const creature of list) {
        if (!creature.visible) continue;
        const st = physicsRef.current.get(creature.id);
        const el = domRef.current.get(creature.id);
        if (!st || !el) continue;

        const sizeMeta = SIZE_META[creature.size];
        const spd = sizeMeta.speedMultiplier;
        st.phase += dt * (2.2 * spd);
        st.timer -= dt;
        if (st.startleTimer > 0) st.startleTimer = Math.max(0, st.startleTimer - dt);
        if (st.labelTimer > 0) st.labelTimer = Math.max(0, st.labelTimer - dt);
        if (st.spawnTimer > 0) st.spawnTimer = Math.max(0, st.spawnTimer - dt);

        const bounds = getZoneBounds(creature.movementMode);
        const boost = st.startleTimer > 0 ? 1 + st.startleTimer * 1.45 : 1;

        let tiltDeg = 0;
        let squashX = 1;
        let squashY = 1;

        switch (creature.movementMode) {
          case 'swimmer': {
            const baseSpeed = 6.2 * spd;
            st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 3.5);
            st.x += st.vx * dt;
            st.y += Math.sin(st.phase * 0.9) * 1.8 * dt + st.vy * dt;
            st.vy *= 0.92;
            if (st.x < 7) {
              st.x = 7;
              st.dir = 1;
            } else if (st.x > 93) {
              st.x = 93;
              st.dir = -1;
            }
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            tiltDeg = Math.sin(st.phase * 1.1) * 4 + (st.vy * 0.6);
            squashX = 1 + Math.sin(st.phase * 2.4) * 0.035;
            squashY = 1 - Math.sin(st.phase * 2.4) * 0.03;
            break;
          }

          case 'jellyfish': {
            // Periodic jet upward -> relax & drift downward
            const cycle = (st.phase * 0.55) % (Math.PI * 2);
            const isContracting = cycle < Math.PI * 0.58;
            if (isContracting) {
              const pulse = Math.sin((cycle / (Math.PI * 0.58)) * Math.PI);
              st.vy = -(7.5 * spd * pulse * boost + 1.2);
              squashX = 1 - pulse * 0.14;
              squashY = 1 + pulse * 0.16;
            } else {
              st.vy = 2.6 * spd;
              squashX = 1 + Math.sin(cycle) * 0.08;
              squashY = 1 - Math.sin(cycle) * 0.06;
            }
            if (st.timer <= 0) {
              st.dir = Math.random() > 0.5 ? 1 : -1;
              st.timer = 3.5 + Math.random() * 4;
            }
            st.x += Math.sin(st.phase * 0.4) * 1.5 * dt + st.dir * 1.2 * spd * boost * dt;
            st.y += st.vy * dt;

            if (st.x < 10) {
              st.x = 10;
              st.dir = 1;
            } else if (st.x > 90) {
              st.x = 90;
              st.dir = -1;
            }
            if (st.y < bounds.minY) st.y = bounds.minY;
            if (st.y > bounds.maxY) st.y = bounds.maxY;
            tiltDeg = Math.sin(st.phase * 0.4) * 7;
            break;
          }

          case 'ray': {
            const baseSpeed = 4.6 * spd;
            st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 1.8);
            st.x += st.vx * dt;
            if (st.timer <= 0) {
              st.targetY = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
              st.timer = 4.5 + Math.random() * 4;
            }
            const dy = st.targetY - st.y;
            st.vy += (Math.max(-3.5, Math.min(3.5, dy * 0.5)) - st.vy) * Math.min(1, dt * 1.6);
            st.y += st.vy * dt + Math.sin(st.phase * 0.45) * 1.1 * dt;
            if (st.x < 10) {
              st.x = 10;
              st.dir = 1;
            } else if (st.x > 90) {
              st.x = 90;
              st.dir = -1;
            }
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            tiltDeg = st.vy * 2.4;
            squashY = 1 + Math.sin(st.phase * 1.2) * 0.08;
            break;
          }

          case 'serpent': {
            // Majestic serpentine deep-sea dragon glide with sweeping vertical wave
            const baseSpeed = 5.4 * spd;
            st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 2.2);
            st.x += st.vx * dt;
            st.y += Math.sin(st.phase * 0.72) * 6.5 * dt;
            if (st.x < 11) {
              st.x = 11;
              st.dir = 1;
            } else if (st.x > 89) {
              st.x = 89;
              st.dir = -1;
            }
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            tiltDeg = Math.cos(st.phase * 0.72) * 9;
            squashX = 1 + Math.sin(st.phase * 1.5) * 0.05;
            squashY = 1 - Math.sin(st.phase * 1.5) * 0.04;
            break;
          }

          case 'seahorse': {
            // Upright slight tilt, gentle bobbing & slow drift
            if (st.timer <= 0) {
              st.dir = Math.random() > 0.5 ? 1 : -1;
              st.timer = 4 + Math.random() * 5;
            }
            st.x += st.dir * 1.6 * spd * boost * dt;
            st.y += Math.sin(st.phase * 0.95) * 2.8 * dt;
            if (st.x < 8) {
              st.x = 8;
              st.dir = 1;
            } else if (st.x > 92) {
              st.x = 92;
              st.dir = -1;
            }
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            tiltDeg = 8 + Math.sin(st.phase * 0.8) * 5;
            break;
          }

          case 'shrimp': {
            // Slow move, occasional quick dart/hop then pause
            if (st.pauseTimer > 0) {
              st.pauseTimer -= dt;
              st.vx *= 0.86;
              tiltDeg = Math.sin(st.phase * 1.5) * 3;
            } else if (st.dashTimer > 0) {
              st.dashTimer -= dt;
              st.vx = st.dir * 18.5 * spd * boost;
              st.y -= 3.2 * dt;
              tiltDeg = -10;
              squashX = 1.1;
              squashY = 0.92;
            } else {
              st.vx = st.dir * 3.1 * spd * boost;
              if (st.timer <= 0) {
                const roll = Math.random();
                if (roll < 0.45) {
                  st.dashTimer = 0.42 + Math.random() * 0.25;
                  st.dir = Math.random() > 0.35 ? st.dir : (st.dir === 1 ? -1 : 1);
                  st.timer = 2.6 + Math.random() * 2.8;
                } else if (roll < 0.78) {
                  st.pauseTimer = 1.0 + Math.random() * 1.4;
                  st.timer = 2.2 + Math.random() * 2.5;
                } else {
                  st.dir = st.dir === 1 ? -1 : 1;
                  st.timer = 2.8 + Math.random() * 2;
                }
              }
            }
            st.x += st.vx * dt;
            st.y += Math.sin(st.phase * 1.2) * 1.4 * dt;
            if (st.x < 8) {
              st.x = 8;
              st.dir = 1;
            } else if (st.x > 92) {
              st.x = 92;
              st.dir = -1;
            }
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            break;
          }

          case 'bottom_crawler': {
            // Strictly crawls along sandy bottom, occasional wiggle pause
            if (st.pauseTimer > 0) {
              st.pauseTimer -= dt;
              tiltDeg = Math.sin(st.phase * 6) * 5;
            } else {
              st.x += st.dir * 3.0 * spd * boost * dt;
              tiltDeg = Math.sin(st.phase * 4.5) * 3.5;
              if (st.timer <= 0) {
                if (Math.random() < 0.42) {
                  st.pauseTimer = 1.2 + Math.random() * 1.8;
                } else if (Math.random() < 0.5) {
                  st.dir = st.dir === 1 ? -1 : 1;
                }
                st.timer = 3 + Math.random() * 3.5;
              }
            }
            if (st.x < 7) {
              st.x = 7;
              st.dir = 1;
            } else if (st.x > 93) {
              st.x = 93;
              st.dir = -1;
            }
            st.y = 87.5 + Math.sin(st.phase * 3) * 0.45;
            break;
          }

          case 'starfish': {
            // Very slow seafloor starfish creep with long restful pauses & subtle tilt
            if (st.pauseTimer > 0) {
              st.pauseTimer -= dt;
              tiltDeg = Math.sin(st.phase * 1.2) * 3;
            } else {
              st.x += st.dir * 1.15 * spd * boost * dt;
              tiltDeg = Math.sin(st.phase * 1.8) * 6;
              if (st.timer <= 0) {
                if (Math.random() < 0.52) {
                  st.pauseTimer = 2.4 + Math.random() * 3.0;
                } else if (Math.random() < 0.4) {
                  st.dir = st.dir === 1 ? -1 : 1;
                }
                st.timer = 4.0 + Math.random() * 4.5;
              }
            }
            if (st.x < 6) {
              st.x = 6;
              st.dir = 1;
            } else if (st.x > 94) {
              st.x = 94;
              st.dir = -1;
            }
            st.y = 88.0 + Math.sin(st.phase * 1.1) * 0.6;
            break;
          }

          case 'coral': {
            // Anchored on seafloor, gently sways with deep-sea current & breathes
            tiltDeg = Math.sin(st.phase * 0.75) * 6.5;
            squashX = 1 + Math.sin(st.phase * 1.1) * 0.03;
            squashY = 1 - Math.sin(st.phase * 1.1) * 0.025;
            st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
            break;
          }

          case 'glass_cleaner': {
            // Hugs bottom and left/right glass edges slowly with short pauses
            const cleanSpeed = 3.0 * spd * boost;
            if (st.pauseTimer > 0) {
              st.pauseTimer -= dt;
            } else if (st.timer <= 0 && Math.random() < 0.35) {
              st.pauseTimer = 1.3 + Math.random() * 1.5;
              st.timer = 3.2 + Math.random() * 3;
            } else {
              if (st.cleanerEdge === 'bottom') {
                st.y += (88 - st.y) * Math.min(1, dt * 4);
                st.x += st.dir * cleanSpeed * dt;
                if (st.x >= 95) {
                  st.x = 95;
                  st.cleanerEdge = 'right';
                } else if (st.x <= 5) {
                  st.x = 5;
                  st.cleanerEdge = 'left';
                }
              } else if (st.cleanerEdge === 'right') {
                st.x += (95 - st.x) * Math.min(1, dt * 4);
                st.y -= cleanSpeed * dt;
                tiltDeg = -78;
                if (st.y <= bounds.minY) {
                  st.cleanerEdge = 'bottom';
                  st.dir = -1;
                  st.y = bounds.minY + 1;
                }
              } else {
                st.x += (5 - st.x) * Math.min(1, dt * 4);
                st.y -= cleanSpeed * dt;
                tiltDeg = 78;
                if (st.y <= bounds.minY) {
                  st.cleanerEdge = 'bottom';
                  st.dir = 1;
                  st.y = bounds.minY + 1;
                }
              }
            }
            break;
          }
        }

        const spawnScale = st.spawnTimer > 0 ? 1 + Math.sin(st.spawnTimer * 5) * 0.22 : 1;
        const finalScale = sizeMeta.scale * spawnScale;
        const facingSign = creature.facingDirection === 'left' ? -1 : 1;
        const flipX = st.dir * facingSign;

        el.style.left = `${st.x}%`;
        el.style.top = `${st.y}%`;
        el.style.transform = `translate(-50%, -50%) scale(${finalScale})`;

        const imgWrap = el.firstElementChild as HTMLElement | null;
        if (imgWrap) {
          imgWrap.style.transform = `scaleX(${flipX * squashX}) scaleY(${squashY}) rotate(${tiltDeg * facingSign}deg)`;
        }

        const labelEl = labelRef.current.get(creature.id);
        if (labelEl) {
          const shouldShow = st.labelTimer > 0 || (stageUiVisible && st.startleTimer > 0);
          labelEl.style.opacity = shouldShow ? '1' : '0';
          labelEl.style.transform = shouldShow
            ? 'translate(-50%, -4px) scale(1)'
            : 'translate(-50%, 6px) scale(0.9)';
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={stageRef}
      onClick={handleStageClick}
      className="relative h-full w-full overflow-hidden touch-none"
    >
      {/* Creatures Layer */}
      {showCreatures &&
        creatures
          .filter((c) => c.visible)
          .map((creature) => {
            const modeMeta = MOVEMENT_MODE_MAP[creature.movementMode];
            return (
              <div
                key={creature.id}
                ref={(node) => {
                  if (node) domRef.current.set(creature.id, node);
                  else domRef.current.delete(creature.id);
                }}
                onMouseEnter={(e) => handleCreatureInteract(creature, e.clientX, e.clientY, false)}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreatureInteract(creature, e.clientX, e.clientY, true);
                }}
                className="absolute left-1/2 top-1/2 z-10 cursor-pointer will-change-transform"
                style={{ width: '150px', height: '122px' }}
              >
                <div className="flex h-full w-full items-center justify-center transition-transform duration-150 ease-out">
                  <img
                    src={creature.imageUrl}
                    alt={creature.name}
                    draggable={false}
                    className="max-h-full max-w-full object-contain drop-shadow-[0_10px_14px_rgba(2,26,56,0.38)]"
                  />
                </div>

                {/* Interactive Name Badge (pops on click/hover/spawn, fades on idle) */}
                <div
                  ref={(node) => {
                    if (node) labelRef.current.set(creature.id, node);
                    else labelRef.current.delete(creature.id);
                  }}
                  className="pointer-events-none absolute -top-8 left-1/2 z-20 whitespace-nowrap rounded-full border border-white/50 bg-slate-900/75 px-3 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-all duration-300"
                  style={{ opacity: 0 }}
                >
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: modeMeta.accentColor }}
                  />
                  {creature.name}
                </div>
              </div>
            );
          })}

      {/* Water Ripples Layer */}
      {ripples.map((r) => (
        <div
          key={r.id}
          className="aqua-ripple pointer-events-none absolute z-20 h-16 w-16 rounded-full border-2 border-white/75"
          style={{ left: r.x, top: r.y }}
        />
      ))}

      {/* Interactive Burst Bubbles Layer */}
      {bursts.map((b) => (
        <div
          key={b.id}
          className="aqua-burst-bubble pointer-events-none absolute z-30 rounded-full border border-white/80"
          style={
            {
              left: b.x,
              top: b.y,
              width: b.size,
              height: b.size,
              background:
                'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.95), rgba(186,230,253,0.28))',
              '--bx': `${b.dx}px`,
              '--by': `${b.dy}px`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* New Creature Arrival Celebration Toast */}
      {toastName && (
        <div className="aqua-pop-in pointer-events-none absolute top-16 left-1/2 z-40 rounded-full border border-white/40 bg-sky-500/90 px-6 py-2.5 font-display text-base font-black text-white shadow-2xl backdrop-blur-md">
          {toastName}
        </div>
      )}
    </div>
  );
};
