import {readFile} from 'node:fs/promises';
import {publicConfigValid} from '../src/core.js';
export default async function handler(req,res){
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end();}
  try{
    const fallback=JSON.parse(await readFile(new URL('../public-config.json',import.meta.url),'utf8'));
    const config={supabaseUrl:process.env.SUPABASE_URL||fallback.supabaseUrl,supabaseKey:process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||fallback.supabaseKey};
    if(!publicConfigValid(config))throw Error('configuration');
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
  }catch{return res.status(503).json({error:'Catalog temporarily unavailable'});}
}
