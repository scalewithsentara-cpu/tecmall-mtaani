import { MAX_UPLOAD_BYTES } from '../../../shared/diagnostics';

const MAX_EDGE = 1600;

/**
 * Shrinks a photo to at most 1600px on its longest edge as JPEG, which keeps uploads
 * small on mobile data and is plenty for the model. Formats the browser cannot draw
 * (HEIC on most Android browsers) are sent as they are if they fit the size limit.
 */
export async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (blob) return blob;
  } catch {
    // fall through
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('too_large');
  return file;
}
