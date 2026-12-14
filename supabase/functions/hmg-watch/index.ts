const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
async function rpc(name:string,args:object){
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
 headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args)});
 if(!r.ok)throw Error('rpc');
 return r.json();
}
async function check(path:string){
 const r=await fetch('https://www.hugomedia.pl/'+path,{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok||r.headers.has('x-hmg-snapshot'))return false;
 if(path.startsWith('uk'))return (await r.text()).includes('id="hp-content"');
 const rows=await r.json();
 if(path.includes('health'))return rows.ok===true;
 return Array.isArray(rows)&&rows.length>0&&rows[0].id>0;
}
Deno.serve(async req=>{
 const secret=req.headers.get('x-hmg-cron-secret');
 if(req.method!=='POST'||!secret)return new Response(null,{status:401});
 try{
  const c=await rpc('hmg_catalog_report_credentials',{p_cron_secret:secret,p_owner_id:null});
  // Check real storefront data twice per hour without downloading the whole catalog every ten minutes.
  const paths=new Date().getUTCMinutes()<20?['uk','api/catalog']:['uk/start','api/catalog?view=health'];
  const healthy=await Promise.all(paths.map(p=>check(p).catch(()=>false)));
  const state=await rpc('hmg_watch',{p_ok:healthy.every(Boolean)});
  if(typeof state.issue==='string'&&c.enabled&&c.configured&&/^[1-9][0-9]+$/.test(String(c.chatId))){
   const text='HUGO MEDIA • '+(state.issue||'Сайт працює, резервна копія актуальна, обсяг бази та сховища нижче порогів Free.');
   const r=await fetch('https://api.telegram.org/bot'+c.token+'/sendMessage',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:c.chatId,text})});
   if(!r.ok||!(await r.json()).ok)throw Error('delivery');
   await rpc('hmg_watch',{p_ok:true,p_ack:state.issue});
  }
  return new Response(null,{status:204});
 }catch{return new Response(null,{status:503});}
});
