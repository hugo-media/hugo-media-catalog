import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import handler from '../api/photo.js';
import {imageUrl,metadata} from '../src/seo-core.js';
import {CDN,thumbnailPath} from '../src/photos.js';
import {servePage} from '../api/seo.js';

test('verified legacy cards, full-size SEO, fallback and external URLs',async()=>{
 const path='legacy/1.jpg';
 const cfg={supabaseUrl:'https://example.supabase.co',bunnyPhotos:[path],bunnyThumbs:[path]};
 const product={id:1,name:'HP',brand:'HP',price:100,status:0,cat:0,images:[path]};
 const meta=metadata({view:'detail',product,base:cfg});
 assert.equal(meta.image,CDN+'/'+path);
 assert.deepEqual(meta.schema['@graph'][2].image,[meta.image]);
 assert.equal(imageUrl('a/b.jpg',cfg),'https://example.supabase.co/storage/v1/object/public/hmg-catalog-photos/a/b.jpg');
 assert.equal(imageUrl('https://example.org/i.png',cfg),'https://example.org/i.png');
 const page=await servePage(new URL('https://www.hugomedia.pl/uk/catalog'),{config:cfg,loadProducts:async()=>[product],loadSeo:async()=>({})});
 assert.equal(page.status,200);
 assert.ok(page.body.includes(CDN+'/'+thumbnailPath(path)));
});
test('upload validates session, role, content and both CDN files before returning unique paths',async t=>{
 process.env.BUNNY_STORAGE_URL='https://storage.bunnycdn.com/hugo-media-photos';
 process.env.BUNNY_CDN_URL=CDN;
 process.env.BUNNY_STORAGE_KEY='fixture-only';
 let role=false,valid=false,online=true;
 const writes=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   if (url.endsWith('/auth/v1/user')) return Response.json(valid?{id:'one'}:{},{status:valid?200:401});
   if (url.endsWith('/rpc/hmg_catalog_is_admin')) return Response.json(role);
   if (options.method==='PUT') {
     assert.ok(url.startsWith(process.env.BUNNY_STORAGE_URL+'/'));
     writes.push(await sharp(options.body).metadata());
     return new Response(null,{status:201});
   }
   assert.equal(options.method,'HEAD');
   assert.ok(url.startsWith(CDN+'/'));
   return new Response(null,{status:online?200:404,headers:{'content-type':'image/webp'}});
 });
 const upload=async(body,authorization='Bearer a.b.c')=>{
  const res={setHeader(){},status(code){this.code=code;return this;},json(data){return {code:this.code,...data};}};
  return handler({method:'POST',body,headers:{authorization,'content-type':'application/octet-stream','x-photo-type':'image/webp'},query:{path:'override'}},res);
 };
 const photo=sharp({create:{width:1200,height:800,channels:3,background:'red'}});
 const bytes=await photo.clone().webp().toBuffer();
 assert.equal((await upload(bytes,'')).code,401);
 assert.equal((await upload(bytes)).code,401);
 valid=true;
 assert.equal((await upload(bytes)).code,403);
 role=true;
 assert.equal((await upload(Buffer.alloc(4194305))).code,413);
 assert.equal((await upload(await photo.png().toBuffer())).code,415);
 assert.equal((await upload(bytes.subarray(0,35))).code,415);
 assert.equal(writes.length,0);
 const a=await upload(bytes),b=await upload(bytes);
 assert.equal(a.code,201);
 assert.notEqual(a.path,b.path);
 assert.match(a.path,/^bunny-v1\/[a-f0-9-]{36}\.webp$/);
 assert.equal(imageUrl(a.path,{}),CDN+'/'+a.path);
 assert.equal(imageUrl(a.path,{},true),CDN+'/'+thumbnailPath(a.path));
 assert.deepEqual(writes.map(x=>x.width).sort(),[1200,1200,600,600]);
 online=false;
 assert.equal((await upload(bytes)).code,502);
});
