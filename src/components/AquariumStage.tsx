import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AquariumTheme,
  Creature,
  MOVEMENT_MODE_MAP,
  SIZE_META,
  WATERLINE_RATIO,
} from '../types/aquarium';
import { getCreatureSpriteUrls } from '../data/builtInCreatures';
import { pixelateDataUrl } from '../utils/pixelate';
import { aquaAudio } from '../utils/audio';

const WATERLINE_PCT = WATERLINE_RATIO * 100; // 17%

interface PhysicsState {
  id: string;
  x: number; // % of stage width
  y: number; // % of stage height
  vx: number; // % per second
  vy: number; // % per second
  dir: 1 | -1;
  phase: number;
  timer: number;
  pauseTimer: number;
  dashTimer: number;
  startleTimer: number;
  labelTimer: number;
  cleanerEdge: 'bottom' | 'left' | 'right';
  targetY: number;
  spawnTimer: number;
  // Staggered entrance / dive-in splash physics
  enterDelay: number;
  enterMode: 'none' | 'side' | 'dive';
  diving: boolean;
  wasAboveWater: boolean;
  isDragging: boolean;
  trailTimer: number;
}

interface FoodPellet {
  id: string;
  x: number; // %
  y: number; // %
  vy: number; // %/s
  phase: number;
  eaten: boolean;
}

interface BurstParticle {
  id: string;
  x: number; // px
  y: number; // px
  dx: number;
  dy: number;
  size: number;
}

interface RippleItem {
  id: string;
  x: number;
  y: number;
  kind: 'ripple' | 'knock';
}

interface AquariumStageProps {
  creatures: Creature[];
  theme: AquariumTheme;
  showCreatures: boolean;
  uiVisible: boolean;
  newlyAddedId: string | null;
  onClearNewId: () => void;
  onUserInteract: () => void;
  onTriggerSplash: (xPx: number, intensity?: number) => void;
}

function getZoneBounds(mode: Creature['movementMode']): { minY: number; maxY: number } {
  switch (mode) {
    case 'jellyfish':
      return { minY: WATERLINE_PCT + 8, maxY: 50 };
    case 'serpent':
      return { minY: WATERLINE_PCT + 10, maxY: 60 };
    case 'swimmer':
      return { minY: WATERLINE_PCT + 9, maxY: 70 };
    case 'seahorse':
      return { minY: WATERLINE_PCT + 16, maxY: 74 };
    case 'ray':
      return { minY: WATERLINE_PCT + 22, maxY: 78 };
    case 'shrimp':
      return { minY: 54, maxY: 82 };
    case 'bottom_crawler':
      return { minY: 84, maxY: 90 };
    case 'starfish':
      return { minY: 85, maxY: 91 };
    case 'coral':
      return { minY: 83, maxY: 89 };
    case 'glass_cleaner':
      return { minY: WATERLINE_PCT + 12, maxY: 90 };
  }
}

function initPhysics(
  creature: Creature,
  isNewArrival: boolean,
  staggerIndex: number,
  isInitialBatch: boolean
): PhysicsState {
  const bounds = getZoneBounds(creature.movementMode);
  const canDive =
    creature.movementMode === 'swimmer' ||
    creature.movementMode === 'ray' ||
    creature.movementMode === 'serpent' ||
    creature.movementMode === 'bottom_crawler' ||
    isNewArrival;

  const enterMode: PhysicsState['enterMode'] = isNewArrival
    ? 'dive'
    : !isInitialBatch
    ? 'none'
    : canDive && Math.random() < 0.34
    ? 'dive'
    : 'side';

  const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const targetStartY = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);

  let x = 10 + Math.random() * 80;
  let y = targetStartY;
  let vx = dir * (4 + Math.random() * 2);
  let vy = 0;
  let enterDelay = 0;
  let diving = false;

  if (enterMode === 'dive') {
    x = isNewArrival ? 42 + Math.random() * 16 : 16 + Math.random() * 68;
    y = -12;
    vx = (Math.random() - 0.5) * 3;
    vy = 18;
    enterDelay = isNewArrival ? 0 : staggerIndex * 0.28 + Math.random() * 0.4;
    diving = true;
  } else if (enterMode === 'side') {
    x = dir === 1 ? -10 : 110;
    y = targetStartY;
    vx = dir * (11 + Math.random() * 4);
    enterDelay = staggerIndex * 0.25 + Math.random() * 0.35;
  }

  return {
    id: creature.id,
    x,
    y,
    vx,
    vy,
    dir,
    phase: Math.random() * Math.PI * 2,
    timer: 1.5 + Math.random() * 3.5,
    pauseTimer: 0,
    dashTimer: 0,
    startleTimer: 0,
    labelTimer: isNewArrival ? 5.0 : 0,
    cleanerEdge: 'bottom',
    targetY: targetStartY,
    spawnTimer: isNewArrival ? 1.5 : 0,
    enterDelay,
    enterMode,
    diving,
    wasAboveWater: y < WATERLINE_PCT,
    isDragging: false,
    trailTimer: 0.2 + Math.random() * 0.8,
  };
}

