"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  EyeOff,
  Grid3X3,
  ImagePlus,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { TactileButton } from "@/components/ui/TactileButton";
import { ClientOnly } from "@/components/ClientOnly";
import {
  DEFAULT_TILE_REVEAL_ITEMS,
  type TileRevealItem,
} from "@/data/tile-reveal";
import { shuffleArray } from "@/lib/utils";
import { fireFestiveConfetti } from "@/lib/confetti";

type Phase = "setup" | "playing";
type GridSize = 3 | 4 | 5;

const MAX_ROUND_POINTS = 100;

const GRID_OPTIONS: { size: GridSize; label: string; count: number }[] = [
  { size: 3, label: "3 × 3", count: 9 },
  { size: 4, label: "4 × 4", count: 16 },
  { size: 5, label: "5 × 5", count: 25 },
];

/**
 * Radial point cost per tile: dead-center is 100 points, radiating
 * outward to lower costs at the edges and corners.
 */
function getTilePoints(size: GridSize, index: number): number {
  const row = Math.floor(index / size);
  const col = index % size;

  if (size === 3) {
    const distSq = (row - 1) ** 2 + (col - 1) ** 2;
    if (distSq === 0) return 100;
    if (distSq === 1) return 50;
    return 25;
  }

  if (size === 4) {
    const dr = Math.abs(row - 1.5);
    const dc = Math.abs(col - 1.5);
    if (dr === 0.5 && dc === 0.5) return 100;
    if (dr === 1.5 && dc === 1.5) return 10;
    return 30;
  }

  // 5 × 5
  const distSq = (row - 2) ** 2 + (col - 2) ** 2;
  if (distSq === 0) return 100;
  if (distSq === 1) return 50;
  if (distSq === 2) return 30;
  if (distSq === 4) return 20;
  if (distSq === 5) return 15;
  return 10;
}

function getTileScoreAccent(points: number): {
  tileBg: string;
  scoreText: string;
} {
  if (points >= 100) {
    return {
      tileBg: "bg-[#221A12] hover:bg-[#2C2116] active:bg-[#35281B]",
      scoreText: "text-amber-300",
    };
  }
  if (points >= 50) {
    return {
      tileBg: "bg-[#1C1726] hover:bg-[#251E33] active:bg-[#2E2540]",
      scoreText: "text-[#D8B4FE]",
    };
  }
  if (points >= 25) {
    return {
      tileBg: "bg-[#141C26] hover:bg-[#1B2634] active:bg-[#213041]",
      scoreText: "text-[#7DD3FC]",
    };
  }
  return {
    tileBg: "bg-[#161922] hover:bg-[#1E222E] active:bg-[#252A38]",
    scoreText: "text-[#86EFAC]",
  };
}

const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|avif|bmp|svg|heic|heif)$/i;

export default function TileRevealPage() {
  return (
    <ClientOnly>
      <TileRevealGame />
    </ClientOnly>
  );
}

