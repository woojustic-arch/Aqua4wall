import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Sparkles,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  SlidersHorizontal,
  Send,
  Crop,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import {
  CreatureSize,
  FacingDirection,
  GROWTH_CURVES,
  GrowthCurveHours,
  MOVEMENT_MODES,
  MovementMode,
  SIZE_META,
} from '../types/aquarium';
import { MODE_ICON_SVG } from '../data/builtInCreatures';
import {
  ChromaKeyMode,
  applyChromaKey,
  loadAndResizeImage,
  requestAiRemoveBg,
} from '../utils/chromaKey';
import { addCreature } from '../services/aquariumStore';
import {
  CustomFishSoundMeta,
  aquaAudio,
  pickRandomCustomSounds,
} from '../utils/audio';

interface UploadPageProps {
  onBackToWall: () => void;
  initialFile?: File | null;
  onConsumeInitialFile?: () => void;
}

type UploadStep = 'pick' | 'crop' | 'processing' | 'customize' | 'done';

interface CropBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0.15..1
  h: number; // 0.15..1
}

type CropDragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;

export const UploadPage: React.FC<UploadPageProps> = ({
  onBackToWall,
  initialFile,
  onConsumeInitialFile,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cropStageRef = useRef<HTMLDivElement | null>(null);
  const cropDragRef = useRef<{
    mode: CropDragMode;
    startX: number;
    startY: number;
    startBox: CropBox;
  } | null>(null);

  const [step, setStep] = useState<UploadStep>('pick');
  const [originalDataUrl, setOriginalDataUrl] = useState<string>('');
  const [cropBox, setCropBox] = useState<CropBox>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const [rawDataUrl, setRawDataUrl] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [chromaMode, setChromaMode] = useState<ChromaKeyMode>('auto-white');
  const [tolerance, setTolerance] = useState<number>(36);
  const [softness, setSoftness] = useState<number>(18);
  const [autoColorize, setAutoColorize] = useState<boolean>(true);
  const [showTuner, setShowTuner] = useState<boolean>(true);

  const [name, setName] = useState<string>('');
  const [movementMode, setMovementMode] = useState<MovementMode>('swimmer');
  const [size, setSize] = useState<CreatureSize>('M');
  const [facingDirection, setFacingDirection] = useState<FacingDirection>('right');
  const [growthHours, setGrowthHours] = useState<GrowthCurveHours>(24);
  const [soundChoices, setSoundChoices] = useState<CustomFishSoundMeta[]>(() =>
    pickRandomCustomSounds(3)
  );
  const [soundId, setSoundId] = useState<string>(() => soundChoices[0]?.id ?? 'bubble');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [cloudWarn, setCloudWarn] = useState<string>('');

  // Re-apply local chroma key smoothly when user drags slider or toggles auto-color
  useEffect(() => {
    if (step !== 'customize' || !sourceCanvasRef.current) return;
    const out = applyChromaKey(sourceCanvasRef.current, {
      mode: chromaMode,
      tolerance,
      softness,
      autoColorize,
    });
    setPreviewUrl(out);
  }, [chromaMode, tolerance, softness, autoColorize, step]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');

    try {
      const canvas = await loadAndResizeImage(file, 1024);
      originalCanvasRef.current = canvas;
      const dataUrl = canvas.toDataURL('image/png');
      setOriginalDataUrl(dataUrl);
      setCropBox({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
      setStep('crop');
    } catch {
      setErrorMsg('圖片讀取失敗，請再試一次或換一張照片。');
      setStep('pick');
    }
  };

  // If launched directly from the drawer's Camera / Gallery buttons, jump straight into cropping!
  useEffect(() => {
    if (!initialFile) return;
    const f = initialFile;
    onConsumeInitialFile?.();
    void handleFileSelected(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleCropPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    mode: CropDragMode
  ) => {
    e.stopPropagation();
    cropDragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...cropBox },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = cropDragRef.current;
    const stage = cropStageRef.current;
    if (!drag || !stage || !drag.mode) return;
    e.stopPropagation();

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - drag.startY) / Math.max(1, rect.height);
    const b = drag.startBox;
    const minSize = 0.18;

    let { x, y, w, h } = b;
    if (drag.mode === 'move') {
      x = Math.max(0, Math.min(1 - w, b.x + dx));
      y = Math.max(0, Math.min(1 - h, b.y + dy));
    } else if (drag.mode === 'nw') {
      const right = b.x + b.w;
      const bottom = b.y + b.h;
      x = Math.max(0, Math.min(right - minSize, b.x + dx));
      y = Math.max(0, Math.min(bottom - minSize, b.y + dy));
      w = right - x;
      h = bottom - y;
    } else if (drag.mode === 'ne') {
      const bottom = b.y + b.h;
      w = Math.max(minSize, Math.min(1 - b.x, b.w + dx));
      y = Math.max(0, Math.min(bottom - minSize, b.y + dy));
      h = bottom - y;
    } else if (drag.mode === 'sw') {
      const right = b.x + b.w;
      x = Math.max(0, Math.min(right - minSize, b.x + dx));
      w = right - x;
      h = Math.max(minSize, Math.min(1 - b.y, b.h + dy));
    } else if (drag.mode === 'se') {
      w = Math.max(minSize, Math.min(1 - b.x, b.w + dx));
      h = Math.max(minSize, Math.min(1 - b.y, b.h + dy));
    }

    setCropBox({ x, y, w, h });
  };

  const handleCropPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!cropDragRef.current) return;
    cropDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleConfirmCrop = async () => {
    const orig = originalCanvasRef.current;
    if (!orig) return;
    setErrorMsg('');
    setStep('processing');

    try {
      const sx = Math.round(cropBox.x * orig.width);
      const sy = Math.round(cropBox.y * orig.height);
      const sw = Math.max(32, Math.round(cropBox.w * orig.width));
      const sh = Math.max(32, Math.round(cropBox.h * orig.height));

      const croppedCanvas = document.createElement('canvas');
      const maxDim = 768;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      croppedCanvas.width = Math.max(1, Math.round(sw * scale));
      croppedCanvas.height = Math.max(1, Math.round(sh * scale));
      const cctx = croppedCanvas.getContext('2d');
      if (!cctx) throw new Error('無法建立裁切畫布');
      cctx.drawImage(orig, sx, sy, sw, sh, 0, 0, croppedCanvas.width, croppedCanvas.height);

      sourceCanvasRef.current = croppedCanvas;
      const croppedDataUrl = croppedCanvas.toDataURL('image/png');
      setRawDataUrl(croppedDataUrl);

      const aiRes = await requestAiRemoveBg(croppedDataUrl);
      if (aiRes.sourceCanvas) {
        sourceCanvasRef.current = aiRes.sourceCanvas;
      }
      setPreviewUrl(aiRes.imageDataUrl);
      setChromaMode(aiRes.mode);
      setTolerance(aiRes.mode === 'green' ? 48 : 36);
      setStatusMessage(aiRes.message);
      setShowTuner(aiRes.usedFallback);
      setStep('customize');
    } catch {
      setErrorMsg('圖片裁切或處理失敗，請再試一次。');
      setStep('crop');
    }
  };

  const handleRetryAi = async () => {
    if (!rawDataUrl) return;
    setStep('processing');
    const aiRes = await requestAiRemoveBg(rawDataUrl);
    if (aiRes.sourceCanvas) {
      sourceCanvasRef.current = aiRes.sourceCanvas;
    }
    setPreviewUrl(aiRes.imageDataUrl);
    setChromaMode(aiRes.mode);
    setStatusMessage(aiRes.message);
    setShowTuner(true);
    setStep('customize');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) return;
    setSubmitting(true);
    setErrorMsg('');
    setCloudWarn('');

    try {
      const result = await addCreature({
        name: name.trim() || `我的${MOVEMENT_MODES.find((m) => m.id === movementMode)?.animal ?? '寶可夢'}`,
        imageDataUrl: previewUrl,
        movementMode,
        size,
        facingDirection,
        growthHours,
        soundId,
      });
      if (!result.syncedToCloud && result.cloudError) {
        setCloudWarn(result.cloudError);
      }
      setStep('done');
    } catch {
      setErrorMsg('送出失敗，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep('pick');
    setOriginalDataUrl('');
    setRawDataUrl('');
    setPreviewUrl('');
    setName('');
    setMovementMode('swimmer');
    setSize('M');
    setFacingDirection('right');
    setErrorMsg('');
    sourceCanvasRef.current = null;
    originalCanvasRef.current = null;
  };

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-slate-900 via-sky-950 to-slate-950 px-4 text-slate-800"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)',
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        {/* Top Bar */}
        <header className="flex items-center justify-between text-white">
          <button
            type="button"
            onClick={onBackToWall}
            className="flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-slate-900/60 px-3.5 py-2 text-xs font-bold backdrop-blur-md transition hover:bg-slate-800/80 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-sky-300" />
            返回深海牆
          </button>
          <div className="flex items-center gap-1.5 font-display text-lg font-black tracking-wide text-sky-100 drop-shadow">
            <span>💎</span>
            <span>親子水族館</span>
          </div>
        </header>

        {/* Main Card */}
        <main className="rounded-[28px] border-2 border-white/60 bg-white/95 p-5 shadow-2xl backdrop-blur-md">
          {errorMsg && (
            <div className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Pick or Capture Photo */}
          {step === 'pick' && (
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-sky-100 shadow-inner">
                <img
                  src={MODE_ICON_SVG.swimmer}
                  alt="小丑魚"
                  className="aqua-float h-16 w-16 object-contain"
                />
              </div>
              <h1 className="font-display text-2xl font-black text-sky-800">
                把你的手繪魚放進海裡！
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                建議將畫作畫在<strong className="text-sky-700">白色畫紙</strong>上，光線均勻拍起來去背會最乾淨喔！
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-500 px-5 py-4 text-base font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
                >
                  <Camera className="h-5 w-5" />
                  開啟相機拍手繪圖
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2.5 rounded-2xl border-2 border-sky-200 bg-sky-50 px-5 py-3.5 text-base font-bold text-sky-700 transition hover:bg-sky-100 active:scale-[0.98] cursor-pointer"
                >
                  <ImagePlus className="h-5 w-5" />
                  從相簿選取圖片
                </button>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />

              <div className="mt-6 w-full rounded-2xl bg-amber-50 p-3.5 text-left text-xs text-amber-800">
                <div className="font-bold">✨ 拍照小撇步</div>
                <ul className="mt-1 list-inside list-disc space-y-0.5 text-amber-700">
                  <li>盡量正對紙張拍攝，避免太多陰影</li>
                  <li>輪廓描粗一點，在大螢幕上會更可愛</li>
                </ul>
              </div>
            </div>
          )}

          {/* STEP 1.5: Touch-Friendly Image Cropper */}
          {step === 'crop' && originalDataUrl && (
            <div className="space-y-4">
              <div className="text-center">
                <h2 className="font-display text-xl font-black text-sky-800">
                  先框出你的海洋生物！
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  拖曳四個角落把<strong>手指、桌子與紙張邊框</strong>裁切掉，去背會更乾淨喔
                </p>
              </div>

              <div className="flex justify-center rounded-2xl bg-slate-950 p-2 shadow-inner">
                <div
                  ref={cropStageRef}
                  className="relative inline-block max-h-[52vh] select-none touch-none overflow-hidden rounded-xl"
                >
                  <img
                    src={originalDataUrl}
                    alt="裁切預覽"
                    draggable={false}
                    className="block max-h-[52vh] max-w-full object-contain"
                  />

                  {/* Dimmed overlay outside the crop box */}
                  <div
                    className="absolute border-2 border-amber-300 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] cursor-move"
                    style={{
                      left: `${cropBox.x * 100}%`,
                      top: `${cropBox.y * 100}%`,
                      width: `${cropBox.w * 100}%`,
                      height: `${cropBox.h * 100}%`,
                    }}
                    onPointerDown={(e) => handleCropPointerDown(e, 'move')}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={handleCropPointerUp}
                    onPointerCancel={handleCropPointerUp}
                  >
                    {/* Subtle rule-of-thirds guides */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      <div className="border-r border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-r border-b border-white/25" />
                      <div className="border-b border-white/25" />
                      <div className="border-r border-white/25" />
                      <div className="border-r border-white/25" />
                      <div />
                    </div>

                    {/* Large mobile-friendly corner drag handles */}
                    {(
                      [
                        { mode: 'nw', cls: '-top-3 -left-3 cursor-nwse-resize' },
                        { mode: 'ne', cls: '-top-3 -right-3 cursor-nesw-resize' },
                        { mode: 'sw', cls: '-bottom-3 -left-3 cursor-nesw-resize' },
                        { mode: 'se', cls: '-bottom-3 -right-3 cursor-nwse-resize' },
                      ] as const
                    ).map((h) => (
                      <div
                        key={h.mode}
                        onPointerDown={(e) => handleCropPointerDown(e, h.mode)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        onPointerCancel={handleCropPointerUp}
                        className={`absolute h-7 w-7 rounded-full border-[3px] border-white bg-amber-400 shadow-lg ${h.cls}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-2xl border-2 border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                >
                  重選照片
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCrop}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-500 px-5 py-3 text-base font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
                >
                  <Crop className="h-4 w-4" />
                  確認裁切並去背
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: AI Processing Animation */}
          {step === 'processing' && (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="relative mb-5 flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-tr from-sky-200 to-cyan-100">
                <img
                  src={MODE_ICON_SVG.jellyfish}
                  alt="處理中"
                  className="aqua-float h-20 w-20 object-contain"
                />
                <Sparkles className="absolute -top-1 -right-1 h-7 w-7 animate-pulse text-amber-400" />
              </div>
              <h2 className="font-display text-xl font-black text-sky-800">
                正在幫你的小魚換衣服...
              </h2>
              <p className="mt-2 text-sm text-slate-500">AI 正在魔法去背，馬上就好囉！</p>
            </div>
          )}

          {/* STEP 3: Preview, Chroma Key Fine-Tune & Creature Form */}
          {step === 'customize' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Preview Tank */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-black text-sky-800">去背預覽</span>
                  <div className="flex items-center gap-1.5">
                    {originalCanvasRef.current && (
                      <button
                        type="button"
                        onClick={() => setStep('crop')}
                        className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-200 cursor-pointer"
                      >
                        <Crop className="h-3.5 w-3.5" />
                        裁切
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowTuner((v) => !v)}
                      className="flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-700 transition hover:bg-sky-200 cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {showTuner ? '收合微調' : '微調去背'}
                    </button>
                    <button
                      type="button"
                      onClick={handleRetryAi}
                      className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-200 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      重試
                    </button>
                  </div>
                </div>

                {/* Ocean-like Preview Box */}
                <div
                  className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-sky-400/40 shadow-inner"
                  style={{
                    backgroundImage:
                      'radial-gradient(ellipse at 50% 0%, #0284c7 0%, #0c4a6e 58%, #08203e 100%)',
                  }}
                >
                  {/* Subtle checkerboard shine */}
                  <div className="pointer-events-none absolute inset-0 opacity-15"
                    style={{
                      backgroundImage:
                        'radial-gradient(#7dd3fc 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                    }}
                  />
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="去背預覽"
                      className="aqua-float relative z-10 max-h-40 max-w-[82%] object-contain drop-shadow-[0_10px_18px_rgba(2,12,27,0.55)]"
                    />
                  )}
                  {/* Direction Cue Overlay */}
                  <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-20 flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/70 px-2.5 py-1 text-[11px] font-bold text-sky-200 backdrop-blur-sm">
                    {facingDirection === 'left' ? (
                      <>
                        <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
                        頭部朝左
                      </>
                    ) : (
                      <>
                        頭部朝右
                        <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
                      </>
                    )}
                  </div>
                </div>
                {statusMessage && (
                  <p className="mt-1.5 text-center text-[11px] font-medium text-sky-700">
                    {statusMessage}
                  </p>
                )}
              </div>

              {/* Manual Chroma Key Fallback Tuner */}
              {showTuner && (
                <div className="space-y-3 rounded-2xl border border-sky-100 bg-sky-50/80 p-3.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto-white', label: '白底去背' },
                        { id: 'green', label: '綠幕去背' },
                        { id: 'original', label: '保留原圖' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setChromaMode(m.id)}
                        className={`rounded-xl py-1.5 text-xs font-bold transition cursor-pointer ${
                          chromaMode === m.id
                            ? 'bg-sky-500 text-white shadow'
                            : 'bg-white text-slate-600 hover:bg-sky-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {chromaMode === 'auto-white' && (
                    <button
                      type="button"
                      onClick={() => setAutoColorize((v) => !v)}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                        autoColorize
                          ? 'border-amber-300 bg-amber-100 text-amber-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {autoColorize ? '已開啟「自動補色潤飾」（保護線稿不變透明）' : '開啟「自動補色潤飾」'}
                    </button>
                  )}

                  {chromaMode !== 'original' && (
                    <>
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-slate-600">
                          <span>去背容許度</span>
                          <span className="text-sky-600">{tolerance}%</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={90}
                          value={tolerance}
                          onChange={(e) => setTolerance(Number(e.target.value))}
                          className="aqua-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-slate-600">
                          <span>邊緣柔化</span>
                          <span className="text-sky-600">{softness}</span>
                        </div>
                        <input
                          type="range"
                          min={2}
                          max={38}
                          value={softness}
                          onChange={(e) => setSoftness(Number(e.target.value))}
                          className="aqua-slider w-full"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Facing Direction Selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-black text-sky-800">圖片中生物的頭部朝哪邊？</span>
                  <span className="text-[11px] font-bold text-slate-400">避免倒退游</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFacingDirection('left')}
                    className={`flex items-center justify-center gap-2 rounded-2xl border-2 py-2.5 text-sm font-black transition cursor-pointer ${
                      facingDirection === 'left'
                        ? 'border-sky-500 bg-sky-500 text-white shadow-md'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    朝左
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacingDirection('right')}
                    className={`flex items-center justify-center gap-2 rounded-2xl border-2 py-2.5 text-sm font-black transition cursor-pointer ${
                      facingDirection === 'right'
                        ? 'border-sky-500 bg-sky-500 text-white shadow-md'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    朝右
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Name Input */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="creature-name" className="text-sm font-black text-sky-800">
                    幫生物取個名字
                  </label>
                  <span className="text-xs font-bold text-slate-400">{name.length} / 12</span>
                </div>
                <input
                  id="creature-name"
                  type="text"
                  maxLength={12}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：小明的無敵水母"
                  className="w-full rounded-2xl border-2 border-sky-200 bg-white px-4 py-3 text-base font-bold text-slate-800 placeholder:font-normal placeholder:text-slate-300 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Movement Mode Card Picker */}
              <div>
                <div className="mb-2 text-sm font-black text-sky-800">選擇移動方式</div>
                <div className="grid grid-cols-2 gap-2">
                  {MOVEMENT_MODES.map((m) => {
                    const active = movementMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMovementMode(m.id)}
                        className={`flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-sky-500 bg-sky-50 shadow-md'
                            : 'border-slate-100 bg-white hover:border-sky-200'
                        }`}
                      >
                        <img
                          src={MODE_ICON_SVG[m.id]}
                          alt={m.animal}
                          className="h-10 w-10 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black text-slate-800">
                            {m.animal}
                          </div>
                          <div className="truncate text-[10px] font-bold text-sky-600">
                            {m.label}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Segmented Picker */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-black text-sky-800">成體體型大小</span>
                  <span className="text-xs font-bold text-sky-600">
                    {SIZE_META[size].speedHint}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['S', 'M', 'L'] as CreatureSize[]).map((sz) => {
                    const meta = SIZE_META[sz];
                    const active = size === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSize(sz)}
                        className={`rounded-2xl border-2 py-2.5 text-center transition cursor-pointer ${
                          active
                            ? 'border-sky-500 bg-sky-500 text-white shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                        }`}
                      >
                        <span className="text-base font-black">{meta.label}</span>
                        <span className="ml-1 text-xs font-bold opacity-80">({sz})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hourly Growth Curve Picker */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-black text-sky-800">成長曲線（每小時長大）</span>
                  <span className="text-[11px] font-bold text-emerald-600">第一天偏小</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {GROWTH_CURVES.map((g) => {
                    const active = growthHours === g.hours;
                    return (
                      <button
                        key={g.hours}
                        type="button"
                        onClick={() => setGrowthHours(g.hours)}
                        className={`rounded-2xl border-2 py-2 text-center transition cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500 text-white shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                        }`}
                      >
                        <div className="text-sm font-black">{g.label}</div>
                        <div className="text-[10px] font-bold opacity-85">{g.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Icon-first Random Sound Picker (3 random choices + refresh) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-black text-sky-800">
                    <Volume2 className="h-4 w-4 text-sky-600" />
                    叫聲
                  </span>
                  <button
                    type="button"
                    aria-label="換一組音效"
                    title="換一組音效"
                    onClick={() => {
                      const next = pickRandomCustomSounds(
                        3,
                        soundChoices.map((s) => s.id)
                      );
                      setSoundChoices(next);
                      setSoundId(next[0].id);
                      aquaAudio.playCustomSound(next[0].id, true);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-200 bg-sky-50 text-sky-600 transition hover:bg-sky-100 active:rotate-180 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {soundChoices.map((s) => {
                    const active = soundId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSoundId(s.id);
                          aquaAudio.playCustomSound(s.id, true);
                        }}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 py-2.5 transition active:scale-95 cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-400/20 shadow-md'
                            : 'border-slate-200 bg-white hover:border-amber-300'
                        }`}
                      >
                        <span className="text-2xl leading-none">{s.icon}</span>
                        <span className="text-[11px] font-black text-slate-700">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submit Action */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-2xl border-2 border-slate-200 px-4 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                >
                  重拍
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3.5 text-base font-black text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? '正在放進水族箱...' : '送出放入水族箱！'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: Success Celebration */}
          {step === 'done' && (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="relative mb-4">
                <div className="flex h-28 w-28 items-center justify-center rounded-full bg-emerald-100 shadow-inner">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={name}
                      className="aqua-float h-20 w-20 object-contain"
                    />
                  )}
                </div>
                <CheckCircle2 className="absolute -right-1 -bottom-1 h-9 w-9 rounded-full bg-white text-emerald-500 shadow" />
              </div>

              <h2 className="font-display text-2xl font-black text-emerald-600">
                {cloudWarn ? '已暫存於此裝置' : '你的生物已經游進水族箱囉！'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {cloudWarn
                  ? `「${name || '你的可愛小生物'}」未能寫入 Supabase 雲端，請參考下方原因：`
                  : <>快抬頭看看大螢幕，找找看「<strong>{name || '你的可愛小生物'}</strong>」游到哪裡去了吧！</>}
              </p>
              {cloudWarn && (
                <div className="mt-3 w-full rounded-2xl border border-amber-300 bg-amber-50 p-3 text-left text-xs font-bold break-all text-amber-800">
                  ⚠️ 雲端同步錯誤：{cloudWarn}
                </div>
              )}

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-2xl bg-sky-500 px-5 py-3.5 text-base font-black text-white shadow-lg transition hover:bg-sky-600 cursor-pointer"
                >
                  再畫一隻新朋友
                </button>
                <button
                  type="button"
                  onClick={onBackToWall}
                  className="rounded-2xl border-2 border-sky-200 bg-sky-50 px-5 py-3 text-sm font-bold text-sky-700 transition hover:bg-sky-100 cursor-pointer"
                >
                  去看大螢幕水族箱
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
