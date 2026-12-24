import {evidenceKeys,validateEvidence} from './value.js';
import {DEVICE_SPEC_KEYS,deviceTypeChoices,parseCustomSpecs,resolveDeviceType} from './device-fields.js';
export const UPGRADES = {ram16:{group:'ram',target:16},ram32:{group:'ram',target:32},ssd512:{group:'ssd',target:512},ssd1024:{group:'ssd',target:1024}};
export const TABLE = 'hmg_catalog_products';
export const BUCKET = 'hmg-catalog-photos';
export const MAX_IMAGES = 8;
export const PROMOTION_KEYS = ['promoStartAt','promoEndAt','promoHome','promoTitleUk','promoTitlePl','promoBundle'];
export const SPEC_KEYS = [...DEVICE_SPEC_KEYS,'cpu','generation','ram','ssd','extraStorageType','extraStorageCapacity','extraStorageUnit','gpu','screen','battery','os','type','resolution','hz','sim','gps','lte','compatibility','noise','bluetooth','weight','dimensions','newArrival','bestseller','discount','salePrice','telegramPost','quantity','seoTitleUk','seoTitlePl','seoDescriptionUk','seoDescriptionPl','purposes','benefits','bundles','charger','photoKind','testDisplay','testInput','testCamera','testWifi','testStorage','testAudio','testPower','testBattery','bagPrice',...evidenceKeys,...PROMOTION_KEYS,...Object.keys(UPGRADES).flatMap(k=>[k+'Enabled',k+'Price'])];
export const MAX_DISCOUNT_PERCENT = 99;
export const TELEGRAM_CHANNEL = 'https://t.me/h_m_g_pl';
export const PURPOSES = ['study','office','programming','editing','gaming','travel'];
export const BENEFITS = ['tested','metal','battery','keyboard','touch','light','gradeA'];
export const BUNDLES = {mouse:45,office:200,photoshop:200,software:0,setup:50,upgrade:0};
export function warsawDate(date = new Date()) {
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function validateDailyPicks(ids) {
 if(!Array.isArray(ids)||ids.length>2||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<1))throw Error('validation');
 return ids;
}
export function csv(value=''){
 let items=value;
 if(typeof value==='string'&&value.trim().startsWith('[')){
  try{const parsed=JSON.parse(value);if(Array.isArray(parsed))items=parsed;}catch{}
 }
 return [...new Set((Array.isArray(items)?items:String(items||'').split(',')).map(v=>String(v).trim()).filter(Boolean))];
}

const warsawTimeFormat = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function timeParts(date){return Object.fromEntries(warsawTimeFormat.formatToParts(date).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));}
function utcInstant(value){
 const raw=String(value||'').trim();
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(raw))return null;
 const ms=Date.parse(raw),canonical=raw.includes('.')?raw:raw.replace('Z','.000Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString()===canonical?ms:null;
}
export function utcToWarsawDateTime(value){
 const ms=utcInstant(value);if(ms===null)return '';
 const p=timeParts(new Date(ms));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function warsawDateTimeToUtc(value){
 const raw=String(value||'').trim(),match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(raw);
 if(!match)return null;
 const [year,month,day,hour,minute]=match.slice(1).map(Number);
 if(year<2020||year>2100||month<1||month>12||hour>23||minute>59)return null;
 const naive=Date.UTC(year,month-1,day,hour,minute);
 if(new Date(naive).toISOString().slice(0,16)!==raw)return null;
 const offsets=new Set();
 for(const delta of [-86400000,0,86400000]){
  const sample=naive+delta,p=timeParts(new Date(sample));
  offsets.add(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute))-sample);
 }
 const candidates=[...offsets].map(offset=>naive-offset).filter(ms=>utcToWarsawDateTime(new Date(ms).toISOString())===raw);
 // Reject nonexistent and ambiguous DST times rather than silently shifting the deadline.
 return candidates.length===1?new Date(candidates[0]).toISOString():null;
}
export function promotionState(p={},now=Date.now()){
 const start=String(p.promoStartAt||'').trim(),end=String(p.promoEndAt||'').trim();
 if(!start&&!end)return {scheduled:false,status:'none',startsAt:null,endsAt:null,remainingMs:0};
 const startsAt=utcInstant(start),endsAt=utcInstant(end),time=Number(now);
 if(startsAt===null||endsAt===null||startsAt>=endsAt||!Number.isFinite(time))return {scheduled:true,status:'invalid',startsAt,endsAt,remainingMs:0};
 const status=time<startsAt?'upcoming':time>=endsAt?'expired':'active';
 return {scheduled:true,status,startsAt,endsAt,remainingMs:status==='active'?endsAt-time:0};
}
export function activeHomePromotion(products=[],now=Date.now()){
 return products.filter(p=>{
  const quantity=p.quantity===''||p.quantity==null?1:Number(p.quantity);
  return p.promoHome==='true'&&Number(p.status)===0&&Number.isFinite(quantity)&&quantity>0&&promotionState(p,now).status==='active'&&effectivePrice({...p,promoBundle:''},now)<Number(p.price);
 }).sort((a,b)=>promotionState(a,now).endsAt-promotionState(b,now).endsAt||Number(a.id)-Number(b.id))[0]||null;
}

