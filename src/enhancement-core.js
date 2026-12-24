import { productContentIssues } from './catalog-content.js';
import { consistencyIssues } from './insights-core.js';
import { csv, effectivePrice } from './core.js';
export const LINK_SLOTS = ['start','catalog','product','footer','floating'];
export const TRUST_SECTIONS = ['warranty','payment','delivery','inspection','returns'];
export function normalizeInvite(value = '') {
 const raw = String(value).trim(); if (!raw) return '';
 try { const u = new URL(raw); if (u.protocol !== 'https:' || u.hostname !== 't.me' || u.username || u.password || u.search || u.hash) return null;
 if (!/^\/(?:\+[A-Za-z0-9_-]{8,}|joinchat\/[A-Za-z0-9_-]{8,}|h_m_g_pl)\/?$/.test(u.pathname)) return null;
 return u.href.replace(/\/$/,''); } catch { return null; }
}
export function validateSettings(value) {
 const links = {}, trust = {};
 for (const key of LINK_SLOTS) { const v = normalizeInvite(value.links?.[key]); if (v === null) throw Error('invalidInvite'); links[key] = v; }
 for (const key of TRUST_SECTIONS) { trust[key] = {}; for (const lang of ['uk','pl']) { const v = String(value.trust?.[key]?.[lang] || '').trim(); if(v.length > 2000) throw Error('validation'); trust[key][lang] = v; } }
 const rawId=value.homepage?.featuredProductId;
 const featuredProductId=rawId==null||rawId===''?null:Number(rawId);
 if(featuredProductId!==null&&(!Number.isSafeInteger(featuredProductId)||featuredProductId<=0||!/^\d+$/.test(String(rawId))))throw Error('validation');
 const featuredLabel={};for(const lang of ['uk','pl']){const label=String(value.homepage?.featuredLabel?.[lang]||'').trim();if(label.length>80)throw Error('validation');featuredLabel[lang]=label;}
 const rawIds=value.homepage?.carouselProductIds;
 if(rawIds!==undefined&&(!Array.isArray(rawIds)||rawIds.length>3))throw Error('validation');
 const carouselProductIds=rawIds===undefined?undefined:Array.from({length:3},(_,index)=>{
  const raw=rawIds[index];if(raw==null||raw==='')return null;
  const id=Number(raw);if(!Number.isSafeInteger(id)||id<=0||!/^\d+$/.test(String(raw)))throw Error('validation');
  return id;
 });
 const chosen=carouselProductIds?.filter(Boolean)||[];
 if(new Set(chosen).size!==chosen.length)throw Error('duplicateCarousel');
 const holiday=value.homepage?.holiday;
 if(holiday!==undefined && (typeof holiday?.enabled!=='boolean' || !/^\d{4}-\d{2}-\d{2}$/.test(holiday.endsOn) || !Number.isFinite(Date.parse(holiday.endsOn)) || new Date(holiday.endsOn).toISOString().slice(0,10)!==holiday.endsOn))throw Error('validation');
 return { links, trust, homepage:{...(holiday?{holiday:{enabled:holiday.enabled,endsOn:holiday.endsOn}}:{}),featuredProductId:carouselProductIds?carouselProductIds[0]:featuredProductId,featuredLabel,...(carouselProductIds?{carouselProductIds}:{})} };
}
export function publicProduct(p) { return [0,1,2,4,5].includes(Number(p.status)); }
export function availableProduct(p) { return p.status === 0 && (p.quantity === '' || p.quantity == null || Number(p.quantity) > 0); }
export function selectionIds(value) {
 if (typeof value !== 'string' || value.length > 320) return [];
 return [...new Set(value.split(',').filter(v=>/^[1-9]\d{0,14}$/.test(v)).map(Number).filter(Number.isSafeInteger))].slice(0,20);
}
export function shareSelection(ids, origin) {
 const url = new URL('/', origin); url.searchParams.set('selection', selectionIds(ids.join(',')).join(',')); return url.href;
}
export function rankLaptops(products, { budget, purpose, size }) {
 const ceiling = Number(budget); if (!Number.isFinite(ceiling) || ceiling <= 0) return [];
 return products.filter(p => p.cat === 0 && availableProduct(p) && effectivePrice(p) <= ceiling).map(p => {
  const diagonal = parseFloat(String(p.screen || '').replace(',','.'));
  const sizeMatch = size === 'any' || (Number.isFinite(diagonal) && (size === 'compact' ? diagonal <= 14 : diagonal > 14));
  const ram = parseFloat(p.ram), storage = parseFloat(p.ssd);
  const tagged = csv(p.purposes).includes(purpose);
  const basicFit = ['study','office'].includes(purpose) && ram >= 8 && storage >= 128;
  return { product:p, eligible:sizeMatch && (tagged || basicFit), reasons:[tagged ? 'purpose' : 'basic', 'budget', ...(Number.isFinite(diagonal) ? ['screen'] : []), ...(ram ? ['ram'] : [])], score:(tagged ? 10:0) + Math.min(ram||0,32)/8 + Math.min(storage||0,1024)/512 };
 }).filter(x=>x.eligible).sort((a,b)=>b.score-a.score || effectivePrice(a.product)-effectivePrice(b.product)).slice(0,3);
}
export function laptopHighlights(results, { purpose='', size='any' }={}) {
 const items=Array.isArray(results)?results.filter(item=>item?.product):[];
 if(!items.length)return [];
 if(items.length===1)return [{...items[0],highlights:['match']}];
 const labels=new Map();
 const add=(item,key)=>{
  if(!item?.product)return;
  const current=labels.get(item.product.id)||[];
  if(current.length<2&&!current.includes(key))labels.set(item.product.id,[...current,key]);
 };
 add(items[0],'match');
 const compact=size==='compact'||purpose==='travel';
 const byPrice=[...items].sort((a,b)=>effectivePrice(a.product)-effectivePrice(b.product))[0];
 if(compact){
  const smallest=[...items].filter(item=>Number.isFinite(parseFloat(String(item.product.screen||'').replace(',','.'))))
   .sort((a,b)=>parseFloat(String(a.product.screen).replace(',','.'))-parseFloat(String(b.product.screen).replace(',','.')))[0];
  add(smallest,'compact');
 }
 add(byPrice,'price');
 const byRamValue=[...items].sort((a,b)=>{
  const priceA=effectivePrice(a.product),priceB=effectivePrice(b.product);
  const ramA=parseFloat(a.product.ram)||0,ramB=parseFloat(b.product.ram)||0;
  return (priceB>0?ramB/priceB:-1)-(priceA>0?ramA/priceA:-1);
 })[0];
 add(byRamValue,'ramValue');
 return items.map(item=>({...item,highlights:[...(labels.get(item.product.id)||[])]}));
}

