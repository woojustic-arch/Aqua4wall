import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OceanCanvas, OceanCanvasHandle } from '../components/OceanCanvas';
import { AquariumStage, AquariumStageActions } from '../components/AquariumStage';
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
  aurora: 'aurora-ice',
  sakura: 'sakura-spring',
  ruins: 'abyssal-ruins',
  mangrove: 'poni-mangrove',
};

// Hand-tuned mouth offsets & iconic move names for the refill spouter squad!
const WATER_SPOUTER_CONFIG: Record<
  number,
  { name: string; move: string; tx: string; ty: string }
> = {
  7: { name: '傑尼龜', move: '水槍', tx: '4%', ty: '6%' },
  9: { name: '水箭龜', move: '加農水砲', tx: '2%', ty: '4%' },
  130: { name: '暴鯉龍', move: '水砲', tx: '0%', ty: '4%' },
  158: { name: '小鋸鱷', move: '水槍', tx: '4%', ty: '6%' },
  258: { name: '水躍魚', move: '水之波動', tx: '4%', ty: '6%' },
  320: { name: '吼吼鯨', move: '噴水', tx: '2%', ty: '6%' },
  382: { name: '蓋歐卡', move: '根源波動', tx: '0%', ty: '6%' },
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
  const midgroundRef = useRef<HTMLDivElement>(null);
  const oceanRef = useRef<OceanCanvasHandle>(null);
  const fgOceanRef = useRef<OceanCanvasHandle>(null);
  const stageActionsRef = useRef<AquariumStageActions | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const parallaxRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const waterLevelPctRef = useRef<number>(WATERLINE_RATIO * 100);

  const [settings, setSettings] = useState<AquariumSettings>(() => loadSettings());
  // Separate displayed backdrop theme + previous theme for smooth crossfade when drained!
  const [backdropTheme, setBackdropTheme] = useState<AquariumTheme>(() => loadSettings().theme);
  const [prevBackdropTheme, setPrevBackdropTheme] = useState<AquariumTheme | null>(null);
  const [backdropFadingIn, setBackdropFadingIn] = useState(true);
  const fadeTimerRef = useRef<number | null>(null);
  const [transitionTrigger, setTransitionTrigger] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isPouringWater, setIsPouringWater] = useState(false);
  const [spouterVisible, setSpouterVisible] = useState(false);
  const [spouterBoosted, setSpouterBoosted] = useState(false);
  const [spouterDex, setSpouterDex] = useState<number>(() => WATER_SPOUTERS[Math.floor(Math.random() * WATER_SPOUTERS.length)]);
  const [ghostDex, setGhostDex] = useState<number>(() => NIGHT_GHOSTS[Math.floor(Math.random() * NIGHT_GHOSTS.length)]);
  const [easterToast, setEasterToast] = useState<string | null>(null);

  // 互動 4: Tapping any hidden easter egg Pokémon plays its cry & pops a celebratory toast!
  const handleDiscoverEasterEgg = useCallback((name: string, dexId: number) => {
    aquaAudio.playPokemonCry(dexId);
    aquaAudio.playFindSuccess();
    setEasterToast(`✨ 你發現了隱藏彩蛋「${name}」！`);
    window.setTimeout(() => setEasterToast(null), 3200);
  }, []);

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
    }, 6000);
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

  // Desktop keyboard shortcuts (auto-disabled while typing in inputs/textareas)
  const shortcutStateRef = useRef({
    settings,
    handleUpdateSettings,
    handleToggleFullscreen,
  });
  shortcutStateRef.current = {
    settings,
    handleUpdateSettings,
    handleToggleFullscreen,
  };

  useEffect(() => {
    const themeOrder: AquariumTheme[] = [
      'dave_pixel',
      'winds_waves',
      'abyss',
      'volcano',
      'aurora',
      'sakura',
      'ruins',
      'mangrove',
    ];
    const timeOrder: AquariumSettings['timeMode'][] = ['auto', 'day', 'sunset', 'night'];

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const { settings: cur, handleUpdateSettings: update, handleToggleFullscreen: toggleFs } =
        shortcutStateRef.current;
      const key = e.key.toLowerCase();

      const code = e.code;

      if (code === 'Space') {
        e.preventDefault();
        resetIdleTimer();
        stageActionsRef.current?.dropRandomBerries();
      } else if (code === 'KeyF' || key === 'f') {
        e.preventDefault();
        toggleFs();
      } else if (code === 'KeyM' || key === 'm') {
        e.preventDefault();
        update({ soundEnabled: !cur.soundEnabled });
      } else if (code === 'KeyH' || key === 'h') {
        e.preventDefault();
        update({ showCreatures: !cur.showCreatures });
      } else if (code === 'KeyG' || key === 'g') {
        e.preventDefault();
        setFindGameActive((v) => !v);
      } else if (code === 'KeyK' || key === 'k') {
        e.preventDefault();
        resetIdleTimer();
        stageActionsRef.current?.knockRandomGlass();
      } else if (code === 'KeyR' || key === 'r') {
        e.preventDefault();
        resetIdleTimer();
        const isFs = Boolean(
          document.fullscreenElement ||
            (document as unknown as { webkitFullscreenElement?: Element | null })
              .webkitFullscreenElement
        );
        if (isFs) {
          // Stay in fullscreen! Trigger cinematic drain & refill tank change + reload creature list
          setPreviewDirty(false);
          setIsTransitioning(true);
          setSpouterDex(WATER_SPOUTERS[Math.floor(Math.random() * WATER_SPOUTERS.length)]);
          oceanRef.current?.startTankTransition(cur.theme);
          fetchCreatures().then((rows) => {
            setCreatures(
              rows.map((c) => {
                const gen = getPokemonGeneration(c.dexId);
                return c.isSample && gen !== null && cur.disabledGenerations.includes(gen)
                  ? { ...c, visible: false }
                  : c;
              })
            );
          });
        } else {
          window.location.reload();
        }
      } else if (code === 'KeyT' || key === 't') {
        e.preventDefault();
        const nextIdx = (timeOrder.indexOf(cur.timeMode) + 1) % timeOrder.length;
        update({ timeMode: timeOrder[nextIdx] });
      } else if (key === 'arrowright' || key === 'arrowleft') {
        e.preventDefault();
        const idx = themeOrder.indexOf(cur.theme);
        const nextIdx =
          key === 'arrowright'
            ? (idx + 1) % themeOrder.length
            : (idx - 1 + themeOrder.length) % themeOrder.length;
        update({ theme: themeOrder[nextIdx] });
      } else if (/^[1-8]$/.test(e.key)) {
        e.preventDefault();
        const targetTheme = themeOrder[Number(e.key) - 1];
        if (targetTheme) update({ theme: targetTheme });
      } else if (key === 'escape') {
        stageActionsRef.current?.closeCard();
        setFindGameActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetIdleTimer]);

  const handleToggleCreature = async (id: string, visible: boolean) => {
    setCreatures((prev) => prev.map((c) => (c.id === id ? { ...c, visible } : c)));
    await toggleCreatureVisibility(id, visible);
  };

  const handleToggleAllPokemon = (visible: boolean) => {
    const nextDisabled = visible ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
    setCreatures((prev) => prev.map((c) => (c.isSample ? { ...c, visible } : c)));
    const nextSettings = { ...loadSettings(), disabledGenerations: nextDisabled };
    saveSettings(nextSettings);
    setSettings(nextSettings);
  };

  const handleToggleGeneration = (gen: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, visible: boolean) => {
    // Synchronously read & write localStorage so rapid taps NEVER lose state to stale closures!
    const live = loadSettings();
    const currentSet = new Set(live.disabledGenerations);
    if (visible) currentSet.delete(gen);
    else currentSet.add(gen);
    const nextSettings = { ...live, disabledGenerations: Array.from(currentSet) };
    saveSettings(nextSettings);
    setSettings(nextSettings);
    setCreatures((prev) =>
      prev.map((c) =>
        c.isSample && getPokemonGeneration(c.dexId) === gen ? { ...c, visible } : c
      )
    );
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
    const nextSettings = { ...loadSettings(), disabledGenerations: [] };
    saveSettings(nextSettings);
    setSettings(nextSettings);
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

  // Subtle rhythmic footstep tremor & magma pulse while Groudon (#383) wades along the volcano horizon
  useEffect(() => {
    if (backdropTheme !== 'volcano' || volcanoTitanDex !== 383) return;
    const startMs = Date.now();
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const cyclePct = ((Date.now() - startMs) % 38000) / 38000;
      if (cyclePct >= 0.56 && cyclePct <= 0.86) {
        handleTriggerGlassShake();
      }
    }, 2400);
    return () => window.clearInterval(timer);
  }, [backdropTheme, volcanoTitanDex, handleTriggerGlassShake]);

  const handleSwapBackdropTheme = useCallback((nextTheme: AquariumTheme) => {
    setBackdropTheme((current) => {
      if (current === nextTheme) return current;
      setPrevBackdropTheme(current);
      setBackdropFadingIn(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setBackdropFadingIn(true);
        });
      });
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = window.setTimeout(() => {
        setPrevBackdropTheme(null);
      }, 950);
      return nextTheme;
    });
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
    if (pouring) {
      aquaAudio.playWaterfallBurst(1.95, 1);
    } else {
      setSpouterBoosted(false);
    }
  }, []);

  const handleSpouterVisibleChange = useCallback(
    (visible: boolean) => {
      setSpouterVisible(visible);
      if (visible) {
        aquaAudio.playPokemonCry(spouterDex, 0.5);
      }
    },
    [spouterDex]
  );

  const handleTapSpouter = useCallback(() => {
    setSpouterBoosted(true);
    oceanRef.current?.boostWaterfall();
    fgOceanRef.current?.boostWaterfall();
    aquaAudio.playBubblePop(1.65);
    aquaAudio.playWaterfallBurst(0.85, 1.35);
    window.setTimeout(() => setSpouterBoosted(false), 750);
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
        {/* DEDICATED SKY GRADIENT (z-0) so flying sky easter eggs (z-[1]) sit behind ALL OceanCanvas clouds, islands & volcano (z-[2])! */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[100%]"
          style={{
            background:
              effectiveTime === 'night'
                ? backdropTheme === 'volcano'
                  ? 'linear-gradient(to bottom, #0a0812 0%, #20121e 20%, #4a1e1c 42%, #0a1426 100%)'
                  : backdropTheme === 'sakura'
                  ? 'linear-gradient(to bottom, #241836 0%, #402648 18%, #2c3044 42%, #082032 100%)'
                  : backdropTheme === 'ruins'
                  ? 'linear-gradient(to bottom, #061822 0%, #0e3240 18%, #164852 42%, #061820 100%)'
                  : backdropTheme === 'mangrove'
                  ? 'linear-gradient(to bottom, #0a1a1c 0%, #143230 18%, #1e4234 42%, #081c1a 100%)'
                  : 'linear-gradient(to bottom, #040a1c 0%, #0a1a36 18%, #103056 42%, #061428 100%)'
                : effectiveTime === 'sunset'
                ? backdropTheme === 'volcano'
                  ? 'linear-gradient(to bottom, #3e1c30 0%, #a44034 18%, #ee7240 42%, #2a1820 100%)'
                  : backdropTheme === 'sakura'
                  ? 'linear-gradient(to bottom, #da80a4 0%, #faaea8 18%, #fed6c0 42%, #1e4038 100%)'
                  : backdropTheme === 'ruins'
                  ? 'linear-gradient(to bottom, #24485c 0%, #7a8868 18%, #d8b46e 42%, #104044 100%)'
                  : backdropTheme === 'mangrove'
                  ? 'linear-gradient(to bottom, #7a422e 0%, #d88446 18%, #f8cf7a 42%, #144a3c 100%)'
                  : 'linear-gradient(to bottom, #62347c 0%, #e86a5e 18%, #fdb870 42%, #1e3a5f 100%)'
                : backdropTheme === 'volcano'
                ? 'linear-gradient(to bottom, #26364e 0%, #5c5866 18%, #b68876 42%, #20303c 100%)'
                : backdropTheme === 'aurora'
                ? 'linear-gradient(to bottom, #0a2648 0%, #22608a 18%, #84d4e8 42%, #0f172a 100%)'
                : backdropTheme === 'sakura'
                ? 'linear-gradient(to bottom, #f4bcce 0%, #fedae2 18%, #f8f0ec 42%, #0f766e 100%)'
                : backdropTheme === 'ruins'
                ? 'linear-gradient(to bottom, #16788e 0%, #48b8c0 18%, #b8e8df 42%, #0e4a52 100%)'
                : backdropTheme === 'mangrove'
                ? 'linear-gradient(to bottom, #429892 0%, #98d4a8 18%, #f4ebc2 42%, #125848 100%)'
                : backdropTheme === 'winds_waves'
                ? 'linear-gradient(to bottom, #0ea5e9 0%, #38cefc 18%, #baf2ff 42%, #0369a1 100%)'
                : 'linear-gradient(to bottom, #0894e0 0%, #5cd0f8 18%, #c0eefc 42%, #0c4a6e 100%)',
          }}
        />

        {/* HIGH-RES RESPONSIVE WEBP BACKDROP (ultra-smooth feathered top mask + gentle wave bobbing + drain sync!) */}
        <div
          ref={backdropRef}
          className="pointer-events-none absolute inset-x-0 bottom-[-2%] z-[1] h-[79%] w-full will-change-transform"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 6%, rgba(0,0,0,0.58) 14%, rgba(0,0,0,0.9) 24%, black 32%, black 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 6%, rgba(0,0,0,0.58) 14%, rgba(0,0,0,0.9) 24%, black 32%, black 100%)',
          }}
        >
          {prevBackdropTheme && BACKDROP_BASES[prevBackdropTheme] && (
            <img
              src={`/backgrounds/${BACKDROP_BASES[prevBackdropTheme]}-1600.webp`}
              srcSet={`/backgrounds/${BACKDROP_BASES[prevBackdropTheme]}-1600.webp 1600w, /backgrounds/${BACKDROP_BASES[prevBackdropTheme]}-2560.webp 2560w, /backgrounds/${BACKDROP_BASES[prevBackdropTheme]}-3840.webp 3840w`}
              sizes="100vw"
              alt="前一個深海背景"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
          )}
          {baseName ? (
            <img
              key={baseName}
              src={`/backgrounds/${baseName}-1600.webp`}
              srcSet={`/backgrounds/${baseName}-1600.webp 1600w, /backgrounds/${baseName}-2560.webp 2560w, /backgrounds/${baseName}-3840.webp 3840w`}
              sizes="100vw"
              alt="深海背景"
              draggable={false}
              className={`relative h-full w-full object-cover object-center transition-opacity duration-[850ms] ease-in-out ${
                backdropFadingIn ? 'opacity-100' : 'opacity-0'
              }`}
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

        {/* 互動 4: Celebratory toast when discovering a hidden easter egg Pokémon! */}
        {easterToast && (
          <div
            className="pointer-events-none fixed left-1/2 z-[130] -translate-x-1/2 rounded-full border border-amber-300/70 bg-slate-950/90 px-4 py-2 text-sm font-black text-amber-200 shadow-2xl backdrop-blur-md"
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 62px)' }}
          >
            {easterToast}
          </div>
        )}

        {/* THEME EASTER EGG: 暮水鎮海域 — Sky Pelipper (#279) + Wingull (#278) + Deep Lapras (#131) */}
        {backdropTheme === 'dave_pixel' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('大嘴鷗', 279)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[5.5%] z-[1] w-[62px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/279.gif"
                alt="大嘴鷗"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.55) brightness(0.92) contrast(0.88)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('長翅鷗', 278)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[2.5%] z-[1] w-[42px]"
              style={{ animationDelay: '-16s' }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/278.gif"
                alt="長翅鷗"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.6) brightness(0.95) contrast(0.86)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('拉普拉斯', 131)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[59%] z-[1] w-[14vw] max-w-[165px] min-w-[96px]"
            >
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
            {/* 4-Layer Depth: Far inner-cave reef ledges inside the archway (fades out cleanly during drain/refill!) */}
            <img
              src="/backgrounds/reef-far-ledges.webp"
              alt=""
              draggable={false}
              className={`pointer-events-none absolute inset-x-0 bottom-[-2%] z-[1] h-[79%] w-full object-cover object-center transition-opacity duration-300 ${
                isTransitioning ? 'opacity-0' : 'opacity-100'
              }`}
            />
          </>
        )}

        {/* THEME EASTER EGG: 熱帶潟湖海 — Distant Sky Lugia (#249) OPAQUE grayscale behind islands/palm/clouds + Deep Manaphy (#490) */}
        {backdropTheme === 'winds_waves' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('洛奇亞', 249)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[6.5%] z-[1] w-[86px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/249.gif"
                alt="洛奇亞"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.6) brightness(0.9) contrast(0.88)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('瑪納霏', 490)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[56%] z-[1] w-[58px]"
            >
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

        {/* THEME EASTER EGG: 雙子島冰窟 — Sky Cryogonal (#615) + Froslass (#478) + Deep Suicune (#245) */}
        {backdropTheme === 'aurora' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('幾何雪花', 615)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[5%] z-[1] w-[66px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/615.gif"
                alt="幾何雪花"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.45) brightness(0.95) contrast(0.9)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('雪妖女', 478)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[44%] z-[1] w-[64px]"
              style={{ animationDelay: '-22s' }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/478.gif"
                alt="雪妖女"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'brightness(0.75) drop-shadow(0 0 14px rgba(186,230,253,0.75))',
                }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('水君', 245)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[58%] z-[1] w-[110px]"
            >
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

        {/* THEME EASTER EGG: 釜炎鎮秘泉 — Sky Altaria (#334) + Ethereal Mew (#151) */}
        {backdropTheme === 'sakura' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('七夕青鳥', 334)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[4%] z-[1] w-[78px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/334.gif"
                alt="七夕青鳥"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.42) brightness(0.95) contrast(0.9)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('夢幻', 151)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[46%] z-[1] w-[62px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/151.gif"
                alt="夢幻"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'drop-shadow(0 0 18px rgba(249,168,212,0.7))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 合眾海底遺跡 — Unown (#201) + Relicanth (#369) + Manaphy (#490) */}
        {backdropTheme === 'ruins' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('未知圖騰', 201)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[32%] z-[1] w-[52px]"
              style={{ animationDelay: '-18s' }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/201.gif"
                alt="未知圖騰"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  filter: 'drop-shadow(0 0 12px rgba(251,191,36,0.55))',
                }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('古空棘魚', 369)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[62%] z-[1] w-[88px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/369.gif"
                alt="古空棘魚"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'brightness(0.58) sepia(0.28) drop-shadow(0 0 14px rgba(56,189,248,0.4))',
                }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('瑪納霏', 490)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[44%] z-[1] w-[56px]"
              style={{ animationDelay: '-34s' }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/490.gif"
                alt="瑪納霏"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'drop-shadow(0 0 14px rgba(56,189,248,0.6))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 波尼島紅樹林 — Sky Tapu Fini (#788) + Wishiwashi (#746) + Deep Wailord (#321) */}
        {backdropTheme === 'mangrove' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('卡璞・鰭鰭', 788)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[3.8%] z-[1] w-[72px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/788.gif"
                alt="卡璞・鰭鰭"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.45) brightness(0.96) contrast(0.9)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('弱丁魚', 746)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[46%] z-[1] flex items-center gap-1"
              style={{ animationDelay: '-14s' }}
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/746.gif"
                alt="弱丁魚"
                draggable={false}
                className="aqua-pixelated w-[34px] h-auto"
                style={{ transform: 'scaleX(-1)' }}
              />
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/746.gif"
                alt="弱丁魚"
                draggable={false}
                className="aqua-pixelated w-[28px] h-auto -mt-4"
                style={{ transform: 'scaleX(-1)' }}
              />
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/746.gif"
                alt="弱丁魚"
                draggable={false}
                className="aqua-pixelated w-[30px] h-auto mt-3"
                style={{ transform: 'scaleX(-1)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('吼鯨王', 321)}
              className="aqua-deep-easter pointer-events-auto cursor-pointer absolute top-[56%] z-[1] w-[148px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/321.gif"
                alt="吼鯨王"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{
                  transform: 'scaleX(-1)',
                  filter: 'drop-shadow(0 0 18px rgba(45,212,191,0.35))',
                }}
              />
            </div>
          </>
        )}

        {/* THEME EASTER EGG: 深海火山 — Sky Moltres (#146) OPAQUE grayscale behind volcanic cone & steam! */}
        {backdropTheme === 'volcano' && (
          <div
            onPointerDown={() => handleDiscoverEasterEgg('火焰鳥', 146)}
            className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[5%] z-[1] w-[94px]"
          >
            <img
              src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/146.gif"
              alt="火焰鳥"
              draggable={false}
              className="aqua-pixelated w-full h-auto"
              style={{ filter: 'grayscale(0.55) brightness(0.9) contrast(0.9)' }}
            />
          </div>
        )}

        {/* THEME EASTER EGG: 豐緣深淵 — Distant Sky Rayquaza (#384) + Deep Kyogre (#382)! */}
        {backdropTheme === 'abyss' && (
          <>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('烈空坐', 384)}
              className="aqua-sky-easter pointer-events-auto cursor-pointer absolute top-[3.5%] z-[1] w-[108px]"
            >
              <img
                src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/384.gif"
                alt="烈空坐"
                draggable={false}
                className="aqua-pixelated w-full h-auto"
                style={{ filter: 'grayscale(0.65) brightness(0.8) contrast(0.9)' }}
              />
            </div>
            <div
              onPointerDown={() => handleDiscoverEasterEgg('蓋歐卡', 382)}
              className="aqua-kyogre-glide pointer-events-auto cursor-pointer absolute top-[30%] z-[1] w-[66vw] max-w-[810px] min-w-[420px]"
            >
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
                    'brightness(0.22) saturate(0.75) drop-shadow(0 0 18px rgba(14, 165, 233, 0.28))',
                }}
              />
              {/* Softly glowing breathing eye locked pixel-accurately to 382.gif (36.4%, 63.2%) */}
              <div
                className="aqua-kyogre-eye pointer-events-none absolute h-6 w-6 sm:h-7 sm:w-7 rounded-full"
                style={{
                  left: '36.4%',
                  top: '63.2%',
                  background:
                    'radial-gradient(circle, rgba(254,249,195,0.98) 0%, rgba(251,146,60,0.75) 38%, rgba(56,189,248,0.22) 70%, transparent 100%)',
                }}
              />
            </div>
          </div>
          </>
        )}

        {/* MYSTERIOUS ANIMATED VOLCANO TITAN: randomly Groudon (#383) or Heatran (#485)! */}
        {backdropTheme === 'volcano' && (
          <div
            onPointerDown={() =>
              handleDiscoverEasterEgg(volcanoTitanDex === 383 ? '固拉多' : '席多藍恩', volcanoTitanDex)
            }
            onAnimationIteration={() =>
              setVolcanoTitanDex((prev) => (Math.random() > 0.35 ? (prev === 383 ? 485 : 383) : prev))
            }
            className={`aqua-volcano-titan pointer-events-auto cursor-pointer absolute z-[1] ${
              volcanoTitanDex === 383
                ? 'bottom-[73.5%] w-[36vw] max-w-[440px] min-w-[210px]'
                : 'bottom-[73.5%] w-[24vw] max-w-[300px] min-w-[150px]'
            }`}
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
                    'brightness(0.22) saturate(1.2) blur(0.8px) drop-shadow(0 0 18px rgba(249, 115, 22, 0.35))',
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

        {/* NIGHT SKY GHOST POKÉMON wandering playfully BEHIND clouds & islands (opaque atmospheric grayscale-violet!) */}
        {effectiveTime === 'night' && (
          <div
            onPointerDown={() =>
              handleDiscoverEasterEgg(
                ghostDex === 92 ? '鬼斯' : ghostDex === 93 ? '鬼斯通' : '夢妖',
                ghostDex
              )
            }
            onAnimationIteration={() =>
              setGhostDex(NIGHT_GHOSTS[Math.floor(Math.random() * NIGHT_GHOSTS.length)])
            }
            className="aqua-ghost-wander pointer-events-auto cursor-pointer absolute top-[5.5%] z-[1] w-[64px]"
          >
            <img
              src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${ghostDex}.gif`}
              alt="夜晚遊蕩的幽靈寶可夢"
              draggable={false}
              className="aqua-pixelated w-full h-auto"
              style={{
                transform: 'scaleX(-1)',
                filter: 'grayscale(0.35) brightness(0.88) drop-shadow(0 0 10px rgba(192,132,252,0.55))',
              }}
            />
          </div>
        )}

        {/* WATER-SPOUTING POKÉMON strictly clipped above waterline with responsive max-h so head NEVER gets cropped! */}
        {(() => {
          const spMeta = WATER_SPOUTER_CONFIG[spouterDex] ?? WATER_SPOUTER_CONFIG[7];
          return (
            <>
              {/* Iconic Move Speech Bubble placed BELOW the spouter Pokémon so it never covers the sprite! */}
              <div
                className={`pointer-events-none fixed right-3 z-[40] rounded-2xl border-2 border-sky-300/90 bg-slate-950/88 px-3 py-1.5 text-xs font-black text-white shadow-xl backdrop-blur-md transition-all duration-300 ${
                  spouterVisible ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-2 opacity-0 scale-90'
                }`}
                style={{ top: 'calc(25.5% + 10px)' }}
              >
                <span className="text-amber-300">{spMeta.name}</span> 使出「
                <span className="text-sky-300">{spMeta.move}</span>」！
                {spouterBoosted && (
                  <span className="ml-1.5 text-pink-300">💙 火力全開！</span>
                )}
              </div>

              <div className="pointer-events-none absolute inset-x-0 top-0 z-[25] h-[25.5%] overflow-hidden">
                <div
                  onPointerDown={spouterVisible ? handleTapSpouter : undefined}
                  className={`pointer-events-auto absolute right-[3%] bottom-0 flex h-full items-end justify-center transition-all duration-500 ease-out cursor-pointer ${
                    spouterVisible
                      ? 'translate-x-0 opacity-100 scale-100'
                      : 'translate-x-[130%] opacity-0 scale-95 pointer-events-none'
                  }`}
                >
                  <div
                    className={
                      isPouringWater
                        ? 'aqua-spouter-recoil flex h-full items-end'
                        : spouterVisible
                        ? 'aqua-spouter-charge flex h-full items-end'
                        : 'flex h-full items-end'
                    }
                  >
                    <img
                      src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${spouterDex}.gif`}
                      alt={`${spMeta.name} 補水中`}
                      draggable={false}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fb) return;
                        img.dataset.fb = '1';
                        img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${spouterDex}.gif`;
                      }}
                      style={{
                        transform: `translate(${spMeta.tx}, ${spMeta.ty})`,
                      }}
                      className="aqua-pixelated max-h-[94%] w-auto max-w-[140px] sm:max-w-[180px] object-contain drop-shadow-[0_6px_18px_rgba(125,211,252,0.9)]"
                    />
                  </div>
                </div>
              </div>
            </>
          );
        })()}

        {/* LAYERS 1–3: Sky, Diverse Clouds, Horizon, Sun/Moon, Drain/Refill Waterline, Soft Rays & Caustics */}
        <OceanCanvas
          ref={oceanRef}
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          floatingPropCount={settings.floatingPropCount}
          powerSaveMode={settings.powerSaveMode}
          transparentSky
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          backdropRef={backdropRef}
          midgroundRef={midgroundRef}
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
          actionsRef={stageActionsRef}
          midgroundRef={midgroundRef}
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