function TileRevealGame() {
  const [items, setItems] = useState<TileRevealItem[]>(
    () => DEFAULT_TILE_REVEAL_ITEMS
  );
  const [gridSize, setGridSize] = useState<GridSize>(5);
  const [phase, setPhase] = useState<Phase>("setup");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [openedTiles, setOpenedTiles] = useState<Set<number>>(() => new Set());
  const [usedPoints, setUsedPoints] = useState(0);
  const [revealedAll, setRevealedAll] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [hideAnswersInSetup, setHideAnswersInSetup] = useState(false);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);

  // Track loaded state & natural aspect ratio per image src so the board
  // matches the photo without black letterbox bars or flash-spoilers.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [imgAspect, setImgAspect] = useState<number>(1);
  // Incremented every time tiles reset / image changes to mount fresh opaque tiles with zero fade-in flash
  const [boardVersion, setBoardVersion] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const totalTiles = gridSize * gridSize;
  const remainingPoints = Math.max(0, MAX_ROUND_POINTS - usedPoints);
  const safeIndex =
    items.length === 0 ? 0 : Math.min(currentIndex, items.length - 1);
  const currentItem = items[safeIndex];
  const isImageReady =
    !!currentItem && loadedSrc === currentItem.src && failedSrc !== currentItem.src;

  const affordableClosedTiles: number[] = [];
  for (let i = 0; i < totalTiles; i++) {
    if (!openedTiles.has(i) && getTilePoints(gridSize, i) <= remainingPoints) {
      affordableClosedTiles.push(i);
    }
  }
  const canOpenMore = !revealedAll && affordableClosedTiles.length > 0;

  const handleImageLoaded = (
    src: string,
    naturalWidth: number,
    naturalHeight: number
  ) => {
    if (naturalWidth > 0 && naturalHeight > 0) {
      const ratio = naturalWidth / naturalHeight;
      setImgAspect(Math.max(0.5, Math.min(2.2, ratio)));
    } else {
      setImgAspect(1);
    }
    setFailedSrc(null);
    setLoadedSrc(src);
  };
  const resetBoardCover = () => {
    setOpenedTiles(new Set());
    setUsedPoints(0);
    setRevealedAll(false);
    setShowHint(false);
    setBoardVersion((v) => v + 1);
  };

  const handleSelectGridSize = (nextSize: GridSize) => {
    if (nextSize === gridSize) return;
    setGridSize(nextSize);
    resetBoardCover();
  };

  const handleUploadFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const now = Date.now();
    const added: TileRevealItem[] = [];
    Array.from(files).forEach((file, idx) => {
      const isImage =
        file.type.startsWith("image/") || IMAGE_EXT_RE.test(file.name);
      if (!isImage) return;
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.add(url);
      added.push({
        id: `upload-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        src: url,
        answer: "",
      });
    });
    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const updateAnswer = (id: string, answer: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, answer } : item))
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target && objectUrlsRef.current.has(target.src)) {
        URL.revokeObjectURL(target.src);
        objectUrlsRef.current.delete(target.src);
      }
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        setHasStartedOnce(false);
        setCurrentIndex(0);
      } else if (currentIndex >= next.length) {
        setCurrentIndex(next.length - 1);
      }
      return next;
    });
    resetBoardCover();
  };

  const shuffleItems = () => {
    if (items.length < 2) return;
    setItems((prev) => shuffleArray(prev));
    setCurrentIndex(0);
    resetBoardCover();
  };

  const startRound = (index = 0) => {
    if (items.length === 0) return;
    const clamped = Math.max(0, Math.min(index, items.length - 1));
    setCurrentIndex(clamped);
    resetBoardCover();
    setHasStartedOnce(true);
    setPhase("playing");
  };

  const resumeRound = () => {
    if (items.length === 0) return;
    setCurrentIndex(safeIndex);
    setPhase("playing");
  };

  const openTile = (tileIndex: number) => {
    if (revealedAll || openedTiles.has(tileIndex)) return;
    const cost = getTilePoints(gridSize, tileIndex);
    if (cost > remainingPoints) return;

    const next = new Set(openedTiles);
    next.add(tileIndex);
    const nextUsed = Math.min(MAX_ROUND_POINTS, usedPoints + cost);
    setOpenedTiles(next);
    setUsedPoints(nextUsed);
    if (next.size >= totalTiles) {
      setRevealedAll(true);
      fireFestiveConfetti();
    }
  };

  const openRandomTile = () => {
    if (!canOpenMore) return;
    const pick =
      affordableClosedTiles[
        Math.floor(Math.random() * affordableClosedTiles.length)
      ];
    openTile(pick);
  };

  const handleRevealAll = () => {
    if (revealedAll) return;
    setRevealedAll(true);
    const all = new Set<number>();
    for (let i = 0; i < totalTiles; i++) all.add(i);
    setOpenedTiles(all);
    fireFestiveConfetti();
  };

  const handlePrevImage = () => {
    if (items.length <= 1) return;
    const prevIdx = (safeIndex - 1 + items.length) % items.length;
    startRound(prevIdx);
  };

  const handleNextImage = () => {
    if (items.length <= 1) return;
    const nextIdx = (safeIndex + 1) % items.length;
    startRound(nextIdx);
  };

  return (
    <main className="flex flex-1 flex-col gap-5">
      <PageHeader
        title="เปิดแผ่นป้ายทายภาพ"
        subtitle="Tile Reveal · เปิดทีละช่องแล้วทาย"
        rightAction={
          phase === "playing" ? (
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="flex h-10 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161820] px-3.5 text-xs font-medium text-zinc-200 transition-transform active:scale-95 cursor-pointer"
            >
              ตั้งค่า
            </button>
          ) : null
        }
      />

      {phase === "setup" && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Grid Size Selector */}
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>จำนวนแผ่นป้าย</span>
                </span>
                <span className="font-mono text-xs text-[#7DD3FC]">
                  {totalTiles} ป้าย
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {GRID_OPTIONS.map((opt) => {
                  const active = gridSize === opt.size;
                  return (
                    <button
                      key={opt.size}
                      type="button"
                      onClick={() => handleSelectGridSize(opt.size)}
                      className={`h-11 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-[#7DD3FC] bg-[#7DD3FC] text-zinc-950"
                          : "border-white/[0.08] bg-[#161820] text-zinc-300"
                      }`}
                    >
                      {opt.label} ({opt.count})
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-500">
                มีงบเปิดป้ายข้อละ 100 คะแนน · ตรงกลาง 100 คะแนน ไล่ลดหลั่นออกไปยังขอบ
              </p>
            </GlassCard>

            {/* Upload / Manage Images */}
            <GlassCard className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  รูปภาพสำหรับทาย ({items.length} รูป)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleUploadFiles(e.target.files)}
                  className="hidden"
                />
                <div className="flex items-center gap-1.5">
                  {items.length >= 2 && (
                    <button
                      type="button"
                      onClick={shuffleItems}
                      aria-label="สลับลำดับรูป"
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.08] bg-[#161820] px-2.5 text-[11px] font-medium text-zinc-300 active:scale-95 cursor-pointer"
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>สุ่มลำดับ</span>
                    </button>
                  )}
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHideAnswersInSetup((v) => !v)}
                      aria-label={
                        hideAnswersInSetup ? "แสดงคำเฉลย" : "ซ่อนคำเฉลย"
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#161820] text-zinc-300 active:scale-95 cursor-pointer"
                    >
                      {hideAnswersInSetup ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#D8B4FE] px-3 text-xs font-semibold text-zinc-950 transition-transform active:scale-95 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>เพิ่มรูป</span>
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] py-10 text-center transition-colors hover:border-[#7DD3FC]/50 cursor-pointer"
                >
                  <ImagePlus className="h-8 w-8 text-zinc-500" />
                  <div className="text-sm font-medium text-zinc-200">
                    แตะเพื่อเลือกรูปจากเครื่อง
                  </div>
                  <p className="max-w-xs text-[11px] text-zinc-500">
                    เลือกได้ทีละหลายรูป (ไม่แสดงตัวอย่างรูปเพื่อกันสปอยล์) หรือใส่รูปถาวรไว้ใน{" "}
                    <code className="text-zinc-300">src/data/tile-reveal.ts</code>
                  </p>
                </button>
              ) : (
                <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#161820] p-2.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/8 font-mono text-xs font-semibold text-zinc-300">
                        {idx + 1}
                      </span>
                      <input
                        type={hideAnswersInSetup ? "password" : "text"}
                        value={item.answer ?? ""}
                        onChange={(e) => updateAnswer(item.id, e.target.value)}
                        placeholder={`คำเฉลยรูปที่ ${idx + 1} (ไม่ใส่ก็ได้)`}
                        className="h-9 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#7DD3FC]/50 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`ลบรูปที่ ${idx + 1}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {hasStartedOnce && items.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              <TactileButton
                variant="secondary"
                size="xl"
                onClick={() => startRound(0)}
              >
                <RotateCcw className="h-4 w-4" />
                <span>เริ่มใหม่รูปที่ 1</span>
              </TactileButton>
              <TactileButton variant="primary" size="xl" onClick={resumeRound}>
                <Play className="h-5 w-5 fill-current" />
                <span>เล่นต่อ (รูป {safeIndex + 1})</span>
              </TactileButton>
            </div>
          ) : (
            <TactileButton
              variant="primary"
              size="xl"
              disabled={items.length === 0}
              onClick={() => startRound(0)}
              className="w-full"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>เริ่มเกม ({items.length} รูป)</span>
            </TactileButton>
          )}
        </div>
      )}

      {phase === "playing" && currentItem && (
        <div className="flex flex-1 flex-col justify-between gap-4">
          {/* Status & Score Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="rounded-full bg-[#161820] px-3 py-1 font-mono text-zinc-300">
                รูปที่ {safeIndex + 1} / {items.length} · เปิด {openedTiles.size} ป้าย
              </span>
              <span
                className={`rounded-full px-3 py-1 font-mono font-semibold ${
                  remainingPoints === 0
                    ? "bg-rose-500/15 text-rose-300"
                    : "bg-[#86EFAC]/15 text-[#86EFAC]"
                }`}
              >
                คะแนนคงเหลือ {remainingPoints} / {MAX_ROUND_POINTS}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161820]">
              <div
                className={`h-full transition-[width] duration-200 ${
                  remainingPoints === 0
                    ? "bg-rose-400"
                    : remainingPoints <= 30
                    ? "bg-amber-300"
                    : "bg-[#86EFAC]"
                }`}
                style={{
                  width: `${(remainingPoints / MAX_ROUND_POINTS) * 100}%`,
                }}
              />
            </div>
            {!revealedAll && !canOpenMore && (
              <p className="flex items-center justify-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-[11px] font-medium text-amber-200">
                <Lock className="h-3 w-3 shrink-0" />
                <span>ใช้คะแนนครบแล้ว เปิดป้ายเพิ่มไม่ได้ — ทายคำตอบหรือกดเปิดเฉลยเลย!</span>
              </p>
            )}
            {currentItem.hint?.trim() && (
              <div className="flex justify-center">
                {showHint || revealedAll ? (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D8B4FE]/30 bg-[#D8B4FE]/15 px-3.5 py-1 text-xs font-medium text-[#D8B4FE]">
                    <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                    <span>คำใบ้: {currentItem.hint.trim()}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161820] px-3.5 py-1 text-xs font-medium text-zinc-300 transition-transform active:scale-95 hover:text-[#D8B4FE] cursor-pointer"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#D8B4FE]" />
                    <span>แตะเพื่อดูคำใบ้</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Image + Seamless Opaque Tile Grid */}
          <div className="flex flex-1 items-center justify-center">
            {failedSrc === currentItem.src ? (
              <GlassCard className="w-full py-12 text-center text-sm text-rose-300">
                โหลดรูปภาพนี้ไม่สำเร็จ กรุณาเลือกรูปใหม่หรือข้ามไปรูปถัดไป
              </GlassCard>
            ) : (
              <div
                style={{
                  aspectRatio: isImageReady ? imgAspect : 1,
                  width: isImageReady && imgAspect < 1 ? "auto" : "100%",
                  height: isImageReady && imgAspect < 1 ? "52dvh" : "auto",
                }}
                className="relative mx-auto max-h-[54dvh] max-w-full overflow-hidden rounded-[22px] border border-white/[0.1] bg-[#0B0D12]"
              >
                {/* Hidden until loaded so the secret photo never flashes before tiles cover it */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={currentItem.src}
                  ref={(el) => {
                    if (
                      el &&
                      el.complete &&
                      el.naturalWidth > 0 &&
                      loadedSrc !== currentItem.src
                    ) {
                      handleImageLoaded(
                        currentItem.src,
                        el.naturalWidth,
                        el.naturalHeight
                      );
                    }
                  }}
                  src={currentItem.src}
                  alt="ภาพปริศนา"
                  draggable={false}
                  onLoad={(e) => {
                    handleImageLoaded(
                      currentItem.src,
                      e.currentTarget.naturalWidth,
                      e.currentTarget.naturalHeight
                    );
                  }}
                  onError={() => {
                    setFailedSrc(currentItem.src);
                  }}
                  className={`h-full w-full object-contain select-none ${
                    isImageReady ? "opacity-100" : "opacity-0"
                  }`}
                />

                {/* Keyed by boardVersion + item.id so resetting or changing images mounts 100% opaque tiles immediately */}
                <div
                  key={`${currentItem.id}-${boardVersion}`}
                  className={`absolute inset-0 grid ${
                    gridSize === 3
                      ? "grid-cols-3 grid-rows-3"
                      : gridSize === 4
                      ? "grid-cols-4 grid-rows-4"
                      : "grid-cols-5 grid-rows-5"
                  }`}
                >
                  {Array.from({ length: totalTiles }, (_, idx) => {
                    const isOpen = revealedAll || openedTiles.has(idx);
                    const points = getTilePoints(gridSize, idx);
                    const canAfford = points <= remainingPoints;
                    const accent = getTileScoreAccent(points);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isOpen || !isImageReady || !canAfford}
                        onClick={() => openTile(idx)}
                        aria-label={`ป้ายหมายเลข ${idx + 1} ใช้ ${points} คะแนน`}
                        className={`relative flex flex-col items-center justify-center border border-[#050507] select-none ${
                          isOpen
                            ? "pointer-events-none opacity-0 transition-opacity duration-200"
                            : canAfford
                            ? `${accent.tileBg} cursor-pointer`
                            : "bg-[#101218] cursor-not-allowed"
                        }`}
                      >
                        <span
                          className={`font-mono text-[10px] leading-none ${
                            canAfford ? "text-zinc-500" : "text-zinc-700"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span
                          className={`mt-0.5 font-mono font-bold leading-none ${
                            gridSize === 5 ? "text-xs sm:text-sm" : "text-sm sm:text-base"
                          } ${canAfford ? accent.scoreText : "text-zinc-700"}`}
                        >
                          {points}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Answer Banner */}
          {revealedAll && currentItem.answer?.trim() && (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#86EFAC]/30 bg-[#86EFAC]/15 px-4 py-3 text-sm font-bold text-[#86EFAC]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>เฉลย: {currentItem.answer.trim()}</span>
            </div>
          )}

          {/* Controls */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <TactileButton
                variant="secondary"
                size="lg"
                disabled={!canOpenMore || !isImageReady}
                onClick={openRandomTile}
              >
                <Dices className="h-4 w-4" />
                <span>สุ่มเปิด 1 ป้าย</span>
              </TactileButton>
              <TactileButton
                variant="emerald"
                size="lg"
                disabled={revealedAll || !isImageReady}
                onClick={handleRevealAll}
              >
                <Eye className="h-4 w-4" />
                <span>เปิดเฉลยทั้งหมด</span>
              </TactileButton>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <TactileButton
                variant="secondary"
                size="md"
                disabled={items.length <= 1}
                onClick={handlePrevImage}
                className="px-3 text-sm"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>ก่อนหน้า</span>
              </TactileButton>
              <TactileButton
                variant="secondary"
                size="md"
                onClick={resetBoardCover}
                className="px-3 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>รีเซ็ตป้าย</span>
              </TactileButton>
              <TactileButton
                variant="primary"
                size="md"
                disabled={items.length <= 1}
                onClick={handleNextImage}
                className="px-3 text-sm"
              >
                <span>ถัดไป</span>
                <ChevronRight className="h-4 w-4" />
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
