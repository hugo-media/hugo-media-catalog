import {warsawDate} from './core.js';
import {validDay} from './value.js';
import {renderTabs,glyph} from './mobile-shop.js';

export const inspections = {
  testDisplay:['Дисплей','Ekran'],
  testInput:['Клавіатура / сенсор','Klawiatura / dotyk'],
  testCamera:['Камера','Aparat'],
  testWifi:['Wi-Fi','Wi-Fi'],
  testStorage:['Накопичувач','Dysk'],
  testAudio:['Звук','Dźwięk'],
  testPower:['Заряджання','Ładowanie'],
  testPorts:['Порти','Porty'],
  testCooling:['Охолодження','Chłodzenie'],
  testBattery:['Акумулятор','Akumulator']
};

export function passport(product,lang,editor=false,escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),inline=false){
  const pl=lang==='pl';
  const states={pass:pl?'Sprawne':'Справно',issue:pl?'Wykryto problem':'Виявлено проблему'};
  const rows=Object.entries(inspections).map(([field,names])=>{
    const name=names[pl?1:0], result=product[field];
    if(editor){
      return `<label class="hp-field">${name}<select name="${field}">
        <option value="">${pl?'Brak wyniku':'Без результату'}</option>
        ${Object.entries(states).map(([key,text])=>`<option value="${key}" ${key===result?'selected':''}>${text}</option>`).join('')}
      </select></label>`;
    }
    return Object.hasOwn(states,result)?`<div><span>${name}</span><b class="hm-test-${result}">${states[result]}</b></div>`:'';
  }).join('');
  const metrics=[
    ['caseScore',pl?'Stan obudowy':'Стан корпусу',10],
    ['batteryHealth',pl?'Kondycja baterii':'Здоров’я батареї',100],
    ['ssdHealth',pl?'Kondycja SSD':'Здоров’я SSD',100]
  ];
  const today=warsawDate();
  const measured=metrics.map(([key,label,max])=>{
    const v=String(product[key]??'').trim(),unit=max===10?'/10':'%';
    if(editor)return '<label class="hp-field">'+label+' '+unit+'<input type="number" step="1" min="0" max="'+max+'" name="'+key+'" value="'+escape(v)+'"></label>';
    return /^\d{1,3}$/.test(v)&&Number(v)<=max?'<div class="hm-health"><span>'+label+'</span><b>'+Number(v)+unit+'</b><meter min="0" max="'+max+'" value="'+Number(v)+'" aria-label="'+label+'"></meter></div>':'';
  }).join('');
  const title=pl?'Kontrola HUGO':'Паспорт перевірки HUGO';
  if(!editor){
    if(!rows&&!measured)return '';
    const checked=validDay(product.checkedOn)&&product.checkedOn<=today?'<p>'+(pl?'Data kontroli':'Дата перевірки')+' · '+product.checkedOn+'</p>':'';
    return '<section class="hm-passport">'+(inline?'':'<h2>'+title+'</h2>'+checked)+'<div class="hp-detailspec">'+measured+rows+'</div></section>';
  }
  const input=(key,label,type,attrs='')=>'<label class="hp-field">'+label+'<input name="'+key+'" type="'+type+'" '+attrs+' value="'+escape(product[key]||'')+'"></label>';
  const date='max="'+today+'"';
  const market=pl?'Porównanie cen':'Порівняння цін';
  return `<details class="hp-form-section hp-wide hm-proof-editor"><summary>${title}</summary>
    <p>${pl?'Opisz ślady użytkowania, naprawy i ewentualne wady. Nie dodawaj danych klientów ani numerów seryjnych.':'Опиши сліди використання, ремонти та недоліки. Не додавай дані клієнтів чи серійні номери.'}</p>
    <div class="hp-form-grid">${['wearUk','wearPl'].map((key,i)=>'<label class="hp-field">'+(pl?'Stan egzemplarza':'Особливості стану')+(i?' · PL':' · UA')+'<textarea name="'+key+'" maxlength="500" rows="3">'+escape(product[key]||'')+'</textarea></label>').join('')}</div>
    <p>${pl?'Wpisz tylko wyniki pomiarów. Puste pola pozostaną ukryte.':'Зазначай тільки результати діагностики. Порожні поля не видно покупцям.'}</p>
    <div class="hp-form-grid">${input('checkedOn',pl?'Data kontroli':'Дата перевірки','date',date)}${measured}${rows}</div>
    </details><details class="hp-form-section hp-wide"><summary>${market}</summary>
    <p>${pl?'Porównaj tę samą wersję i stan. Oszczędność pokażemy przez 7 dni od weryfikacji.':'Порівнюй однакову комплектацію і стан. Економію показуємо протягом 7 днів із дати перевірки.'}</p>
    <div class="hp-form-grid">
    ${input('marketPrice',pl?'Cena oferty, zł':'Ціна пропозиції, zł','number','min="0.01" max="10000000" step="0.01"')}
    ${input('marketDate',pl?'Data weryfikacji':'Дата звірки','date',date)}
    ${input('marketSource',pl?'Publiczny adres oferty':'Публічне посилання на пропозицію','url','maxlength="500" placeholder="https://"')}
    <label class="hp-field">${pl?'Status':'Статус'}<select name="marketMatched"><option value="">${pl?'Ukryte':'Приховано'}</option>
    <option value="true" ${product.marketMatched==='true'?'selected':''}>${pl?'Ta sama konfiguracja i stan, sprawdzono':'Звірено комплектацію та стан'}</option></select></label></div></details>`;
}

