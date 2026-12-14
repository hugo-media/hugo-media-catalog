import {emergencyCatalog} from '../server/fallback.js';
import {readFile} from 'node:fs/promises';
import {publicConfigValid,warsawDate} from '../src/core.js';
export default async function handler(req,res){
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end();}
  try{
    const fallback=JSON.parse(await readFile(new URL('../public-config.json',import.meta.url),'utf8'));
    const config={supabaseUrl:process.env.SUPABASE_URL||fallback.supabaseUrl,supabaseKey:process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||fallback.supabaseKey};
    if(!publicConfigValid(config))throw Error('configuration');
    if (req.query?.view==='health') {
      res.setHeader('Cache-Control','no-store');
      const r=await fetch(config.supabaseUrl+'/rest/v1/hmg_catalog_products?select=id&status=in.(0,1,2,4,5)&limit=1',
        {headers:{apikey:config.supabaseKey},signal:AbortSignal.timeout(6000)});
      if(!r.ok||!(await r.json())[0]?.id) throw Error('unavailable');
      return res.status(200).json({ok:true});
    }
    if (req.query?.view==='store') {
      // Fixed public projections only. Never forward cookies or a visitor's access token.
      const read=async query=>{
        const r=await fetch(config.supabaseUrl+'/rest/v1/'+query,{
          headers:{apikey:config.supabaseKey},signal:AbortSignal.timeout(6000)});
        if (!r.ok) throw Error('upstream');
        return r.json();
      };
      const [[settings],reviews,[picks]]=await Promise.all([
        read('hmg_catalog_settings?select=links,trust,homepage,seo,updated_at&id=eq.1'),
        read('hmg_catalog_reviews?select=id,customer_name,purchased_model,text_uk,text_pl,rating,image_path,is_published,created_at&is_published=eq.true&order=created_at.desc'),
        read('hmg_catalog_daily_picks?select=for_date,product_ids,expires_at&for_date=lte.'+warsawDate()+'&order=for_date.desc&limit=1')
      ]);
      if (!settings) throw Error('settings');
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=30');
      return res.status(200).json({settings,reviews,picks:picks||null});
    }
    const rows=[];
    for(let offset=0;;offset+=500){
      const response=await fetch(config.supabaseUrl+'/rest/v1/hmg_catalog_products?select=*&status=in.(0,1,2,4,5)&order=id.desc&limit=500&offset='+offset,{headers:{apikey:config.supabaseKey},signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('upstream');
      const page=await response.json();
      rows.push(...page);
      if(page.length<500)break;
    }
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=15');
    return res.status(200).json(rows);
  }catch{
    res.setHeader('Cache-Control','no-store');
    if(!req.query?.view){
      try{
        const copy=await emergencyCatalog();
        res.setHeader('X-HMG-Snapshot',copy.created);
        return res.status(200).json(copy.rows);
      }catch{}
    }
    return res.status(503).json({error:'Catalog temporarily unavailable'});}
}
