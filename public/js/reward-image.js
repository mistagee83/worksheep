// The streak's image reward (SPEC 7.1): the teacher's picture is made a WebP in the browser (the Hub admin's
// pattern: at most 1200 px, quality 0.85), at most 2 MB, and uploaded to ws/rewards/{uid}/{worksheetId}.webp.
// The storage rules let only the sheet's owner write there; wsUpdateWorksheet then checks the file and stores
// its download link, which the students get with the sheet.
import { ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js';
import { rewardPath, REWARD_IMAGE_MAX, REWARD_IMAGE_TYPE } from '/engines/worksheet.js';

const MAX_SIDE = 1200;
const QUALITIES = [0.85, 0.7, 0.55];

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(Object.assign(new Error('not an image'), { reason: 'bad-image' })); };
    img.src = url;
  });
}
const toBlob = (canvas, quality) => new Promise((resolve) => canvas.toBlob(resolve, REWARD_IMAGE_TYPE, quality));

/** A picture file → a WebP Blob of at most 2 MB. Refuses with reason 'bad-image', 'no-webp' or 'too-big'. */
export async function toWebp(file) {
  if (!file?.type?.startsWith('image/')) throw Object.assign(new Error('not an image'), { reason: 'bad-image' });
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of QUALITIES) {
    const blob = await toBlob(canvas, q);
    // A browser with no WebP encoder gives a PNG instead: the path and the rules want WebP.
    if (!blob || blob.type !== REWARD_IMAGE_TYPE) throw Object.assign(new Error('no WebP encoder'), { reason: 'no-webp' });
    if (blob.size <= REWARD_IMAGE_MAX) return blob;
  }
  throw Object.assign(new Error('too big'), { reason: 'too-big' });
}

/** Uploads the WebP for a worksheet (the owner only, storage rules). */
export function uploadReward(storage, uid, worksheetId, blob) {
  return uploadBytes(ref(storage, rewardPath(uid, worksheetId)), blob, { contentType: REWARD_IMAGE_TYPE, cacheControl: 'private, max-age=3600' });
}

export const IMAGE_ERRORS = {
  'bad-image': 'This file is not a picture. Choose a JPG, PNG or WebP image.',
  'no-webp': 'This browser cannot save the picture as WebP. Try Chrome, Edge or Firefox.',
  'too-big': 'This picture is too big even after resizing. Choose a smaller one.',
};
