import {productPath} from './seo-core.js';
import {capacityGB,effectivePrice,warsawDate,telegramLink} from './core.js';
import {availableProduct} from './enhancement-core.js';
import {comparison} from './value.js';

const cents=p=>Math.round(effectivePrice(p)*100);
const size=v=>/^\d+(?:[.,]\d+)?\s*(?:GB|ГБ|TB|ТБ)?$/i.test(String(v||'').trim())?capacityGB(v):0;
export function stepUp(p,products){
  if(p.cat!==0||!availableProduct(p)||!size(p.ram)||!size(p.ssd))return null;
  const offers=[];
  for(const item of products){
    if(item.id===p.id||item.cat!==0||!availableProduct(item))continue;
    const delta=cents(item)-cents(p);
    if(!(delta>0&&delta<=20000))continue;
    const ram=size(item.ram)-size(p.ram),ssd=size(item.ssd)-size(p.ssd);
    if(ram<0||ssd<0||!(ram||ssd))continue;
    offers.push({item,delta,ram,ssd});
  }
  return offers.sort((a,b)=>a.delta-b.delta||b.ram-a.ram||b.ssd-a.ssd)[0]||null;
}

export function benefitsFor(p,listed,warranty,lang,specs=[]){
  const pl=lang==='pl',facts=[];
  if(p.cat===0){
    if(size(p.ram)>=16)facts.push(size(p.ram)+(pl?' GB RAM do pracy z wieloma aplikacjami':' ГБ RAM для роботи з кількома програмами'));
    if(size(p.ssd)>=256)facts.push('SSD '+size(p.ssd)+(pl?' GB na programy i pliki':' ГБ для програм і файлів'));
  }
  const clean=v=>v&&!/^(?:—|-|brak|без |немає|уточн|do ustalenia|nie podano|не вказано)/i.test(v);
  if(clean(warranty))facts.push((pl?'Gwarancja · ':'Гарантія · ')+warranty);
  if(!Object.entries(p).some(([k,v])=>k.startsWith('test')&&v==='issue'))facts.push(...listed.filter(Boolean));
  for(const [label,value] of specs){
    if(facts.length>=3)break;
    if(clean(value)&&String(value).length<76&&!/^(?:ні|nie|немає|brak|без|no)(?:$|\s)/i.test(value)&&!facts.some(s=>s.includes(String(value))))facts.push(label+' · '+value);
  }
  if(clean(p.cpu))facts.push((pl?'Procesor · ':'Процесор · ')+p.cpu);
  if(clean(p.screen))facts.push((pl?'Ekran · ':'Екран · ')+p.screen);
  return [...new Set(facts)].slice(0,3);
}

export function buyingInfo(p,{products,lang,esc,money,listed,warranty,base,specs}){
  const L=(a,b)=>lang==='pl'?b:a;
  const facts=benefitsFor(p,listed,warranty,lang,specs);
  const reasons=facts.length?`<section class="hm-reasons"><h2>${L('Чому варто обрати цю модель','Dlaczego warto wybrać ten model')}</h2><ul>${facts.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul></section>`:'';
  const ref=base&&availableProduct(p)&&comparison(p,warsawDate());
  const diff=ref&&Math.round(ref.price*100)-cents(p);
  const savings=ref&&ref.age<7&&diff>0?`<div class="hm-saving"><b>${L('Економія','Oszczędzasz')} ${money(diff/100)} zł</b>
    <span>${L('Порівняно з пропозицією за','W porównaniu z ofertą za')} ${money(ref.price)} zł · <a target="_blank" rel="noopener noreferrer nofollow" href="${esc(ref.href)}">${esc(ref.host)} ↗︎</a> · ${ref.date}</span></div>`:'';
  const alt=base&&stepUp(p,products);
  if(!alt)return {facts,reasons,savings,alternative:''};
  const {item,ram,ssd,delta}=alt;
  const changes=[ram&&'RAM '+size(p.ram)+' → '+size(item.ram)+' GB',ssd&&'SSD '+size(p.ssd)+' → '+size(item.ssd)+' GB'].filter(Boolean).join(' · ');
  const alternative=`<aside class="hm-step"><span>${L('Більше пам’яті за','Więcej pamięci za')} +${money(delta/100)} zł</span>
    <a href="${esc(productPath(item,lang))}" data-detail="${item.id}"><strong>${esc(item.name)}</strong><span>${changes}</span><b>${money(cents(item)/100)} zł ↗︎</b></a>
</aside>`;
  return {facts,reasons,savings,alternative};
}