export function fixedSalePrice(p){
 const raw=String(p?.salePrice??'').trim();if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return null;
 const base=Number(p?.price),value=Number(raw);
 return Number.isFinite(base)&&base>0&&Number.isFinite(value)&&value>=base/100&&value<base&&Math.abs(value*100-Math.round(value*100))<1e-6?Math.round(value*100)/100:null;
}
export function configuredDiscountPercent(p){
 const fixed=fixedSalePrice(p);
 if(fixed!==null)return Math.round((Number(p.price)-fixed)*100/Number(p.price));
 const value=Number(p?.discount||0);return Number.isInteger(value)&&value>=0&&value<=MAX_DISCOUNT_PERCENT?value:0;
}
export function discountPercent(p,now=Date.now()){
 if(p.promoBundle==='true')return 0;
 const state=promotionState(p,now);return state.scheduled&&state.status!=='active'?0:configuredDiscountPercent(p);
}
export function discountBadge(p,minus='-',now=Date.now()){
 return minus+discountPercent(p,now)+'%';
}
export function effectivePrice(p,now=Date.now()){
 const state=promotionState(p,now),price=Number(p.price);
 if(p.promoBundle==='true')return Math.round(price*100)/100;
 if(state.scheduled&&state.status!=='active')return Math.round(price*100)/100;
 const fixed=fixedSalePrice(p);if(fixed!==null)return fixed;
 const discount=configuredDiscountPercent(p);
 // Percentage promotions round to the nearest whole PLN; exact sale prices remain explicit.
 return discount?Math.round(price*(100-discount)/100):Math.round(price*100)/100;
}
export function normalizeTelegramPost(value=''){
 const raw=String(value||'').trim();if(!raw)return '';
 try{const url=new URL(/^https?:\/\//i.test(raw)?raw:`https://${raw}`);const host=url.hostname.toLowerCase().replace(/^www\./,'');let path=url.pathname.replace(/^\/s\//,'/').replace(/\/+$/,'');if(!['t.me','telegram.me'].includes(host)||!/^\/h_m_g_pl(?:\/\d+)?$/.test(path)||url.username||url.password)return null;return `https://t.me${path}`;}catch{return null;}
}
export function validTelegramPost(value=''){return normalizeTelegramPost(value)!==null;}
export function telegramPostUrl(value=''){return normalizeTelegramPost(value)||TELEGRAM_CHANNEL;}
export function validateProduct(p){
 const invalid=(field)=>{const error=Error('validation');error.field=field;throw error;};
 validateEvidence(p,warsawDate(),invalid);
 if(!String(p.name||'').trim()||String(p.name).length>180)invalid('name');
 if(!String(p.brand||'').trim()||String(p.brand).length>80)invalid('brand');
 if(!Number.isFinite(Number(p.price))||Number(p.price)<0||Number(p.price)>10000000)invalid('price');
 if(!Number.isInteger(Number(p.cat))||Number(p.cat)<0||Number(p.cat)>7)invalid('cat');
 if(p.deviceType&&!deviceTypeChoices(p.cat).some(o=>o.value===p.deviceType))invalid('deviceType');
 for(const key of DEVICE_SPEC_KEYS.filter(k=>!['customSpecs','deviceType'].includes(k)))if(String(p[key]||'').length>500)invalid(key);
 parseCustomSpecs(p.customSpecs);
 if(Number(p.cat)===7&&String(p.controllerCount||'').trim()&&!/^(?:[0-9]|1[0-6])$/.test(String(p.controllerCount).trim()))invalid('controllerCount');
 if(!Number.isInteger(Number(p.status))||Number(p.status)<0||Number(p.status)>5)invalid('status');
 const discount=Number(p.discount||0);if(!Number.isInteger(discount)||discount<0||discount>MAX_DISCOUNT_PERCENT)invalid('discount');
 if(String(p.salePrice??'').trim()&&fixedSalePrice(p)===null)invalid('salePrice');

 if(!['','true'].includes(String(p.promoHome||'')))invalid('promoHome');
 for(const key of ['promoTitleUk','promoTitlePl'])if(String(p[key]||'').length>80)invalid(key);
 const promotion=promotionState(p);
 if(promotion.scheduled){
  if(utcInstant(p.promoStartAt)===null)invalid('promoStartAt');
  if(utcInstant(p.promoEndAt)===null||promotion.status==='invalid')invalid('promoEndAt');
  if(effectivePrice({...p,promoBundle:'',promoStartAt:'',promoEndAt:''})>=Number(p.price))invalid('discount');
 }else if(p.promoHome==='true')invalid('promoEndAt');

 if(!['','true'].includes(String(p.newArrival||'')))invalid('newArrival');
 if(!['','true'].includes(String(p.bestseller||'')))invalid('bestseller');
 if(!['','adapter','cable','none'].includes(String(p.charger||'')))invalid('charger');
 if(!['','actual','model','mixed'].includes(String(p.photoKind||'')))invalid('photoKind');
 if(!validTelegramPost(p.telegramPost))invalid('telegramPost');
 const extraStorageType=String(p.extraStorageType||'').trim().toUpperCase();
 const extraStorageCapacity=String(p.extraStorageCapacity||'').trim();
 const extraStorageUnit=String(p.extraStorageUnit||'').trim().toUpperCase();
 if(!['','SSD','HDD'].includes(extraStorageType))invalid('extraStorageType');
 if(!['','GB','TB'].includes(extraStorageUnit))invalid('extraStorageUnit');
 if(extraStorageType||extraStorageCapacity||extraStorageUnit){
  const capacity=Number(extraStorageCapacity.replace(',','.'));
  if(Number(p.cat)!==0||!extraStorageType)invalid('extraStorageType');
  if(!extraStorageCapacity||!Number.isFinite(capacity)||capacity<=0)invalid('extraStorageCapacity');
  if(!extraStorageUnit)invalid('extraStorageUnit');
 }
 const quantity=p.quantity===''||p.quantity==null?1:Number(p.quantity);if(!Number.isInteger(quantity)||quantity<0||quantity>99)invalid('quantity');
 if(csv(p.purposes).some(v=>!PURPOSES.includes(v)))invalid('purposes');
 if(csv(p.benefits).some(v=>!BENEFITS.includes(v)))invalid('benefits');
 if(csv(p.bundles).some(v=>!Object.hasOwn(BUNDLES,v)))invalid('bundles');
 if(String(p.bagPrice??'').trim()&&!bagPrice(p.bagPrice))invalid('bagPrice');
 for(const key of Object.keys(UPGRADES)){if(!['','true'].includes(String(p[key+'Enabled']||'')))invalid(key+'Enabled');if(p[key+'Enabled']==='true'&&(Number(p.cat)!==0||!upgradeOptions(p).some(o=>o.key===key)))invalid(key+'Enabled');}
 if((p.images||[]).length>MAX_IMAGES)invalid('images');
 for(const k of ['descUk','descPl'])if(String(p[k]||'').length>10000)invalid(k);
 for(const k of ['seoTitleUk','seoTitlePl'])if(String(p[k]||'').length>80)invalid(k);
 for(const k of ['seoDescriptionUk','seoDescriptionPl'])if(String(p[k]||'').length>300)invalid(k);
}
export function toRow(p){validateProduct(p);return {name:p.name.trim(),brand:p.brand.trim(),cat:Number(p.cat),status:Number(p.status),price:Math.round(Number(p.price)*100)/100,condition:String(p.condition||''),warranty:String(p.warranty||''),desc_uk:String(p.descUk||''),desc_pl:String(p.descPl||''),images:p.images||[],specs:Object.fromEntries(SPEC_KEYS.map(k=>[k,k==='customSpecs'?parseCustomSpecs(p[k]):k==='telegramPost'?normalizeTelegramPost(p[k]):k==='discount'&&fixedSalePrice(p)!==null?String(configuredDiscountPercent(p)):String(p[k]??'').trim()]))};}
export function fromRow(r){const p={...r,...r.specs,price:Number(r.price),descUk:r.desc_uk||'',descPl:r.desc_pl||'',images:Array.isArray(r.images)?r.images:[]};return {...p,deviceType:resolveDeviceType(p)};}
export function extraStorageLabel(p={}){
 if(Number(p?.cat)!==0)return '';
 const type=String(p.extraStorageType||'').trim().toUpperCase();
 const capacity=String(p.extraStorageCapacity||'').trim();
 const unit=String(p.extraStorageUnit||'GB').trim().toUpperCase();
 const amount=Number(capacity.replace(',','.'));
 if(!['SSD','HDD'].includes(type)||!capacity||!Number.isFinite(amount)||amount<=0||!['GB','TB'].includes(unit))return '';
 return `${capacity} ${unit} ${type}`;
}
export function reconcileCart(ids,products){return [...new Set(ids)].filter(id=>products.some(p=>p.id===id&&p.status===0&&(p.quantity===''||p.quantity==null||Number(p.quantity)>0)));}
export function capacityGB(value){const text=String(value||'').replace(',','.');const n=parseFloat(text);return /tb|тб/i.test(text)?n*1024:n;}
export function ramUpgradesSupported(p={}){
 if(Number(p.cat)!==0)return false;
 const model=String(p.name||'').replace(/[-_/]+/g,' ');
 return !/\bt490s\b|\bt14s\b.*\b(?:gen\s*1|g1)\b|\bxps\s*(?:13\s*)?9370\b|\bmacbook\b/i.test(model);
}
export function upgradeOptions(p){
 if(Number(p.cat)!==0)return [];
 return Object.entries(UPGRADES).flatMap(([key,o])=>{const raw=p[key+'Price'];const price=Number(raw);return (o.group!=='ram'||ramUpgradesSupported(p))&&p[key+'Enabled']==='true'&&raw!==''&&raw!=null&&Number.isFinite(price)&&price>=0&&price<=10000&&o.target>capacityGB(p[o.group])?[{key,...o,price}]:[];});
}
function bagPrice(raw){
 const value=Number(raw);
 return value>0&&value<=10000&&Number(value.toFixed(2))===value?value:null;
}
export function extrasFor(p){
 const extras=Object.fromEntries(csv(p.bundles).filter(k=>Object.hasOwn(BUNDLES,k)).map(k=>[k,BUNDLES[k]]));
 if(Number(p.cat)===0&&bagPrice(p.bagPrice))extras.bag=bagPrice(p.bagPrice);
 return extras;
}
export function configuration(p,bundleSelection='',upgradeSelection={},lang='uk',now=Date.now()){
 const extras=extrasFor(p);
 const opts=upgradeOptions(p),upgrades={},lines=[];
 for(const group of ['ram','ssd']){const o=opts.find(o=>o.group===group&&o.key===upgradeSelection?.[group]);if(o){upgrades[group]=o.key;lines.push({label:(group==='ram'?'RAM': 'SSD')+' → '+(o.target===1024?'1 TB':o.target+' GB'),price:o.price,pending:false});}}
 const bundles=[...new Set(csv(bundleSelection))].filter(k=>Object.hasOwn(extras,k)&&!(k==='upgrade'&&opts.length));
 for(const key of bundles)lines.push({label:bundleLabel(key,lang),price:extras[key],pending:['software','upgrade'].includes(key)});
 const cents=Math.round(effectivePrice(p,now)*100)+lines.reduce((sum,l)=>sum+Math.round(l.price*100),0);
 return {upgrades,bundles,lines,total:cents/100,pending:lines.some(l=>l.pending)};
}
export function orderText(items,lang='uk',origin='',bundleSelections={},upgradeSelections={},now=Date.now()){
 const lines=[lang==='pl'?'Dzień dobry! Interesują mnie te produkty:':'Вітаю! Цікавлять ці товари:'];let cents=0,pending=false;
 for(const p of items){const c=configuration(p,bundleSelections[p.id],upgradeSelections[p.id],lang,now);cents+=Math.round(c.total*100);pending||=c.pending;
 lines.push(`• ${p.name} / HMG-${String(p.id).padStart(3,'0')} — ${effectivePrice(p,now).toFixed(2)} zł${discountPercent(p,now)?` (${discountBadge(p,'-',now)})`:''}`);
 for(const l of c.lines)lines.push(`  + ${l.label}${l.pending?'':` — ${l.price} zł`}`);
 lines.push(`  ${lang==='pl'?'Razem za zestaw':'Разом за комплект'}: ${c.total.toFixed(2)} zł`);
 if(origin)lines.push(`${origin}/?product=${p.id}`);}
 lines.push(`${lang==='pl'?'Razem':'Разом'}: ${(cents/100).toFixed(2)} zł`);
 if(pending)lines.push(lang==='pl'?'Usługi na zapytanie nie są wliczone w sumę.':'Послуги за запитом не включені в суму.');
 lines.push(lang==='pl'?'Proszę o potwierdzenie konfiguracji i dostępności.':'Прошу підтвердити конфігурацію та наявність.');return lines.join('\n');
}
export function bundleLabel(key,lang='uk'){const labels={uk:{bag:'Сумка для ноутбука',mouse:'Мишка',office:'Встановлення Microsoft Office',photoshop:'Встановлення Adobe Photoshop',software:'Інші програми — за запитом',setup:'Налаштування Windows',upgrade:'Апгрейд RAM/SSD — узгодити'},pl:{bag:'Torba na laptopa',mouse:'Mysz',office:'Instalacja Microsoft Office',photoshop:'Instalacja Adobe Photoshop',software:'Inne programy — na zapytanie',setup:'Konfiguracja Windows',upgrade:'Rozbudowa RAM/SSD — do ustalenia'}};return labels[lang]?.[key]||key;}
export function telegramLink(text){return `https://t.me/HGM_Manager?text=${encodeURIComponent(text)}`;}
export function availabilityRequestText(p,lang='uk',productUrl=''){
 const name=String(p?.name||'').replace(/\s+/g,' ').trim();
 const code='HMG-'+String(p?.id??'').padStart(3,'0');
 const lines=lang==='pl'
  ? ['Dzień dobry! Proszę dać mi znać, gdy ten produkt będzie dostępny:','• '+name+' ('+code+')']
  : ['Вітаю! Повідомте, будь ласка, коли цей товар з’явиться в наявності:','• '+name+' ('+code+')'];
 if(productUrl)lines.push(productUrl);
 return lines.join('\n');
}
export function publicConfigValid(c){
 try { const url=new URL(c.supabaseUrl);if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||url.pathname!=='/'||url.search||url.hash||url.username||url.password)return false;
 const key=c.supabaseKey||'';if(key.startsWith('sb_publishable_'))return key.length>25;
 const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return payload.role==='anon';
 }catch{return false;}
}