export function productIssues(p, now=Date.now()) {
 const issues=[...consistencyIssues(p),...productContentIssues(p)];
 if (!p.images?.length) issues.push('photos');
 else if(p.images.length===1)issues.push('singlePhoto');
 if(Number(p.cat)===0&&!String(p.battery||'').trim()&&!String(p.batteryHealth??'').trim())issues.push('batteryMissing');
 if(/уточню|do ustalenia|не вказано|nie podano/i.test(p.condition||''))issues.push('conditionUnknown');
 if (!/^https:\/\/t\.me\/h_m_g_pl\/\d+$/.test(p.telegramPost||'')) issues.push('post');
 if (!p.warranty) issues.push('warranty');
 if (!p.condition) issues.push('condition');
 if ([0,1,2,4].includes(p.cat) && !p.charger) issues.push('charger');
 if (!String(p.descUk||'').trim()) issues.push('uk');
 if (!String(p.descPl||'').trim()) issues.push('pl');
 if (!p.photoKind) issues.push('photoKind');
 if (p.status === 0 && now - new Date(p.updated_at).getTime() > 30*86400000) issues.push('stale');
 return issues;
}
export function draftValues(formData) {
 const values=Object.fromEntries(formData);
 delete values.password;
 for(const key of ['purposes','benefits','bundles']) values[key]=formData.getAll(key).join(',');
 return values;
}

export function productReadiness(p, now=Date.now()) {
 const all=productIssues(p,now), optional=new Set(['post','photoKind','stale','singlePhoto','batteryMissing','conditionUnknown']);
 return {issues:all.filter(key=>!optional.has(key)),advisories:all.filter(key=>optional.has(key))};
}