export function setupShop({root,readLocal,writeLocal,icon,recordEvent,pictureUrl,getProduct}){
  const stored=readLocal('hmg-saved',[]);
  const saved=new Set(Array.isArray(stored)?stored.filter(Number.isSafeInteger):[]);
  const header=root.querySelector('.hp-header');
  const tools=document.createElement('div');
  tools.className='hm-tools';
  header.querySelector('.hp-search').before(tools);
  const dock=document.createElement('nav');
  dock.className='hm-dock';
  root.append(dock);
  function heart(p,lang){
    return `<button type="button" class="hm-heart" data-heart="${p.id}" aria-pressed="${saved.has(p.id)}" aria-label="${lang==='pl'?'Ulubione':'Обране'} · HMG-${p.id}">${icon('heart')}</button>`;
  }
  function toggle(id){
    if(!getProduct(id))return;
    if(saved.has(id))saved.delete(id);
    else {
      saved.add(id);
      recordEvent('favorite_add',id);
    }
    if(saved.has(id)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      root.querySelector('[data-heart="'+id+'"]')?.animate?.([{scale:1},{scale:1.26},{scale:1}],{duration:280});
    writeLocal('hmg-saved',[...saved]);
    root.querySelectorAll('[data-heart="'+id+'"]').forEach(el=>el.setAttribute('aria-pressed',String(saved.has(id))));
  }
  function update(lang,view,count,onlySaved,section,cartSize){
    const L=(uk,pl)=>lang==='pl'?pl:uk;
    const label=L('Обране','Ulubione');
    if(view!=='catalog')header.classList.remove('hm-expanded');
    const active=onlySaved&&view==='catalog';
    const heartLink=`<button type="button" data-saved aria-pressed="${active}">${icon('heart')}<span>${label}</span></button>`;
    tools.innerHTML=`<button type="button" data-search-open aria-label="${L('Пошук','Szukaj')}" aria-expanded="${header.classList.contains('hm-expanded')}">${icon('search')}</button>${heartLink}`;
    root.classList.toggle('hm-with-dock',['home','catalog','finder','shared','compare','cart'].includes(view));
    dock.setAttribute('aria-label',L('Навігація','Nawigacja'));
    const quick=document.createElement('div');
    quick.className='hm-header-actions';
    quick.innerHTML=(count?'<button type="button" data-view="compare" aria-label="'+L('Порівняти','Porównaj')+' ('+count+')">'+glyph('compare')+'<b>'+count+'</b></button>':'')+
      '<a href="https://t.me/HGM_Manager" data-track-target="telegram_contact" data-track-placement="header" target="_blank" rel="noopener noreferrer" aria-label="'+L('Написати в Telegram','Napisz w Telegramie')+'">'+glyph('channel')+'</a>';
    tools.append(quick);
    renderTabs(dock,lang,section,cartSize);
    root.classList.remove('hm-hide-head');
  }
  let previous=0;
  window.addEventListener('scroll',()=>{
    const y=window.scrollY;
    if(Math.abs(y-previous)<12&&y>0)return;
    root.classList.toggle('hm-hide-head',y>140&&y>previous&&!header.contains(document.activeElement));
    previous=y;
  },{passive:true});
  let swipe;
  root.addEventListener('touchstart',event=>{
    swipe=null;
    const photo=event.target.closest('.hp-product-open .hp-photo');
    if(!photo||event.touches.length!==1)return;
    const product=getProduct(Number(photo.closest('[data-detail]').dataset.detail));
    if(product?.images.length>1)swipe={photo,product,x:event.touches[0].clientX,y:event.touches[0].clientY};
  },{passive:true});
  root.addEventListener('touchend',event=>{
    if(!swipe)return;
    const {photo,product,x,y}=swipe;
    swipe=null;
    const dx=event.changedTouches[0].clientX-x;
    if(Math.abs(dx)<45||Math.abs(dx)<Math.abs(event.changedTouches[0].clientY-y)*1.5)return;
    if(event.cancelable)event.preventDefault();
    const length=product.images.length;
    const next=(Number(photo.dataset.index||0)+(dx<0?1:-1)+length)%length;
    photo.dataset.index=String(next);
    photo.dataset.frame=(next+1)+' / '+length;
    photo.querySelector('img').src=pictureUrl(product.images[next],true);
  },{passive:false});
  return {saved,heart,toggle,update};
}

export function productSignals(events,products,lang,escape){
  const L=(uk,pl)=>lang==='pl'?pl:uk;
  const rows=new Map(), pairs=new Map();
  for(const event of events){
    const id=Number(event.product_id);
    if(!id)continue;
    if(!rows.has(id))rows.set(id,{views:0,likes:0,orders:0,media:0,proof:0});
    const row=rows.get(id);
    if(event.event_type==='product_view')row.views++;
    if(event.event_type==='favorite_add')row.likes++;
    if(event.event_type==='telegram_click'&&event.destination==='telegram_order')row.orders++;
    if(event.event_type==='telegram_click'&&event.destination==='telegram_product')row.media++;
    if(event.event_type==='telegram_click'&&event.destination==='telegram_proof')row.proof++;
    if(event.event_type==='compare_add'&&/^pair-\d+(-\d+)?$/.test(event.destination)){
      for(const other of event.destination.slice(5).split('-')){
        const pair=[id,Number(other)].sort((a,b)=>a-b).join('/');
        pairs.set(pair,(pairs.get(pair)||0)+1);
      }
    }
  }
  const names=new Map(products.map(p=>[p.id,p.name]));
  const name=id=>escape(names.get(Number(id))||'HMG-'+id);
  const items=[...rows].filter(([,r])=>r.views+r.likes+r.media+r.orders+r.proof)
    .sort((a,b)=>Number(!!a[1].orders)-Number(!!b[1].orders)||b[1].views-a[1].views);
  return `<section class="hp-stat-panel"><h3>${L('Інтерес до товарів','Zainteresowanie produktami')}</h3>
    <p>${L('Спочатку товари без переходів до замовлення. Огляд і замовлення рахуються за кліками в Telegram.','Najpierw produkty bez kliknięć zamówienia. Prezentacje i zamówienia według kliknięć w Telegramie.')}</p>
    <div class="hp-table-scroll"><table><thead><tr>${[L('Товар','Produkt'),L('Перегляди','Odsłony'),L('Додали в обране','Dodania do ulubionych'),L('Огляд','Prezentacja'),L('Запит фото · кліки','Prośba o zdjęcia · kliknięcia'),L('До замовлення','Do zamówienia')].map(text=>'<th>'+text+'</th>').join('')}</tr></thead>
    <tbody>${items.map(([id,r])=>`<tr><th>${name(id)}</th><td>${r.views}</td><td>${r.likes}</td><td>${r.media}</td><td>${r.proof}</td><td>${r.orders}</td></tr>`).join('')}</tbody></table></div>
    <h3>${L('Що порівнюють разом','Porównywane razem')}</h3>
    ${[...pairs].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([pair,n])=>`<p>${pair.split('/').map(name).join(' ↔ ')} · ${n}</p>`).join('')||'—'}</section>`;
}
