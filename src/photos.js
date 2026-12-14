import { BUCKET } from './core.js';

export const CDN = 'https://hugo-media-photos.b-cdn.net';
export const nativePhoto = /^(?:bunny-v1\/[a-f0-9-]{36}|telegram\/[a-f0-9-]{36}\/[0-9]{39})\.webp$/;
export const thumbnailPath = path => 'cards-v1/' + path + '.webp';

export function resolvePhoto(path, config, small = false) {
  if (!path || typeof path !== 'string') return '';
  if (/^https:\/\//.test(path)) return path;
  const {supabaseUrl, bunnyPhotos = [], bunnyThumbs = []} = config || {};
  const native = nativePhoto.test(path);
  if (native || bunnyPhotos.includes(path)) {
    const thumb = small && (native || bunnyThumbs.includes(path));
    return CDN + '/' + (thumb ? thumbnailPath(path) : path);
  }
  return supabaseUrl ? supabaseUrl + '/storage/v1/object/public/' + BUCKET + '/' +
    path.split('/').map(encodeURIComponent).join('/') : '';
}
