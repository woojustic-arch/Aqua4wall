import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Fish,
  Settings,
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
import { getCreatureSpriteUrls } from '../data/builtInCreatures';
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
  onOpenUpload: () => void;
  findGameActive: boolean;
  onToggleFindGame: () => void;
  previewDirty: boolean;
  onTogglePreviewDirty: () => void;
}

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
  const [manageOpen, setManageOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editMode, setEditMode] = useState<MovementMode>('swimmer');
  const [editSize, setEditSize] = useState<CreatureSize>('M');
  const [editFacing, setEditFacing] = useState<FacingDirection>('right');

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

  const anyPanelOpen = manageOpen || settingsOpen || qrOpen || infoOpen;
  const toolbarVisible = uiVisible || anyPanelOpen;

  return (
    <>
      {/* Top-Right Vertical Toolbar (z-[100] always above tank & never blocks top-center update banner on mobile!) */}
      <div
        className={`fixed top-3.5 right-3 z-[100] flex flex-col items-end gap-2 transition-all duration-500 ${
          toolbarVisible
            ? 'translate-x-0 opacity-100'
            : 'translate-x-3 pointer-events-none opacity-0'
        }`}
      >
        <div className="flex flex-col items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/45 p-1.5 shadow-xl backdrop-blur-md">
          <ToolbarButton
            title={findGameActive ? '結束「找找看」小遊戲' : '開始「找找看」小遊戲'}
            active={findGameActive}
            onClick={onToggleFindGame}
          >
            <Search className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title={isFullscreen ? '退出全螢幕' : '全螢幕展示'}
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </ToolbarButton>

          <ToolbarButton
            title={settings.showCreatures ? '暫時隱藏所有生物' : '顯示所有生物'}
            active={!settings.showCreatures}
            onClick={() => onUpdateSettings({ showCreatures: !settings.showCreatures })}
          >
            {settings.showCreatures ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </ToolbarButton>

          <ToolbarButton
            title="管理生物清單與 QR Code"
            active={manageOpen}
            onClick={() => {
              setSettingsOpen(false);
              setManageOpen((v) => !v);
            }}
          >
            <Fish className="h-4 w-4" />
            <span className="mt-0.5 text-[10px] font-bold leading-none">{creatures.length}</span>
          </ToolbarButton>

          <ToolbarButton
            title="互動說明資訊"
            active={infoOpen}
            onClick={() => {
              setManageOpen(false);
              setSettingsOpen(false);
              setInfoOpen((v) => !v);
            }}
          >
            <Info className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="功能設定"
            active={settingsOpen}
            onClick={() => {
              setManageOpen(false);
              setInfoOpen(false);
              setSettingsOpen((v) => !v);
            }}
          >
            <Settings className="h-4 w-4" />
          </ToolbarButton>
        </div>
      </div>

      {/* Bottom-Left Scan Tip Badge */}
      <button
        type="button"
        onClick={() => setQrOpen(true)}
        className={`fixed bottom-4 left-4 z-[95] flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/55 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-all duration-500 hover:bg-slate-900/75 cursor-pointer ${
          toolbarVisible ? 'translate-y-0 opacity-100' : 'translate-y-3 pointer-events-none opacity-0'
        }`}
      >
        <QrCode className="h-4 w-4 text-sky-300" />
        <span>掃碼畫魚放進水族箱</span>
      </button>

      {/* Bottom-Right Subtle Interaction Hint */}
      <div
        className={`pointer-events-none fixed bottom-4 right-4 z-[95] hidden rounded-full border border-white/20 bg-slate-950/45 px-3 py-1.5 text-[11px] font-medium text-sky-100/90 backdrop-blur-md transition-all duration-500 md:block ${
          toolbarVisible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
        }`}
      >
        點天空餵樹果 ・ 點水下敲玻璃 ・ 按住聽叫聲與拖移
      </div>

      {/* Management Side Drawer */}
      <div
        className={`fixed inset-y-0 right-0 z-[120] w-full max-w-[380px] border-l border-white/20 bg-slate-900/92 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
          manageOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide">生物管理清單</h2>
              <p className="text-xs text-sky-200/80">
                共 {creatures.length} 隻 ・ 點擊 ✨ 可切換色違
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className="rounded-full p-2 text-white/75 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2 border-b border-white/10 p-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-sky-400 cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                顯示 QR Code
              </button>
              <button
                type="button"
                onClick={onRestoreSamples}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                重抽色違＆重設
              </button>
            </div>
            {(() => {
              const pokemonList = creatures.filter((c) => c.isSample);
              const anyPokemonVisible = pokemonList.some((c) => c.visible);
              return (
                <button
                  type="button"
                  onClick={() => onToggleAllPokemon(!anyPokemonVisible)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    anyPokemonVisible
                      ? 'border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                      : 'border-emerald-300/50 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35'
                  }`}
                >
                  {anyPokemonVisible ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      一鍵隱藏寶可夢（只看我畫的魚）
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      一鍵顯示全部寶可夢（{pokemonList.length} 隻）
                    </>
                  )}
                </button>
              );
            })()}
          </div>

          <div className="aqua-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
            {creatures.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/20 bg-white/5 p-6 text-center text-sm text-sky-100/75">
                水族箱目前空空的喔！<br />點擊上方「顯示 QR Code」邀請大家一起畫魚吧。
              </div>
            ) : (
              (() => {
                const customFish = creatures.filter((c) => !c.isSample);
                const pokemonList = creatures.filter((c) => c.isSample);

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
                        {creature.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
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

                return (
                  <>
                    {/* Section 1: Custom User-Drawn Fish */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-black tracking-wide text-amber-300">
                          🎨 我畫的魚群（自訂）
                        </span>
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                          {customFish.length} 隻
                        </span>
                      </div>
                      {customFish.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/15 bg-white/5 px-3 py-3 text-center text-[11px] text-sky-100/65">
                          還沒有上傳自訂魚喔，點上方「顯示 QR Code」開畫！
                        </div>
                      ) : (
                        customFish.map(renderCreatureRow)
                      )}
                    </div>

                    {/* Section 2: Built-in Pokémon */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-black tracking-wide text-sky-300">
                          🌊 寶可夢圖鑑（內建）
                        </span>
                        <span className="rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                          {pokemonList.filter((c) => c.visible).length} / {pokemonList.length} 隻顯示
                        </span>
                      </div>
                      {pokemonList.map(renderCreatureRow)}
                    </div>
                  </>
                );
              })()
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

      {/* Settings Drawer */}
      <div
        className={`fixed inset-y-0 right-0 z-[120] w-full max-w-[350px] border-l border-white/20 bg-slate-900/92 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
          settingsOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <h2 className="font-display text-lg font-bold tracking-wide">水族箱功能設定</h2>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-full p-2 text-white/75 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="aqua-scroll flex-1 space-y-5 overflow-y-auto p-5">
            {/* Sound Toggle */}
            <section>
              <h3 className="mb-2 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                音效設定
              </h3>
              <button
                type="button"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                  settings.soundEnabled
                    ? 'border-sky-400/60 bg-sky-500/25'
                    : 'border-white/15 bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  {settings.soundEnabled ? (
                    <Volume2 className="h-5 w-5 text-sky-300" />
                  ) : (
                    <VolumeX className="h-5 w-5 text-white/60" />
                  )}
                  <div>
                    <div className="text-sm font-bold">水花、敲玻璃與泡泡音效</div>
                    <div className="text-xs text-sky-100/70">
                      {settings.soundEnabled ? '已開啟互動音效' : '目前為靜音模式'}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    settings.soundEnabled ? 'bg-sky-400 text-slate-950' : 'bg-white/20 text-white'
                  }`}
                >
                  {settings.soundEnabled ? '開' : '關'}
                </span>
              </button>
            </section>

            {/* Day / Sunset / Night (Auto / Day / Sunset / Night) */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                  時間光影
                </h3>
                <span className="text-[11px] text-sky-300">
                  目前：
                  {effectiveTime === 'day'
                    ? '☀️ 白天'
                    : effectiveTime === 'sunset'
                    ? '🌇 黃昏'
                    : '🌙 黑夜'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'auto', label: '自動', icon: Clock },
                    { id: 'day', label: '白天', icon: Sun },
                    { id: 'sunset', label: '黃昏', icon: Sunset },
                    { id: 'night', label: '黑夜', icon: Moon },
                  ] as Array<{ id: TimeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map(({ id, label, icon: Icon }) => {
                  const active = settings.timeMode === id;
                  const activeCls =
                    id === 'sunset'
                      ? 'border-orange-300 bg-orange-500/30 text-orange-100 shadow-md'
                      : id === 'night'
                      ? 'border-indigo-300 bg-indigo-500/30 text-indigo-100 shadow-md'
                      : 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-md';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ timeMode: id })}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition cursor-pointer ${
                        active
                          ? activeCls
                          : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-[11px] font-bold">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3 Cohesive Ocean Visual Styles */}
            <section>
              <h3 className="mb-2 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                整體海洋風格
              </h3>
              <div className="space-y-2">
                {(['dave_pixel', 'winds_waves', 'abyss'] as AquariumTheme[]).map((key) => {
                  const meta = THEME_META[key];
                  const active = settings.theme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ theme: key });
                        setSettingsOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-teal-300 bg-teal-500/25 shadow-md'
                          : 'border-white/15 bg-white/10 hover:bg-white/15'
                      }`}
                    >
                      <span className="text-2xl">{meta.badge}</span>
                      <div className="flex-1">
                        <div className="text-sm font-bold">{meta.label}</div>
                        <div className="text-[11px] text-sky-100/75">{meta.subtitle}</div>
                      </div>
                      {active && (
                        <span className="h-2.5 w-2.5 rounded-full bg-teal-300 shadow-[0_0_8px_#5eead4]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Orientation Toggle */}
            <section>
              <h3 className="mb-2 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                螢幕方向與構圖
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ orientation: 'landscape' })}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-3 transition cursor-pointer ${
                    settings.orientation === 'landscape'
                      ? 'border-sky-300 bg-sky-500/30'
                      : 'border-white/15 bg-white/10 hover:bg-white/15'
                  }`}
                >
                  <Monitor className="h-5 w-5" />
                  <span className="text-xs font-bold">橫式 16:9</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ orientation: 'portrait' })}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-3 transition cursor-pointer ${
                    settings.orientation === 'portrait'
                      ? 'border-sky-300 bg-sky-500/30'
                      : 'border-white/15 bg-white/10 hover:bg-white/15'
                  }`}
                >
                  <Smartphone className="h-5 w-5" />
                  <span className="text-xs font-bold">直式 9:16</span>
                </button>
              </div>
            </section>

            {/* Max Visible Creature Cap Slider */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                  畫面同時顯示上限
                </h3>
                <span className="rounded-full bg-sky-500/30 px-2 py-0.5 text-xs font-black text-sky-200">
                  最多 {settings.maxVisibleCreatures} 隻
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={30}
                value={settings.maxVisibleCreatures}
                onChange={(e) =>
                  onUpdateSettings({ maxVisibleCreatures: Number(e.target.value) })
                }
                className="aqua-slider w-full"
              />
              <p className="mt-1 text-[11px] text-sky-100/65">
                超過上限的寶可夢會游到畫面外休息，並定時輪替登場！
              </p>
            </section>

            {/* Floating Surface Props Count Slider */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                  水面隨機漂浮物數量
                </h3>
                <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-xs font-black text-amber-200">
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
              <p className="mt-1 text-[11px] text-sky-100/65">
                隨機混搭多種精靈球（超級球、高級球、潛水球等）與官方水系小道具！
              </p>
            </section>

            {/* Preview Dirty Tank */}
            <section>
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onTogglePreviewDirty();
                }}
                className={`w-full rounded-2xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
                  previewDirty
                    ? 'border-lime-400 bg-lime-500/25 text-lime-200'
                    : 'border-white/15 bg-white/10 text-white/85 hover:bg-white/15'
                }`}
              >
                {previewDirty ? '關閉污漬預覽（恢復乾淨）' : '💧 預覽「需要訓練家換水」污漬效果'}
              </button>
            </section>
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

            <div className="space-y-2.5 text-sm text-sky-50/90">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                🍓 <strong className="text-amber-300">點水面上（天空）</strong>：丟下 1～2 顆寶可夢樹果餵食，吃滿 2 顆會飽足休息喔！
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                💥 <strong className="text-sky-300">點水面下（空白處）</strong>：敲玻璃產生 3 圈漣漪＋微震動，附近魚群會受驚散開。
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                📖 <strong className="text-emerald-300">點擊生物</strong>：開啟寶可夢圖鑑卡查看介紹與成長進度。
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                ✋ <strong className="text-pink-300">按住拖移</strong>：播放官方叫聲並移動位置，拖到天空放開會噗通跳水濺水花！
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="mt-5 w-full rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-sky-400 cursor-pointer"
            >
              知道了！
            </button>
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
    className={`flex min-h-[36px] w-9 flex-col items-center justify-center rounded-full px-1 py-1.5 text-white transition cursor-pointer ${
      active ? 'bg-sky-400 text-slate-950 shadow-md' : 'hover:bg-white/20'
    }`}
  >
    {children}
  </button>
);
