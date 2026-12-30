import React, { useCallback, useEffect, useRef, useState } from 'react';
import { OceanCanvas, OceanCanvasHandle } from '../components/OceanCanvas';
import { AquariumStage } from '../components/AquariumStage';
import { ControlOverlays } from '../components/ControlOverlays';
import { DirtyTankOverlay } from '../components/DirtyTankOverlay';
import { useVersionCheck } from '../hooks/useVersionCheck';
import {
  AquariumSettings,
  Creature,
  CreatureSize,
  FacingDirection,
  GrowthCurveHours,
  MovementMode,
  TimeOfDay,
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

interface AquariumWallPageProps {
  onNavigateUpload: () => void;
}

export const AquariumWallPage: React.FC<AquariumWallPageProps> = ({ onNavigateUpload }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const oceanRef = useRef<OceanCanvasHandle>(null);
  const idleTimerRef = useRef<number | null>(null);
  const parallaxRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [settings, setSettings] = useState<AquariumSettings>(() => loadSettings());
  const [effectiveTime, setEffectiveTime] = useState<TimeOfDay>(() =>
    resolveTimeOfDay(loadSettings().timeMode)
  );
  const [creatures, setCreatures] = useState<Creature[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [findGameActive, setFindGameActive] = useState(false);
  const [glassShakeKey, setGlassShakeKey] = useState(0);

  const { hasUpdate, reloadPage } = useVersionCheck();
  const isTankDirty = hasUpdate || previewDirty;

  // Mouse & mobile gyroscope parallax driver (-1..1)
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      parallaxRef.current.x = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      parallaxRef.current.y = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1));
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      parallaxRef.current.x = Math.max(-1, Math.min(1, e.gamma / 30));
      parallaxRef.current.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    };
  }, []);

  // Auto day/night resolution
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

  const handleTriggerGlassShake = useCallback(() => {
    setGlassShakeKey((k) => k + 1);
  }, []);

  const isPortraitFrame = settings.orientation === 'portrait';

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-slate-950"
    >
      {/* Adaptive Aquarium Container + 1px glass-knock shake wrapper */}
      <div
        key={glassShakeKey > 0 ? `shake-${glassShakeKey}` : 'stable'}
        className={`relative overflow-hidden transition-all duration-500 ${
          glassShakeKey > 0 ? 'aqua-glass-shake' : ''
        } ${
          isPortraitFrame
            ? 'h-full max-h-[100vh] aspect-[9/16] max-w-full rounded-none sm:rounded-[32px] sm:border-4 sm:border-white/20 sm:shadow-[0_0_80px_rgba(14,165,233,0.35)]'
            : 'h-full w-full'
        }`}
      >
        {/* LAYERS 1–3: Sky, Islands, Ridges, God Rays, Caustics, Mid Coral & Water */}
        <OceanCanvas
          ref={oceanRef}
          theme={settings.theme}
          timeOfDay={effectiveTime}
          parallaxRef={parallaxRef}
        />

        {/* LAYER 4: Creatures (Depth 0..1), Berries, Ripples, Pokédex Card & Find Game */}
        <AquariumStage
          creatures={creatures}
          theme={settings.theme}
          showCreatures={settings.showCreatures}
          maxVisibleCreatures={settings.maxVisibleCreatures}
          uiVisible={uiVisible}
          newlyAddedId={newlyAddedId}
          findGameActive={findGameActive}
          onToggleFindGame={() => setFindGameActive((v) => !v)}
          parallaxRef={parallaxRef}
          onClearNewId={() => setNewlyAddedId(null)}
          onUserInteract={resetIdleTimer}
          onTriggerSplash={handleTriggerSplash}
          onTriggerGlassShake={handleTriggerGlassShake}
        />

        {/* LAYER 5: Foreground Blurred Seaweed/Reef Edge & Giant Bubbles (IN FRONT of creatures!) */}
        <OceanCanvas
          theme={settings.theme}
          timeOfDay={effectiveTime}
          parallaxRef={parallaxRef}
          foregroundOnly
        />

        {/* Brand Mark with Magikarp Icon (cleanly in sky band) */}
        <div
          className={`pointer-events-none fixed top-3.5 left-4 z-40 flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/35 px-3 py-1 backdrop-blur-md transition-all duration-500 ${
            uiVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
          }`}
        >
          <img
            src="/icon-192.png"
            alt="AquaWall"
            className="aqua-pixelated h-5 w-5 rounded-full"
          />
          <span className="font-display text-sm font-black tracking-wide text-white drop-shadow">
            AquaWall
          </span>
        </div>
      </div>

      {/* Controls, Drawers, Find Game Button & QR Modal */}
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

      {/* Dirty Algae Glass + Trainer Water Change Prompt */}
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
