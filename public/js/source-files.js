// The teacher's own material in the browser (SPEC 5.5): a picture is made at most 2000 px on its longer side
// before it goes up (a phone photo is often 4000 px and 5 MB), a PDF goes as it is. Nothing is uploaded to
// Storage: the files travel with the wsReadSource call and are dropped there.
import { SOURCE_LIMITS, IMAGE_TYPES, PDF_TYPE } from '/engines/source.js';

/** A small enough picture is sent as it is (a screenshot of a page). */
const KEEP_BYTES = 2.5 * 1024 * 1024;

const base64Of = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(Object.assign(new Error('read'), { reason: 'bad-picture' }));
  r.readAsDataURL(blob);
});

const bad = (reason) => Object.assign(new Error(reason), { reason });

/**
 * One chosen, dropped or pasted file → { mime, data (base64), name, size, thumb (object URL of a picture) }.
 * Refuses with reason 'file-type' or 'bad-picture'.
 */
export async function toPart(file) {
  if (file.type === PDF_TYPE) return { mime: PDF_TYPE, data: await base64Of(file), name: file.name || 'material.pdf', size: file.size, thumb: null };
  if (!String(file.type).startsWith('image/')) throw bad('file-type');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw bad('bad-picture'); }
  const { width, height } = bmp;
  const scale = Math.min(1, SOURCE_LIMITS.side / Math.max(width, height));
  let blob = file;
  if (scale < 1 || !IMAGE_TYPES.includes(file.type) || file.size > KEEP_BYTES) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; // a transparent screenshot gets a white page, not a black one
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) throw bad('bad-picture');
  }
  bmp.close?.();
  const name = file.name || 'Pasted picture';
  return { mime: blob.type, data: await base64Of(blob), name, size: blob.size, thumb: URL.createObjectURL(blob) };
}

/** Frees the thumbnails of parts that are dropped. */
export const dropParts = (parts) => parts.forEach((p) => { if (p.thumb) URL.revokeObjectURL(p.thumb); });
