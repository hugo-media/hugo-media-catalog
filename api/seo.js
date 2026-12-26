import {emergencyCatalog} from '../server/fallback.js';
import { plainDescription } from '../src/catalog-content.js';
import {deviceSpecRows,localizedSpecValue,resolveDeviceType,deviceFieldLabel} from '../src/device-fields.js';
import { readFile } from 'node:fs/promises';
import { fromRow, publicConfigValid, warsawDate, promotionState } from '../src/core.js';
import { createStorefront, homeCampaign, appleHomeCampaign } from '../src/storefront.js';
import { ORIGIN, categories, labels, catalogNavIds, parseRoute, pagePath, catalogPath, productPath, matchesCatalogCategory, catalogSeoPage, categoryHasStock, metadata, headMarkup, sitemap, escapeHtml as E, imageUrl } from '../src/seo-core.js';
const photoIndex = readFile(new URL('../dist/photo-index.json',import.meta.url),'utf8')
  .then(JSON.parse).catch(()=>({}));
const templatePromise=readFile(new URL('../index.html',import.meta.url),'utf8');
const configPromise=readFile(new URL('../public-config.json',import.meta.url),'utf8').then(JSON.parse);
async function publicProducts(config) {
  if(!publicConfigValid(config)) throw Error('Public configuration unavailable');
  const products=[];
  for(let offset=0;;offset+=500) {
    const response=await fetch(`${config.supabaseUrl}/rest/v1/hmg_catalog_products?select=*&status=in.(0,1,2,4,5)&order=id.desc&limit=500&offset=${offset}`,{headers:{apikey:config.supabaseKey},signal:AbortSignal.timeout(6000)});
    if(!response.ok) throw Error('Catalog unavailable');
    const rows=await response.json();
    products.push(...rows.map(fromRow));
    if(rows.length<500) return products;
  }
}
async function publicSeo(config) {
  if(!publicConfigValid(config)||/example\.supabase\.co$/.test(new URL(config.supabaseUrl).hostname)) return {};
  try {const r=await fetch(`${config.supabaseUrl}/rest/v1/hmg_catalog_settings?select=seo,homepage&id=eq.1`,{headers:{apikey:config.supabaseKey},signal:AbortSignal.timeout(3000)});if(!r.ok)return {};const rows=await r.json();return {...rows[0]?.seo,holiday:rows[0]?.homepage?.holiday};}catch{return {};}
}
function serverContent(route,products,base,seo={},now=Date.now()) {
  const {lang,view,cat,product}=route,pl=lang==='pl';
  const meta=metadata({...route,base,seo,now});
  const pageKey=view==='start'?'start':view==='catalog'?(cat>=0?`category:${categories[cat]}`:'catalog'):'home';
  const page=catalogSeoPage(seo,pageKey,lang);
  const intro=String(page.intro||'').split(/\n{2,}/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${E(x)}</p>`).join('');
  const categoryLinks=catalogNavIds.map(i=>products.some(p=>matchesCatalogCategory(p,i))?`<li><a href="${catalogPath(lang,i)}">${E(labels[lang][i])}</a></li>`:'').join('');
  const nav=`<nav class="hp-toprow" aria-label="${pl?'Nawigacja':'Навігація'}"><a href="/${lang}">Hugo Media</a><a href="${catalogPath(lang)}">${pl?'Katalog':'Каталог'}</a><ul aria-label="${pl?'Kategorie':'Категорії'}">${categoryLinks}</ul><a href="${pagePath({...route,lang:lang==='uk'?'pl':'uk'})}">${pl?'Українська':'Polski'}</a></nav>`;
  if(product) {
    const description=plainDescription(pl?product.descPl:product.descUk);
    return nav+`<article class="hp-detail"><h1>${E(product.name)}</h1>${meta.image?`<div class="hp-photo"><img src="${E(meta.image)}" alt="${E(product.name)}" fetchpriority="high"></div>`:''}<p>${E(meta.schema['@graph'][2].offers.price)} zł · ${E((pl?['Dostępny','Zarezerwowany','Wyprzedany','Szkic','Brak w magazynie','Oczekuje na dostawę']:['У наявності','Заброньовано','Розпродано','Чернетка','Немає в наявності','Очікується'])[product.status])}</p>
      <h2>${pl?'Pełna specyfikacja':'Повні характеристики'}</h2><dl>${[...deviceSpecRows(product,lang),[pl?'Stan':'Стан',localizedSpecValue(product.condition,lang)],[pl?'Gwarancja':'Гарантія',localizedSpecValue(product.warranty,lang)]].filter(([,v])=>v).map(([k,v])=>`<dt>${E(k)}</dt><dd>${E(v)}</dd>`).join('')}</dl>
      ${description?`<h2>${pl?'Opis':'Опис'}</h2><p>${E(description).replace(/\n/g,'<br>')}</p>`: ''}
      <a href="https://t.me/HGM_Manager">${pl?'Zapytaj w Telegramie':'Запитати в Telegram'}</a></article>`;
  }
  if(view==='start') return createStorefront({lang,homepage:{holiday:seo.holiday},icon:name=>`<i data-lucide="${name}" aria-hidden="true"></i>`}).start();
  const list=cat>=0?products.filter(p=>matchesCatalogCategory(p,cat)):products;
  const displayed=view==='home'?list.filter(p=>Number(p.status)===0&&(p.quantity===''||p.quantity==null?1:Number(p.quantity))>0).slice(0,8):list;
  const apple=view==='home'&&appleHomeCampaign(products,lang);
  const campaign=apple||(seo.holiday?.enabled===true && warsawDate()<=seo.holiday.endsOn?{lead:pl?'Pod choinkę.':'Під ялинку.',accent:pl?'Na cały rok.':'На весь рік.'}:homeCampaign(lang));
  const h1=String(meta.title).replace(/\s+(?:\||—|-)\s+Hugo Media$/i,'');
  return nav+`<section class="hp-seo-copy"><h1>${view==='home'?'<span>'+E(campaign.lead)+'</span> <span class="hm-hero-accent">'+E(campaign.accent)+'</span>':E(h1)}</h1>${apple?`<p>${E(apple.description)}</p><p><a href="${catalogPath(lang,categories.indexOf('apple'))}">${E(apple.action)}</a></p>${intro}`:intro||`<p>${E(meta.description)}</p>`}</section><div class="hp-grid">${displayed.map(p=>`<article class="hp-product"><a class="hp-product-open" href="${E(productPath(p,lang))}">${p.images?.length?`<div class="hp-photo"><img src="${E(imageUrl(p.images[0],base,true))}" alt="${E(p.name)}" loading="lazy" decoding="async"></div>`:''}<div class="hp-product-body"><h2>${E(p.name)}</h2><p>${E(metadata({lang,view:'detail',product:p,now}).schema['@graph'][2].offers.price)} zł</p></div></a></article>`).join('')}</div>${view==='home'?'<p><a href="'+catalogPath(lang)+'">'+(pl?'Zobacz cały katalog':'Переглянути весь каталог')+'</a></p>':''}`;
}
// Only anonymous reads use this cache. Coalesce concurrent page requests on a warm instance.
function cachedPublic(load, ttl) {
  let current;
  return config=>{
    if (current?.base===config.supabaseUrl && current.until>Date.now()) return current.result;
    const entry={base:config.supabaseUrl,until:Date.now()+ttl};
    entry.result=load(config).catch(error=>{entry.until=0;throw error;});
    current=entry;
    return entry.result;
  };
}
const cachedProducts=cachedPublic(publicProducts,10000);
const cachedSeo=cachedPublic(publicSeo,30000);
export async function servePage(url,{template,config,loadProducts=cachedProducts,loadBackup=emergencyCatalog,loadSeo=cachedSeo}={}) {
  template ??= await templatePromise;
  config ??= {...await configPromise};
  config={...await photoIndex,...config};
  config.supabaseUrl=process.env.SUPABASE_URL||config.supabaseUrl;
  config.supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||config.supabaseKey;
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'};
  const send=(status,body,extra={})=>({status,body,headers:{...headers,...extra}});
  const redirect=path=>send(308,'',{'Location':path});
  if(url.hostname==='hugo-media-catalog.vercel.app') return redirect(ORIGIN+url.pathname+url.search);
  if(url.pathname==='/robots.txt') return send(200,`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${ORIGIN}/sitemap.xml\n`,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600, s-maxage=3600'});
  const route=parseRoute(url.pathname);route.lang ||= 'uk';
  const privatePage=['admin','finder','selection','code','error','type'].some(k=>url.searchParams.has(k));
  const preview=!['www.hugomedia.pl','hugomedia.pl'].includes(url.hostname);
  if(!privatePage) headers['Cache-Control']='public, max-age=0, s-maxage=30, stale-while-revalidate=60';
  let snapshot='';
  let products=[],status=200,body='',seo={},now=Date.now();
  try {
    if(!privatePage && (url.pathname==='/sitemap.xml'||['home','catalog','detail'].includes(route.view)||url.searchParams.has('product'))) {
      try {products=await loadProducts(config);}
      catch(error){
        if(url.pathname==='/sitemap.xml')throw error;
        const copy=await loadBackup();
        products=copy.rows.map(fromRow);snapshot=copy.created;
        headers['Cache-Control']='no-store';headers['X-HMG-Snapshot']=snapshot;
      }
    }
    if(!snapshot && !privatePage && url.pathname!=='/sitemap.xml') seo=await loadSeo(config);
    if(url.pathname==='/sitemap.xml') return send(200,sitemap(products),{'Content-Type':'application/xml; charset=utf-8'});
    now=Date.now();
    if(privatePage) route.view='admin';
    else {
      if(url.searchParams.has('product')) {route.view='detail';route.id=Number(url.searchParams.get('product'));}
      else if(url.searchParams.has('catalog')) route.view='catalog';
      if(route.view==='detail') {
        route.product=products.find(p=>p.id===route.id && [0,1,2,4,5].includes(Number(p.status)));
        if(!route.product) route.view='notFound';
      }
      if(snapshot && route.view==='notFound')throw Error('snapshot miss');
      if(route.view==='notFound') {
        status=404;body=`<h1>${route.lang==='pl'?'Nie znaleziono strony':'Сторінку не знайдено'}</h1><a href="/${route.lang}">Hugo Media</a>`;
      } else {
        const canonical=pagePath(route),params=new URLSearchParams(url.search);
        params.delete('product');params.delete('catalog');
        if(url.pathname!==canonical || url.searchParams.has('product')||url.searchParams.has('catalog')) return redirect(canonical+(params.size?'?'+params:''));
        body=serverContent(route,products,config,seo,now);
        if(snapshot) body='<p role="status">'+(route.lang==='pl'?'Kopia katalogu. Potwierdź cenę i dostępność w Telegramie.':'Резервна копія каталогу. Уточніть ціну й наявність у Telegram.')+'</p>'+body;
      }
    }
  } catch {
    status=503;headers['Retry-After']='60';headers['Cache-Control']='no-store';
    body='<h1>Hugo Media</h1><p>Каталог тимчасово недоступний. Спробуйте оновити сторінку. / Katalog chwilowo niedostępny. Odśwież stronę.</p>';
  }
  // Scheduled prices must not survive their exact start/end boundary in the CDN.
  if(products.some(p=>['upcoming','active'].includes(promotionState(p,now).status)))headers['Cache-Control']='private, no-store';
  const emptyCategory=route.view==='catalog'&&route.cat>=0&&!categoryHasStock(products,route.cat);
  const meta=metadata({...route,base:config,noindex:!!snapshot||privatePage||preview||status!==200,emptyCategory,seo,now});
  if(meta.noindex) headers['X-Robots-Tag']='noindex, follow';
  let html=template.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta name="description"[^>]*>/,'').replace('<html lang="uk">',`<html lang="${route.lang}">`).replace('</head>',headMarkup(meta)+'</head>');
  html=html.replace(/<main class="hp-main" id="hp-content">[\s\S]*?<\/main>/,()=>`<main class="hp-main" id="hp-content"${body?' data-ssr="true"':''}>${body}</main>`);
  if(!privatePage && status===200) {
    const classes='hp-storefront'+(seo.holiday?.enabled===true && warsawDate()<=seo.holiday.endsOn?' hm-festive-shop':'')+(route.view==='start'?' hp-start-mode':route.view==='detail'?' hp-detail-mode':'');
    html=html.replace('<div id="hugo-preview">',`<div id="hugo-preview" class="${classes}">`);
    if(route.lang==='pl') {
      html=html
        .replace('aria-label="Hugo Media — каталог"','aria-label="Hugo Media — katalog"')
        .replace('aria-label="Пошук товарів" placeholder="Яку техніку шукаєш?"','aria-label="Wyszukiwanie produktów" placeholder="Jakiego sprzętu szukasz?"')
        .replace('id="hp-order-label">Мій вибір','id="hp-order-label">Mój wybór')
        .replace('id="hp-categories" aria-label="Категорії"','id="hp-categories" aria-label="Kategorie"')
        .replace('<span>Канал</span>','<span>Kanał</span>')
        .replace('id="hp-footer-label">Техніка під твої задачі','id="hp-footer-label">Sprzęt do Twoich zadań')
        .replace('<noscript>Для перегляду каталогу увімкни JavaScript.','<noscript>Aby zobaczyć katalog, włącz JavaScript.')
        .replace('data-lang="uk" aria-pressed="true"','data-lang="uk" aria-pressed="false"')
        .replace('data-lang="pl" aria-pressed="false"','data-lang="pl" aria-pressed="true"');
    }
  }
  // A real 404 remains a 404; do not turn it into the home page in client routing.
  if(status===404) html=html.replace('<script type="module" src="/src/app.js"></script>','');
  return send(status,html);
}
export default async function handler(req,res) {
  const url=new URL(req.url,`https://${req.headers.host||'www.hugomedia.pl'}`);
  // The rewrite supplies the public route; the browser's query is preserved.
  if(url.searchParams.has('__path')) {url.pathname=('/'+url.searchParams.get('__path')).replace(/\/+$/,'')||'/';url.searchParams.delete('__path');url.searchParams.delete('path');}
  if(url.pathname==='/api/seo') url.pathname='/';
  const result=await servePage(url);
  res.statusCode=result.status;
  for(const [key,value] of Object.entries(result.headers)) res.setHeader(key,value);
  res.end(req.method==='HEAD'?'':result.body);
}
