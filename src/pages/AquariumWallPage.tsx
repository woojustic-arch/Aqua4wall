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

  const [settings, setSettings] = useState<AquariumSettings>(() => loadSettings());
  const [effectiveTime, setEffectiveTime] = useState<TimeOfDay>(() =>
    resolveTimeOfDay(loadSettings().timeMode)
  );
  const [creatures, setCreatures] = useState<Creature[]>([]);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewDirty, setPreviewDirty] = useState(false);

  const { hasUpdate, reloadPage } = useVersionCheck();
  const isTankDirty = hasUpdate || previewDirty;

  // Resolve auto/manual day & night and re-check every minute when on 'auto'
  useEffect(() => {
    setEffectiveTime(resolveTimeOfDay(settings.timeMode));
    if (settings.timeMode !== 'auto') return;
    const timer = window.setInterval(() => {
      setEffectiveTime(resolveTimeOfDay('auto'));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [settings.timeMode]);

  // Sync audio engine state
  useEffect(() => {
    aquaAudio.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Initial load (with 2–3 random shinies!) + live Realtime subscription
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

  // 5-second idle auto-hide mechanism
  const resetIdleTimer = useCallback(() => {
    setUiVisible(true);
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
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

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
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
      // Fullscreen API may be restricted on some mobile browsers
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

  const isPortraitFrame = settings.orientation === 'portrait';

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-slate-950"
    >
      {/* Adaptive Aquarium Container: full bleed landscape OR centered 9:16 portrait stage */}
      <div
        className={`relative overflow-hidden transition-all duration-500 ${
          isPortraitFrame
            ? 'h-full max-h-[100vh] aspect-[9/16] max-w-full rounded-none sm:rounded-[32px] sm:border-4 sm:border-white/20 sm:shadow-[0_0_80px_rgba(14,165,233,0.35)]'
            : 'h-full w-full'
        }`}
      >
        {/* Real-time HTML5 Canvas Ocean, Sky Surface, Islands, Message Bottle & Splashes */}
        <OceanCanvas ref={oceanRef} theme={settings.theme} timeOfDay={effectiveTime} />

        {/* Interactive Animated Pokémon & Hand-Drawn Creatures */}
        <AquariumStage
          creatures={creatures}
          theme={settings.theme}
          showCreatures={settings.showCreatures}
          uiVisible={uiVisible}
          newlyAddedId={newlyAddedId}
          onClearNewId={() => setNewlyAddedId(null)}
          onUserInteract={resetIdleTimer}
          onTriggerSplash={handleTriggerSplash}
        />

        {/* Brand Mark sits cleanly in the sky above the waterline */}
        <div
          className={`pointer-events-none fixed top-3.5 left-4 z-30 flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/35 px-3.5 py-1.5 backdrop-blur-md transition-all duration-500 ${
            uiVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
          }`}
        >
          <span className="text-base">{settings.theme === 'dave_pixel' ? '👾' : '🌊'}</span>
          <span className="font-display text-sm font-black tracking-wide text-white drop-shadow">
            AquaWall
          </span>
        </div>
      </div>

      {/* Controls, Drawers, and QR Code Modal */}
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
        previewDirty={previewDirty}
        onTogglePreviewDirty={() => setPreviewDirty((v) => !v)}
      />

      {/* Dirty Algae Glass + Trainer Water Change Prompt when new version detected */}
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
