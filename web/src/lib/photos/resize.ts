/** Enough for a full-screen photo on any phone or a decent print. */
export const MAX_EDGE = 2048;
const QUALITY = 0.82;

/** Scales down to fit `MAX_EDGE`, keeping the proportions; never scales up. */
export function fitWithin(width: number, height: number, max = MAX_EDGE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Re-encodes a picked image as a smaller JPEG. Redrawing it also turns it upright and drops its
 * metadata, GPS position included. Reads whatever the browser can show (HEIC on Apple devices).
 */
export async function toJournalPhoto(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height } = fitWithin(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    // JPEG has no transparency; without this it turns black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALITY),
    );
    // Frees the pixels now; iOS limits how much canvas memory a page may hold.
    canvas.width = 0;
    if (!blob) throw new Error('Could not encode the photo');
    return { bytes: await blob.arrayBuffer(), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
