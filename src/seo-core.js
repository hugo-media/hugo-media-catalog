import { effectivePrice, promotionState, warsawDate, BUCKET } from './core.js';
export const ORIGIN = 'https://www.hugomedia.pl';
export const categories = ['laptops','phones','tablets','headphones','smartwatches','monitors','smart-devices','game-consoles','apple'];
export const APPLE_CATEGORY = categories.indexOf('apple');
export const catalogNavIds = [APPLE_CATEGORY, ...categories.map((_,id)=>id).filter(id=>id!==APPLE_CATEGORY)];
export function matchesCatalogCategory(product, cat) {
  const id = Number(cat);
  return id < 0 || (id === APPLE_CATEGORY
    ? String(product.brand ?? '').trim().toLowerCase() === 'apple'
    : Number(product.cat) === id);
}
export const labels = {
  uk: ['Ноутбуки','Телефони','Планшети','Навушники та аудіо','Смартгодинники','Монітори','Смартдевайси','Ігрові консолі','Apple'],
  pl: ['Laptopy','Telefony','Tablety','Słuchawki i audio','Smartwatche','Monitory','Smart gadżety','Konsole do gier','Apple'],
};
const appleSeo = {
  uk: {
    title: 'Техніка Apple в Польщі: iPhone, iPad, MacBook | Hugo Media',
    description: 'Техніка Apple в Польщі: iPhone, iPad, MacBook та аксесуари. Порівняй характеристики, актуальні ціни й наявність у каталозі Hugo Media.',
    focus: 'Техніка Apple в Польщі',
    intro: 'Техніка Apple в Польщі зібрана в одному розділі Hugo Media. Тут можна порівняти iPhone, iPad, MacBook та інші пристрої Apple за ціною й характеристиками. У картці товару зазначено наявність, стан і гарантію, якщо вона вказана для конкретної пропозиції. Якщо потрібна допомога з вибором моделі або комплектації, напиши менеджеру в Telegram.',
  },
  pl: {
    title: 'Sprzęt Apple w Polsce: iPhone, iPad, MacBook | Hugo Media',
    description: 'Sprzęt Apple w Polsce: iPhone, iPad, MacBook i akcesoria. Porównaj parametry, aktualne ceny i dostępność w katalogu Hugo Media.',
    focus: 'Sprzęt Apple w Polsce',
    intro: 'Sprzęt Apple w Polsce znajdziesz w jednej kategorii Hugo Media. Porównaj ceny i parametry iPhone’ów, iPadów, MacBooków oraz innych urządzeń Apple. Karta produktu pokazuje dostępność, stan urządzenia oraz warunki gwarancji, jeśli podano je w danej ofercie. Jeśli potrzebujesz pomocy w wyborze modelu lub konfiguracji, napisz do nas w Telegramie.',
  },
};
export function catalogSeoPage(seo, key, lang) {
  const saved = seo?.pages?.[key]?.[lang] || {};
  if (key !== 'category:apple') return saved;
  return {...appleSeo[lang], ...Object.fromEntries(Object.entries(saved).filter(([,v])=>String(v ?? '').trim()))};
}
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function visibleSeoContent(page={},fallbackTitle='',escape=escapeHtml) {
  const title=String(page.title||'').replace(/\s+(?:\||—|-)\s+Hugo Media$/i,'').trim()||String(fallbackTitle||'');
  const intro=String(page.intro||'').split(/\n{2,}/).map(text=>text.trim()).filter(Boolean).map(text=>`<p>${escape(text)}</p>`).join('');
  return {title,intro};
}
export const safeJson = value => JSON.stringify(value).replace(/</g,'\\u003c');
export const slug = name => String(name || 'product').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-$/,'') || 'product';
export const productPath = (p, lang='uk') => `/${lang}/product/${p.id}-${slug(p.name)}`;
export const catalogPath = (lang='uk',cat=-1) => `/${lang}/catalog${categories[cat] ? '/'+categories[cat] : ''}`;
export function parseRoute(pathname) {
  const parts=pathname.split('/').filter(Boolean);
  const lang=['uk','pl'].includes(parts[0]) ? parts.shift() : null;
  if (!lang) return {lang:null,view:pathname==='/'||pathname==='/start'?'start':'notFound',cat:-1};
  if (!parts.length) return {lang,view:'home',cat:-1};
  if (parts.length===1 && parts[0]==='start') return {lang,view:'start',cat:-1};
  if (parts[0]==='catalog' && parts.length<=2 && (!parts[1]||categories.includes(parts[1]))) return {lang,view:'catalog',cat:parts[1]?categories.indexOf(parts[1]):-1};
  const match=parts.length===2 && parts[0]==='product' && /^([1-9]\d*)(?:-[a-z0-9-]+)?$/.exec(parts[1]);
  if(match && Number.isSafeInteger(Number(match[1]))) return {lang,view:'detail',id:Number(match[1]),cat:-1};
  return {lang,view:'notFound',cat:-1};
}
export function pagePath({lang='uk',view,cat=-1,product}) {
  if(view==='detail' && product) return productPath(product,lang);
  if(view==='catalog') return catalogPath(lang,cat);
  if(view==='start') return `/${lang}/start`;
  return `/${lang}`;
}
export function imageUrl(path,base) {
  if(!path || !base) return '';
  if(/^https:\/\//.test(path)) return path;
  return `${base}/storage/v1/object/public/${BUCKET}/${String(path).split('/').map(encodeURIComponent).join('/')}`;
}
export function categoryHasStock(products,cat) { return (products||[]).some(p=>matchesCatalogCategory(p,cat)&&Number(p.status)===0&&(p.quantity===''||p.quantity==null?1:Number(p.quantity))>0); }
export function productAvailability(product={}) {
  const quantity=product.quantity===''||product.quantity==null?1:Number(product.quantity);
  return 'https://schema.org/'+(Number(product.status)===0&&Number.isFinite(quantity)&&quantity>0?'InStock':'OutOfStock');
}
export function productItemCondition(value='') {
  const condition=String(value||'').toLowerCase();
  if(/уточню|do ustalenia|не вказано|nie podano/.test(condition)) return null;
  if(/refurb|renew|відновлен|восстановлен|odnow|rekondycj/.test(condition)) return 'https://schema.org/RefurbishedCondition';
  if(/як\s+нов|jak\s+now|like\s+new|as\s+new|майже\s+нов|prawie\s+now/i.test(condition)) return 'https://schema.org/UsedCondition';
  if(/(^|[^a-z])(?:new|nowy|nowa|nowe)([^a-z]|$)|нов(?:ий|а|е|і)/i.test(condition)) return 'https://schema.org/NewCondition';
  return 'https://schema.org/UsedCondition';
}
export function metadata({lang='uk',view='home',cat=-1,product,base='',noindex=false,emptyCategory=false,seo={},now=Date.now()}) {
  const pl=lang==='pl',path=pagePath({lang,view,cat,product});
  const defaults={
    description:product ? String((pl?product.descPl:product.descUk)||product.name).replace(/\s+/g,' ').trim().slice(0,170)
      : view==='start' ? (pl?'Hugo Media: katalog elektroniki, kanał Telegram i kontakt.':'Hugo Media: каталог техніки, Telegram-канал і зв’язок із нами.')
      : `${cat>=0?labels[lang][cat]+'. ':''}${pl?'Elektronika w Polsce. Porównaj laptopy, telefony i inne urządzenia. Aktualne ceny w złotych, parametry i kontakt przez Telegram.':'Техніка в Польщі. Порівнюй ноутбуки, телефони та інші пристрої. Актуальні ціни у злотих, характеристики й консультація в Telegram.'}`,
    title:product ? `${product.name} — Hugo Media` : `${cat>=0?labels[lang][cat]:pl?'Katalog elektroniki w Polsce':'Каталог техніки в Польщі'} — Hugo Media`
  };
  const pageKey=view==='start'?'start':view==='catalog'?(cat>=0?`category:${categories[cat]}`:'catalog'):'home';
  const custom=product ? {title:product[pl?'seoTitlePl':'seoTitleUk'],description:product[pl?'seoDescriptionPl':'seoDescriptionUk']} : catalogSeoPage(seo,pageKey,lang);
  const description=String(custom.description||defaults.description).replace(/\s+/g,' ').trim().slice(0,300);
  const title=String(custom.title||defaults.title).replace(/\s+/g,' ').trim().slice(0,180);
  const url=ORIGIN+path,image=product?.images?.length?imageUrl(product.images[0],base):'';
  const graph=[{'@type':'Organization','@id':ORIGIN+'/#organization',name:'Hugo Media',url:ORIGIN,sameAs:['https://t.me/h_m_g_pl']},
    {'@type':'WebSite','@id':ORIGIN+'/#website',url:ORIGIN,name:'Hugo Media',inLanguage:['uk','pl'],publisher:{'@id':ORIGIN+'/#organization'}}];
  if(product) {
    const item={'@type':'Product','@id':url+'#product',name:product.name,description,url,sku:`HMG-${String(product.id).padStart(3,'0')}`,
      ...(product.brand&&!/не вказано|nie podano/i.test(product.brand)?{brand:{'@type':'Brand',name:product.brand}}:{}),
      ...(image?{image:product.images.map(p=>imageUrl(p,base))}:{}),
      offers:{'@type':'Offer',url,priceCurrency:'PLN',price:effectivePrice(product,now).toFixed(2),...(promotionState(product,now).status==='active'?{priceValidUntil:warsawDate(new Date(promotionState(product,now).endsAt))}:{}),availability:productAvailability(product),...(productItemCondition(product.condition)?{itemCondition:productItemCondition(product.condition)}:{}),seller:{'@id':ORIGIN+'/#organization'}}};
    graph.push(item,{'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:pl?'Katalog':'Каталог',item:ORIGIN+catalogPath(lang)},
      {'@type':'ListItem',position:2,name:labels[lang][product.cat],item:ORIGIN+catalogPath(lang,product.cat)},
      {'@type':'ListItem',position:3,name:product.name,item:url}]});
  }
  return {lang,title,description,url,image,noindex:noindex||emptyCategory||view==='start'||!['home','catalog','detail','start'].includes(view),
    alternates:['uk','pl'].map(l=>({lang:l,url:ORIGIN+pagePath({lang:l,view,cat,product})})),
    schema:{'@context':'https://schema.org','@graph':graph}};
}
export function headMarkup(meta) {
  const E=escapeHtml;
  return `<title>${E(meta.title)}</title><meta name="description" content="${E(meta.description)}"><meta name="robots" content="${meta.noindex?'noindex,follow':'index,follow,max-image-preview:large'}"><link rel="canonical" href="${E(meta.url)}">`+
    meta.alternates.map(a=>`<link rel="alternate" hreflang="${a.lang}" href="${E(a.url)}">`).join('')+
    `<link rel="alternate" hreflang="x-default" href="${E(meta.alternates[0].url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Hugo Media"><meta property="og:title" content="${E(meta.title)}"><meta property="og:description" content="${E(meta.description)}"><meta property="og:url" content="${E(meta.url)}"><meta property="og:locale" content="${meta.lang==='pl'?'pl_PL':'uk_UA'}"><meta name="twitter:card" content="${meta.image?'summary_large_image':'summary'}">${meta.image?`<meta property="og:image" content="${E(meta.image)}"><meta property="og:image:alt" content="${E(meta.title)}">`:''}<script id="hmg-schema" type="application/ld+json">${safeJson(meta.schema)}</script>`;
}
export function sitemap(products) {
  const paths=[];
  const addLocalized=(pathUk,pathPl,date)=>{
    const alternates=[['uk',pathUk],['pl',pathPl]];
    for(const [lang,path] of alternates) paths.push({path,date,alternates});
  };
  addLocalized('/uk','/pl');
  addLocalized(catalogPath('uk'),catalogPath('pl'));
  for(let cat=0;cat<categories.length;cat++) if(categoryHasStock(products,cat))
    addLocalized(catalogPath('uk',cat),catalogPath('pl',cat));
  for(const p of products) if([0,1,2,4,5].includes(Number(p.status)))
    addLocalized(productPath(p,'uk'),productPath(p,'pl'),p.updated_at);
  const entries=paths.map(({path,date,alternates})=>{
    const links=alternates.map(([lang,alternatePath])=>`<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeHtml(ORIGIN+alternatePath)}"/>`).join('')+
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(ORIGIN+alternates[1][1])}"/>`;
    return `<url><loc>${escapeHtml(ORIGIN+path)}</loc>${links}${date&&!Number.isNaN(Date.parse(date))?`<lastmod>${new Date(date).toISOString()}</lastmod>`:''}</url>`;
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+entries+'</urlset>';
}