const watchKey='hmg-price-watch-v1';
export function priceDrops(products,watched){
  return products.filter(p=>availableProduct(p)&&cents(p)>0&&Number.isSafeInteger(watched[p.id])&&cents(p)<watched[p.id]);
}
export function watchControls(p,lang,icon,read){
  if(!availableProduct(p)||!cents(p))return '';
  const L=(a,b)=>lang==='pl'?b:a,active=!!read(watchKey,{})?.[p.id];
  const request=L('Прошу повідомити, якщо базова ціна знизиться.','Proszę o informację, gdy cena podstawowa spadnie.')+'\n'+p.name+' · HMG-'+p.id+' · '+(cents(p)/100).toFixed(2)+' zł\nhttps://www.hugomedia.pl'+productPath(p,lang);
  return `<div class="hm-follow">
    ${p.cat===0?`<button type="button" data-reserve="${p.id}">${icon('calendar-check')}${L('Запит на бронювання','Poproś o rezerwację')}</button>`:''}
    <button type="button" data-follow="${p.id}" aria-pressed="${active}">${icon(active?'bell-ring':'bell')}${active?L('Не стежити за ціною','Przestań obserwować'):L('Стежити за ціною','Obserwuj cenę')}</button>
    <small>${p.cat===0?L('Бронювання підтвердить менеджер у Telegram. ','Rezerwację potwierdzi opiekun w Telegramie. '):''}${L('Про зниження базової ціни повідомимо на сайті в цьому браузері.','O obniżce ceny bazowej poinformujemy na stronie w tej przeglądarce.')}</small>
    ${active?`<a href="${telegramLink(request)}" data-track-target="telegram_price_watch" target="_blank" rel="noopener noreferrer">${L('Попросити сповіщення в Telegram','Poproś o powiadomienie w Telegramie')} ↗︎</a>`:''}</div>`;
}

export function toggleWatch(p,read,write){
  const data={...read(watchKey,{})};
  if(data[p.id])delete data[p.id];else data[p.id]=cents(p);
  write(watchKey,data);
  return read(watchKey,{})?.[p.id]===data[p.id];
}

export function showDrops({root,read,view,admin,lang,products,esc,money,snapshot,saved}){
  if(admin||snapshot||!['home','catalog','detail','cart'].includes(view))return;
  const watched=read(watchKey,{})||{},drops=priceDrops(products,watched);
  const L=(a,b)=>lang==='pl'?b:a;
  const extra=saved?products.filter(p=>Number.isSafeInteger(watched[p.id])&&!drops.includes(p)):[];
  if(!drops.length&&!extra.length)return;
  const rows=list=>list.map(p=>`<div><a data-detail="${p.id}" href="${esc(productPath(p,lang))}"><span>${esc(p.name)}</span><b>${watched[p.id]!==cents(p)?money(watched[p.id]/100)+' → ':''}${money(cents(p)/100)} zł</b></a>
   <button type="button" data-follow="${p.id}" aria-label="${L('Припинити стежити','Przestań obserwować')} · ${esc(p.name)}">×</button></div>`).join('');
  root.querySelector('#hp-content')?.insertAdjacentHTML('afterbegin',`<section class="hm-drops" aria-live="polite">${drops.length?'<strong>'+L('Ціна знизилась','Cena spadła')+'</strong>'+rows(drops):''}${extra.length?'<strong>'+L('Стежу за ціною','Obserwowane ceny')+'</strong>'+rows(extra):''}</section>`);
}
