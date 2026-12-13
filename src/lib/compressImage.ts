export type CompressionPreset = "jcb" | "bill" | "doc";

const PRESETS: Record<CompressionPreset, { maxDim: number; quality: number }> = {
  jcb: { maxDim: 1280, quality: 0.75 },
  bill: { maxDim: 1200, quality: 0.68 },
  doc: { maxDim: 1400, quality: 0.72 },
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function compressImageFile(
  file: File,
  preset: CompressionPreset
): Promise<{ file: File; originalSize: number; compressedSize: number }> {
  const originalSize = file.size;

  // Skip non-images (e.g. PDFs)
  if (!file.type.startsWith("image/")) {
    return { file, originalSize, compressedSize: originalSize };
  }

  const { maxDim, quality } = PRESETS[preset];

  const bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;

  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return { file, originalSize, compressedSize: originalSize };
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else canvas.toBlob((jb) => resolve(jb), "image/jpeg", quality);
      },
      "image/webp",
      quality
    );
  });

  if (!blob || blob.size >= originalSize) {
    return { file, originalSize, compressedSize: originalSize };
  }

  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const baseName = file.name.replace(/\.[^.]+$/, "");
  const compressedFile = new File([blob], `${baseName}.${ext}`, {
    type: blob.type,
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    originalSize,
    compressedSize: compressedFile.size,
  };
}
