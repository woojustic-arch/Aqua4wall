import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Fish,
  X,
  QrCode,
  Trash2,
  Sun,
  Sunset,
  Moon,
  Clock,
  Volume2,
  VolumeX,
  Monitor,
  Smartphone,
  RotateCcw,
  Copy,
  Check,
  ExternalLink,
  Cloud,
  HardDrive,
  Pencil,
  ArrowLeft,
  ArrowRight,
  Save,
  Sparkles,
  Search,
  Info,
  Camera,
  ImagePlus,
  ChevronDown,
  ChevronUp,
  Battery,
  BatteryCharging,
} from 'lucide-react';
import {
  AquariumSettings,
  AquariumTheme,
  Creature,
  CreatureSize,
  FacingDirection,
  MOVEMENT_MODES,
  MOVEMENT_MODE_MAP,
  MovementMode,
  SIZE_META,
  THEME_META,
  TimeMode,
  TimeOfDay,
} from '../types/aquarium';
import { getCreatureSpriteUrls, getPixelAnimatedUrl, getPokemonGeneration, getShowdownAnimatedUrl } from '../data/builtInCreatures';
import { isSupabaseConfigured } from '../services/aquariumStore';

interface ControlOverlaysProps {
  uiVisible: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  settings: AquariumSettings;
  effectiveTime: TimeOfDay;
  onUpdateSettings: (patch: Partial<AquariumSettings>) => void;
  creatures: Creature[];
  onToggleCreature: (id: string, visible: boolean) => void;
  onToggleAllPokemon: (visible: boolean) => void;
  onToggleGeneration: (gen: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, visible: boolean) => void;
  onToggleShiny: (id: string, isShiny: boolean) => void;
  onUpdateCreature: (
    id: string,
    patch: {
      name?: string;
      movementMode?: MovementMode;
      size?: CreatureSize;
      facingDirection?: FacingDirection;
    }
  ) => void;
  onDeleteCreature: (id: string) => void;
  onRestoreSamples: () => void;
  onOpenUpload: (file?: File) => void;
  findGameActive: boolean;
  onToggleFindGame: () => void;
  previewDirty: boolean;
  onTogglePreviewDirty: () => void;
}

const TIME_CYCLE: TimeMode[] = ['auto', 'day', 'sunset', 'night'];
const TIME_LABELS: Record<TimeMode, string> = {
  auto: '自動時間光影',
  day: '白天模式',
  sunset: '黃昏模式',
  night: '黑夜模式',
};

const PokeballIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5h-19A9.5 9.5 0 0 1 12 2.5Z"
      fill="#ef4444"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M2.5 12h19a9.5 9.5 0 0 1-19 0Z"
      fill="#f8fafc"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="3.2" fill="#f8fafc" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
  </svg>
);

