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

export async function combineFrontBackImages(
  frontFile: File,
  backFile: File
): Promise<{ file: File; originalSize: number; compressedSize: number }> {
  const originalSize = frontFile.size + backFile.size;
  const [frontBmp, backBmp] = await Promise.all([
    createImageBitmap(frontFile),
    createImageBitmap(backFile),
  ]);

  const targetWidth = Math.min(1200, Math.max(frontBmp.width, backBmp.width));
  const fScale = targetWidth / frontBmp.width;
  const bScale = targetWidth / backBmp.width;
  const fHeight = Math.round(frontBmp.height * fScale);
  const bHeight = Math.round(backBmp.height * bScale);
  const headerH = 34;
  const gap = 16;

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = headerH + fHeight + gap + headerH + bHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    frontBmp.close();
    backBmp.close();
    return compressImageFile(frontFile, "doc");
  }

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Front label + image
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, targetWidth, headerH);
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("FRONT SIDE", 14, 23);
  ctx.drawImage(frontBmp, 0, headerH, targetWidth, fHeight);

  // Back label + image
  const backY = headerH + fHeight + gap;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, backY, targetWidth, headerH);
  ctx.fillStyle = "#fbbf24";
  ctx.fillText("BACK SIDE", 14, backY + 23);
  ctx.drawImage(backBmp, 0, backY + headerH, targetWidth, bHeight);

  frontBmp.close();
  backBmp.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else canvas.toBlob((jb) => resolve(jb), "image/jpeg", 0.72);
      },
      "image/webp",
      0.72
    );
  });

  if (!blob) return compressImageFile(frontFile, "doc");

  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const baseName = frontFile.name.replace(/\.[^.]+$/, "");
  const combinedFile = new File([blob], `${baseName}-front-back.${ext}`, {
    type: blob.type,
    lastModified: Date.now(),
  });

  return {
    file: combinedFile,
    originalSize,
    compressedSize: combinedFile.size,
  };
}
