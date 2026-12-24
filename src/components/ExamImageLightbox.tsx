import { ChevronLeft, ChevronRight, RotateCw, X, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';
import { useEffect, useState, type PointerEvent, type WheelEvent } from 'react';

interface ExamImageLightboxProps {
  images: string[];
  open: boolean;
  onClose: () => void;
  title?: string;
  initialIndex?: number;
}

export function ExamImageLightbox({
  images,
  open,
  onClose,
  title,
  initialIndex = 0,
}: ExamImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (open) {
      setIndex(Math.min(initialIndex, Math.max(0, images.length - 1)));
      setScale(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
    }
  }, [open, initialIndex, images.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))));
      if (e.key === '-') setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))));
      if (e.key === 'r' || e.key === 'R') setRotation((r) => (r + 90) % 360);
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setIndex((i) => (i - 1 + images.length) % images.length);
      }
      if (e.key === 'ArrowRight' && images.length > 1) {
        setIndex((i) => (i + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, images.length]);

  if (!open || images.length === 0) return null;

  const currentSrc = images[index] ?? images[0];

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setScale((s) => Math.max(0.5, Math.min(4, Number((s + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handlePointerUp = () => setDragging(false);

  const resetView = () => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="原卷题面灯箱"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="font-mono-tech text-xs uppercase tracking-wider text-emerald-400">
            RAW EXAM SCAN
          </span>
          {title && <span className="text-sm font-medium text-white/90">{title}</span>}
          {images.length > 1 && (
            <span className="font-mono-tech rounded bg-white/10 px-2 py-0.5 text-xs">
              {index + 1} / {images.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
            title="缩小 (-)"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono-tech w-12 text-center text-xs text-white/80">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))))}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
            title="放大 (+)"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
            title="旋转 90° (R)"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
            title="重置视图"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-2 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
            title="关闭 (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="relative flex flex-1 cursor-grab items-center justify-center overflow-hidden active:cursor-grabbing"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <img
          src={`./${currentSrc}`}
          alt={title || '原卷题面'}
          draggable={false}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
            transition: dragging ? 'none' : 'transform 120ms ease-out',
          }}
          className="max-h-[82vh] max-w-[92vw] select-none rounded shadow-2xl"
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i - 1 + images.length) % images.length);
                resetView();
              }}
              className="absolute left-4 rounded-full bg-black/60 p-3 text-white hover:bg-black/80"
              aria-label="上一张"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i + 1) % images.length);
                resetView();
              }}
              className="absolute right-4 rounded-full bg-black/60 p-3 text-white hover:bg-black/80"
              aria-label="下一张"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <div className="border-t border-white/10 px-4 py-2 text-center text-xs text-white/60">
        滚轮缩放 · 拖拽平移 · R 键旋转 · Esc 退出（原卷手写批注仅供参考，以审核后的四段式解析为准）
      </div>
    </div>
  );
}
