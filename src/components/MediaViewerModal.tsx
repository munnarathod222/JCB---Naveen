"use client";

import { useEffect, useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Download,
  ExternalLink,
  Printer,
  FileWarning,
} from "lucide-react";

export type MediaPreview = {
  url: string;
  title: string;
};

export function MediaViewerModal({
  media,
  onClose,
}: {
  media: MediaPreview | null;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isPdf, setIsPdf] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setImgError(false);
    if (!media) {
      setIsPdf(false);
      return;
    }
    if (media.url.toLowerCase().endsWith(".pdf")) {
      setIsPdf(true);
      return;
    }
    let cancelled = false;
    fetch(media.url, { method: "HEAD" })
      .then((res) => {
        if (cancelled) return;
        const ct = res.headers.get("content-type") || "";
        setIsPdf(ct.includes("application/pdf"));
      })
      .catch(() => {
        if (!cancelled) setIsPdf(false);
      });
    return () => {
      cancelled = true;
    };
  }, [media]);

  useEffect(() => {
    if (!media) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [media, onClose]);

  if (!media) return null;

  const handlePrint = () => {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) return;
    if (isPdf) {
      win.location.href = media.url;
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>${media.title}</title>
          <style>
            body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; }
            img { max-width: 100%; max-height: 100vh; object-fit: contain; }
          </style>
        </head>
        <body>
          <img src="${media.url}" onload="window.print()" />
        </body>
      </html>
    `);
    win.document.close();
  };

  const resetView = () => {
    setZoom(1);
    setRotation(0);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/92 backdrop-blur-md flex flex-col"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="h-14 px-3 sm:px-5 flex items-center justify-between gap-2 text-white bg-slate-900/80 border-b border-white/10 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-semibold text-xs sm:text-sm truncate pr-2 text-slate-100">
          {media.title}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!isPdf && !imgError && (
            <div className="flex items-center gap-0.5 bg-white/5 border border-white/10 rounded-xl px-1 py-0.5 mr-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="px-2 py-1 rounded-lg hover:bg-white/10 text-[11px] font-mono font-semibold text-amber-300 cursor-pointer"
                title="Reset zoom & rotation"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-white/10 mx-0.5" />
              <button
                type="button"
                onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
                title="Rotate left 90°"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
                title="Rotate right 90°"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="hidden sm:inline-flex p-2 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
            title="Print"
          >
            <Printer className="w-4 h-4" />
          </button>

          <a
            href={media.url}
            download
            className="p-2 rounded-lg hover:bg-white/10 text-slate-200"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </a>

          <a
            href={media.url}
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-200"
            title="Open in new tab"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white ml-1 cursor-pointer"
            aria-label="Close viewer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Viewport */}
      <div
        className="flex-1 overflow-auto p-4 sm:p-6 flex"
        onClick={onClose}
      >
        <div
          className="m-auto flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {isPdf ? (
            <div className="w-[92vw] max-w-4xl flex flex-col items-center gap-3">
              <iframe
                src={media.url}
                className="w-full h-[78vh] rounded-2xl bg-white shadow-2xl border border-white/10"
                title={media.title}
              />
              <a
                href={media.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open PDF in Full Screen
              </a>
            </div>
          ) : imgError ? (
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 text-center text-slate-300 max-w-sm space-y-3">
              <FileWarning className="w-8 h-8 text-amber-400 mx-auto" />
              <div className="text-sm font-semibold text-white">Preview unavailable</div>
              <p className="text-xs text-slate-400">
                This file could not be rendered inline. Please download or open it in a new tab.
              </p>
              <a
                href={media.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Open / Download File
              </a>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-900/70 p-2 sm:p-3 ring-1 ring-white/15 shadow-2xl">
              <img
                src={media.url}
                alt={media.title}
                onError={() => setImgError(true)}
                onClick={() => setZoom((z) => (z === 1 ? 1.5 : 1))}
                style={{
                  transform: `rotate(${rotation}deg)`,
                  maxHeight: zoom === 1 ? "78vh" : "none",
                  maxWidth: zoom === 1 ? "88vw" : "none",
                  width: zoom !== 1 ? `${Math.round(zoom * 680)}px` : "auto",
                }}
                className="object-contain rounded-xl transition-all duration-150 cursor-zoom-in select-none"
                title="Click to toggle zoom"
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Hint */}
      {!isPdf && !imgError && (
        <div
          className="py-2 px-4 text-center text-[11px] text-slate-400 border-t border-white/5 bg-slate-950/60 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          Click image to zoom • Use toolbar to rotate, print, or download • Press Esc to close
        </div>
      )}
    </div>
  );
}
