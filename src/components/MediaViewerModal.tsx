"use client";

import { useEffect, useState } from "react";
import { X, ZoomIn, ZoomOut, Download, ExternalLink, FileWarning } from "lucide-react";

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
  const [isPdf, setIsPdf] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setZoom(1);
    setImgError(false);
    if (!media) {
      setIsPdf(false);
      return;
    }
    if (media.url.toLowerCase().endsWith(".pdf")) {
      setIsPdf(true);
      return;
    }
    // Check Content-Type for /api/files/[id] URLs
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

  if (!media) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-xs flex flex-col"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="h-14 px-4 flex items-center justify-between text-white border-b border-white/10 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-semibold text-sm truncate pr-4">{media.title}</div>
        <div className="flex items-center gap-1.5">
          {!isPdf && !imgError && (
            <>
              <button
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                className="p-2 rounded-lg hover:bg-white/10"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                className="p-2 rounded-lg hover:bg-white/10"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </>
          )}
          <a
            href={media.url}
            download
            className="p-2 rounded-lg hover:bg-white/10"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </a>
          <a
            href={media.url}
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-lg hover:bg-white/10"
            title="Open in new tab"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 ml-1"
            aria-label="Close viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div
        className="flex-1 overflow-auto flex items-center justify-center p-4"
        onClick={(e) => e.stopPropagation()}
      >
        {isPdf ? (
          <div className="w-full max-w-3xl flex flex-col items-center gap-3">
            <iframe
              src={media.url}
              className="w-full h-[75vh] rounded-xl bg-white"
              title={media.title}
            />
            <a
              href={media.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs"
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
              This file was uploaded before database storage was enabled, or is not an image. Please re-upload it or open it directly.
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
          <img
            src={media.url}
            alt={media.title}
            onError={() => setImgError(true)}
            style={{ transform: `scale(${zoom})` }}
            className="max-w-full max-h-[82vh] object-contain rounded-lg transition-transform duration-150"
          />
        )}
      </div>
    </div>
  );
}
