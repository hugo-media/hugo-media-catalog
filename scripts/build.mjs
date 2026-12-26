import sharp from 'sharp';
import {available,ensureThumbnail,put,resize} from '../server/photos.js';
import {CDN,nativePhoto,thumbnailPath} from '../src/photos.js';
import {mkdir,copyFile,writeFile,rm,readFile,readdir} from 'node:fs/promises';
import {transform} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {publicConfigValid} from '../src/core.js';

const fallback=JSON.parse(await readFile('public-config.json','utf8'));
const supabaseUrl=process.env.SUPABASE_URL||fallback.supabaseUrl||'';
const supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||fallback.supabaseKey||'';
if((supabaseUrl||supabaseKey)&&!publicConfigValid({supabaseUrl,supabaseKey}))throw Error('Provide a valid Supabase HTTPS URL and publishable/anon key. Secret and service-role keys are forbidden.');


// Copy only publicly readable product/review images. No database or original files are changed.
// A verified-path manifest ensures unsuccessful copies never replace working URLs.
async function migratePublicPhotos(){
 const result=[];
 const storage=process.env.BUNNY_STORAGE_URL, cdn=process.env.BUNNY_CDN_URL, key=process.env.BUNNY_STORAGE_KEY;
 if(process.env.VERCEL_ENV!=='production'||!storage||!cdn||!key)return result;
 if(storage!=='https://storage.bunnycdn.com/hugo-media-photos'||cdn!=='https://hugo-media-photos.b-cdn.net')return result;
 const paths=new Set();
 const read=async(table,query,collect)=>{
  for(let offset=0;;offset+=500){
   const response=await fetch(supabaseUrl+'/rest/v1/'+table+'?'+query+'&limit=500&offset='+offset,{headers:{apikey:supabaseKey},signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error('catalog read '+response.status);
   const rows=await response.json();for(const row of rows)collect(row);
   if(rows.length<500)break;
  }
 };
 try{await read('hmg_catalog_products','select=images&status=in.(0,1,2,4,5)&order=id.asc',r=>{for(const p of r.images||[])paths.add(p);});}catch{console.warn('Bunny: product photo list unavailable');return result;}
 try{await read('hmg_catalog_reviews','select=image_path&is_published=eq.true&order=created_at.asc',r=>{if(r.image_path)paths.add(r.image_path);});}catch{console.warn('Bunny: review photo list unavailable');}
 const valid=[...paths].filter(p=>typeof p==='string'&&!nativePhoto.test(p)&&/^(?:[a-zA-Z0-9_-]+\/){1,4}[a-zA-Z0-9_-]+\.(?:webp|jpg|jpeg|png)$/i.test(p));
 let next=0,failed=0;
 const worker=async()=>{while(next<valid.length){
  const path=valid[next++];const encoded=path.split('/').map(encodeURIComponent).join('/');
  try{
   const exists=await fetch(cdn+'/'+encoded,{method:'HEAD',signal:AbortSignal.timeout(8000)});
   if(exists.ok&&/^image\//i.test(exists.headers.get('content-type')||'')){result.push(path);continue;}
   if(exists.status!==404)throw Error("unavailable");
   const source=await fetch(supabaseUrl+'/storage/v1/object/public/hmg-catalog-photos/'+encoded,{signal:AbortSignal.timeout(12000)});
   if(!source.ok)throw Error('source');
   const data=await source.arrayBuffer();if(!data.byteLength||data.byteLength>10*1024*1024)throw Error('size');
   const type=path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':'image/jpeg';
   const uploaded=await fetch(storage+'/'+encoded,{method:'PUT',redirect:'error',headers:{AccessKey:key,'Content-Type':type},body:data,signal:AbortSignal.timeout(12000)});
   if(!uploaded.ok)throw Error('upload '+uploaded.status);
   const verified=await fetch(cdn+'/'+encoded+'?verify='+Date.now(),{method:'HEAD',signal:AbortSignal.timeout(8000)});
   if(!verified.ok||!/^image\//i.test(verified.headers.get('content-type')||''))throw Error('verify');
   result.push(path);
  }catch{failed++;}
 }};
 await Promise.all(Array.from({length:6},worker));
 console.log('Bunny migration: '+result.length+' verified, '+failed+' failed, '+(paths.size-valid.length)+' skipped.');
 return result.sort();
}

export async function moduleFiles(directory='src'){
 const entries=await readdir(directory,{withFileTypes:true});
 const files=[];
 for(const entry of entries){
  const path=directory+'/'+entry.name;
  if(entry.isDirectory())files.push(...await moduleFiles(path));
  else if(entry.isFile()&&entry.name.endsWith('.js'))files.push(path);
 }
 return files.sort();
}

await rm('dist',{recursive:true,force:true});
await mkdir('dist/src',{recursive:true});
for(const file of ['brand.svg','brand-mark.svg','favicon.jpg','brand-start.svg','winter-atelier.svg','winter-bow.svg'])await copyFile(file,'dist/'+file);

// Standalone launch opens the shop, with current prices fetched on every start.
const sizes=[180,192,512];
for(const size of sizes){
 const mark=await sharp('brand-mark.svg',{density:192}).resize(Math.round(size*.72)).png().toBuffer();
 await sharp({create:{width:size,height:size,channels:3,background:'#09090b'}})
   .composite([{input:mark,gravity:'center'}]).png().toFile('dist/hmg-'+size+'.png');
}
for(const lang of ['uk','pl']){
 const manifest={id:'/',name:'Hugo Media',short_name:'Hugo Media',lang,start_url:'/'+lang,
   scope:'/',display:'standalone',background_color:'#09090b',theme_color:'#09090b',
   icons:sizes.map(size=>({src:'/hmg-'+size+'.png',sizes:size+'x'+size,type:'image/png'}))};
 await writeFile('dist/shop-'+lang+'.webmanifest',JSON.stringify(manifest));
}

// Keep public URLs, ES module imports/exports, and the intro's classic-script behavior.
// Transform minifies with a parser; it does not bundle, mangle properties, or remove code.
const assets=['styles.css','intro.css','storefront.css','mobile.css',...await moduleFiles()];
let sourceBytes=0,outputBytes=0,sourceGzip=0,outputGzip=0;
for(const file of assets){
 const source=await readFile(file,'utf8');
 const css=file.endsWith('.css');
 const result=await transform(source,{
  loader:css?'css':'js',
  sourcefile:file,
  target:'es2020',
  charset:'utf8',
  minify:true,
  legalComments:'inline',
  treeShaking:false,
  ...(!css?{keepNames:true,...(file!=='src/intro.js'?{format:'esm'}:{})}:{})
 });
 const output='dist/'+file;
 await mkdir(output.slice(0,output.lastIndexOf('/')),{recursive:true});
 await writeFile(output,result.code);
 sourceBytes+=Buffer.byteLength(source);outputBytes+=Buffer.byteLength(result.code);
 sourceGzip+=gzipSync(source).length;outputGzip+=gzipSync(result.code).length;
}
const bunnyPhotos=await migratePublicPhotos();
// Publish this delivery's product photo through the same full-size and card stores as the editor.
if(process.env.VERCEL_ENV==='production'){
 for(const [path,file] of [["bunny-v1/efcc897a-f885-4300-8d44-0cd3f0297f9c.webp","catalog-import/iphone16e-back.webp"],["bunny-v1/26085278-9ec6-45cd-bf31-bf5eb77e1c4d.webp","catalog-import/iphone16e-camera.webp"],["bunny-v1/d8507663-7035-4e53-bb3a-5979425ae424.webp","catalog-import/ipad-a16-back.webp"],["bunny-v1/a03005fb-3e81-42a7-9406-8d01d5f65884.webp","catalog-import/ipad-a16-camera.webp"]]){
 const full=await readFile(file);
 const card=await resize(full,600,78);
 for(const [key,bytes] of [[path,full],[thumbnailPath(path),card]]){
  if(!(await available(key)))await put(key,bytes);
  const response=await fetch(CDN+'/'+key,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok||!Buffer.from(await response.arrayBuffer()).equals(bytes))throw Error('gallery photo verification failed');
  console.log('Verified gallery photo:',key,bytes.length);
 }
 }
}
const bunnyThumbs=[];
let cursor=0;
await Promise.all(Array.from({length:5},async()=>{
 while(cursor<bunnyPhotos.length){
  const path=bunnyPhotos[cursor++];
  try {await ensureThumbnail(path);bunnyThumbs.push(path);} catch { /* use full verified photo */ }
 }
}));
bunnyThumbs.sort();
console.log('Verified card images:',bunnyThumbs.length);
await writeFile('dist/photo-index.json',JSON.stringify({bunnyPhotos,bunnyThumbs}));
await writeFile('dist/bunny-photos.json',JSON.stringify(bunnyPhotos));
await writeFile('dist/config.js','window.HUGO_CONFIG = '+JSON.stringify({supabaseUrl,supabaseKey,bunnyPhotos,bunnyThumbs,bunnyCdnUrl:bunnyPhotos.length?'https://hugo-media-photos.b-cdn.net':''})+';\n');
console.log('Production JS/CSS: '+sourceBytes+' -> '+outputBytes+' bytes; gzip estimate '+sourceGzip+' -> '+outputGzip+' bytes.');
console.log(supabaseUrl?'Build ready with public Supabase configuration.':'Build ready. Supabase not configured; site will show an honest setup state.');

if(process.env.VERCEL_ENV==='preview')await copyFile('winter-review.html','dist/winter-review.html');

// Keep the last deployable public catalog with the functions, outside the static directory.
if(process.env.VERCEL_ENV==='production'){
 const rows=[];
 for(let offset=0;;offset+=500){
  const r=await fetch(supabaseUrl+'/rest/v1/hmg_catalog_products?select=*&status=in.(0,1,2,4,5)&order=id.desc&limit=500&offset='+offset,{headers:{apikey:supabaseKey},signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('Cannot refresh emergency catalog');
  const batch=await r.json();rows.push(...batch);
  if(batch.length<500)break;
 }
 if(!rows.length||rows.some(p=>![0,1,2,4,5].includes(p.status)))throw Error('Invalid public catalog');
 await writeFile('server/catalog-snapshot.json',JSON.stringify({created:new Date().toISOString(),rows}));
 console.log('Emergency catalog rows:',rows.length);
}
