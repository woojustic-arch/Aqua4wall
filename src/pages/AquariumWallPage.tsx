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
  loadSettings,
  restoreSampleCreatures,
  saveSettings,
  subscribeToCreatures,
  toggleCreatureVisibility,
  updateCreature,
} from '../services/aquariumStore';
import { aquaAudio } from '../utils/audio';

const BACKDROP_BASES: Record<AquariumTheme, string> = {
  dave_pixel: 'reef-day',
  winds_waves: 'tropical-lagoon',
  abyss: 'abyss-trench',
};

interface AquariumWallPageProps {
  onNavigateUpload: () => void;
}

export const AquariumWallPage: React.FC<AquariumWallPageProps> = ({ onNavigateUpload }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const shakeWrapRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const oceanRef = useRef<OceanCanvasHandle>(null);
  const idleTimerRef = useRef<number | null>(null);
  const parallaxRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const waterLevelPctRef = useRef<number>(WATERLINE_RATIO * 100);

  const [settings, setSettings] = useState<AquariumSettings>(() => loadSettings());
  // Separate displayed backdrop theme so it swaps cleanly halfway through the refill animation!
  const [backdropTheme, setBackdropTheme] = useState<AquariumTheme>(() => loadSettings().theme);
  const [transitionTrigger, setTransitionTrigger] = useState(0);

  const [effectiveTime, setEffectiveTime] = useState<TimeOfDay>(() =>
    resolveTimeOfDay(loadSettings().timeMode)
  );
  const [creatures, setCreatures] = useState<Creature[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [findGameActive, setFindGameActive] = useState(false);

  const { hasUpdate, reloadPage } = useVersionCheck();
  const isTankDirty = hasUpdate || previewDirty;

  // Trigger dramatic 2.5s tank drain & refill on initial load!
  useEffect(() => {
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

    return () => {
      mounted = false;
      unsub();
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
  }, []);

  const handleSpawnBubble = useCallback(
    (xPct: number, yPct: number, count = 1, sizeScale = 1) => {
      oceanRef.current?.spawnBubble(xPct, yPct, count, sizeScale);
    },
    []
  );

  const handleTriggerGlassShake = useCallback(() => {
    const el = shakeWrapRef.current;
    if (!el) return;
    el.classList.remove('aqua-glass-shake');
    void el.offsetWidth;
    el.classList.add('aqua-glass-shake');
  }, []);

  const handleSwapBackdropTheme = useCallback((nextTheme: AquariumTheme) => {
    setBackdropTheme(nextTheme);
  }, []);

  const handleTransitionComplete = useCallback(() => {
    setTransitionTrigger((n) => n + 1);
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
        {/* HIGH-RES RESPONSIVE WEBP BACKDROP (feathered top mask + gentle wave bobbing + drain sync!) */}
        <div
          ref={backdropRef}
          className="pointer-events-none absolute inset-x-0 bottom-[-2%] z-0 h-[87%] w-full will-change-transform"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 6%, rgba(0,0,0,0.92) 15%, black 22%, black 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 6%, rgba(0,0,0,0.92) 15%, black 22%, black 100%)',
          }}
        >
          <img
            src={`/backgrounds/${baseName}-1600.webp`}
            srcSet={`/backgrounds/${baseName}-1600.webp 1600w, /backgrounds/${baseName}-2560.webp 2560w, /backgrounds/${baseName}-3840.webp 3840w`}
            sizes="100vw"
            alt="深海背景"
            draggable={false}
            className="h-full w-full object-cover object-center transition-opacity duration-500"
          />
        </div>

        {/* REAL OFFICIAL KYOGRE ARTWORK SILHOUETTE in Abyssal Trench (eye glows every 20s!) */}
        {backdropTheme === 'abyss' && (
          <div className="aqua-kyogre-glide pointer-events-none absolute left-1/2 top-[52%] z-[1] w-[44vw] max-w-[560px] min-w-[260px]">
            <div className="relative w-full">
              <img
                src="/backgrounds/kyogre.png"
                alt="蓋歐卡剪影"
                draggable={false}
                className="w-full h-auto opacity-85"
                style={{
                  filter:
                    'brightness(0.08) contrast(1.4) drop-shadow(0 0 28px rgba(14, 165, 233, 0.25))',
                }}
              />
              {/* Softly glowing eye aligned precisely to Kyogre's official artwork eye (26.2%, 55.6%) */}
              <div
                className="aqua-kyogre-eye pointer-events-none absolute h-7 w-7 rounded-full"
                style={{
                  left: '26.2%',
                  top: '55.6%',
                  background:
                    'radial-gradient(circle, rgba(254,240,138,0.98) 0%, rgba(251,146,60,0.72) 38%, rgba(56,189,248,0.18) 70%, transparent 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* LAYERS 1–3: Sky, Diverse Clouds, Horizon, Sun/Moon, Drain/Refill Waterline, Soft Rays & Caustics */}
        <OceanCanvas
          ref={oceanRef}
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          floatingPropCount={settings.floatingPropCount}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          backdropRef={backdropRef}
          onSwapBackdropTheme={handleSwapBackdropTheme}
          onTransitionComplete={handleTransitionComplete}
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
          onToggleFindGame={() => setFindGameActive((v) => !v)}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          onClearNewId={() => setNewlyAddedId(null)}
          onUserInteract={resetIdleTimer}
          onTriggerSplash={handleTriggerSplash}
          onTriggerGlassShake={handleTriggerGlassShake}
          onSpawnBubble={handleSpawnBubble}
        />

        {/* LAYER 5: Foreground Soft-Blur Organic Kelp & Giant Bubbles (IN FRONT of creatures!) */}
        <OceanCanvas
          theme={backdropTheme}
          timeOfDay={effectiveTime}
          floatingPropCount={0}
          parallaxRef={parallaxRef}
          waterLevelPctRef={waterLevelPctRef}
          onSwapBackdropTheme={handleSwapBackdropTheme}
          onTransitionComplete={handleTransitionComplete}
          foregroundOnly
        />

        {/* Brand Mark with Magikarp Icon */}
        <div
          className={`pointer-events-none fixed top-3.5 left-4 z-[95] flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/35 px-3 py-1 backdrop-blur-md transition-all duration-500 ${
            uiVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
          }`}
        >
          <img
            src="/icon-192.png"
            alt="親子水族館"
            className="aqua-pixelated h-5 w-5 rounded-full"
          />
          <span className="font-display text-sm font-black tracking-wide text-white drop-shadow">
            親子水族館
          </span>
        </div>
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
