import sharp from 'sharp';
import {CDN,thumbnailPath} from '../src/photos.js';
const storage = 'https://storage.bunnycdn.com/hugo-media-photos';
export function configured() {
  return process.env.BUNNY_STORAGE_URL === storage && process.env.BUNNY_CDN_URL === CDN &&
    Boolean(process.env.BUNNY_STORAGE_KEY);
}
export async function available(path) {
  const r = await fetch(CDN+'/'+path, {method:'HEAD',redirect:'error',signal:AbortSignal.timeout(6000)});
  return r.ok && /^image\//i.test(r.headers.get('content-type') || '');
}
export async function put(path, bytes, type='image/webp') {
  if (!configured()) throw Error('storage');
  const r = await fetch(storage+'/'+path, {method:'PUT',redirect:'error',
    headers:{AccessKey:process.env.BUNNY_STORAGE_KEY,'Content-Type':type,
      'Cache-Control':'public, max-age=31536000, immutable'},
    body:bytes,signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw Error('storage');
  // Newly written objects can take a moment to reach the pull zone.
  for (const delay of [0,350,1000]) {
    if (delay) await new Promise(resolve=>setTimeout(resolve,delay));
    if (await available(path)) return;
  }
  throw Error('CDN unavailable');
}
export function resize(bytes,size,quality) {
  const image=sharp(bytes,{limitInputPixels:16000000,failOn:'warning'}).rotate();
  // Only remove uniform near-white studio margins on derived card images.
  if(size===600)image.trim({background:'#ffffff',threshold:4,lineArt:true});
  return image.resize(size,size,{fit:'inside',withoutEnlargement:true})
    .webp({quality}).toBuffer();
}
export async function ensureThumbnail(path) {
  const thumb = thumbnailPath(path);
  if (await available(thumb)) return;
  const r = await fetch(CDN+'/'+path,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if (!r.ok || Number(r.headers.get('content-length'))>10485760) throw Error('source');
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length>10485760) throw Error('size');
  await put(thumb,await resize(bytes,600,78));
}
