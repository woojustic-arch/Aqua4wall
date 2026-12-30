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
  Moon,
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
} from '../types/aquarium';
import { isSupabaseConfigured } from '../services/aquariumStore';

interface ControlOverlaysProps {
  uiVisible: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  settings: AquariumSettings;
  onUpdateSettings: (patch: Partial<AquariumSettings>) => void;
  creatures: Creature[];
  onToggleCreature: (id: string, visible: boolean) => void;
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
  previewDirty: boolean;
  onTogglePreviewDirty: () => void;
}

export const ControlOverlays: React.FC<ControlOverlaysProps> = ({
  uiVisible,
  isFullscreen,
  onToggleFullscreen,
  settings,
  onUpdateSettings,
  creatures,
  onToggleCreature,
  onUpdateCreature,
  onDeleteCreature,
  onRestoreSamples,
  onOpenUpload,
  previewDirty,
  onTogglePreviewDirty,
}) => {
  const [manageOpen, setManageOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Inline creature editor state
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

  const anyPanelOpen = manageOpen || settingsOpen || qrOpen;
  const toolbarVisible = uiVisible || anyPanelOpen;

  return (
    <>
      {/* Top-Right Compact Translucent Toolbar */}
      <div
        className={`fixed top-4 right-4 z-40 flex items-center gap-2 transition-all duration-500 ${
          toolbarVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-3 pointer-events-none opacity-0'
        }`}
      >
        <div className="flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-900/45 p-1.5 shadow-xl backdrop-blur-md">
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
            <span className="ml-1 hidden text-xs font-bold sm:inline">{creatures.length}</span>
          </ToolbarButton>

          <ToolbarButton
            title="功能設定"
            active={settingsOpen}
            onClick={() => {
              setManageOpen(false);
              setSettingsOpen((v) => !v);
            }}
          >
            <Settings className="h-4 w-4" />
          </ToolbarButton>
        </div>
      </div>

      {/* Subtle Bottom-Left Scan Tip Badge (fades with idle) */}
      <button
        type="button"
        onClick={() => setQrOpen(true)}
        className={`fixed bottom-4 left-4 z-30 flex items-center gap-2 rounded-full border border-white/25 bg-slate-900/45 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-all duration-500 hover:bg-slate-900/65 cursor-pointer ${
          toolbarVisible ? 'translate-y-0 opacity-100' : 'translate-y-3 pointer-events-none opacity-0'
        }`}
      >
        <QrCode className="h-4 w-4 text-sky-300" />
        <span>掃碼畫魚放進水族箱</span>
      </button>

      {/* Management Side Drawer */}
      <div
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-[360px] border-l border-white/20 bg-slate-900/85 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
          manageOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide">生物管理清單</h2>
              <p className="text-xs text-sky-200/80">目前共有 {creatures.length} 隻可愛海洋夥伴</p>
            </div>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className="rounded-full p-2 text-white/75 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-white/10 p-4">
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
              重設範例
            </button>
          </div>

          <div className="aqua-scroll flex-1 space-y-2.5 overflow-y-auto p-4">
            {creatures.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/20 bg-white/5 p-6 text-center text-sm text-sky-100/75">
                水族箱目前空空的喔！<br />點擊上方「顯示 QR Code」邀請大家一起畫魚吧。
              </div>
            ) : (
              creatures.map((creature) => {
                const modeMeta = MOVEMENT_MODE_MAP[creature.movementMode];
                const sizeMeta = SIZE_META[creature.size];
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
                            src={creature.imageUrl}
                            alt={creature.name}
                            className="max-h-full max-w-full object-contain"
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
                    className={`flex items-center gap-2.5 rounded-2xl border p-2.5 transition ${
                      creature.visible
                        ? 'border-white/15 bg-white/10'
                        : 'border-white/10 bg-white/5 opacity-55'
                    }`}
                  >
                    <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-sky-950/60 p-1">
                      <img
                        src={creature.imageUrl}
                        alt={creature.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-white">{creature.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-sky-200/85">
                        <span
                          className="rounded-full px-1.5 py-0.5 font-semibold text-slate-950"
                          style={{ backgroundColor: modeMeta.accentColor }}
                        >
                          {modeMeta.animal}
                        </span>
                        <span className="rounded-full bg-white/15 px-1.5 py-0.5 font-bold">
                          {sizeMeta.shortLabel}
                        </span>
                        <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-semibold">
                          {creature.facingDirection === 'left' ? '⬅左' : '右➡'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        title="編輯設定"
                        onClick={() => startEdit(creature)}
                        className="rounded-lg p-1.5 text-sky-300 transition hover:bg-sky-500/25 hover:text-sky-100 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={creature.visible ? '隱藏' : '顯示'}
                        onClick={() => onToggleCreature(creature.id, !creature.visible)}
                        className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white cursor-pointer"
                      >
                        {creature.visible ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="刪除生物"
                        onClick={() => onDeleteCreature(creature.id)}
                        className="rounded-lg p-1.5 text-rose-300 transition hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-[11px] text-sky-200/75">
            <span className="flex items-center gap-1.5">
              {isSupabaseConfigured ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-300" />
                  已連線 Supabase 即時同步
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
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-[340px] border-l border-white/20 bg-slate-900/85 text-white shadow-2xl backdrop-blur-xl transition-transform duration-300 ${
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

          <div className="aqua-scroll flex-1 space-y-6 overflow-y-auto p-5">
            {/* Sound Toggle */}
            <section>
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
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
                    <div className="text-sm font-bold">氣泡音效與背景白噪音</div>
                    <div className="text-xs text-sky-100/70">
                      {settings.soundEnabled ? '已開啟互動泡泡音' : '目前為靜音模式'}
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

            {/* Day / Night */}
            <section>
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                時間光影
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ timeOfDay: 'day' })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 transition cursor-pointer ${
                    settings.timeOfDay === 'day'
                      ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-lg'
                      : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                >
                  <Sun className="h-6 w-6 text-amber-300" />
                  <span className="text-sm font-bold">白天模式</span>
                  <span className="text-[11px] opacity-80">陽光灑落淺海</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ timeOfDay: 'night' })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 transition cursor-pointer ${
                    settings.timeOfDay === 'night'
                      ? 'border-indigo-300 bg-indigo-500/30 text-indigo-100 shadow-lg'
                      : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                >
                  <Moon className="h-6 w-6 text-indigo-200" />
                  <span className="text-sm font-bold">黑夜模式</span>
                  <span className="text-[11px] opacity-80">微光深海夜遊</span>
                </button>
              </div>
            </section>

            {/* Aquarium Themes */}
            <section>
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                水族箱造景主題
              </h3>
              <div className="space-y-2">
                {(['coral', 'shipwreck', 'kelp'] as AquariumTheme[]).map((key) => {
                  const meta = THEME_META[key];
                  const active = settings.theme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: key })}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-teal-300 bg-teal-500/25 shadow-md'
                          : 'border-white/15 bg-white/10 hover:bg-white/15'
                      }`}
                    >
                      <span className="text-2xl">{meta.badge}</span>
                      <div className="flex-1">
                        <div className="text-sm font-bold">{meta.label}</div>
                        <div className="text-xs text-sky-100/75">{meta.subtitle}</div>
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
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                螢幕方向與構圖
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ orientation: 'landscape' })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 transition cursor-pointer ${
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
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 transition cursor-pointer ${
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

            {/* Preview Dirty Tank / Water Change Alert */}
            <section>
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                換水提醒預覽
              </h3>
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

      {/* QR Code Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-white/25 bg-white p-6 text-center text-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="text-left">
                <h3 className="font-display text-xl font-black text-sky-700">掃碼畫出你的海洋夥伴</h3>
                <p className="mt-1 text-xs text-slate-500">使用手機相機掃描，上傳手繪圖立即游進水族箱</p>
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
    className={`flex h-9 min-w-[36px] items-center justify-center rounded-full px-2.5 text-white transition cursor-pointer ${
      active
        ? 'bg-sky-400 text-slate-950 shadow-md'
        : 'hover:bg-white/20'
    }`}
  >
    {children}
  </button>
);
