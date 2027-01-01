import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Sparkles, Trophy, Search } from 'lucide-react';
import {
  AquariumTheme,
  BerryMeta,
  Creature,
  MOVEMENT_MODE_MAP,
  POKEMON_BERRIES,
  SIZE_META,
  TimeOfDay,
  WATERLINE_RATIO,
  getGrowthProgress,
} from '../types/aquarium';
import { getCreatureSpriteUrls, getRealisticPokemonScale } from '../data/builtInCreatures';
import { pixelateDataUrl } from '../utils/pixelate';
import { aquaAudio } from '../utils/audio';

const WATERLINE_PCT = WATERLINE_RATIO * 100;
const BASE_BOX_W = 108;
const MIN_PIXEL_SIZE = 36;

interface PhysicsState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  depth: number;
  targetDepth: number;
  depthSwitchTimer: number;
  phase: number;
  timer: number;
  pauseTimer: number;
  dashTimer: number;
  startleTimer: number;
  angryTimer: number;
  labelTimer: number;
  cleanerEdge: 'bottom' | 'left' | 'right';
  targetY: number;
  spawnTimer: number;
  enterDelay: number;
  enterMode: 'none' | 'side' | 'dive' | 'exit';
  diving: boolean;
  wasAboveWater: boolean;
  isDragging: boolean;
  trailTimer: number;
  inActivePool: boolean;
  berriesEaten: number;
  fullUntil: number;
}

interface BerryItem {
  id: string;
  berry: BerryMeta;
  x: number;
  y: number;
  vy: number;
  phase: number;
  restTimer: number;
  eaten: boolean;
}

interface BurstParticle {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color?: string;
  kind: 'bubble' | 'firework';
}

interface RippleItem {
  id: string;
  x: number;
  y: number;
  kind: 'ripple' | 'knock';
}

interface GlassCrackItem {
  id: string;
  x: number;
  y: number;
  level: 1 | 2 | 3;
  rotation: number;
  healing: boolean;
}

export interface AquariumStageActions {
  dropRandomBerries: () => void;
  knockRandomGlass: () => void;
  closeCard: () => void;
}

interface AquariumStageProps {
  creatures: Creature[];
  theme: AquariumTheme;
  timeOfDay: TimeOfDay;
  showCreatures: boolean;
  maxVisibleCreatures: number;
  uiVisible: boolean;
  newlyAddedId: string | null;
  findGameActive: boolean;
  transitionTrigger: number;
  isTransitioning: boolean;
  powerSaveMode?: boolean;
  onToggleFindGame: () => void;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  waterLevelPctRef: React.MutableRefObject<number>;
  onClearNewId: () => void;
  onUserInteract: () => void;
  onTriggerSplash: (xPx: number, intensity?: number) => void;
  onTriggerGlassShake: () => void;
  onSpawnBubble: (xPct: number, yPct: number, count?: number, sizeScale?: number) => void;
  actionsRef?: React.MutableRefObject<AquariumStageActions | null>;
  midgroundRef?: React.RefObject<HTMLDivElement | null>;
}

function getZoneBounds(mode: Creature['movementMode']): { minY: number; maxY: number } {
  switch (mode) {
    case 'jellyfish':
      return { minY: WATERLINE_PCT + 8, maxY: 50 };
    case 'serpent':
      return { minY: WATERLINE_PCT + 10, maxY: 58 };
    case 'swimmer':
      return { minY: WATERLINE_PCT + 10, maxY: 70 };
    case 'seahorse':
      return { minY: WATERLINE_PCT + 16, maxY: 74 };
    case 'ray':
      return { minY: WATERLINE_PCT + 22, maxY: 78 };
    case 'shrimp':
      return { minY: 54, maxY: 82 };
    case 'bottom_crawler':
      return { minY: 83, maxY: 89 };
    case 'starfish':
      return { minY: 85, maxY: 91 };
    case 'coral':
      return { minY: 82, maxY: 88 };
    case 'glass_cleaner':
      return { minY: 87, maxY: 91 };
  }
}

function initPhysics(
  creature: Creature,
  isNewArrival: boolean,
  staggerIndex: number,
  isActive: boolean
): PhysicsState {
  const bounds = getZoneBounds(creature.movementMode);
  const depth = isNewArrival ? 0.8 + Math.random() * 0.18 : Math.random();
  // Only newly uploaded drawings splash-dive from the sky; normal creatures always stay underwater!
  const enterMode: PhysicsState['enterMode'] = !isActive
    ? 'exit'
    : isNewArrival
    ? 'dive'
    : 'side';

  let dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const targetStartY = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);

  let x = dir === 1 ? -12 : 112;
  let y = targetStartY;
  let vx = dir * (9 + Math.random() * 4);
  let vy = 0;
  let enterDelay = 0;
  let diving = false;

  if (enterMode === 'dive') {
    x = isNewArrival ? 42 + Math.random() * 16 : 16 + Math.random() * 68;
    y = -14;
    vx = (Math.random() - 0.5) * 3;
    vy = 18;
    enterDelay = isNewArrival ? 0 : 0.25 + staggerIndex * 0.35 + Math.random() * 0.8;
    diving = true;
  } else if (enterMode === 'side') {
    // Scatter quickly within 2 seconds so the tank never feels empty after load/refill
    enterDelay = Math.min(1.65, 0.08 + staggerIndex * 0.14 + Math.random() * 0.25);
    x = dir === 1 ? -10 - Math.random() * 6 : 110 + Math.random() * 6;
    vx = dir * (9 + Math.random() * 4.5);
  } else {
    // Inactive reserve Pokémon: park safely off-screen and invisible until rotated in!
    x = -120;
    dir = -1;
    enterDelay = 0;
  }

  return {
    id: creature.id,
    x,
    y,
    vx,
    vy,
    dir,
    depth,
    targetDepth: depth,
    depthSwitchTimer: 8 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    timer: 2 + Math.random() * 3.5,
    pauseTimer: 0,
    dashTimer: 0,
    startleTimer: 0,
    angryTimer: 0,
    labelTimer: isNewArrival ? 5.2 : 0,
    cleanerEdge: 'bottom',
    targetY: targetStartY,
    spawnTimer: isNewArrival ? 1.6 : 0,
    enterDelay,
    enterMode,
    diving,
    wasAboveWater: y < WATERLINE_PCT,
    isDragging: false,
    trailTimer: 0.2 + Math.random() * 0.8,
    inActivePool: isActive,
    berriesEaten: 0,
    fullUntil: 0,
  };
}

const FIREWORK_COLORS = ['#fde047', '#38bdf8', '#fb7185', '#4ade80', '#c084fc', '#fb923c'];

const GLOW_COLORS: Record<number, string> = {
  120: 'rgba(248,113,113,0.72)', // 海星星
  121: 'rgba(244,114,182,0.75)', // 寶石海星
  170: 'rgba(250,204,21,0.78)', // 燈籠魚
  171: 'rgba(253,224,71,0.82)', // 電燈怪
  456: 'rgba(125,211,252,0.78)', // 螢光魚
  457: 'rgba(96,165,250,0.82)', // 霓虹魚
  489: 'rgba(125,211,252,0.76)', // 霏歐納
  592: 'rgba(249,168,212,0.68)', // 輕飄飄
  593: 'rgba(167,139,250,0.72)', // 胖嘟嘟
  602: 'rgba(224,242,254,0.75)', // 麻麻小魚
  603: 'rgba(250,204,21,0.72)', // 麻麻鰻
  604: 'rgba(250,204,21,0.76)', // 麻麻鰻魚王
  686: 'rgba(251,191,36,0.72)', // 好啦魷
  687: 'rgba(244,114,182,0.72)', // 烏賊王
};

// Iconic Pokémon buddy pairs that gently seek each other out and swim together!
const BUDDY_PARTNER_MAP: Record<number, number> = {
  223: 226, // 鐵炮魚 follows 巨翅飛魚
  978: 977, // 米立龍 follows 吃吼霸
};