export const AquariumStage: React.FC<AquariumStageProps> = ({
  creatures,
  theme,
  showCreatures,
  uiVisible,
  newlyAddedId,
  onClearNewId,
  onUserInteract,
  onTriggerSplash,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const physicsRef = useRef<Map<string, PhysicsState>>(new Map());
  const domRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const labelRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const foodDomRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const foodsRef = useRef<FoodPellet[]>([]);
  const creaturesRef = useRef<Creature[]>(creatures);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const hasInitializedRef = useRef(false);

  const draggingIdRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [foods, setFoods] = useState<FoodPellet[]>([]);
  const [toastName, setToastName] = useState<string | null>(null);
  const [pixelatedUploads, setPixelatedUploads] = useState<Record<string, string>>({});

  creaturesRef.current = creatures;
  uiVisibleRef.current = uiVisible;

  // Auto-pixelate uploaded hand-drawn creatures when in 《潛水員戴夫》藍洞像素風
  useEffect(() => {
    if (theme !== 'dave_pixel') return;
    let cancelled = false;
    const uploads = creatures.filter((c) => !c.dexId && !pixelatedUploads[c.id]);
    for (const c of uploads) {
      pixelateDataUrl(c.imageUrl, 52).then((pixUrl) => {
        if (!cancelled) {
          setPixelatedUploads((prev) => ({ ...prev, [c.id]: pixUrl }));
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [creatures, theme, pixelatedUploads]);

  const spawnBurstAtPx = useCallback((px: number, py: number, count = 8) => {
    const newParticles: BurstParticle[] = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const dist = 24 + Math.random() * 68;
      return {
        id: `${Date.now()}-${i}-${Math.random()}`,
        x: px + (Math.random() - 0.5) * 14,
        y: py + (Math.random() - 0.5) * 10,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 18,
        size: 5 + Math.random() * 10,
      };
    });

    setBursts((prev) => [...prev.slice(-45), ...newParticles]);
    window.setTimeout(() => {
      const ids = new Set(newParticles.map((p) => p.id));
      setBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 980);
  }, []);

  const spawnRippleAtPx = useCallback((px: number, py: number, kind: 'ripple' | 'knock' = 'ripple') => {
    const item: RippleItem = { id: `${Date.now()}-${Math.random()}`, x: px, y: py, kind };
    setRipples((prev) => [...prev.slice(-8), item]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== item.id));
    }, 850);
  }, []);

  // Sync physics map with staggered entrance on initial load & dive-in for new arrivals
  useEffect(() => {
    const map = physicsRef.current;
    const validIds = new Set(creatures.map((c) => c.id));
    for (const key of map.keys()) {
      if (!validIds.has(key)) map.delete(key);
    }

    const isInitialBatch = !hasInitializedRef.current && creatures.length > 0;
    creatures.forEach((c, idx) => {
      if (!map.has(c.id)) {
        const isNew = c.id === newlyAddedId;
        map.set(c.id, initPhysics(c, isNew, idx, isInitialBatch));
      }
    });
    if (isInitialBatch) {
      hasInitializedRef.current = true;
    }

    if (newlyAddedId) {
      const target = creatures.find((c) => c.id === newlyAddedId);
      if (target) {
        aquaAudio.playSplashWelcome();
        setToastName(`💦 歡迎「${target.name}」跳水加入水族箱！`);
        window.setTimeout(() => setToastName(null), 4000);
      }
      onClearNewId();
    }
  }, [creatures, newlyAddedId, onClearNewId]);

  // Drop food pellets above waterline
  const dropFoodAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * 100;
      const relY = Math.min(WATERLINE_PCT - 2, Math.max(4, ((clientY - rect.top) / rect.height) * 100));

      const pellets: FoodPellet[] = Array.from({ length: 4 }, (_, i) => ({
        id: `food-${Date.now()}-${i}-${Math.random()}`,
        x: Math.max(6, Math.min(94, relX + (Math.random() - 0.5) * 6)),
        y: relY - Math.random() * 3,
        vy: 12 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        eaten: false,
      }));

      foodsRef.current = [...foodsRef.current.slice(-16), ...pellets];
      setFoods([...foodsRef.current]);
      aquaAudio.playFoodDrop();
    },
    []
  );

  // Knock glass underwater: shockwave + startle nearby creatures
  const knockGlassAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const relX = (px / rect.width) * 100;
      const relY = (py / rect.height) * 100;

      spawnRippleAtPx(px, py, 'knock');
      spawnBurstAtPx(px, py, 6);
      aquaAudio.playGlassKnock();

      // Startle creatures within radius
      for (const c of creaturesRef.current) {
        if (!c.visible || c.movementMode === 'coral') continue;
        const st = physicsRef.current.get(c.id);
        if (!st || st.enterDelay > 0 || st.diving) continue;
        const dist = Math.hypot(st.x - relX, st.y - relY);
        if (dist < 28) {
          st.startleTimer = 1.25;
          st.pauseTimer = 0;
          st.labelTimer = 3.2;
          const escDir: 1 | -1 = st.x >= relX ? 1 : -1;
          st.dir = escDir;
          st.vx = escDir * 19;
          if (c.movementMode !== 'bottom_crawler' && c.movementMode !== 'starfish') {
            st.vy = st.y < relY ? -9 : 7;
          }
        }
      }
    },
    [spawnBurstAtPx, spawnRippleAtPx]
  );

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only handle empty background clicks (creatures stop propagation)
    onUserInteract();
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const relY = ((e.clientY - rect.top) / rect.height) * 100;

    if (relY < WATERLINE_PCT) {
      dropFoodAt(e.clientX, e.clientY);
    } else {
      knockGlassAt(e.clientX, e.clientY);
    }
  };

  // Dragging creature handlers
  const handleCreaturePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    creature: Creature
  ) => {
    e.stopPropagation();
    onUserInteract();
    const st = physicsRef.current.get(creature.id);
    if (!st || st.enterDelay > 0) return;

    draggingIdRef.current = creature.id;
    dragMovedRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    st.isDragging = true;
    st.labelTimer = 3.6;
    st.pauseTimer = 0;
    st.diving = false;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handleCreaturePointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    creature: Creature
  ) => {
    if (draggingIdRef.current !== creature.id || !stageRef.current) return;
    const dist = Math.hypot(
      e.clientX - dragStartRef.current.x,
      e.clientY - dragStartRef.current.y
    );
    if (dist > 6) dragMovedRef.current = true;

    const rect = stageRef.current.getBoundingClientRect();
    const st = physicsRef.current.get(creature.id);
    if (!st) return;

    st.x = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    st.y = Math.max(4, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    st.wasAboveWater = st.y < WATERLINE_PCT;
  };

  const handleCreaturePointerUp = (
    e: React.PointerEvent<HTMLDivElement>,
    creature: Creature
  ) => {
    if (draggingIdRef.current !== creature.id) return;
    draggingIdRef.current = null;
    const st = physicsRef.current.get(creature.id);
    if (!st) return;
    st.isDragging = false;

    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!dragMovedRef.current) {
      // Simple tap on creature = startled burst + name popup
      st.startleTimer = 1.1;
      st.labelTimer = 3.8;
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        spawnBurstAtPx(e.clientX - rect.left, e.clientY - rect.top, 9);
      }
      aquaAudio.playCreatureStartle();
    } else if (st.y < WATERLINE_PCT) {
      // Dropped in the sky -> dive back down with big splash!
      st.diving = true;
      st.wasAboveWater = true;
      st.vy = 10;
      st.vx = 0;
    } else {
      st.vx = st.dir * 6;
      st.vy = 0;
    }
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
      const stageRect = stageRef.current?.getBoundingClientRect();

      // Update sinking food pellets
      let foodsChanged = false;
      for (const f of foodsRef.current) {
        if (f.eaten) continue;
        f.phase += dt * 3;
        if (f.y < WATERLINE_PCT) {
          // Falling through air
          f.vy += 45 * dt;
          f.y += f.vy * dt;
          if (f.y >= WATERLINE_PCT && stageRect) {
            onTriggerSplash((f.x / 100) * stageRect.width, 0.35);
            f.vy = 6;
          }
        } else {
          // Gently sinking underwater with wobble
          f.y += 6.2 * dt;
          f.x += Math.sin(f.phase) * 1.4 * dt;
          if (f.y > 93) {
            f.eaten = true;
            foodsChanged = true;
          }
        }
        const fEl = foodDomRef.current.get(f.id);
        if (fEl) {
          fEl.style.left = `${f.x}%`;
          fEl.style.top = `${f.y}%`;
        }
      }
      if (foodsChanged) {
        foodsRef.current = foodsRef.current.filter((f) => !f.eaten);
        setFoods([...foodsRef.current]);
      }

      const activeFoods = foodsRef.current.filter((f) => !f.eaten && f.y >= WATERLINE_PCT - 2);

      for (const creature of list) {
        if (!creature.visible) continue;
        const st = physicsRef.current.get(creature.id);
        const el = domRef.current.get(creature.id);
        if (!st || !el) continue;

        // Waiting for staggered entrance delay
        if (st.enterDelay > 0) {
          st.enterDelay -= dt;
          el.style.opacity = '0';
          continue;
        }
        el.style.opacity = '1';

        const sizeMeta = SIZE_META[creature.size];
        const spd = sizeMeta.speedMultiplier;
        st.phase += dt * (2.3 * spd);
        st.timer -= dt;
        if (st.startleTimer > 0) st.startleTimer = Math.max(0, st.startleTimer - dt);
        if (st.labelTimer > 0) st.labelTimer = Math.max(0, st.labelTimer - dt);
        if (st.spawnTimer > 0) st.spawnTimer = Math.max(0, st.spawnTimer - dt);

        const bounds = getZoneBounds(creature.movementMode);
        const boost = st.startleTimer > 0 ? 1 + st.startleTimer * 1.45 : 1;

        let tiltDeg = 0;
        let squashX = 1;
        let squashY = 1;

        // If user is currently dragging this creature, just wiggle slightly
        if (st.isDragging) {
          tiltDeg = Math.sin(st.phase * 5) * 10;
        } else if (st.diving) {
          // Gravity dive from sky -> BIG splash on crossing waterline!
          st.vy += 68 * dt;
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          tiltDeg = st.vy * 0.9;

          const isNowUnder = st.y >= WATERLINE_PCT;
          if (st.wasAboveWater && isNowUnder && stageRect) {
            onTriggerSplash((st.x / 100) * stageRect.width, Math.min(1.6, 0.8 + sizeMeta.scale * 0.5));
            aquaAudio.playSplash(0.75 + sizeMeta.scale * 0.35);
            spawnBurstAtPx((st.x / 100) * stageRect.width, stageRect.height * WATERLINE_RATIO, 8);
            st.wasAboveWater = false;
            st.vy *= 0.42; // Water drag slows the plunge naturally
          }

          if (!st.wasAboveWater) {
            st.vy *= 0.91;
            if (st.y >= Math.min(bounds.maxY, Math.max(bounds.minY, st.targetY)) || st.vy < 4) {
              st.diving = false;
              st.vy = 0;
              st.vx = st.dir * 5;
            }
          }
        } else {
          // Food attraction check (swimmers, rays, serpents, seahorses, jellyfish, shrimp chase nearby pellets!)
          let chasedFood = false;
          if (
            activeFoods.length > 0 &&
            st.startleTimer <= 0 &&
            creature.movementMode !== 'coral' &&
            creature.movementMode !== 'starfish'
          ) {
            let nearest: FoodPellet | null = null;
            let bestDist = 42;
            for (const f of activeFoods) {
              const d = Math.hypot(f.x - st.x, f.y - st.y);
              if (d < bestDist) {
                bestDist = d;
                nearest = f;
              }
            }
            if (nearest) {
              chasedFood = true;
              const dx = nearest.x - st.x;
              const dy = nearest.y - st.y;
              const len = Math.max(0.01, Math.hypot(dx, dy));
              const chaseSpeed =
                creature.movementMode === 'bottom_crawler' ? 5.5 : 13.5 * spd;
              st.dir = dx >= 0 ? 1 : -1;
              st.vx = (dx / len) * chaseSpeed;
              st.x += st.vx * dt;
              if (creature.movementMode !== 'bottom_crawler') {
                st.y += (dy / len) * chaseSpeed * 0.85 * dt;
                st.y = Math.max(WATERLINE_PCT + 3, Math.min(90, st.y));
              }
              tiltDeg = Math.max(-18, Math.min(18, (dy / len) * 20));

              if (bestDist < 4.5 && stageRect) {
                nearest.eaten = true;
                foodsRef.current = foodsRef.current.filter((f) => !f.eaten);
                setFoods([...foodsRef.current]);
                st.labelTimer = 2.0;
                st.startleTimer = 0.2;
                spawnBurstAtPx((st.x / 100) * stageRect.width, (st.y / 100) * stageRect.height, 4);
                aquaAudio.playEatFood();
              }
            }
          }

          if (!chasedFood) {
            // Standard mode-specific underwater physics
            switch (creature.movementMode) {
              case 'swimmer': {
                const baseSpeed = 6.2 * spd;
                st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 3.5);
                st.x += st.vx * dt;
                st.y += Math.sin(st.phase * 0.9) * 1.8 * dt + st.vy * dt;
                st.vy *= 0.92;
                if (st.x < 7 && st.enterMode !== 'side') {
                  st.x = 7;
                  st.dir = 1;
                } else if (st.x > 93 && st.enterMode !== 'side') {
                  st.x = 93;
                  st.dir = -1;
                } else if (st.enterMode === 'side' && st.x > 10 && st.x < 90) {
                  st.enterMode = 'none';
                }
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
                tiltDeg = Math.sin(st.phase * 1.1) * 4 + st.vy * 0.6;
                squashX = 1 + Math.sin(st.phase * 2.5) * 0.04;
                squashY = 1 - Math.sin(st.phase * 2.5) * 0.03;
                break;
              }
              case 'jellyfish': {
                const cycle = (st.phase * 0.55) % (Math.PI * 2);
                const isContracting = cycle < Math.PI * 0.58;
                if (isContracting) {
                  const pulse = Math.sin((cycle / (Math.PI * 0.58)) * Math.PI);
                  st.vy = -(7.0 * spd * pulse * boost + 1.1);
                  squashX = 1 - pulse * 0.12;
                  squashY = 1 + pulse * 0.14;
                } else {
                  st.vy = 2.4 * spd;
                  squashX = 1 + Math.sin(cycle) * 0.07;
                  squashY = 1 - Math.sin(cycle) * 0.05;
                }
                if (st.enterMode === 'side') {
                  st.x += st.dir * 8 * dt;
                  if (st.x > 12 && st.x < 88) st.enterMode = 'none';
                } else {
                  st.x += Math.sin(st.phase * 0.4) * 1.5 * dt + st.dir * 1.2 * spd * boost * dt;
                  if (st.x < 10) {
                    st.x = 10;
                    st.dir = 1;
                  } else if (st.x > 90) {
                    st.x = 90;
                    st.dir = -1;
                  }
                }
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + st.vy * dt));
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
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + st.vy * dt + Math.sin(st.phase * 0.45) * 1.1 * dt));
                if (st.enterMode === 'side' && st.x > 12 && st.x < 88) st.enterMode = 'none';
                else if (st.enterMode !== 'side') {
                  if (st.x < 10) { st.x = 10; st.dir = 1; }
                  else if (st.x > 90) { st.x = 90; st.dir = -1; }
                }
                tiltDeg = st.vy * 2.2;
                squashY = 1 + Math.sin(st.phase * 1.2) * 0.06;
                break;
              }
              case 'serpent': {
                const baseSpeed = 5.4 * spd;
                st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 2.2);
                st.x += st.vx * dt;
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + Math.sin(st.phase * 0.72) * 6.5 * dt));
                if (st.enterMode === 'side' && st.x > 14 && st.x < 86) st.enterMode = 'none';
                else if (st.enterMode !== 'side') {
                  if (st.x < 11) { st.x = 11; st.dir = 1; }
                  else if (st.x > 89) { st.x = 89; st.dir = -1; }
                }
                tiltDeg = Math.cos(st.phase * 0.72) * 9;
                squashX = 1 + Math.sin(st.phase * 1.5) * 0.04;
                break;
              }
              case 'seahorse': {
                if (st.enterMode === 'side') {
                  st.x += st.dir * 7 * dt;
                  if (st.x > 12 && st.x < 88) st.enterMode = 'none';
                } else {
                  if (st.timer <= 0) {
                    st.dir = Math.random() > 0.5 ? 1 : -1;
                    st.timer = 4 + Math.random() * 5;
                  }
                  st.x += st.dir * 1.6 * spd * boost * dt;
                  if (st.x < 8) { st.x = 8; st.dir = 1; }
                  else if (st.x > 92) { st.x = 92; st.dir = -1; }
                }
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + Math.sin(st.phase * 0.95) * 2.8 * dt));
                tiltDeg = 8 + Math.sin(st.phase * 0.8) * 5;
                break;
              }
              case 'shrimp': {
                if (st.enterMode === 'side') {
                  st.x += st.dir * 8 * dt;
                  if (st.x > 12 && st.x < 88) st.enterMode = 'none';
                } else if (st.pauseTimer > 0) {
                  st.pauseTimer -= dt;
                  st.vx *= 0.86;
                  tiltDeg = Math.sin(st.phase * 1.5) * 3;
                } else if (st.dashTimer > 0) {
                  st.dashTimer -= dt;
                  st.vx = st.dir * 17.5 * spd * boost;
                  st.y -= 2.8 * dt;
                  tiltDeg = -9;
                } else {
                  st.vx = st.dir * 3.1 * spd * boost;
                  if (st.timer <= 0) {
                    const roll = Math.random();
                    if (roll < 0.45) {
                      st.dashTimer = 0.42;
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
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + Math.sin(st.phase * 1.2) * 1.4 * dt));
                if (st.enterMode !== 'side') {
                  if (st.x < 8) { st.x = 8; st.dir = 1; }
                  else if (st.x > 92) { st.x = 92; st.dir = -1; }
                }
                break;
              }
              case 'bottom_crawler': {
                if (st.enterMode === 'side') {
                  st.x += st.dir * 5.5 * dt;
                  if (st.x > 10 && st.x < 90) st.enterMode = 'none';
                } else if (st.pauseTimer > 0) {
                  st.pauseTimer -= dt;
                  tiltDeg = Math.sin(st.phase * 6) * 4;
                } else {
                  st.x += st.dir * 2.8 * spd * boost * dt;
                  tiltDeg = Math.sin(st.phase * 4.2) * 3;
                  if (st.timer <= 0) {
                    if (Math.random() < 0.42) st.pauseTimer = 1.2 + Math.random() * 1.8;
                    else if (Math.random() < 0.5) st.dir = st.dir === 1 ? -1 : 1;
                    st.timer = 3 + Math.random() * 3.5;
                  }
                }
                if (st.enterMode !== 'side') {
                  if (st.x < 7) { st.x = 7; st.dir = 1; }
                  else if (st.x > 93) { st.x = 93; st.dir = -1; }
                }
                st.y = 87.5 + Math.sin(st.phase * 3) * 0.4;
                break;
              }
              case 'starfish': {
                if (st.enterMode === 'side') {
                  st.x += st.dir * 3.2 * dt;
                  if (st.x > 10 && st.x < 90) st.enterMode = 'none';
                } else if (st.pauseTimer > 0) {
                  st.pauseTimer -= dt;
                  tiltDeg = Math.sin(st.phase * 1.2) * 3;
                } else {
                  st.x += st.dir * 1.15 * spd * boost * dt;
                  tiltDeg = Math.sin(st.phase * 1.8) * 6;
                  if (st.timer <= 0) {
                    if (Math.random() < 0.52) st.pauseTimer = 2.4 + Math.random() * 3.0;
                    else if (Math.random() < 0.4) st.dir = st.dir === 1 ? -1 : 1;
                    st.timer = 4.0 + Math.random() * 4.5;
                  }
                }
                if (st.enterMode !== 'side') {
                  if (st.x < 6) { st.x = 6; st.dir = 1; }
                  else if (st.x > 94) { st.x = 94; st.dir = -1; }
                }
                st.y = 88.0 + Math.sin(st.phase * 1.1) * 0.5;
                break;
              }
              case 'coral': {
                if (st.enterMode === 'side') {
                  st.x = 12 + Math.random() * 76;
                  st.enterMode = 'none';
                }
                tiltDeg = Math.sin(st.phase * 0.75) * 6.5;
                squashX = 1 + Math.sin(st.phase * 1.1) * 0.03;
                break;
              }
              case 'glass_cleaner': {
                const cleanSpeed = 3.0 * spd * boost;
                if (st.enterMode === 'side') {
                  st.x += st.dir * 5.0 * dt;
                  if (st.x > 10 && st.x < 90) st.enterMode = 'none';
                } else if (st.pauseTimer > 0) {
                  st.pauseTimer -= dt;
                } else if (st.timer <= 0 && Math.random() < 0.35) {
                  st.pauseTimer = 1.3 + Math.random() * 1.5;
                  st.timer = 3.2 + Math.random() * 3;
                } else if (st.cleanerEdge === 'bottom') {
                  st.y += (88 - st.y) * Math.min(1, dt * 4);
                  st.x += st.dir * cleanSpeed * dt;
                  if (st.x >= 95) { st.x = 95; st.cleanerEdge = 'right'; }
                  else if (st.x <= 5) { st.x = 5; st.cleanerEdge = 'left'; }
                } else if (st.cleanerEdge === 'right') {
                  st.x += (95 - st.x) * Math.min(1, dt * 4);
                  st.y -= cleanSpeed * dt;
                  tiltDeg = -78;
                  if (st.y <= bounds.minY) { st.cleanerEdge = 'bottom'; st.dir = -1; }
                } else {
                  st.x += (5 - st.x) * Math.min(1, dt * 4);
                  st.y -= cleanSpeed * dt;
                  tiltDeg = 78;
                  if (st.y <= bounds.minY) { st.cleanerEdge = 'bottom'; st.dir = 1; }
                }
                break;
              }
            }
          }

          // Trailing swim bubbles when moving briskly or startled
          st.trailTimer -= dt;
          if (st.trailTimer <= 0 && stageRect && st.startleTimer > 0 && creature.movementMode !== 'coral') {
            st.trailTimer = 0.25;
            spawnBurstAtPx((st.x / 100) * stageRect.width, (st.y / 100) * stageRect.height, 2);
          }
        }

        const spawnScale = st.spawnTimer > 0 ? 1 + Math.sin(st.spawnTimer * 5) * 0.2 : 1;
        const dragScale = st.isDragging ? 1.15 : 1;
        const finalScale = sizeMeta.scale * spawnScale * dragScale;
        const facingSign = creature.facingDirection === 'left' ? -1 : 1;
        const flipX = st.dir * facingSign;

        el.style.left = `${st.x}%`;
        el.style.top = `${st.y}%`;
        el.style.transform = `translate(-50%, -50%) scale(${finalScale})`;
        el.style.zIndex = st.isDragging ? '40' : String(Math.round(st.y));

        const imgWrap = el.firstElementChild as HTMLElement | null;
        if (imgWrap) {
          imgWrap.style.transform = `scaleX(${flipX * squashX}) scaleY(${squashY}) rotate(${tiltDeg * facingSign}deg)`;
        }

        const labelEl = labelRef.current.get(creature.id);
        if (labelEl) {
          const shouldShow = st.isDragging || st.labelTimer > 0 || (stageUiVisible && st.startleTimer > 0);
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
  }, [onTriggerSplash, spawnBurstAtPx]);

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      className="relative h-full w-full overflow-hidden touch-none select-none"
    >
      {/* Sinking Fish Food Pellets */}
      {foods.map((f) => (
        <div
          key={f.id}
          ref={(node) => {
            if (node) foodDomRef.current.set(f.id, node);
            else foodDomRef.current.delete(f.id);
          }}
          className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-200 bg-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
          style={{ left: `${f.x}%`, top: `${f.y}%` }}
        />
      ))}

      {/* Creatures Layer */}
      {showCreatures &&
        creatures
          .filter((c) => c.visible)
          .map((creature) => {
            const modeMeta = MOVEMENT_MODE_MAP[creature.movementMode];
            const sprites = getCreatureSpriteUrls(creature, theme);
            const isUpload = !creature.dexId;
            const imgSrc =
              isUpload && theme === 'dave_pixel' && pixelatedUploads[creature.id]
                ? pixelatedUploads[creature.id]
                : sprites.primary;

            return (
              <div
                key={`${creature.id}-${theme}-${creature.isShiny ? 's' : 'n'}`}
                ref={(node) => {
                  if (node) domRef.current.set(creature.id, node);
                  else domRef.current.delete(creature.id);
                }}
                onPointerDown={(e) => handleCreaturePointerDown(e, creature)}
                onPointerMove={(e) => handleCreaturePointerMove(e, creature)}
                onPointerUp={(e) => handleCreaturePointerUp(e, creature)}
                onPointerCancel={(e) => handleCreaturePointerUp(e, creature)}
                className="absolute left-1/2 top-1/2 cursor-grab will-change-transform active:cursor-grabbing"
                style={{ width: '116px', height: '100px', opacity: 0 }}
              >
                <div className="flex h-full w-full items-center justify-center transition-transform duration-100 ease-out">
                  <img
                    src={imgSrc}
                    alt={creature.name}
                    draggable={false}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackStep === '2') return;
                      if (!img.dataset.fallbackStep) {
                        img.dataset.fallbackStep = '1';
                        img.src = sprites.fallback1;
                      } else {
                        img.dataset.fallbackStep = '2';
                        img.src = sprites.fallback2;
                      }
                    }}
                    className={`max-h-full max-w-full object-contain ${
                      sprites.isPixel ? 'aqua-pixelated' : ''
                    } ${
                      creature.isShiny
                        ? 'drop-shadow-[0_0_12px_rgba(250,204,21,0.9)]'
                        : 'drop-shadow-[0_8px_12px_rgba(2,18,40,0.45)]'
                    }`}
                  />
                </div>

                {/* Name + Shiny Badge */}
                <div
                  ref={(node) => {
                    if (node) labelRef.current.set(creature.id, node);
                    else labelRef.current.delete(creature.id);
                  }}
                  className="pointer-events-none absolute -top-7 left-1/2 z-30 whitespace-nowrap rounded-full border border-white/45 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-lg backdrop-blur-md transition-all duration-200"
                  style={{ opacity: 0 }}
                >
                  <span
                    className="mr-1 inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: modeMeta.accentColor }}
                  />
                  {creature.isShiny && <span className="mr-0.5 text-amber-300">✨</span>}
                  {creature.name}
                </div>
              </div>
            );
          })}

      {/* Glass Knock & Water Ripples */}
      {ripples.map((r) => (
        <div
          key={r.id}
          className={
            r.kind === 'knock'
              ? 'aqua-knock-ring pointer-events-none absolute z-30 h-14 w-14 rounded-full border-2 border-cyan-200/90 shadow-[0_0_12px_rgba(103,232,249,0.7)]'
              : 'aqua-ripple pointer-events-none absolute z-30 h-16 w-16 rounded-full border-2 border-white/75'
          }
          style={{ left: r.x, top: r.y }}
        />
      ))}

      {/* Interactive Burst Bubbles */}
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

      {/* Arrival Splash Toast */}
      {toastName && (
        <div className="aqua-pop-in pointer-events-none fixed top-20 left-1/2 z-50 rounded-full border border-cyan-300/60 bg-slate-950/85 px-6 py-2.5 font-display text-sm font-black text-cyan-200 shadow-2xl backdrop-blur-md whitespace-nowrap">
          {toastName}
        </div>
      )}
    </div>
  );
};
