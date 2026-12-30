import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OceanCanvas, OceanCanvasHandle } from '../components/OceanCanvas';
import { AquariumStage } from '../components/AquariumStage';
import { ControlOverlays } from '../components/ControlOverlays';
import { DirtyTankOverlay } from '../components/DirtyTankOverlay';
import { useVersionCheck } from '../hooks/useVersionCheck';
import {
  AquariumSettings,
  AquariumTheme,
  Creature,
  CreatureSize,
  FacingDirection,
  GrowthCurveHours,
  MovementMode,
  TimeOfDay,
  WATERLINE_RATIO,
  resolveTimeOfDay,
} from '../types/aquarium';
import {
  deleteCreature,
  fetchCreatures,
  isSupabaseConfigured,
  loadSettings,
  restoreSampleCreatures,
  saveSettings,
  subscribeToCreatures,
  toggleCreatureVisibility,
  updateCreature,
} from '../services/aquariumStore';
import { getPokemonGeneration } from '../data/builtInCreatures';

import { aquaAudio } from '../utils/audio';

const BACKDROP_BASES: Record<AquariumTheme, string | null> = {
  dave_pixel: 'reef-day',
  winds_waves: 'tropical-lagoon',
  abyss: 'abyss-trench',
  volcano: 'deep-volcano',
  aurora: null, // Uses rich built-in glacial aurora underwater gradient
  sakura: null, // Uses rich built-in jade sakura hot-spring gradient
};

// Hand-tuned mouth offsets so each spouter Pokémon's mouth lines up cleanly with the waterfall jet!
const WATER_SPOUTER_CONFIG: Record<number, { tx: string; ty: string; sizeClass: string }> = {
  7: { tx: '6%', ty: '18%', sizeClass: 'h-24 w-24 sm:h-32 sm:w-32' }, // 傑尼龜
  9: { tx: '2%', ty: '10%', sizeClass: 'h-28 w-28 sm:h-36 sm:w-36' }, // 水箭龜
  130: { tx: '-4%', ty: '14%', sizeClass: 'h-32 w-32 sm:h-40 sm:w-40' }, // 暴鯉龍
  158: { tx: '4%', ty: '18%', sizeClass: 'h-24 w-24 sm:h-32 sm:w-32' }, // 小鋸鱷
  258: { tx: '6%', ty: '22%', sizeClass: 'h-24 w-24 sm:h-32 sm:w-32' }, // 水躍魚
  320: { tx: '0%', ty: '16%', sizeClass: 'h-28 w-28 sm:h-36 sm:w-36' }, // 吼吼鯨
  382: { tx: '-2%', ty: '16%', sizeClass: 'h-32 w-32 sm:h-40 sm:w-40' }, // 蓋歐卡
};
const WATER_SPOUTERS = [7, 9, 130, 158, 258, 320, 382];
const NIGHT_GHOSTS = [92, 93, 200]; // Gastly, Haunter, Misdreavus

interface AquariumWallPageProps {
  onNavigateUpload: () => void;
}

