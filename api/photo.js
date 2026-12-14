import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {publicConfigValid} from '../src/core.js';
import {thumbnailPath} from '../src/photos.js';
import {configured,put,resize} from '../server/photos.js';

async function consume(permit,bytes){
 const cfg=JSON.parse(await readFile(new URL('../public-config.json',import.meta.url),'utf8'));
 if(!publicConfigValid(cfg)) throw Error('configuration');
 const response=await fetch(cfg.supabaseUrl+'/rest/v1/rpc/hmg_consume_photo',{
   method:'POST',redirect:'error',headers:{apikey:cfg.supabaseKey,'Content-Type':'application/json'},
   body:JSON.stringify({p_token:permit,p_digest:createHash('sha256').update(bytes).digest('hex')}),
   signal:AbortSignal.timeout(5000)});
 if(!response.ok) return null;
 const draft=await response.json();
 return typeof draft==='string' && /^[a-f0-9-]{36}$/.test(draft)?draft:null;
}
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
  const permit = req.headers['x-hmg-photo-permit'];
  if (permit && !/^[a-f0-9-]{36}$/.test(permit)) return reject(401);
  if (!permit && !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return reject(401);
  if (req.headers['content-type'] !== 'application/octet-stream' || !(permit ? ['image/png','image/jpeg','image/webp'] : ['image/webp']).includes(req.headers['x-photo-type'])) return reject(415);
  if (Number(req.headers['content-length']) > limit) return reject(413);
  try {
    const status = permit ? 200 : await authorize(token);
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
    const draft=permit ? await consume(permit,bytes) : null;
    if(permit && !draft)return reject(403);
    let full, card;
    try {
      const meta = await sharp(bytes,{limitInputPixels:permit?16000000:2560000}).metadata();
      if ('image/'+meta.format !== req.headers['x-photo-type'] || (!permit && (meta.width>1600 || meta.height>1600)) || meta.pages>1) return reject(415);
      [full,card] = await Promise.all([resize(bytes,1600,90),resize(bytes,600,78)]);
    } catch {return reject(415);}
    const path = draft ? 'telegram/'+draft+'/'+BigInt('0x'+randomBytes(16).toString('hex')).toString().padStart(39,'0')+'.webp' : 'bunny-v1/'+randomUUID()+'.webp';
    await Promise.all([put(path,full),put(thumbnailPath(path),card)]);
    return res.status(201).json({path});
  } catch {return reject(502);}
}