function getThemeTintFilter(theme: AquariumTheme): string {
  switch (theme) {
    case 'volcano':
      return 'sepia(0.14) hue-rotate(-14deg)';
    case 'abyss':
      return 'hue-rotate(8deg) saturate(0.92)';
    case 'aurora':
      return 'hue-rotate(12deg) brightness(1.04)';
    case 'sakura':
      return 'sepia(0.08) hue-rotate(-8deg)';
    case 'ruins':
      return 'sepia(0.08) saturate(0.95) brightness(0.98)';
    case 'mangrove':
      return 'sepia(0.12) hue-rotate(6deg) brightness(1.02)';
    default:
      return '';
  }
}

export const AquariumStage: React.FC<AquariumStageProps> = ({
  creatures,
  theme,
  timeOfDay,
  showCreatures,
  maxVisibleCreatures,
  uiVisible,
  newlyAddedId,
  findGameActive,
  transitionTrigger,
  isTransitioning,
  powerSaveMode = false,
  onToggleFindGame,
  parallaxRef,
  waterLevelPctRef,
  onClearNewId,
  onUserInteract,
  onTriggerSplash,
  onTriggerGlassShake,
  onSpawnBubble,
  actionsRef,
  midgroundRef,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const cameraWrapRef = useRef<HTMLDivElement>(null);
  const physicsRef = useRef<Map<string, PhysicsState>>(new Map());
  const domRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const labelRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const angryRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const berryDomRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const berriesRef = useRef<BerryItem[]>([]);
  const creaturesRef = useRef<Creature[]>(creatures);
  const uiVisibleRef = useRef<boolean>(uiVisible);
  const timeRef = useRef<TimeOfDay>(timeOfDay);
  const themeRef = useRef<AquariumTheme>(theme);
  const powerSaveRef = useRef<boolean>(powerSaveMode);
  const activeIdsRef = useRef<Set<string>>(new Set());

  const draggingIdRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragScaleRef = useRef<number>(1);

  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [cracks, setCracks] = useState<GlassCrackItem[]>([]);
  const cracksRef = useRef<GlassCrackItem[]>([]);
  const knockHistoryRef = useRef<Array<{ x: number; y: number; time: number }>>([]);
  const crackTimersRef = useRef<Map<string, { fade: number; remove: number }>>(new Map());
  cracksRef.current = cracks;
  const [berries, setBerries] = useState<BerryItem[]>([]);
  const [toastName, setToastName] = useState<string | null>(null);
  const [pixelatedUploads, setPixelatedUploads] = useState<Record<string, string>>({});
  const [selectedCreature, setSelectedCreature] = useState<Creature | null>(null);

  // Auto-dismiss creature info card after 5 seconds if user doesn't press X
  useEffect(() => {
    if (!selectedCreature) return;
    const timer = window.setTimeout(() => {
      setSelectedCreature(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [selectedCreature?.id]);

  const [findTargetId, setFindTargetId] = useState<string | null>(null);
  const [findStreak, setFindStreak] = useState(0);
  const [findFeedback, setFindFeedback] = useState<string | null>(null);

  creaturesRef.current = creatures;
  uiVisibleRef.current = uiVisible;
  timeRef.current = timeOfDay;
  themeRef.current = theme;
  powerSaveRef.current = powerSaveMode;

  const markInteracted = useCallback(() => {
    onUserInteract();
  }, [onUserInteract]);

  useEffect(() => {
    let cancelled = false;
    const uploads = creatures.filter((c) => !c.dexId && !pixelatedUploads[c.id]);
    for (const c of uploads) {
      pixelateDataUrl(c.imageUrl, 128).then((pixUrl) => {
        if (!cancelled) {
          setPixelatedUploads((prev) => ({ ...prev, [c.id]: pixUrl }));
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [creatures, pixelatedUploads]);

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
        kind: 'bubble',
      };
    });
    setBursts((prev) => [...prev.slice(-48), ...newParticles]);
    window.setTimeout(() => {
      const ids = new Set(newParticles.map((p) => p.id));
      setBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 980);
  }, []);

  const spawnFireworksAtPx = useCallback((px: number, py: number) => {
    const particles: BurstParticle[] = Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 55 + Math.random() * 95;
      return {
        id: `fw-${Date.now()}-${i}-${Math.random()}`,
        x: px,
        y: py,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        size: 8 + Math.random() * 10,
        color: FIREWORK_COLORS[i % FIREWORK_COLORS.length],
        kind: 'firework',
      };
    });
    setBursts((prev) => [...prev.slice(-60), ...particles]);
    window.setTimeout(() => {
      const ids = new Set(particles.map((p) => p.id));
      setBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1200);
  }, []);

  const spawnTripleKnockRipples = useCallback((px: number, py: number) => {
    [0, 120, 240].forEach((delay, idx) => {
      window.setTimeout(() => {
        const item: RippleItem = {
          id: `knock-${Date.now()}-${idx}-${Math.random()}`,
          x: px,
          y: py,
          kind: 'knock',
        };
        setRipples((prev) => [...prev.slice(-12), item]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((r) => r.id !== item.id));
        }, 720);
      }, delay);
    });
  }, []);

  useEffect(() => {
    const visibleCandidates = creatures.filter((c) => c.visible);
    const map = physicsRef.current;
    const validIds = new Set(creatures.map((c) => c.id));
    for (const key of map.keys()) {
      if (!validIds.has(key)) map.delete(key);
    }

    const newActiveSet = new Set<string>();
    const uploads = visibleCandidates.filter((c) => !c.isSample);
    for (const u of uploads) {
      if (newActiveSet.size < maxVisibleCreatures) newActiveSet.add(u.id);
    }
    for (const c of visibleCandidates) {
      if (activeIdsRef.current.has(c.id) && newActiveSet.size < maxVisibleCreatures) {
        newActiveSet.add(c.id);
      }
    }
    const remaining = visibleCandidates.filter((c) => !newActiveSet.has(c.id));
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
    for (const c of remaining) {
      if (newActiveSet.size >= maxVisibleCreatures) break;
      newActiveSet.add(c.id);
    }
    activeIdsRef.current = newActiveSet;

    let stagger = 0;
    for (const c of creatures) {
      const isActive = newActiveSet.has(c.id);
      const isNew = c.id === newlyAddedId;
      const existing = map.get(c.id);
      if (!existing) {
        map.set(c.id, initPhysics(c, isNew, isActive ? stagger++ : 0, isActive));
      } else if (isActive && !existing.inActivePool) {
        existing.inActivePool = true;
        existing.enterMode = 'side';
        existing.enterDelay = Math.min(1.5, 0.08 + stagger++ * 0.16 + Math.random() * 0.2);
        existing.diving = false;
        existing.wasAboveWater = false;
        existing.dir = Math.random() > 0.5 ? 1 : -1;
        existing.x = existing.dir === 1 ? -14 - Math.random() * 8 : 114 + Math.random() * 8;
        existing.vx = existing.dir * (4.5 + Math.random() * 4.5);
      } else if (!isActive && existing.inActivePool) {
        existing.inActivePool = false;
        existing.enterMode = 'exit';
      }
    }

    if (newlyAddedId) {
      const target = creatures.find((c) => c.id === newlyAddedId);
      if (target) {
        aquaAudio.playSplashWelcome();
        setToastName(`💦 歡迎「${target.name}」噗通跳進水族箱！`);
        window.setTimeout(() => setToastName(null), 4200);
      }
      onClearNewId();
    }
  }, [creatures, maxVisibleCreatures, newlyAddedId, onClearNewId]);

  useEffect(() => {
    if (transitionTrigger === 0) return;
    const activeEntries = creaturesRef.current
      .map((c) => ({ c, st: physicsRef.current.get(c.id) }))
      .filter((x): x is { c: Creature; st: PhysicsState } => Boolean(x.st && x.st.inActivePool));

    // Shuffle order so creatures trickle back organically instead of marching in a platoon!
    for (let i = activeEntries.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [activeEntries[i], activeEntries[j]] = [activeEntries[j], activeEntries[i]];
    }

    let cumDelay = 0.15;
    activeEntries.forEach(({ c, st }) => {
      const bounds = getZoneBounds(c.movementMode);
      cumDelay += 0.18 + Math.random() * 0.55;
      st.enterDelay = Math.min(1.75, cumDelay * 0.32);
      st.enterMode = 'side';
      st.diving = false;
      st.wasAboveWater = false;
      st.dir = Math.random() > 0.5 ? 1 : -1;
      st.x = st.dir === 1 ? -14 - Math.random() * 8 : 114 + Math.random() * 8;
      st.y = Math.max(WATERLINE_PCT + 14, bounds.minY + Math.random() * (bounds.maxY - bounds.minY));
      st.vx = st.dir * (4.5 + Math.random() * 5.0);
      st.vy = 0;
    });
  }, [transitionTrigger]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const visibleList = creaturesRef.current.filter((c) => c.visible);
      if (visibleList.length <= maxVisibleCreatures || findGameActive) return;

      const active = visibleList.filter((c) => activeIdsRef.current.has(c.id));
      const reserve = visibleList.filter((c) => !activeIdsRef.current.has(c.id));
      if (active.length === 0 || reserve.length === 0) return;

      const outCandidate = active[Math.floor(Math.random() * active.length)];
      const inCandidate = reserve[Math.floor(Math.random() * reserve.length)];
      if (!outCandidate || !inCandidate || outCandidate.id === selectedCreature?.id) return;

      activeIdsRef.current.delete(outCandidate.id);
      activeIdsRef.current.add(inCandidate.id);

      const stOut = physicsRef.current.get(outCandidate.id);
      if (stOut) {
        stOut.inActivePool = false;
        stOut.enterMode = 'exit';
        stOut.dir = stOut.x < 50 ? -1 : 1;
      }
      const stIn = physicsRef.current.get(inCandidate.id);
      if (stIn) {
        stIn.inActivePool = true;
        stIn.enterDelay = 0.2;
        stIn.enterMode = 'side';
        stIn.diving = false;
        stIn.wasAboveWater = false;
        stIn.dir = Math.random() > 0.5 ? 1 : -1;
        stIn.x = stIn.dir === 1 ? -12 : 112;
      }
    }, 18_000);
    return () => window.clearInterval(timer);
  }, [maxVisibleCreatures, findGameActive, selectedCreature?.id]);

  const pickNextFindTarget = useCallback(() => {
    const active = creaturesRef.current.filter((c) => c.visible && activeIdsRef.current.has(c.id));
    if (active.length === 0) {
      setFindTargetId(null);
      return;
    }
    setFindTargetId(active[Math.floor(Math.random() * active.length)].id);
  }, []);

  useEffect(() => {
    if (findGameActive) {
      setFindStreak(0);
      pickNextFindTarget();
    } else {
      setFindTargetId(null);
      setFindFeedback(null);
    }
  }, [findGameActive, pickNextFindTarget]);

  const findTarget = findTargetId ? creatures.find((c) => c.id === findTargetId) ?? null : null;

  const dropBerriesAt = useCallback((clientX: number, clientY: number) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * 100;
    const relY = Math.min(WATERLINE_PCT - 2, Math.max(4, ((clientY - rect.top) / rect.height) * 100));

    const count = 3;
    const items: BerryItem[] = Array.from({ length: count }, (_, i) => {
      const berry = POKEMON_BERRIES[Math.floor(Math.random() * POKEMON_BERRIES.length)];
      return {
        id: `berry-${Date.now()}-${i}-${Math.random()}`,
        berry,
        x: Math.max(6, Math.min(94, relX + (i - 1) * 2.6)),
        y: relY - i * 1.4,
        vy: 6.5 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        restTimer: 5.0,
        eaten: false,
      };
    });

    berriesRef.current = [...berriesRef.current.slice(-15), ...items];
    setBerries([...berriesRef.current]);
    aquaAudio.playFoodDrop();
  }, []);

  const scheduleCrackHeal = useCallback((crackId: string, holdMs = 6500) => {
    const prevTimers = crackTimersRef.current.get(crackId);
    if (prevTimers) {
      window.clearTimeout(prevTimers.fade);
      window.clearTimeout(prevTimers.remove);
    }
    const fade = window.setTimeout(() => {
      setCracks((prev) => prev.map((c) => (c.id === crackId ? { ...c, healing: true } : c)));
    }, holdMs);
    const remove = window.setTimeout(() => {
      setCracks((prev) => prev.filter((c) => c.id !== crackId));
      crackTimersRef.current.delete(crackId);
    }, holdMs + 1600);
    crackTimersRef.current.set(crackId, { fade, remove });
  }, []);

  const knockGlassAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const relX = (px / rect.width) * 100;
      const relY = (py / rect.height) * 100;

      spawnTripleKnockRipples(px, py);
      spawnBurstAtPx(px, py, 7);
      aquaAudio.playGlassKnock();
      onTriggerGlassShake();

      // Track rapid knocks at the same spot (3 taps → Stage 1 crack, 6 → Stage 2, 8+ → Stage 3!)
      const nowMs = Date.now();
      knockHistoryRef.current = [
        ...knockHistoryRef.current.filter((k) => nowMs - k.time < 3500),
        { x: px, y: py, time: nowMs },
      ];
      const nearbyCount = knockHistoryRef.current.filter(
        (k) => Math.hypot(k.x - px, k.y - py) < 95
      ).length;

      // Compute crack trigger SYNCHRONOUSLY via cracksRef so nearby fish IMMEDIATELY get angry!
      let crackTriggeredLevel: 0 | 1 | 2 | 3 = 0;
      const existing = cracksRef.current.find((c) => Math.hypot(c.x - px, c.y - py) < 95);
      if (existing) {
        const nextLevel: 1 | 2 | 3 =
          nearbyCount >= 8 ? 3 : nearbyCount >= 6 ? 2 : (Math.min(3, existing.level + (nearbyCount >= 3 ? 1 : 0)) as 1 | 2 | 3);
        if (nextLevel > existing.level) {
          crackTriggeredLevel = nextLevel;
        }
        scheduleCrackHeal(existing.id, nextLevel === 3 ? 8500 : 6500);
        const nextList = cracksRef.current.map((c) =>
          c.id === existing.id ? { ...c, level: nextLevel, healing: false } : c
        );
        cracksRef.current = nextList;
        setCracks(nextList);
      } else if (nearbyCount >= 3) {
        const newId = `crack-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
        crackTriggeredLevel = 1;
        scheduleCrackHeal(newId, 6500);
        const nextList: GlassCrackItem[] = [
          ...cracksRef.current.slice(-4),
          { id: newId, x: px, y: py, level: 1, rotation: Math.random() * 360, healing: false },
        ];
        cracksRef.current = nextList;
        setCracks(nextList);
      }

      if (crackTriggeredLevel >= 1) {
        aquaAudio.playGlassCrack(crackTriggeredLevel as 1 | 2 | 3);
      }
      if (crackTriggeredLevel >= 2) {
        spawnBurstAtPx(px, py, 10 + crackTriggeredLevel * 3);
      }

      const startleRadius = crackTriggeredLevel >= 2 ? 52 : 38;
      for (const c of creaturesRef.current) {
        if (!c.visible || c.movementMode === 'coral' || c.movementMode === 'glass_cleaner') continue;
        const st = physicsRef.current.get(c.id);
        if (!st || !st.inActivePool || st.enterDelay > 0 || st.diving) continue;
        const dist = Math.hypot(st.x - relX, st.y - relY);
        if (dist < startleRadius) {
          st.startleTimer = crackTriggeredLevel >= 2 ? 2.1 : 1.45;
          if (crackTriggeredLevel >= 1) {
            st.angryTimer = crackTriggeredLevel === 3 ? 4.5 : crackTriggeredLevel === 2 ? 3.6 : 2.8;
          }
          st.pauseTimer = 0;
          st.labelTimer = 3.2;
          const escDir: 1 | -1 = st.x >= relX ? 1 : -1;
          st.dir = escDir;
          st.vx = escDir * (crackTriggeredLevel >= 2 ? 21 : 16);
          if (c.movementMode !== 'bottom_crawler' && c.movementMode !== 'starfish') {
            st.vy = st.y < relY ? -9 : 7;
          }
        }
      }
    },
    [onTriggerGlassShake, scheduleCrackHeal, spawnBurstAtPx, spawnTripleKnockRipples]
  );

  // Register imperative actions for desktop keyboard shortcuts (Space / K / Esc)
  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      dropRandomBerries: () => {
        if (!stageRef.current) return;
        const rect = stageRef.current.getBoundingClientRect();
        const rx = rect.left + rect.width * (0.2 + Math.random() * 0.6);
        const ry = rect.top + rect.height * (0.08 + Math.random() * 0.1);
        dropBerriesAt(rx, ry);
      },
      knockRandomGlass: () => {
        if (!stageRef.current) return;
        const rect = stageRef.current.getBoundingClientRect();
        const rx = rect.left + rect.width * (0.25 + Math.random() * 0.5);
        const ry = rect.top + rect.height * (0.4 + Math.random() * 0.35);
        knockGlassAt(rx, ry);
      },
      closeCard: () => setSelectedCreature(null),
    };
    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef, dropBerriesAt, knockGlassAt]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    markInteracted();
    setSelectedCreature(null);
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const relY = ((e.clientY - rect.top) / rect.height) * 100;
    // Give generous +4% band below waterline so mobile portrait users can easily tap sky/wave to drop berries
    if (relY < waterLevelPctRef.current + 4) {
      dropBerriesAt(e.clientX, e.clientY);
    } else {
      knockGlassAt(e.clientX, e.clientY);
    }
  };

  const handleCreaturePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    creature: Creature
  ) => {
    e.stopPropagation();
    markInteracted();
    const st = physicsRef.current.get(creature.id);
    if (!st || !st.inActivePool || st.enterDelay > 0 || waterLevelPctRef.current > 42) return;

    draggingIdRef.current = creature.id;
    dragMovedRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    st.isDragging = true;
    st.labelTimer = 3.6;
    st.pauseTimer = 0;
    st.diving = false;

    const sizeMeta = SIZE_META[creature.size];
    const depthScale = 0.55 + st.depth * 0.65;
    const growth = getGrowthProgress(creature);
    dragScaleRef.current = sizeMeta.scale * depthScale * growth.multiplier * 1.15;

    if (creature.dexId) {
      aquaAudio.playPokemonCry(creature.dexId);
    } else {
      aquaAudio.playCustomSound(creature.soundId);
    }
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handleCreaturePointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    creature: Creature
  ) => {
    if (draggingIdRef.current !== creature.id || !stageRef.current) return;
    const dist = Math.hypot(e.clientX - dragStartRef.current.x, e.clientY - dragStartRef.current.y);
    if (dist > 14) dragMovedRef.current = true;

    const rect = stageRef.current.getBoundingClientRect();
    const st = physicsRef.current.get(creature.id);
    if (!st) return;

    const nx = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const ny = Math.max(4, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    st.x = nx;
    st.y = ny;
    st.wasAboveWater = ny < waterLevelPctRef.current;

    const el = domRef.current.get(creature.id);
    if (el) {
      el.style.left = `${nx}%`;
      el.style.top = `${ny}%`;
      el.style.transform = `translate(-50%, -50%) scale(${dragScaleRef.current.toFixed(3)})`;
      el.style.zIndex = '28';
    }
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
      if (findGameActive && findTargetId && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        if (creature.id === findTargetId) {
          spawnFireworksAtPx(e.clientX - rect.left, e.clientY - rect.top);
          aquaAudio.playFindSuccess();
          setFindStreak((s) => s + 1);
          setFindFeedback(`🎉 答對了！就是 ${creature.name}！`);
          window.setTimeout(() => {
            setFindFeedback(null);
            pickNextFindTarget();
          }, 1400);
          return;
        } else {
          setFindFeedback(`這隻是 ${creature.name}，再找找看！`);
          window.setTimeout(() => setFindFeedback(null), 1200);
        }
      }
      setSelectedCreature(creature);
      st.startleTimer = 0.7;
      st.labelTimer = 3.8;
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        spawnBurstAtPx(e.clientX - rect.left, e.clientY - rect.top, 8);
      }
    } else if (st.y < waterLevelPctRef.current) {
      st.diving = true;
      st.wasAboveWater = true;
      st.vy = 10;
      st.vx = 0;
    } else {
      st.vx = st.dir * 6;
      st.vy = 0;
    }
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    // Cache stage rect via ResizeObserver so rAF NEVER forces synchronous layout reflow!
    let cachedRect: DOMRectReadOnly | null = stageRef.current?.getBoundingClientRect() ?? null;
    const ro = new ResizeObserver((entries) => {
      if (entries[0]) cachedRect = entries[0].contentRect;
    });
    if (stageRef.current) ro.observe(stageRef.current);

    const step = (now: number) => {
      // Pause physics & DOM updates while tab/app is hidden in background!
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(step);
        return;
      }
      // Always lock to 30fps globally to keep phones cool & battery-friendly!
      if (now - lastTime < 32) {
        rafId = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const list = creaturesRef.current;
      const stageUiVisible = uiVisibleRef.current;
      const stageRect = cachedRect;
      const maxShift = stageRect ? Math.min(30, stageRect.width * 0.022) : 20;
      const curPx = parallaxRef.current.x;
      const curPy = parallaxRef.current.y;
      const liveWaterPct = waterLevelPctRef.current;
      const isNight = timeRef.current === 'night';
      const wallNow = Date.now();

      // Keep stage locked 1:1 to live waterline (removed disorienting Ken Burns pan/zoom that pulled creatures into sky)
      if (cameraWrapRef.current) {
        cameraWrapRef.current.style.transform = 'none';
      }

      let berriesChanged = false;
      for (const b of berriesRef.current) {
        if (b.eaten) continue;
        b.phase += dt * 3;
        if (b.y < liveWaterPct) {
          b.vy += 45 * dt;
          b.y += b.vy * dt;
          if (b.y >= liveWaterPct && stageRect) {
            onTriggerSplash((b.x / 100) * stageRect.width, 0.4);
            b.vy = 5.5;
          }
        } else if (b.y < 89) {
          b.y += 3.4 * dt;
          b.x += Math.sin(b.phase) * 1.1 * dt;
        } else {
          b.y = 89;
          b.restTimer -= dt;
          if (b.restTimer <= 0) {
            b.eaten = true;
            berriesChanged = true;
          }
        }
        const bEl = berryDomRef.current.get(b.id);
        if (bEl) {
          bEl.style.left = `${b.x}%`;
          bEl.style.top = `${b.y}%`;
          bEl.style.opacity = b.y >= 89 && b.restTimer < 1 ? String(Math.max(0, b.restTimer)) : '1';
          bEl.style.transform = `translate(-50%, -50%) rotate(${b.y >= 89 ? 0 : Math.sin(b.phase) * 18}deg)`;
        }
      }
      if (berriesChanged) {
        berriesRef.current = berriesRef.current.filter((b) => !b.eaten);
        setBerries([...berriesRef.current]);
      }

      const activeBerries = berriesRef.current.filter((b) => !b.eaten && b.y >= liveWaterPct - 2);

      for (const creature of list) {
        if (!creature.visible) continue;
        const st = physicsRef.current.get(creature.id);
        const el = domRef.current.get(creature.id);
        if (!st || !el) continue;

        if (!st.inActivePool && (st.x < -12 || st.x > 112)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        if (st.enterDelay > 0) {
          st.enterDelay -= dt;
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        // Never draw or allow clicking creatures hanging in dry air while the tank is drained!
        if (!st.isDragging && liveWaterPct > 42) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        // Smoothly switch non-rooted creatures between Mid-layer (65-85%, op 0.85, sat 0.85) & Near-layer (100%, op 1, sat 1)
        if (
          !st.isDragging &&
          creature.movementMode !== 'coral' &&
          creature.movementMode !== 'glass_cleaner'
        ) {
          st.depthSwitchTimer -= dt;
          if (st.depthSwitchTimer <= 0) {
            st.depthSwitchTimer = 10 + Math.random() * 14;
            st.targetDepth =
              st.targetDepth < 0.45
                ? 0.65 + Math.random() * 0.35 // swim toward near layer
                : 0.14 + Math.random() * 0.24; // swim back to mid layer
          }
          st.depth += (st.targetDepth - st.depth) * Math.min(1, dt * 0.42);
        }

        const depth = st.depth;
        // Mid-layer (depth=0..0.45): scale 0.65–0.85, opacity 0.85, speed 0.82
        // Near-layer (depth=0.45..1.0): scale 0.85–1.0, opacity 0.85–1.0, speed 0.82–1.0
        const nearBlend = Math.max(0, Math.min(1, (depth - 0.12) / 0.78));
        const depthScale = 0.65 + nearBlend * 0.35;
        const depthOpacity = 0.85 + nearBlend * 0.15;
        const depthSpeed = 0.82 + nearBlend * 0.18;

        const growth = getGrowthProgress(creature);
        const sizeMeta = SIZE_META[creature.size];
        const spd = sizeMeta.speedMultiplier * depthSpeed;

        st.phase += dt * (2.3 * spd);
        st.timer -= dt;
        if (st.startleTimer > 0) st.startleTimer = Math.max(0, st.startleTimer - dt);
        if (st.angryTimer > 0) st.angryTimer = Math.max(0, st.angryTimer - dt);
        if (st.labelTimer > 0) st.labelTimer = Math.max(0, st.labelTimer - dt);
        if (st.spawnTimer > 0) st.spawnTimer = Math.max(0, st.spawnTimer - dt);

        if (st.fullUntil > 0 && wallNow > st.fullUntil) {
          st.berriesEaten = 0;
          st.fullUntil = 0;
        }

        const bounds = getZoneBounds(creature.movementMode);
        const boost = st.startleTimer > 0 ? 1 + st.startleTimer * 1.1 : 1;

        let tiltDeg = 0;
        let squashX = 1;
        let squashY = 1;

        if (st.isDragging) {
          tiltDeg = Math.sin(st.phase * 5) * 10;
        } else if (st.enterMode === 'exit') {
          st.x += st.dir * 12 * dt;
          if (st.x < -12 || st.x > 112) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
        } else if (st.diving) {
          st.vy += 68 * dt;
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          tiltDeg = st.vy * 0.9;

          const isNowUnder = st.y >= liveWaterPct;
          if (st.wasAboveWater && isNowUnder && stageRect) {
            onTriggerSplash((st.x / 100) * stageRect.width, Math.min(1.6, 0.8 + sizeMeta.scale * 0.5));
            aquaAudio.playSplash(0.75 + sizeMeta.scale * 0.35);
            spawnBurstAtPx((st.x / 100) * stageRect.width, stageRect.height * (liveWaterPct / 100), 8);
            st.wasAboveWater = false;
            st.vy *= 0.42;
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
          let chasedBerry = false;
          const canEat = st.berriesEaten < 2 && wallNow >= st.fullUntil;
          if (
            canEat &&
            activeBerries.length > 0 &&
            st.startleTimer <= 0 &&
            creature.movementMode !== 'coral' &&
            creature.movementMode !== 'glass_cleaner'
          ) {
            let nearest: BerryItem | null = null;
            let bestDist = 40;
            for (const b of activeBerries) {
              const d = Math.hypot(b.x - st.x, b.y - st.y);
              if (d < bestDist) {
                bestDist = d;
                nearest = b;
              }
            }
            if (nearest) {
              chasedBerry = true;
              const dx = nearest.x - st.x;
              const dy = nearest.y - st.y;
              const len = Math.max(0.01, Math.hypot(dx, dy));
              const chaseSpeed =
                creature.movementMode === 'starfish'
                  ? 3.8
                  : creature.movementMode === 'bottom_crawler'
                  ? 6.2
                  : 13.5 * spd;
              st.dir = dx >= 0 ? 1 : -1;
              st.vx = (dx / len) * chaseSpeed;
              st.x += st.vx * dt;
              if (creature.movementMode !== 'bottom_crawler' && creature.movementMode !== 'starfish') {
                st.y += (dy / len) * chaseSpeed * 0.85 * dt;
                st.y = Math.max(liveWaterPct + 3, Math.min(90, st.y));
              }
              tiltDeg = Math.max(-18, Math.min(18, (dy / len) * 20));
              const isBottomDweller =
                creature.movementMode === 'bottom_crawler' ||
                creature.movementMode === 'starfish';
              const eatRadius = isBottomDweller ? 12.0 : 6.0;
              if (bestDist < eatRadius && stageRect) {
                nearest.eaten = true;
                berriesRef.current = berriesRef.current.filter((b) => !b.eaten);
                setBerries([...berriesRef.current]);
                st.berriesEaten += 1;
                const px = (st.x / 100) * stageRect.width;
                const py = (st.y / 100) * stageRect.height;
                if (st.berriesEaten >= 2) {
                  st.fullUntil = wallNow + 22_000;
                  // Spawn floating ❤️ heart and gently swim away satisfied!
                  const heart = document.createElement('div');
                  heart.textContent = '❤️';
                  heart.style.position = 'absolute';
                  heart.style.left = `${px}px`;
                  heart.style.top = `${py - 28}px`;
                  heart.style.fontSize = '20px';
                  heart.style.pointerEvents = 'none';
                  heart.style.zIndex = '40';
                  heart.style.transform = 'translate(-50%, -50%) scale(0.9)';
                  heart.style.transition = 'transform 1.1s ease-out, opacity 1.1s ease-out';
                  stageRef.current?.appendChild(heart);
                  requestAnimationFrame(() => {
                    heart.style.transform = 'translate(-50%, -140%) scale(1.25)';
                    heart.style.opacity = '0';
                  });
                  window.setTimeout(() => heart.remove(), 1150);
                  st.dir = (st.x < 50 ? 1 : -1) as 1 | -1;
                  st.vx = st.dir * 10;
                }
                st.labelTimer = 2.2;
                spawnBurstAtPx(px, py, 5);
                aquaAudio.playEatFood();
              }
            }
          }

          if (!chasedBerry) {
            // 互動 5: Iconic Pokémon buddy pairing (Remoraid ↔ Mantine, Tatsugiri ↔ Dondozo!)
            const partnerDex = creature.dexId ? BUDDY_PARTNER_MAP[creature.dexId] : undefined;
            if (partnerDex) {
              const partner = list.find(
                (p) => p.dexId === partnerDex && p.visible && activeIdsRef.current.has(p.id)
              );
              const pSt = partner ? physicsRef.current.get(partner.id) : undefined;
              if (pSt && pSt.enterDelay <= 0 && pSt.x > 6 && pSt.x < 94) {
                const targetX = pSt.x - pSt.dir * 7.5;
                const targetY = pSt.y + 2.5;
                const dx = targetX - st.x;
                const dy = targetY - st.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 3.5 && dist < 48) {
                  st.dir = pSt.dir;
                  st.x += (dx / dist) * 6.8 * spd * dt;
                  if (creature.movementMode !== 'bottom_crawler' && creature.movementMode !== 'starfish') {
                    st.y += (dy / dist) * 5.2 * spd * dt;
                  }
                }
              }
            }

            switch (creature.movementMode) {
              case 'swimmer': {
                const baseSpeed = 6.2 * spd;
                st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 3.5);
                st.x += st.vx * dt;
                st.y += Math.sin(st.phase * 0.9) * 1.8 * dt + st.vy * dt;
                st.vy *= 0.92;
                if (st.enterMode === 'side' && st.x > 10 && st.x < 90) st.enterMode = 'none';
                else if (st.enterMode !== 'side') {
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
                }
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y));
                tiltDeg = Math.sin(st.phase * 1.1) * 4 + st.vy * 0.6;
                squashX = 1 + Math.sin(st.phase * 2.5) * 0.04;
                squashY = 1 - Math.sin(st.phase * 2.5) * 0.03;
                break;
              }
              case 'jellyfish': {
                const cycle = (st.phase * 0.55) % (Math.PI * 2);
                if (cycle < Math.PI * 0.58) {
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
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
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
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
                }
                tiltDeg = st.vy * 2.2;
                break;
              }
              case 'serpent': {
                const baseSpeed = 5.4 * spd;
                st.vx += (st.dir * baseSpeed * boost - st.vx) * Math.min(1, dt * 2.2);
                st.x += st.vx * dt;
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + Math.sin(st.phase * 0.72) * 6.5 * dt));
                if (st.enterMode === 'side' && st.x > 14 && st.x < 86) st.enterMode = 'none';
                else if (st.enterMode !== 'side') {
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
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
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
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
                  st.vx = st.dir * 16.5 * spd * boost;
                  st.y -= 2.8 * dt;
                  tiltDeg = -9;
                } else {
                  st.vx = st.dir * 3.1 * spd * boost;
                  if (st.timer <= 0) {
                    const roll = Math.random();
                    if (roll < 0.45) { st.dashTimer = 0.42; st.timer = 2.6 + Math.random() * 2.8; }
                    else if (roll < 0.78) { st.pauseTimer = 1.0 + Math.random() * 1.4; st.timer = 2.2 + Math.random() * 2.5; }
                    else { st.dir = st.dir === 1 ? -1 : 1; st.timer = 2.8 + Math.random() * 2; }
                  }
                }
                st.x += st.vx * dt;
                st.y = Math.max(bounds.minY, Math.min(bounds.maxY, st.y + Math.sin(st.phase * 1.2) * 1.4 * dt));
                if (st.enterMode !== 'side') {
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
                }
                break;
              }
              case 'bottom_crawler': {
                if (st.enterMode === 'side') {
                  st.x += st.dir * 5.5 * dt;
                  if (st.x > 10 && st.x < 90) st.enterMode = 'none';
                } else if (st.pauseTimer > 0) {
                  st.pauseTimer -= dt;
                  tiltDeg = Math.sin(st.phase * 5) * 4;
                } else {
                  st.x += st.dir * 2.4 * spd * boost * dt;
                  tiltDeg = Math.sin(st.phase * 4.2) * 3;
                  if (st.timer <= 0) {
                    if (Math.random() < 0.45) st.pauseTimer = 1.3 + Math.random() * 1.8;
                    else if (Math.random() < 0.5) st.dir = st.dir === 1 ? -1 : 1;
                    st.timer = 3 + Math.random() * 3.5;
                  }
                }
                if (st.enterMode !== 'side') {
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
                }
                st.y = 86.5 + Math.sin(st.phase * 2.6) * 0.6;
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
                  st.x += st.dir * 1.05 * spd * boost * dt;
                  tiltDeg = Math.sin(st.phase * 1.6) * 5;
                  if (st.timer <= 0) {
                    if (Math.random() < 0.55) st.pauseTimer = 2.4 + Math.random() * 3.0;
                    else if (Math.random() < 0.4) st.dir = st.dir === 1 ? -1 : 1;
                    st.timer = 4.0 + Math.random() * 4.5;
                  }
                }
                if (st.enterMode !== 'side') {
                  if (st.x < -16) { st.x = -16; st.dir = 1; }
                  else if (st.x > 116) { st.x = 116; st.dir = -1; }
                }
                st.y = 87.8 + Math.sin(st.phase * 1.1) * 0.4;
                break;
              }
              case 'coral': {
                if (st.enterMode === 'side') {
                  st.x = 12 + Math.random() * 76;
                  st.enterMode = 'none';
                }
                tiltDeg = Math.sin(st.phase * 0.75) * 6.5;
                break;
              }
              case 'glass_cleaner': {
                // 海地鼠 / 沙地探頭型: bottom strictly fixed in the seabed sand, upper body gently floats/sways!
                if (st.enterMode === 'side') {
                  st.x = 12 + Math.random() * 76;
                  st.enterMode = 'none';
                }
                st.y = 91.5;
                tiltDeg = Math.sin(st.phase * 1.15) * 6.8;
                break;
              }
            }
          }

          if (!st.diving && !st.isDragging) {
            const estScale = sizeMeta.scale * depthScale * growth.multiplier;
            const halfHeightPct = stageRect
              ? Math.max(4.5, ((94 * estScale) / 2 / stageRect.height) * 100)
              : 7.5;
            const minSafeY = Math.min(90, liveWaterPct + halfHeightPct + 2.2);
            if (st.y < minSafeY) st.y = minSafeY;
          }

          // Continuous creature-following bubbles emitted from live mouth/body position!
          st.trailTimer -= dt;
          if (st.trailTimer <= 0 && st.x > 2 && st.x < 98) {
            if (st.startleTimer > 0) {
              st.trailTimer = 0.18;
              onSpawnBubble(st.x + st.dir * 2.2, st.y - 1.2, 2, 0.9);
            } else if (creature.movementMode !== 'coral' && creature.movementMode !== 'glass_cleaner') {
              st.trailTimer = 1.1 + Math.random() * 2.1;
              if (st.y > liveWaterPct + 6) {
                onSpawnBubble(
                  st.x + st.dir * 2.4,
                  st.y - 1.5,
                  Math.random() < 0.35 ? 2 : 1,
                  0.65 + depth * 0.45
                );
              }
            } else {
              st.trailTimer = 3.2 + Math.random() * 2.5;
              onSpawnBubble(st.x, st.y - 2, 1, 0.6);
            }
          }
        }

        const pxShift = st.isDragging ? 0 : -curPx * maxShift * (0.22 + depth * 0.28);
        const pyShift = st.isDragging ? 0 : -curPy * maxShift * (0.12 + depth * 0.14);

        const spawnScale = st.spawnTimer > 0 ? 1 + Math.sin(st.spawnTimer * 5) * 0.2 : 1;
        const dragScale = st.isDragging ? 1.15 : 1;
        const baseScale = getRealisticPokemonScale(creature.dexId, sizeMeta.scale);
        const rawScale = baseScale * depthScale * growth.multiplier * spawnScale * dragScale;
        const approxPx = BASE_BOX_W * rawScale;

        const isTinySilhouette = !st.isDragging && approxPx < MIN_PIXEL_SIZE;
        const finalScale = isTinySilhouette ? MIN_PIXEL_SIZE / BASE_BOX_W : rawScale;

        const facingSign = creature.facingDirection === 'left' ? -1 : 1;
        const flipX = st.dir * facingSign;

        if (!st.isDragging) {
          const isRooted =
            creature.movementMode === 'glass_cleaner' ||
            creature.movementMode === 'coral';
          el.style.left = `${st.x}%`;
          el.style.top = `${st.y}%`;
          if (isRooted) {
            el.style.transformOrigin = '50% 100%';
            el.style.transform = `translate(calc(-50% + ${pxShift.toFixed(1)}px), calc(-100% + ${pyShift.toFixed(1)}px)) scale(${finalScale.toFixed(3)})`;
          } else {
            el.style.transformOrigin = '50% 50%';
            el.style.transform = `translate(calc(-50% + ${pxShift.toFixed(1)}px), calc(-50% + ${pyShift.toFixed(1)}px)) scale(${finalScale.toFixed(3)})`;
          }
        }

        el.style.opacity = st.isDragging
          ? '1'
          : isTinySilhouette
          ? '0.45'
          : String(depthOpacity.toFixed(2));
        el.style.pointerEvents = 'auto';

        // Atmospheric depth cue + theme color tint + bioluminescent night glow!
        // Skip blur() in 30fps power-save mode and avoid redundant style.filter writes to prevent GPU repaints!
        // Mid-layer desaturates 15% (0.85); Near-layer stays full color (1.0)!
        const midSat = (0.85 + nearBlend * 0.15).toFixed(2);
        const farFactor = st.isDragging ? 0 : Math.max(0, (0.45 - depth) / 0.45);
        const grayAmt = (farFactor * 0.16).toFixed(2);
        const blurPart = !powerSaveRef.current && farFactor > 0.08 ? ` blur(${(farFactor * 0.9).toFixed(2)}px)` : '';
        const curTheme = themeRef.current;
        const themeTint = getThemeTintFilter(curTheme);
        const glowColor = creature.dexId ? GLOW_COLORS[creature.dexId] : undefined;
        const shouldGlow = Boolean(glowColor && (isNight || curTheme === 'abyss' || curTheme === 'volcano'));

        let nextFilter: string;
        if (isTinySilhouette) {
          nextFilter = 'brightness(0) saturate(100%) invert(82%) sepia(24%) hue-rotate(175deg) brightness(96%)';
        } else if (isNight) {
          const sat = (Number(midSat) * 0.92).toFixed(2);
          const bright = (0.94 - farFactor * 0.12).toFixed(2);
          const glowShadow = shouldGlow
            ? `drop-shadow(0 0 14px ${glowColor})`
            : 'drop-shadow(0 0 6px rgba(147,213,255,0.68))';
          nextFilter =
            farFactor > 0.04
              ? `grayscale(${grayAmt})${blurPart} saturate(${sat}) brightness(${bright}) ${themeTint}`
              : `saturate(${sat}) brightness(0.95) ${themeTint} ${glowShadow}`;
        } else {
          const bright = (0.92 + nearBlend * 0.1).toFixed(2);
          const glowShadow = shouldGlow && curTheme === 'abyss' ? `drop-shadow(0 0 12px ${glowColor})` : '';
          nextFilter =
            farFactor > 0.04
              ? `grayscale(${grayAmt})${blurPart} saturate(${midSat}) brightness(${bright}) ${themeTint}`
              : `saturate(${midSat}) brightness(${bright}) ${themeTint} ${glowShadow}`;
        }
        if (el.dataset.lastFilter !== nextFilter) {
          el.dataset.lastFilter = nextFilter;
          el.style.filter = nextFilter;
        }

        el.style.zIndex = st.isDragging ? '28' : String(5 + Math.round(depth * 20));

        const imgWrap = el.firstElementChild as HTMLElement | null;
        if (imgWrap) {
          const isRooted =
            creature.movementMode === 'glass_cleaner' ||
            creature.movementMode === 'coral';
          imgWrap.style.transformOrigin = isRooted ? '50% 100%' : '50% 50%';
          imgWrap.style.transform = `scaleX(${flipX * squashX}) scaleY(${squashY}) rotate(${tiltDeg * facingSign}deg)`;
        }

        const labelEl = labelRef.current.get(creature.id);
        if (labelEl) {
          const shouldShow = st.isDragging || st.labelTimer > 0 || (stageUiVisible && st.startleTimer > 0);
          labelEl.style.opacity = shouldShow ? '1' : '0';
          labelEl.style.visibility = shouldShow ? 'visible' : 'hidden';
          labelEl.style.transform = shouldShow
            ? 'translate(-50%, -4px) scale(1)'
            : 'translate(-50%, 6px) scale(0.9)';
        }

        const angryEl = angryRef.current.get(creature.id);
        if (angryEl) {
          const showAngry = st.angryTimer > 0;
          angryEl.style.opacity = showAngry ? '1' : '0';
          angryEl.style.transform = showAngry
            ? `scale(${(1 + Math.sin(st.phase * 7) * 0.14).toFixed(2)})`
            : 'scale(0.5)';
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [onTriggerSplash, onSpawnBubble, parallaxRef, spawnBurstAtPx, selectedCreature, findGameActive, waterLevelPctRef]);

  const selectedGrowth = selectedCreature ? getGrowthProgress(selectedCreature) : null;

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      className="relative h-full w-full overflow-hidden touch-none select-none z-10"
    >
      <div
        ref={cameraWrapRef}
        className={`relative h-full w-full origin-center transition-opacity duration-500 ${
          isTransitioning ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        {/* 2.5D PIXEL-EXACT MIDGROUND OCCLUSION LAYERS (extracted directly from each scene's WebP!)
            Distant/mid Pokémon (zIndex 5–11) & deep easter eggs swim BEHIND; near Pokémon (13–25) swim IN FRONT. */}
        {(() => {
          const MIDGROUND_MAP: Partial<Record<AquariumTheme, string>> = {
            dave_pixel: '/backgrounds/reef-arch-cutout.webp',
            abyss: '/backgrounds/abyss-mid-canyon.webp',
            ruins: '/backgrounds/ruins-mid-pillars.webp',
            mangrove: '/backgrounds/mangrove-mid-roots.webp',
          };
          const midSrc = MIDGROUND_MAP[theme];
          if (!midSrc) return null;
          return (
            <div
              ref={midgroundRef}
              className="pointer-events-none absolute inset-x-0 bottom-[-2%] z-[12] h-[79%] w-full will-change-transform"
            >
              <img
                src={midSrc}
                alt=""
                draggable={false}
                className="h-full w-full object-cover object-center transition-[filter] duration-700"
                style={{
                  filter:
                    timeOfDay === 'night'
                      ? 'brightness(0.46) saturate(0.72) hue-rotate(8deg)'
                      : timeOfDay === 'sunset'
                      ? 'brightness(0.84) sepia(0.24) saturate(1.04)'
                      : 'none',
                }}
              />
            </div>
          );
        })()}

        {berries.map((b) => (
          <div
            key={b.id}
            ref={(node) => {
              if (node) berryDomRef.current.set(b.id, node);
              else berryDomRef.current.delete(b.id);
            }}
            className="pointer-events-none absolute z-20 h-9 w-9 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
          >
            <img
              src={b.berry.imageUrl}
              alt={b.berry.name}
              className="aqua-pixelated h-full w-full object-contain"
              draggable={false}
            />
          </div>
        ))}

        {showCreatures &&
          creatures
            .filter((c) => c.visible)
            .map((creature) => {
              const modeMeta = MOVEMENT_MODE_MAP[creature.movementMode];
              const sprites = getCreatureSpriteUrls(creature);
              const isUpload = !creature.dexId;
              const imgSrc =
                isUpload && pixelatedUploads[creature.id]
                  ? pixelatedUploads[creature.id]
                  : sprites.primary;

              return (
                <div
                  key={`${creature.id}-${creature.isShiny ? 's' : 'n'}`}
                  ref={(node) => {
                    if (node) domRef.current.set(creature.id, node);
                    else domRef.current.delete(creature.id);
                  }}
                  onPointerDown={(e) => handleCreaturePointerDown(e, creature)}
                  onPointerMove={(e) => handleCreaturePointerMove(e, creature)}
                  onPointerUp={(e) => handleCreaturePointerUp(e, creature)}
                  onPointerCancel={(e) => handleCreaturePointerUp(e, creature)}
                  className="aqua-cursor-grab absolute left-1/2 top-1/2 will-change-transform"
                  style={{ width: `${BASE_BOX_W}px`, height: '94px', opacity: 0, pointerEvents: 'none' }}
                >
                  <div className="flex h-full w-full items-center justify-center">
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
                      className={`aqua-pixelated max-h-full max-w-full object-contain ${
                        creature.isShiny
                          ? 'drop-shadow-[0_0_8px_rgba(250,204,21,0.85)]'
                          : ''
                      }`}
                    />
                  </div>

                  {/* Anime Angry Vein Pop positioned tightly near the Pokémon's forehead! */}
                  <div
                    ref={(node) => {
                      if (node) angryRef.current.set(creature.id, node);
                      else angryRef.current.delete(creature.id);
                    }}
                    className="pointer-events-none absolute top-[6%] right-[14%] z-30 text-2xl leading-none drop-shadow-[0_2px_8px_rgba(239,68,68,0.95)] transition-opacity duration-150"
                    style={{ opacity: 0 }}
                  >
                    💢
                  </div>

                  <div
                    ref={(node) => {
                      if (node) labelRef.current.set(creature.id, node);
                      else labelRef.current.delete(creature.id);
                    }}
                    className="pointer-events-none absolute -top-7 left-1/2 z-30 whitespace-nowrap rounded-full border border-white/45 bg-slate-950/88 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-lg transition-opacity duration-200"
                    style={{ opacity: 0, visibility: 'hidden' }}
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

        {ripples.map((r) => (
          <div
            key={r.id}
            className={
              r.kind === 'knock'
                ? 'aqua-knock-ring pointer-events-none absolute z-30 h-16 w-16 rounded-full border-2 border-cyan-200/95 shadow-[0_0_16px_rgba(103,232,249,0.85)]'
                : 'aqua-ripple pointer-events-none absolute z-30 h-16 w-16 rounded-full border-2 border-white/75'
            }
            style={{ left: r.x, top: r.y }}
          />
        ))}

        {cracks.map((crack) => {
          const sz = crack.level === 3 ? 210 : crack.level === 2 ? 156 : 108;
          return (
            <div
              key={crack.id}
              className={`pointer-events-none absolute z-[35] transition-opacity duration-[1500ms] ${
                crack.healing ? 'opacity-0' : 'opacity-100'
              }`}
              style={{
                left: crack.x,
                top: crack.y,
                width: sz,
                height: sz,
                marginLeft: -sz / 2,
                marginTop: -sz / 2,
                transform: `rotate(${crack.rotation}deg)`,
              }}
            >
            <svg viewBox="-100 -100 200 200" className="h-full w-full overflow-visible drop-shadow-[0_0_6px_rgba(224,242,254,0.85)]">
              {/* Impact center chip */}
              <polygon points="-4,-2 2,-5 5,1 0,5" fill="rgba(255,255,255,0.65)" />
              {/* Level 1: 4 delicate hairline fractures */}
              <g stroke="rgba(240,249,255,0.9)" strokeWidth={crack.level === 3 ? '2' : '1.4'} strokeLinecap="round" fill="none">
                <path d="M 0 0 L 16 -14 L 38 -20 L 58 -36" />
                <path d="M 0 0 L -18 -12 L -36 -30 L -50 -48" />
                <path d="M 0 0 L -14 20 L -26 42 L -44 58" />
                <path d="M 0 0 L 18 16 L 40 28 L 62 34" />
              </g>
              {/* Level 2: 4 extra deeper cracks + inner ring */}
              {crack.level >= 2 && (
                <g stroke="rgba(255,255,255,0.85)" strokeWidth="1.35" strokeLinecap="round" fill="none">
                  <path d="M 0 0 L 4 -24 L -8 -52 L -4 -76" />
                  <path d="M 0 0 L 28 -2 L 56 6 L 78 -6" />
                  <path d="M 0 0 L -26 6 L -54 2 L -74 14" />
                  <path d="M 0 0 L 6 28 L 14 58 L 28 78" />
                  <path d="M 16 -14 L 4 -24 L -18 -12 L -26 6 L -14 20 L 6 28 L 18 16 L 28 -2 Z" strokeOpacity="0.65" />
                </g>
              )}
              {/* Level 3: Full dramatic spiderweb shatter rings + outer branches */}
              {crack.level >= 3 && (
                <g stroke="rgba(255,255,255,0.92)" strokeWidth="1.5" strokeLinecap="round" fill="none">
                  <path d="M 38 -20 L 56 6 L 40 28 L 14 58 L -26 42 L -54 2 L -36 -30 L -8 -52 Z" strokeOpacity="0.72" />
                  <path d="M 58 -36 L 76 -48 M 62 34 L 84 48 M -50 -48 L -70 -64 M -44 58 L -62 76" strokeOpacity="0.8" />
                  <path d="M -8 -52 L 18 -64 M 56 6 L 68 24 M -54 2 L -44 -20" strokeOpacity="0.6" />
                  <circle cx="0" cy="0" r="10" fill="rgba(224,242,254,0.28)" stroke="rgba(255,255,255,0.95)" strokeWidth="1.8" />
                </g>
              )}
            </svg>
          </div>
          );
        })}

        {bursts.map((b) =>
          b.kind === 'firework' ? (
            <div
              key={b.id}
              className="aqua-firework pointer-events-none absolute z-40 rounded-full"
              style={
                {
                  left: b.x,
                  top: b.y,
                  width: b.size,
                  height: b.size,
                  backgroundColor: b.color ?? '#fde047',
                  boxShadow: `0 0 12px ${b.color ?? '#fde047'}`,
                  '--fx': `${b.dx}px`,
                  '--fy': `${b.dy}px`,
                } as React.CSSProperties
              }
            />
          ) : (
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
          )
        )}
      </div>

      {findGameActive && (
        <div
          className="fixed left-1/2 z-[105] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-amber-300/60 bg-slate-950/88 px-3.5 py-2 text-white shadow-2xl backdrop-blur-md"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 62px)' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Search className="h-4 w-4 text-amber-300" />
          <div className="text-sm font-black whitespace-nowrap">
            {findFeedback ? (
              <span className="text-emerald-300">{findFeedback}</span>
            ) : (
              <>
                找到 <span className="text-amber-300">「{findTarget?.name ?? '...'}」</span>！
              </>
            )}
          </div>
          <div className="flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-bold text-amber-200">
            <Trophy className="h-3.5 w-3.5" />
            {findStreak}
          </div>
          <button
            type="button"
            onClick={onToggleFindGame}
            className="rounded-full p-1 text-white/70 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {selectedCreature && (
        <div
          className="aqua-pop-in fixed bottom-16 left-1/2 z-[105] w-[92vw] max-w-sm rounded-3xl border border-sky-300/45 bg-slate-950/92 p-4 text-white shadow-2xl backdrop-blur-xl"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-sky-950/80 p-2">
              <img
                src={
                  !selectedCreature.dexId && pixelatedUploads[selectedCreature.id]
                    ? pixelatedUploads[selectedCreature.id]
                    : getCreatureSpriteUrls(selectedCreature).primary
                }
                alt={selectedCreature.name}
                className="aqua-pixelated max-h-full max-w-full object-contain"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    {selectedCreature.dexId && (
                      <span className="text-[11px] font-bold text-sky-300">
                        #{String(selectedCreature.dexId).padStart(3, '0')}
                      </span>
                    )}
                    <h3 className="font-display text-lg font-black">{selectedCreature.name}</h3>
                    {selectedCreature.isShiny && <Sparkles className="h-4 w-4 text-amber-300" />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {(selectedCreature.types ?? ['原創']).map((t) => (
                      <span
                        key={t}
                        className="rounded-full border border-sky-300/30 bg-sky-500/30 px-2 py-0.5 text-[10px] font-bold text-sky-100"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                      {MOVEMENT_MODE_MAP[selectedCreature.movementMode].label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="關閉圖鑑卡"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedCreature(null);
                  }}
                  onClick={() => setSelectedCreature(null)}
                  className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-200/90">
                {selectedCreature.trivia ??
                  `由小畫家親手繪製的海洋夥伴！目前正以「${MOVEMENT_MODE_MAP[selectedCreature.movementMode].label}」的方式在深海探險。`}
              </p>

              {!selectedCreature.isSample && selectedGrowth && (
                <div className="mt-2.5">
                  <div className="mb-1 flex justify-between text-[10px] font-bold text-emerald-300">
                    <span>
                      成長進度（
                      {selectedGrowth.isAdult
                        ? '已長成成體！'
                        : `${Math.floor(selectedGrowth.hoursElapsed)} / ${selectedCreature.growthHours ?? 24} 小時`}
                      ）
                    </span>
                    <span>{selectedGrowth.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                      style={{ width: `${selectedGrowth.percent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {toastName && (
        <div
          className="aqua-pop-in pointer-events-none fixed left-1/2 z-[105] max-w-[calc(100vw-24px)] -translate-x-1/2 truncate rounded-full border border-cyan-300/60 bg-slate-950/88 px-5 py-2.5 font-display text-sm font-black text-cyan-200 shadow-2xl backdrop-blur-md whitespace-nowrap"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 62px)' }}
        >
          {toastName}
        </div>
      )}
    </div>
  );
};
