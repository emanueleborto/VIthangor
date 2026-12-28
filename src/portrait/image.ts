// Immagini nel browser: ridimensionamento delle foto caricate prima del salvataggio sul dispositivo.

export function scaleToFit(width: number, height: number, max: number): { width: number; height: number } {
  if (width <= max && height <= max) return { width, height };
  const k = max / Math.max(width, height);
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/** Riduce un'immagine al lato massimo indicato e la restituisce come data URL (WebP, o JPEG se non supportato). */
export async function compressImage(file: Blob, maxSide = 640): Promise<string> {
  const bmp = await createImageBitmap(file);
  const { width, height } = scaleToFit(bmp.width, bmp.height, maxSide);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const webp = canvas.toDataURL('image/webp', 0.85);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
}
