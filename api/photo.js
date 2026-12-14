import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {publicConfigValid} from '../src/core.js';
import {thumbnailPath} from '../src/photos.js';
import {configured,put,resize} from '../server/photos.js';

const limit = 4 * 1024 * 1024;
async function authorize(token) {
  const cfg = JSON.parse(await readFile(new URL('../public-config.json',import.meta.url),'utf8'));
  const supabaseUrl = process.env.SUPABASE_URL || cfg.supabaseUrl;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || cfg.supabaseKey;
  if (!publicConfigValid({supabaseUrl,supabaseKey})) throw Error('configuration');
  const headers = {apikey:supabaseKey,Authorization:token,'Content-Type':'application/json'};
  const request = (path,options={})=>fetch(supabaseUrl+path,{
    ...options,headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
  const user = await request('/auth/v1/user');
  if (!user.ok || !(await user.json())?.id) return 401;
  const role = await request('/rest/v1/rpc/hmg_catalog_is_admin',{method:'POST',body:'{}'});
  return role.ok && await role.json() === true ? 200 : 403;
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const reject = code=>res.status(code).json({error:'Upload rejected'});
  if (req.method !== 'POST') return reject(405);
  const token = req.headers.authorization || '';
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return reject(401);
  if (req.headers['content-type'] !== 'application/octet-stream' || req.headers['x-photo-type'] !== 'image/webp') return reject(415);
  if (Number(req.headers['content-length']) > limit) return reject(413);
  try {
    const status = await authorize(token);
    if (status !== 200) return reject(status);
    if (!configured()) return reject(503);
    let bytes = req.body;
    if (bytes == null) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) return reject(413);
        chunks.push(chunk);
      }
      bytes = Buffer.concat(chunks);
    }
    if (!Buffer.isBuffer(bytes) || !bytes.length) return reject(400);
    if (bytes.length > limit) return reject(413);
    let full, card;
    try {
      const meta = await sharp(bytes,{limitInputPixels:2560000}).metadata();
      if (meta.format !== 'webp' || meta.width>1600 || meta.height>1600 || meta.pages>1) return reject(415);
      [full,card] = await Promise.all([resize(bytes,1600,90),resize(bytes,600,78)]);
    } catch {return reject(415);}
    const path = 'bunny-v1/'+randomUUID()+'.webp';
    await Promise.all([put(path,full),put(thumbnailPath(path),card)]);
    return res.status(201).json({path});
  } catch {return reject(502);}
}
