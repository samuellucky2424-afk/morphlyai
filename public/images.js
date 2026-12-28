export const maxImages = 3;
// Three images of this size fit in one request to the workspace.
const maxCharacters = 1_300_000;
const maxPixels = 2_400_000;
const maxSide = 4000;

export function fitImage(width, height, pixels = maxPixels) {
  const scale = Math.min(1, Math.sqrt(pixels / (width * height)), maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

// Redraws the image as a small JPEG. This also removes location and camera details from photos.
export async function prepareImage(file) {
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type) || file.size > 25_000_000) {
    throw new Error('Choose a JPEG, PNG or WebP image up to 25 MB.');
  }
  let source;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That image could not be opened.');
  }
  try {
    const canvas = document.createElement('canvas');
    for (const [pixels, quality] of [[maxPixels, .88], [maxPixels, .7], [1_400_000, .6], [700_000, .5]]) {
      Object.assign(canvas, fitImage(source.width, source.height, pixels));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.startsWith('data:image/jpeg') && url.length <= maxCharacters) return url;
    }
  } finally {
    source.close();
  }
  throw new Error('That image is too detailed to send. Crop it and try again.');
}