export const AquariumWallPage: React.FC<AquariumWallPageProps> = ({ onNavigateUpload }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const shakeWrapRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const oceanRef = useRef<OceanCanvasHandle>(null);
  const fgOceanRef = useRef<OceanCanvasHandle>(null);
  const idleTimerRef = useRef<number | null>(null);
  const parallaxRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const waterLevelPctRef = useRef<number>(WATERLINE_RATIO * 100);

  const [settings, setSettings] = useState<AquariumSettings>(() => loadSettings());
  // Separate displayed backdrop theme so it swaps cleanly halfway through the refill animation!
  const [backdropTheme, setBackdropTheme] = useState<AquariumTheme>(() => loadSettings().theme);
  const [transitionTrigger, setTransitionTrigger] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isPouringWater, setIsPouringWater] = useState(false);
  const [spouterVisible, setSpouterVisible] = useState(false);
  const [spouterDex, setSpouterDex] = useState<number>(() => WATER_SPOUTERS[Math.floor(Math.random() * WATER_SPOUTERS.length)]);
  const [ghostDex, setGhostDex] = useState<number>(() => NIGHT_GHOSTS[Math.floor(Math.random() * NIGHT_GHOSTS.length)]);

  const [effectiveTime, setEffectiveTime] = useState<TimeOfDay>(() =>
    resolveTimeOfDay(loadSettings().timeMode)
  );
  const [creatures, setCreatures] = useState<Creature[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [findGameActive, setFindGameActive] = useState(false);
  // Randomize which legendary volcanic titan emerges (Groudon #383 or Heatran #485!)
  const [volcanoTitanDex, setVolcanoTitanDex] = useState<383 | 485>(() =>
    Math.random() > 0.5 ? 383 : 485
  );

  const { hasUpdate, reloadPage } = useVersionCheck();
  const isTankDirty = hasUpdate || previewDirty;

  // Trigger dramatic 2.5s tank drain & refill on initial load (keep creatures hidden until water fills!)
  useEffect(() => {
    setIsTransitioning(true);
    const t = window.setTimeout(() => {
      oceanRef.current?.startTankTransition(settings.theme);
    }, 120);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gentle mobile gyroscope parallax only (NO mouse wobbling!)
  useEffect(() => {
    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      parallaxRef.current.x = Math.max(-1, Math.min(1, e.gamma / 35));
      parallaxRef.current.y = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
    };
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onDeviceOrientation);
  }, []);

  useEffect(() => {
    setEffectiveTime(resolveTimeOfDay(settings.timeMode));
    if (settings.timeMode !== 'auto') return;
    const timer = window.setInterval(() => {
      setEffectiveTime(resolveTimeOfDay('auto'));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [settings.timeMode]);

  useEffect(() => {
    aquaAudio.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    let mounted = true;
    fetchCreatures(true).then((list) => {
      if (mounted) setCreatures(list);
    });

    const unsub = subscribeToCreatures({
      onAdd: (creature) => {
        setCreatures((prev) => {
          if (prev.some((c) => c.id === creature.id)) return prev;
          return [...prev, creature];
        });
        setNewlyAddedId(creature.id);
      },
      onUpdate: (creature) => {
        setCreatures((prev) => prev.map((c) => (c.id === creature.id ? creature : c)));
      },
      onDelete: (id) => {
        setCreatures((prev) => prev.filter((c) => c.id !== id));
      },
      onReload: () => {
        fetchCreatures(false).then((list) => setCreatures(list));
      },
    });

    // Gentle cross-device fallback polling (guarantees new phone uploads ALWAYS dive in on all screens!)
    const pollId = isSupabaseConfigured
      ? window.setInterval(() => {
          fetchCreatures(false).then((remoteList) => {
            if (!mounted) return;
            setCreatures((prev) => {
              const prevIds = new Set(prev.map((c) => c.id));
              const newUploads = remoteList.filter((c) => !c.isSample && !prevIds.has(c.id));
              if (newUploads.length > 0) {
                setNewlyAddedId(newUploads[newUploads.length - 1].id);
                return [...prev, ...newUploads];
              }
              return prev;
            });
          });
        }, 10_000)
      : null;

    return () => {
      mounted = false;
      unsub();
      if (pollId) window.clearInterval(pollId);
    };
  }, []);

  const resetIdleTimer = useCallback(() => {
    setUiVisible(true);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      setUiVisible(false);
    }, 5000);
  }, []);

  useEffect(() => {
    resetIdleTimer();
    const events: Array<keyof WindowEventMap> = ['mousemove', 'pointerdown', 'touchstart', 'keydown'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [resetIdleTimer]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleUpdateSettings = (patch: Partial<AquariumSettings>) => {
    if (patch.theme && patch.theme !== settings.theme) {
      // Pick the refill spouter Pokémon ONCE per tank transition (never morphs mid-animation!)
      setSpouterDex(WATER_SPOUTERS[Math.floor(Math.random() * WATER_SPOUTERS.length)]);
      setIsTransitioning(true);
      oceanRef.current?.startTankTransition(patch.theme);
    }
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleToggleCreature = async (id: string, visible: boolean) => {
    setCreatures((prev) => prev.map((c) => (c.id === id ? { ...c, visible } : c)));
    await toggleCreatureVisibility(id, visible);
  };

  const handleToggleAllPokemon = async (visible: boolean) => {
    const targets = creatures.filter((c) => c.isSample);
    setCreatures((prev) => prev.map((c) => (c.isSample ? { ...c, visible } : c)));
    const nextDisabled = visible ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
    handleUpdateSettings({ disabledGenerations: nextDisabled });
    await Promise.all(targets.map((c) => toggleCreatureVisibility(c.id, visible)));
  };

  const handleToggleGeneration = async (gen: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, visible: boolean) => {
    const targets = creatures.filter((c) => c.isSample && getPokemonGeneration(c.dexId) === gen);
    setCreatures((prev) =>
      prev.map((c) =>
        c.isSample && getPokemonGeneration(c.dexId) === gen ? { ...c, visible } : c
      )
    );
    const currentSet = new Set(settings.disabledGenerations);
    if (visible) currentSet.delete(gen);
    else currentSet.add(gen);
    handleUpdateSettings({ disabledGenerations: Array.from(currentSet) });
    await Promise.all(targets.map((c) => toggleCreatureVisibility(c.id, visible)));
  };

  const handleToggleShiny = async (id: string, isShiny: boolean) => {
    setCreatures((prev) => prev.map((c) => (c.id === id ? { ...c, isShiny } : c)));
    await updateCreature(id, { isShiny });
  };

  const handleUpdateCreature = async (
    id: string,
    patch: {
      name?: string;
      movementMode?: MovementMode;
      size?: CreatureSize;
      facingDirection?: FacingDirection;
      growthHours?: GrowthCurveHours;
    }
  ) => {
    setCreatures((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    await updateCreature(id, patch);
  };

  const handleDeleteCreature = async (id: string) => {
    setCreatures((prev) => prev.filter((c) => c.id !== id));
    await deleteCreature(id);
  };

  const handleRestoreSamples = () => {
    const samples = restoreSampleCreatures();
    setCreatures(samples);
  };

  const handleTriggerSplash = useCallback((xPx: number, intensity = 1) => {
    oceanRef.current?.triggerSplash(xPx, intensity);
    // Also burst splash droplets on the foreground canvas (z-30) IN FRONT of the diving creature!
    fgOceanRef.current?.triggerSplash(xPx, Math.min(1.4, intensity * 0.9));
  }, []);

  const handleSpawnBubble = useCallback(
    (xPct: number, yPct: number, count = 1, sizeScale = 1) => {
      oceanRef.current?.spawnBubble(xPct, yPct, count, sizeScale);
    },
    []
  );

  const handleTriggerGlassShake = useCallback(() => {
    const el = shakeWrapRef.current;
    if (el) {
      el.classList.remove('aqua-glass-shake');
      void el.offsetWidth;
      el.classList.add('aqua-glass-shake');
    }
    if (backdropTheme === 'volcano') {
      oceanRef.current?.triggerMagmaFlare();
    }
  }, [backdropTheme]);

  const handleSwapBackdropTheme = useCallback((nextTheme: AquariumTheme) => {
    setBackdropTheme(nextTheme);
    if (nextTheme === 'volcano') {
      setVolcanoTitanDex(Math.random() > 0.5 ? 383 : 485);
    }
  }, []);

  const handleTransitionComplete = useCallback(() => {
    setIsTransitioning(false);
    setTransitionTrigger((n) => n + 1);
  }, []);

  const handlePouringChange = useCallback((pouring: boolean) => {
    setIsPouringWater(pouring);
  }, []);

  const handleSpouterVisibleChange = useCallback((visible: boolean) => {
    setSpouterVisible(visible);
  }, []);

  const isPortraitFrame = settings.orientation === 'portrait';
  const baseName = BACKDROP_BASES[backdropTheme];

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-slate-950"
    >
      {/* Isolated Aquarium Container (z-0 isolate guarantees drawers always stay above creatures!) */}
      <div
        ref={shakeWrapRef}
        className={`relative z-0 isolate overflow-hidden transition-all duration-500 ${
          isPortraitFrame
            ? 'h-full max-h-[100vh] aspect-[9/16] max-w-full rounded-none sm:rounded-[32px] sm:border-4 sm:border-white/20 sm:shadow-[0_0_80px_rgba(14,165,233,0.35)]'
            : 'h-full w-full'
        }`}
      >
        {/* HIGH-RES RESPONSIVE WEBP BACKDROP (ultra-smooth feathered top mask + gentle wave bobbing + drain sync!) */}
        <div
          ref={backdropRef}
          className="pointer-events-none absolute inset-x-0 bottom-[-2%] z-0 h-[87%] w-full will-change-transform"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 6%, rgba(0,0,0,0.58) 14%, rgba(0,0,0,0.9) 24%, black 32%, black 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 6%, rgba(0,0,0,0.58) 14%, rgba(0,0,0,0.9) 24%, black 32%, black 100%)',
          }}
        >
          {baseName ? (
            <img
              src={`/backgrounds/${baseName}-1600.webp`}
              srcSet={`/backgrounds/${baseName}-1600.webp 1600w, /backgrounds/${baseName}-2560.webp 2560w, /backgrounds/${baseName}-3840.webp 3840w`}
              sizes="100vw"
              alt="深海背景"
              draggable={false}
              className="h-full w-full object-cover object-center transition-opacity duration-500"
            />
          ) : backdropTheme === 'aurora' ? (
            <div
              className="h-full w-full"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 0%, rgba(125,211,252,0.75) 0%, rgba(14,116,144,0.88) 38%, rgba(30,58,138,0.94) 72%, rgba(15,23,42,0.98) 100%)',
              }}
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 0%, rgba(251,207,232,0.45) 0%, rgba(45,212,191,0.58) 28%, rgba(15,118,110,0.86) 66%, rgba(6,78,59,0.96) 100%)',
              }}
            />
          )}
        </div>

        {/* THEME EASTER EGG: 陽光珊瑚礁 — Sky Pelipper (#279) + Deep Lapras (#131) */}
        {backdropTheme === 'dave_pixel' && (
          <>
            <div className="aqua-sky-easter pointer-events-none absolute top-[5%] z-[3] w-[62px]">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/279.gif"
                alt="大嘴鷗"
                draggable={false}
                className="aqua-pixelated w-full h-auto opacity-85"
                style={{ filter: 'drop-shadow(0 4px 8px rgba(14,116,144,0.28))' }}
              />
            </div>
            <div className="aqua-deep-easter pointer-events-none absolute top-[60%] z-[1] w-[14vw] max-w-[165px] min-w-[96px]">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/131.gif"
                alt="拉普拉斯剪影"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'brightness(0.28) saturate(0.9) hue-rotate(15deg) drop-shadow(0 0 14px rgba(56,189,248,0.28))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 熱帶潟湖海 — Distant Sky Lugia (#249) occluded softly behind horizon/mist + Deep Manaphy (#490) */}
        {backdropTheme === 'winds_waves' && (
          <>
            <div
              className="aqua-sky-easter pointer-events-none absolute top-[6%] z-[3] w-[86px]"
              style={{
                WebkitMaskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
                maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
              }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/249.gif"
                alt="洛奇亞"
                draggable={false}
                className="aqua-pixelated w-full h-auto opacity-60"
                style={{ filter: 'brightness(0.85) saturate(0.7) drop-shadow(0 0 10px rgba(186,230,253,0.5))' }}
              />
            </div>
            <div className="aqua-deep-easter pointer-events-none absolute top-[56%] z-[1] w-[58px]">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/490.gif"
                alt="瑪納霏"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'drop-shadow(0 0 16px rgba(125,211,252,0.85))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 極光冰海 — Sky Articuno (#144) + Deep Suicune (#245) */}
        {backdropTheme === 'aurora' && (
          <>
            <div className="aqua-sky-easter pointer-events-none absolute top-[4%] z-[3] w-[66px]">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/615.gif"
                alt="幾何雪花"
                draggable={false}
                className="aqua-pixelated w-full h-auto opacity-82"
                style={{ filter: 'drop-shadow(0 0 16px rgba(125,211,252,0.9))' }}
              />
            </div>
            <div className="aqua-deep-easter pointer-events-none absolute top-[58%] z-[1] w-[110px]">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/245.gif"
                alt="水君"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'brightness(0.45) saturate(1.15) drop-shadow(0 0 18px rgba(167,139,250,0.65))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 櫻花溫泉溪 — Ethereal Mew (#151) gliding through misty jade water! */}
        {backdropTheme === 'sakura' && (
          <div className="aqua-deep-easter pointer-events-none absolute top-[46%] z-[1] w-[62px]">
            <img
              src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/151.gif"
              alt="夢幻"
              draggable={false}
              className="aqua-pixelated w-full h-auto opacity-78"
              style={{
                transform: 'scaleX(-1)',
                filter: 'drop-shadow(0 0 18px rgba(249,168,212,0.9))',
              }}
            />
          </div>
        )}

        {/* THEME EASTER EGG: 深海火山 — Sky Moltres (#146) soaring past volcanic clouds! */}
        {backdropTheme === 'volcano' && (
          <div className="aqua-sky-easter pointer-events-none absolute top-[4%] z-[3] w-[98px]">
            <img
              src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/146.gif"
              alt="火焰鳥"
              draggable={false}
              className="aqua-pixelated w-full h-auto opacity-82"
              style={{ filter: 'drop-shadow(0 0 16px rgba(251,146,60,0.75))' }}
            />
          </div>
        )}

        {/* MYSTERIOUS ANIMATED PIXEL KYOGRE swimming far across the Abyssal Trench periodically */}
        {backdropTheme === 'abyss' && (
          <div className="aqua-kyogre-glide pointer-events-none absolute top-[54%] z-[1] w-[22vw] max-w-[270px] min-w-[140px]">
            <div className="relative w-full">
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/382.gif"
                alt="蓋歐卡剪影"
                draggable={false}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fb) return;
                  img.dataset.fb = '1';
                  img.src =
                    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/382.gif';
                }}
                className="aqua-pixelated w-full h-auto"
                style={{
                  filter:
                    'brightness(0.14) saturate(1.4) drop-shadow(0 0 24px rgba(14, 165, 233, 0.35))',
                }}
              />
              {/* Softly glowing eye as it passes in the distance */}
              <div
                className="aqua-kyogre-eye pointer-events-none absolute h-4 w-4 rounded-full"
                style={{
                  left: '34%',
                  top: '56%',
                  background:
                    'radial-gradient(circle, rgba(254,240,138,0.98) 0%, rgba(251,146,60,0.72) 40%, rgba(56,189,248,0.2) 72%, transparent 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* MYSTERIOUS ANIMATED VOLCANO TITAN: randomly Groudon (#383) or Heatran (#485)! */}
        {backdropTheme === 'volcano' && (
          <div
            onAnimationIteration={() =>
              setVolcanoTitanDex((prev) => (Math.random() > 0.35 ? (prev === 383 ? 485 : 383) : prev))
            }
            className="aqua-volcano-titan pointer-events-none absolute top-[62%] z-[1] w-[20vw] max-w-[240px] min-w-[130px]"
          >
            <div className="relative w-full">
              <img
                src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${volcanoTitanDex}.gif`}
                alt={volcanoTitanDex === 383 ? '固拉多剪影' : '席多藍恩剪影'}
                draggable={false}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fb) return;
                  img.dataset.fb = '1';
                  img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${volcanoTitanDex}.gif`;
                }}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter:
                    'brightness(0.14) saturate(1.6) drop-shadow(0 0 24px rgba(249, 115, 22, 0.45))',
                }}
              />
              {/* Softly glowing magma eye */}
              <div
                className="aqua-volcano-eye pointer-events-none absolute h-4 w-4 rounded-full"
                style={{
                  left: volcanoTitanDex === 383 ? '64%' : '58%',
                  top: volcanoTitanDex === 383 ? '36%' : '44%',
                  background:
                    'radial-gradient(circle, rgba(254,240,138,0.98) 0%, rgba(249,115,22,0.8) 40%, rgba(220,38,38,0.22) 72%, transparent 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* NIGHT SKY GHOST POKÉMON wandering playfully across the starry sky (Gastly / Haunter / Misdreavus)! */}
        {effectiveTime === 'night' && (
          <div
            onAnimationIteration={() =>
              setGhostDex(NIGHT_GHOSTS[Math.floor(Math.random() * NIGHT_GHOSTS.length)])
            }
            className="aqua-ghost-wander pointer-events-none absolute top-[5%] z-[4] w-[64px]"
          >
            <img
              src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${ghostDex}.gif`}
              alt="夜晚遊蕩的幽靈寶可夢"
              draggable={false}
              className="aqua-pixelated w-full h-auto"
              style={{
                transform: 'scaleX(-1)',
                filter: 'drop-shadow(0 0 14px rgba(192,132,252,0.8))',
              }}
            />
          </div>
        )}

        {/* WATER-SPOUTING POKÉMON strictly clipped above waterline so NO lower body shows underwater! */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[25] h-[17.8%] overflow-hidden">
          <div
            className={`absolute right-[3%] bottom-[-8px] flex items-end justify-center transition-all duration-500 ease-out ${
              spouterVisible
                ? 'translate-x-0 opacity-100 scale-100'
                : 'translate-x-[130%] opacity-0 scale-95'
            }`}
          >
            <img
              src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${spouterDex}.gif`}
              alt="補水寶可夢"
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fb) return;
                img.dataset.fb = '1';
                img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${spouterDex}.gif`;
              }}
              style={{
                transform: `translate(${(WATER_SPOUTER_CONFIG[spouterDex] ?? WATER_SPOUTER_CONFIG[7]).tx}, ${(WATER_SPOUTER_CONFIG[spouterDex] ?? WATER_SPOUTER_CONFIG[7]).ty})`,
              }}
              className={`aqua-pixelated ${(WATER_SPOUTER_CONFIG[spouterDex] ?? WATER_SPOUTER_CONFIG[7]).sizeClass} object-contain drop-shadow-[0_6px_18px_rgba(125,211,252,0.88)]`}
            />
          </div>
        </div>

        {/* LAYERS 1–3: Sky, Diverse Clouds, Horizon, Sun/Moon, Drain/Refill Waterline, Soft Rays & Caustics */}
        <OceanCanvas
          ref={oceanRef}
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          floatingPropCount={settings.floatingPropCount}
          powerSaveMode={settings.powerSaveMode}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          backdropRef={backdropRef}
          onSwapBackdropTheme={handleSwapBackdropTheme}
          onTransitionComplete={handleTransitionComplete}
          onPouringChange={handlePouringChange}
          onSpouterVisibleChange={handleSpouterVisibleChange}
        />

        {/* LAYER 4: Creatures (Depth 0..1, min 36px, night rim light), Berries, 3 Ripples, Cards & Find Game */}
        <AquariumStage
          creatures={creatures}
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          showCreatures={settings.showCreatures}
          maxVisibleCreatures={settings.maxVisibleCreatures}
          uiVisible={uiVisible}
          newlyAddedId={newlyAddedId}
          findGameActive={findGameActive}
          transitionTrigger={transitionTrigger}
          isTransitioning={isTransitioning}
          powerSaveMode={settings.powerSaveMode}
          onToggleFindGame={() => setFindGameActive((v) => !v)}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          onClearNewId={() => setNewlyAddedId(null)}
          onUserInteract={resetIdleTimer}
          onTriggerSplash={handleTriggerSplash}
          onTriggerGlassShake={handleTriggerGlassShake}
          onSpawnBubble={handleSpawnBubble}
        />

        {/* LAYER 5: Foreground Soft-Blur Organic Kelp, Rocks, Giant Bubbles & Front Splash Droplets! */}
        <OceanCanvas
          ref={fgOceanRef}
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          floatingPropCount={0}
          powerSaveMode={settings.powerSaveMode}
          isPouringOverlay={isPouringWater}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          onSwapBackdropTheme={handleSwapBackdropTheme}
          onTransitionComplete={handleTransitionComplete}
          foregroundOnly
        />
      </div>

      <ControlOverlays
        uiVisible={uiVisible}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        settings={settings}
        effectiveTime={effectiveTime}
        onUpdateSettings={handleUpdateSettings}
        creatures={creatures}
        onToggleCreature={handleToggleCreature}
        onToggleAllPokemon={handleToggleAllPokemon}
        onToggleGeneration={handleToggleGeneration}
        onToggleShiny={handleToggleShiny}
        onUpdateCreature={handleUpdateCreature}
        onDeleteCreature={handleDeleteCreature}
        onRestoreSamples={handleRestoreSamples}
        onOpenUpload={onNavigateUpload}
        findGameActive={findGameActive}
        onToggleFindGame={() => setFindGameActive((v) => !v)}
        previewDirty={previewDirty}
        onTogglePreviewDirty={() => setPreviewDirty((v) => !v)}
      />

      <DirtyTankOverlay
        active={isTankDirty}
        onReload={() => {
          if (previewDirty && !hasUpdate) setPreviewDirty(false);
          else reloadPage();
        }}
      />
    </div>
  );
};