export const ControlOverlays: React.FC<ControlOverlaysProps> = ({
  uiVisible,
  isFullscreen,
  onToggleFullscreen,
  settings,
  effectiveTime,
  onUpdateSettings,
  creatures,
  onToggleCreature,
  onToggleAllPokemon,
  onToggleGeneration,
  onToggleShiny,
  onUpdateCreature,
  onDeleteCreature,
  onRestoreSamples,
  onOpenUpload,
  findGameActive,
  onToggleFindGame,
  previewDirty,
  onTogglePreviewDirty,
}) => {
  const [menuExpanded, setMenuExpanded] = useState(false);
  const [customDrawerOpen, setCustomDrawerOpen] = useState(false);
  const drawerCameraRef = useRef<HTMLInputElement>(null);
  const drawerGalleryRef = useRef<HTMLInputElement>(null);
  const [pokemonDrawerOpen, setPokemonDrawerOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  // Auto-collapse toolbar menu when clicking anywhere outside it
  useEffect(() => {
    if (!menuExpanded) return;
    const onOutsideDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setMenuExpanded(false);
      }
    };
    window.addEventListener('pointerdown', onOutsideDown);
    return () => window.removeEventListener('pointerdown', onOutsideDown);
  }, [menuExpanded]);

  // Auto-close top-left Theme Switcher popover when clicking anywhere outside it
  useEffect(() => {
    if (!themeMenuOpen) return;
    const onOutsideDown = (e: PointerEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsideDown);
    return () => window.removeEventListener('pointerdown', onOutsideDown);
  }, [themeMenuOpen]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editMode, setEditMode] = useState<MovementMode>('swimmer');
  const [editSize, setEditSize] = useState<CreatureSize>('M');
  const [editFacing, setEditFacing] = useState<FacingDirection>('right');

  const customFish = creatures.filter((c) => !c.isSample);
  const pokemonList = creatures.filter((c) => c.isSample);
  const anyPokemonVisible = pokemonList.some((c) => c.visible);

  const closeAllPanels = () => {
    setCustomDrawerOpen(false);
    setPokemonDrawerOpen(false);
    setThemeMenuOpen(false);
    setInfoOpen(false);
  };

  const startEdit = (creature: Creature) => {
    setEditingId(creature.id);
    setEditName(creature.name);
    setEditMode(creature.movementMode);
    setEditSize(creature.size);
    setEditFacing(creature.facingDirection ?? 'right');
  };

  const commitEdit = () => {
    if (!editingId) return;
    onUpdateCreature(editingId, {
      name: editName.trim().slice(0, 12) || '深海小夥伴',
      movementMode: editMode,
      size: editSize,
      facingDirection: editFacing,
    });
    setEditingId(null);
  };

  const handleCycleTimeMode = () => {
    const idx = TIME_CYCLE.indexOf(settings.timeMode);
    const next = TIME_CYCLE[(idx + 1) % TIME_CYCLE.length];
    onUpdateSettings({ timeMode: next });
  };

  const handleToggleOrientation = () => {
    onUpdateSettings({
      orientation: settings.orientation === 'landscape' ? 'portrait' : 'landscape',
    });
  };

  const uploadUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/upload` : 'https://example.com/upload';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(uploadUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const anyPanelOpen = customDrawerOpen || pokemonDrawerOpen || themeMenuOpen || qrOpen || infoOpen;
  const toolbarVisible = uiVisible || anyPanelOpen || menuExpanded;

  // Desktop keyboard shortcuts for UI drawers, info cheatsheet & Esc close
  useEffect(() => {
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
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        closeAllPanels();
      } else if (key === 'p') {
        e.preventDefault();
        setPokemonDrawerOpen((v) => {
          const next = !v;
          if (next) closeAllPanels();
          return next;
        });
      } else if (key === 'u') {
        e.preventDefault();
        setCustomDrawerOpen((v) => {
          const next = !v;
          if (next) closeAllPanels();
          return next;
        });
      } else if (key === 'i' || e.key === '?') {
        e.preventDefault();
        setInfoOpen((v) => {
          const next = !v;
          if (next) closeAllPanels();
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const renderTimeIcon = () => {
    switch (settings.timeMode) {
      case 'day':
        return <Sun className="h-4 w-4 text-amber-300" />;
      case 'sunset':
        return <Sunset className="h-4 w-4 text-orange-300" />;
      case 'night':
        return <Moon className="h-4 w-4 text-indigo-200" />;
      default:
        return <Clock className="h-4 w-4 text-sky-200" />;
    }
  };

  const renderCreatureRow = (creature: Creature) => {
    const modeMeta = MOVEMENT_MODE_MAP[creature.movementMode];
    const sizeMeta = SIZE_META[creature.size];
    const sprites = getCreatureSpriteUrls(creature);
    const isEditing = editingId === creature.id;

    if (isEditing) {
      return (
        <div
          key={creature.id}
          className="space-y-2.5 rounded-2xl border border-sky-400/60 bg-slate-800/95 p-3 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-950/70 p-1">
              <img
                src={sprites.primary}
                alt={creature.name}
                className={`max-h-full max-w-full object-contain ${
                  sprites.isPixel ? 'aqua-pixelated' : ''
                }`}
              />
            </div>
            <input
              type="text"
              maxLength={12}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-slate-900 px-3 py-1.5 text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
              placeholder="生物名稱"
            />
          </div>

          <div>
            <div className="mb-1 text-[10px] font-bold text-sky-200/80">移動方式</div>
            <select
              value={editMode}
              onChange={(e) => setEditMode(e.target.value as MovementMode)}
              className="w-full rounded-xl border border-white/20 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white focus:border-sky-400 focus:outline-none"
            >
              {MOVEMENT_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.animal}・{m.label}（{m.zoneLabel}）
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="mb-1 text-[10px] font-bold text-sky-200/80">體型大小</div>
              <div className="grid grid-cols-3 gap-1">
                {(['S', 'M', 'L'] as CreatureSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setEditSize(sz)}
                    className={`rounded-lg py-1 text-xs font-black transition cursor-pointer ${
                      editSize === sz
                        ? 'bg-sky-500 text-white'
                        : 'bg-white/10 text-white/75 hover:bg-white/20'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-bold text-sky-200/80">原圖朝向</div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setEditFacing('left')}
                  className={`flex items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-bold transition cursor-pointer ${
                    editFacing === 'left'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  <ArrowLeft className="h-3 w-3" />左
                </button>
                <button
                  type="button"
                  onClick={() => setEditFacing('right')}
                  className={`flex items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-bold transition cursor-pointer ${
                    editFacing === 'right'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  右<ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-white/20 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={commitEdit}
              className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-400 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              儲存
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={creature.id}
        className={`flex items-center gap-2 rounded-2xl border p-2 transition ${
          creature.visible
            ? 'border-white/15 bg-white/10'
            : 'border-white/10 bg-white/5 opacity-50'
        }`}
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-950/60 p-1">
          <img
            src={sprites.primary}
            alt={creature.name}
            onError={(e) => {
              e.currentTarget.src = sprites.fallback2;
            }}
            className={`max-h-full max-w-full object-contain ${
              sprites.isPixel ? 'aqua-pixelated' : ''
            }`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 truncate text-sm font-bold text-white">
            {creature.isShiny && <span className="text-amber-300">✨</span>}
            <span className="truncate">{creature.name}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-sky-200/85">
            <span
              className="rounded-full px-1.5 py-0.5 font-semibold text-slate-950"
              style={{ backgroundColor: modeMeta.accentColor }}
            >
              {modeMeta.label}
            </span>
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 font-bold">
              {sizeMeta.shortLabel}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {creature.dexId && (
            <button
              type="button"
              title={creature.isShiny ? '切換為一般色' : '切換為色違 ✨'}
              onClick={() => onToggleShiny(creature.id, !creature.isShiny)}
              className={`rounded-lg p-1.5 transition cursor-pointer ${
                creature.isShiny
                  ? 'bg-amber-400/25 text-amber-300 hover:bg-amber-400/40'
                  : 'text-white/45 hover:bg-white/15 hover:text-amber-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            title="編輯設定"
            onClick={() => startEdit(creature)}
            className="rounded-lg p-1.5 text-sky-300 transition hover:bg-sky-500/25 hover:text-sky-100 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={creature.visible ? '隱藏' : '顯示'}
            onClick={() => onToggleCreature(creature.id, !creature.visible)}
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {creature.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            title="刪除生物"
            onClick={() => onDeleteCreature(creature.id)}
            className="rounded-lg p-1.5 text-rose-300 transition hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const activeThemeMeta = THEME_META[settings.theme];

  return (
    <>
      {/* Click-away backdrop for open side drawers (tapping anywhere outside closes them!) */}
      {(customDrawerOpen || pokemonDrawerOpen) && (
        <div
          className="fixed inset-0 z-[115] bg-slate-950/25"
          onClick={() => {
            setCustomDrawerOpen(false);
            setPokemonDrawerOpen(false);
          }}
        />
      )}

      {/* Top-Left Clickable Theme Switcher Pill (replaces static brand badge!) */}
      <div
        ref={themeMenuRef}
        className={`fixed left-4 z-[105] transition-all duration-500 ${
          toolbarVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 pointer-events-none opacity-0'
        }`}
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <button
          type="button"
          onClick={() => {
            const next = !themeMenuOpen;
            closeAllPanels();
            setThemeMenuOpen(next);
          }}
          className="flex items-center gap-1.5 rounded-full border border-white/35 bg-slate-950/45 px-3 py-1.5 text-sm font-black tracking-wide text-white shadow-xl backdrop-blur-md transition hover:bg-slate-900/75 active:scale-95 cursor-pointer"
        >
          <span className="text-base leading-none">{activeThemeMeta.badge}</span>
          <span className="font-display drop-shadow">{activeThemeMeta.label}</span>
          <ChevronDown
            className={`h-4 w-4 text-sky-200 transition-transform duration-200 ${
              themeMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Compact 2×4 Ocean Theme Popover (use `hidden` when closed so iOS PWA never swallows left-sky taps!) */}
        <div
          className={`mt-2 w-[236px] origin-top-left rounded-2xl border border-white/25 bg-slate-900/94 p-2.5 text-white shadow-2xl backdrop-blur-xl transition-all duration-200 ease-out ${
            themeMenuOpen
              ? 'block scale-100 opacity-100'
              : 'hidden pointer-events-none scale-95 opacity-0'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold tracking-wider text-sky-200/80">
              切換海洋場景
            </span>
            <span className="text-[10px] text-sky-200/60">
              {effectiveTime === 'day' ? '☀️ 白天' : effectiveTime === 'sunset' ? '🌇 黃昏' : '🌙 黑夜'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['dave_pixel', 'winds_waves', 'abyss', 'volcano', 'aurora', 'sakura', 'ruins', 'mangrove'] as AquariumTheme[]).map((key) => {
              const meta = THEME_META[key];
              const active = settings.theme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ theme: key });
                    setThemeMenuOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition cursor-pointer ${
                    active
                      ? 'border-teal-300 bg-teal-500/25 shadow-md'
                      : 'border-white/15 bg-white/10 hover:bg-white/15'
                  }`}
                >
                  <span className="text-lg leading-none">{meta.badge}</span>
                  <span className="text-[11px] font-bold leading-tight">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top-Right Collapsible Vertical Toolbar */}
      <div
        ref={toolbarRef}
        className={`fixed right-3 z-[100] flex flex-col items-end gap-1.5 transition-all duration-500 ${
          toolbarVisible
            ? 'translate-x-0 opacity-100'
            : 'translate-x-3 pointer-events-none opacity-0'
        }`}
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        {/* Single Compact Down/Up Toggle Pill */}
        <button
          type="button"
          title={menuExpanded ? '收合工具列' : '展開工具列'}
          aria-label={menuExpanded ? '收合工具列' : '展開工具列'}
          onClick={() => setMenuExpanded((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-slate-950/55 text-white shadow-xl backdrop-blur-md transition hover:bg-slate-900/80 active:scale-95 cursor-pointer"
        >
          {menuExpanded ? (
            <ChevronUp className="h-5 w-5 text-sky-200" />
          ) : (
            <ChevronDown className="h-5 w-5 text-sky-200" />
          )}
        </button>

        {/* Smoothly Animated Expandable Ordered Menu: 時間/橫豎/原創魚/寶可夢/資訊/音量/全螢幕/隱藏/尋找/設定 */}
        <div
          className={`flex origin-top flex-col items-center gap-1 overflow-hidden rounded-full border border-white/30 bg-slate-950/60 p-1.5 shadow-2xl backdrop-blur-md transition-all duration-300 ease-out ${
            menuExpanded
              ? 'max-h-[560px] translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none max-h-0 -translate-y-2 scale-y-90 border-transparent py-0 opacity-0'
          }`}
        >
            {/* 1. 時間 */}
            <ToolbarButton
              title={`${TIME_LABELS[settings.timeMode]}（點擊切換）`}
              onClick={handleCycleTimeMode}
            >
              {renderTimeIcon()}
            </ToolbarButton>

            {/* 2. 橫豎 */}
            <ToolbarButton
              title={
                settings.orientation === 'landscape'
                  ? '目前：橫式 16:9（點擊切換直式）'
                  : '目前：直式 9:16（點擊切換橫式）'
              }
              onClick={handleToggleOrientation}
            >
              {settings.orientation === 'landscape' ? (
                <Monitor className="h-4 w-4 text-sky-300" />
              ) : (
                <Smartphone className="h-4 w-4 text-emerald-300" />
              )}
            </ToolbarButton>

            {/* 3. 原創魚 */}
            <ToolbarButton
              title={`我畫的魚（${customFish.length} 隻）・上傳與管理`}
              active={customDrawerOpen}
              onClick={() => {
                const next = !customDrawerOpen;
                closeAllPanels();
                setCustomDrawerOpen(next);
                setMenuExpanded(false);
              }}
            >
              <Fish className="h-4 w-4 text-amber-300" />
              {customFish.length > 0 && (
                <span className="mt-0.5 text-[9px] font-bold leading-none text-amber-200">
                  {customFish.length}
                </span>
              )}
            </ToolbarButton>

            {/* 4. 寶可夢 */}
            <ToolbarButton
              title={`寶可夢圖鑑（${pokemonList.length} 隻）`}
              active={pokemonDrawerOpen}
              onClick={() => {
                const next = !pokemonDrawerOpen;
                closeAllPanels();
                setPokemonDrawerOpen(next);
                setMenuExpanded(false);
              }}
            >
              <PokeballIcon className="h-4 w-4" />
            </ToolbarButton>

            {/* 5. 資訊 */}
            <ToolbarButton
              title="互動說明與更新日誌"
              active={infoOpen}
              onClick={() => {
                const next = !infoOpen;
                closeAllPanels();
                setInfoOpen(next);
                setMenuExpanded(false);
              }}
            >
              <Info className="h-4 w-4" />
            </ToolbarButton>

            {/* 6. 音量 */}
            <ToolbarButton
              title={settings.soundEnabled ? '關閉互動音效' : '開啟互動音效'}
              active={!settings.soundEnabled}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            >
              {settings.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-sky-200" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </ToolbarButton>

            {/* 6.5 省電模式 30fps */}
            <ToolbarButton
              title={settings.powerSaveMode ? '已開啟 30fps 省電模式（點擊切回 60fps）' : '開啟 30fps 省電模式'}
              active={settings.powerSaveMode}
              onClick={() => onUpdateSettings({ powerSaveMode: !settings.powerSaveMode })}
            >
              {settings.powerSaveMode ? (
                <BatteryCharging className="h-4 w-4 text-slate-950" />
              ) : (
                <Battery className="h-4 w-4 text-emerald-300" />
              )}
            </ToolbarButton>

            {/* 7. 全螢幕 */}
            <ToolbarButton
              title={isFullscreen ? '退出全螢幕' : '全螢幕展示'}
              onClick={() => {
                onToggleFullscreen();
                setMenuExpanded(false);
              }}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </ToolbarButton>

            {/* 8. 隱藏 */}
            <ToolbarButton
              title={settings.showCreatures ? '暫時隱藏所有生物' : '顯示所有生物'}
              active={!settings.showCreatures}
              onClick={() => onUpdateSettings({ showCreatures: !settings.showCreatures })}
            >
              {settings.showCreatures ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </ToolbarButton>

            {/* 9. 尋找 */}
            <ToolbarButton
              title={findGameActive ? '結束「找找看」小遊戲' : '開始「找找看」小遊戲'}
              active={findGameActive}
              onClick={() => {
                onToggleFindGame();
                setMenuExpanded(false);
              }}
            >
              <Search className="h-4 w-4" />
            </ToolbarButton>
          </div>
      </div>

      {/* DRAWER 1: Custom User-Drawn Fish Management & Upload */}
      <div
        className={`fixed inset-y-0 right-0 z-[120] w-full max-w-[360px] border-l border-amber-300/25 bg-slate-900/94 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
          customDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <div>
              <h2 className="font-display flex items-center gap-2 text-lg font-bold tracking-wide text-amber-200">
                <Fish className="h-5 w-5" />
                我畫的魚群
              </h2>
              <p className="text-xs text-sky-200/80">共 {customFish.length} 隻原創魚・上傳與管理</p>
            </div>
            <button
              type="button"
              onClick={() => setCustomDrawerOpen(false)}
              className="rounded-full p-2 text-white/75 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-white/10 p-3.5">
            <input
              ref={drawerCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setCustomDrawerOpen(false);
                onOpenUpload(file);
              }}
            />
            <input
              ref={drawerGalleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setCustomDrawerOpen(false);
                onOpenUpload(file);
              }}
            />
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <button
                type="button"
                onClick={() => drawerCameraRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-2.5 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                拍照
              </button>
              <button
                type="button"
                onClick={() => drawerGalleryRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-2.5 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" />
                相簿
              </button>
              <button
                type="button"
                title="顯示 QR Code 連結"
                aria-label="顯示 QR Code 連結"
                onClick={() => setQrOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-md transition hover:bg-sky-400 cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="aqua-scroll flex-1 space-y-2 overflow-y-auto p-3.5">
            {customFish.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-amber-300/30 bg-white/5 p-6 text-center text-sm text-sky-100/75">
                還沒有畫過自己的魚喔！<br />直接點上方「拍照」、「相簿」或右側 QR Code 馬上加入！
              </div>
            ) : (
              customFish.map(renderCreatureRow)
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-[11px] text-sky-200/75">
            <span className="flex items-center gap-1.5">
              {isSupabaseConfigured ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-300" />
                  已連線 Supabase 跨裝置即時同步
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-amber-300" />
                  本機展示模式（同裝置分頁即時同步）
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* DRAWER 2: Built-in Pokémon Dex Management */}
      <div
        className={`fixed inset-y-0 right-0 z-[120] w-full max-w-[360px] border-l border-sky-300/25 bg-slate-900/94 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
          pokemonDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <div>
              <h2 className="font-display flex items-center gap-2 text-lg font-bold tracking-wide text-sky-200">
                <PokeballIcon className="h-5 w-5" />
                寶可夢圖鑑
              </h2>
              <p className="text-xs text-sky-200/80">
                {pokemonList.filter((c) => c.visible).length} / {pokemonList.length} 隻顯示・點 ✨ 切換色違
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPokemonDrawerOpen(false)}
              className="rounded-full p-2 text-white/75 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-white/10 p-4">
            <button
              type="button"
              onClick={() => onToggleAllPokemon(!anyPokemonVisible)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                anyPokemonVisible
                  ? 'border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                  : 'border-emerald-300/50 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35'
              }`}
            >
              {anyPokemonVisible ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  一鍵隱藏全部
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  一鍵全部顯示
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onRestoreSamples}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重抽色違＆重設
            </button>
          </div>

          <div className="aqua-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
            {/* Max Visible Creature Cap Slider moved right into Pokémon Dex Drawer! */}
            <div className="rounded-2xl border border-sky-400/25 bg-sky-950/45 p-3.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-sky-100">畫面同時顯示總數</span>
                <span className="rounded-full bg-sky-500/35 px-2.5 py-0.5 text-xs font-black text-sky-200">
                  最多 {settings.maxVisibleCreatures} 隻
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={70}
                value={settings.maxVisibleCreatures}
                onChange={(e) =>
                  onUpdateSettings({ maxVisibleCreatures: Number(e.target.value) })
                }
                className="aqua-slider w-full"
              />
              <p className="mt-1 text-[10px] text-sky-200/70">
                超過上限的寶可夢會游到畫面外休息，並定時輪替登場。
              </p>

              {/* Floating Surface Props Count Slider moved here with Pokémon controls! */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-100">水面漂浮物數量</span>
                  <span className="rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-black text-amber-200">
                    {settings.floatingPropCount} 個
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  value={settings.floatingPropCount}
                  onChange={(e) =>
                    onUpdateSettings({ floatingPropCount: Number(e.target.value) })
                  }
                  className="aqua-slider w-full"
                />
              </div>
            </div>

            {/* Generation Switcher Cards (Gen 1–9) */}
            {(
              [
                { gen: 1 as const, label: '第一世代', region: '關都地區', icons: [129, 130, 120] },
                { gen: 2 as const, label: '第二世代', region: '城都地區', icons: [170, 226, 230] },
                { gen: 3 as const, label: '第三世代', region: '豐緣地區', icons: [318, 320, 339] },
                { gen: 4 as const, label: '第四世代', region: '神奧地區', icons: [456, 457, 458] },
                { gen: 5 as const, label: '第五世代', region: '合眾地區', icons: [592, 594, 604] },
                { gen: 6 as const, label: '第六世代', region: '卡洛斯地區', icons: [686, 690, 693] },
                { gen: 7 as const, label: '第七世代', region: '阿羅拉地區', icons: [746, 751, 771] },
                { gen: 8 as const, label: '第八世代', region: '伽勒爾地區', icons: [846, 871, 904] },
                { gen: 9 as const, label: '第九世代', region: '帕底亞地區', icons: [963, 977, 978] },
              ]
            ).map(({ gen, label, region, icons }) => {
              const genList = pokemonList.filter((c) => getPokemonGeneration(c.dexId) === gen);
              const visibleCount = genList.filter((c) => c.visible).length;
              const isOn = visibleCount > 0;
              return (
                <button
                  key={gen}
                  type="button"
                  onClick={() => onToggleGeneration(gen, !isOn)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition cursor-pointer ${
                    isOn
                      ? 'border-sky-300/55 bg-sky-500/20 shadow-md hover:bg-sky-500/28'
                      : 'border-white/10 bg-white/5 opacity-60 hover:opacity-85'
                  }`}
                >
                  <div className="flex shrink-0 -space-x-2">
                    {icons.map((dex) => (
                      <img
                        key={dex}
                        src={dex > 649 ? getShowdownAnimatedUrl(dex) : getPixelAnimatedUrl(dex)}
                        alt=""
                        draggable={false}
                        className="aqua-pixelated h-9 w-9 rounded-full border border-white/20 bg-slate-950/60 object-contain p-0.5"
                      />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black text-white">{label}</span>
                      <span className="text-[10px] font-medium text-sky-200/75">{region}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-sky-200/85">
                      {visibleCount} / {genList.length} 隻啟用
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black transition ${
                      isOn
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/15 text-white/75'
                    }`}
                  >
                    {isOn ? '開' : '關'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Info / Interaction Guide Modal */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-sky-300/35 bg-slate-900/95 p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/25 text-sky-300">
                  <Info className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-black text-sky-100">互動說明</h3>
                  <p className="text-[11px] text-sky-200/70">親子水族館小技巧</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="rounded-full p-1.5 text-white/60 transition hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-sky-50/90">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                🍓 <strong className="text-amber-300">天空投果</strong>：餵食樹果，吃滿 2 顆就滿足散步！
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                💥 <strong className="text-sky-300">敲擊玻璃</strong>：可以引起魚群注意…但小心別一直敲喔！
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                📖 <strong className="text-emerald-300">圖鑑觀察</strong>：輕點查看圖鑑；按住聽叫聲、拋向天空會跳水！
              </div>
            </div>

            <div className="mt-3.5 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100/90">
              <div className="mb-1 font-black text-amber-300">📣 道館館主偷報更新</div>
              <div>
                <strong>最新：</strong>新增兩大海域 <strong>合眾海底遺跡</strong>（青玉石柱＋古空棘魚／未知圖騰／瑪納霏）與 <strong>波尼島紅樹林</strong>（盤根暖陽＋卡璞・鰭鰭／弱丁魚群／吼鯨王），主題選單升級為 <strong>2×4 八大秘境</strong>！
              </div>
              <div className="mt-1">
                <strong>上一版：</strong>補水寶可夢大升級（蓄力＋叫聲＋招式台詞，點牠還會加速補水！），加上真實三層海浪與 <strong>5 級官方身高比例</strong>！
              </div>
            </div>

            <div className="mt-3 hidden rounded-2xl border border-sky-300/20 bg-white/5 p-3 text-[11px] text-sky-100/90 sm:block">
              <div className="mb-1.5 font-black text-sky-300">⌨️ 電腦鍵盤快捷鍵</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">Space</kbd> 餵 3 顆樹果</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">F</kbd> 全螢幕</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">← / →</kbd> 換場景</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">1-8</kbd> 直達海域</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">T</kbd> 切換時間</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">M</kbd> 音效開關</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">H</kbd> 隱藏生物</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">G</kbd> 找找看</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">K</kbd> 敲擊玻璃</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">P / U</kbd> 管理抽屜</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">? / I</kbd> 說明</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">R</kbd> 換水重整</span>
                <span><kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">Esc</kbd> 關閉視窗</span>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setInfoOpen(false);
                  onTogglePreviewDirty();
                }}
                className={`w-full rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                  previewDirty
                    ? 'border-lime-400 bg-lime-500/25 text-lime-200'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {previewDirty ? '關閉污漬預覽（恢復乾淨）' : '💧 預覽換水污漬效果'}
              </button>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-sky-400 cursor-pointer"
              >
                知道了！
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-white/25 bg-white p-6 text-center text-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="text-left">
                <h3 className="font-display text-xl font-black text-sky-700">掃碼畫出你的海洋夥伴</h3>
                <p className="mt-1 text-xs text-slate-500">
                  手機掃描上傳手繪圖，大螢幕立刻跳水登場！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mx-auto my-5 inline-flex rounded-2xl border-4 border-sky-100 bg-white p-4 shadow-inner">
              <QRCodeSVG value={uploadUrl} size={196} level="M" includeMargin={false} />
            </div>

            <div className="mb-4 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium break-all text-sky-800">
              {uploadUrl}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                {copied ? '已複製網址' : '複製網址'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setQrOpen(false);
                  onOpenUpload();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-sky-600 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                開啟上傳頁
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface ToolbarButtonProps {
  title: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({ title, active, onClick, children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`flex min-h-[34px] w-9 flex-col items-center justify-center rounded-full px-1 py-1 text-white transition cursor-pointer ${
      active ? 'bg-sky-400 text-slate-950 shadow-md' : 'hover:bg-white/20'
    }`}
  >
    {children}
  </button>
);
