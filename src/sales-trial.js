// Trial: only anonymous click references go to the existing consent-gated event stream.
const pattern=/^HM[A-F0-9]{12}$/;
const day=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date(value));
const states=['click','contact','agreed','paid','shipped','done','lost'];
export function makeReference(){
 return 'HM'+Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function eventRows(events,products){
 const rows=new Map();
 for(const e of events){
  if(e.event_type!=='telegram_click'||!['telegram_order','telegram_cart_order'].includes(e.destination))continue;
  const [code,sum]=String(e.placement||'').split(':');
  if(!pattern.test(code)||!/^\d{1,12}$/.test(sum)||rows.has(code))continue;
  const p=products.find(x=>x.id===Number(e.product_id));
  rows.set(code,{code,created:day(e.created_at),source:e.traffic_source||'—',title:p?.name||(e.product_id?'HMG-'+e.product_id:'🛒'),amount:Number(sum),cost:null,stage:'click',paid:''});
 }
 return rows;
}
export function changeSale(row,stage,amount,cost,today){
 if(!states.includes(stage)||!Number.isSafeInteger(amount)||amount<0||cost!==null&&(!Number.isSafeInteger(cost)||cost<0))throw Error();
 const paid=stage==='paid'?(row.paid||today):['shipped','done'].includes(stage)?row.paid:'';
 if(stage==='done'&&!paid||paid&&amount<=0)throw Error();
 return {...row,stage,amount,cost,paid};
}
export function totals(rows,range){
 const within=d=>d>=range.from&&d<=range.to;
 const clicks=rows.filter(r=>within(r.created)),sales=rows.filter(r=>within(r.paid));
 return [clicks.length,clicks.filter(r=>r.stage!=='click').length,sales.length,sales.reduce((n,r)=>n+r.amount,0),
 sales.some(r=>r.cost===null)?null:sales.reduce((n,r)=>n+r.amount-r.cost,0),
 clicks.length?(100*clicks.filter(r=>r.paid).length/clicks.length).toFixed(1)+'%':'—'];
}
export function csvCell(v){
 const s=String(v??'');
 return '"'+(/^[\s\uFEFF]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
}
export function mountSales(panel,events,products,range,lang,user){
 if(!user)return;
 const L=(a,b)=>lang==='pl'?b:a;
 const labels=L(['Клік','Звернувся','Узгоджено','Оплачено','Відправлено','Завершено','Відмовився'],['Kliknięcie','Kontakt','Uzgodniono','Opłacono','Wysłano','Zakończono','Rezygnacja']);
 const key='hmg-sales-trial-v1:'+user;
 const el=(parent,tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n};
 const btn=(p,label,fn)=>{const b=el(p,'button',label,'hp-button');b.type='button';b.onclick=fn;return b};
 const money=v=>v===null?'—':(v/100).toFixed(2)+' zł';
 const records=eventRows(events,products);
 const heading=el(panel,'summary',L('Продажі з Telegram · пробна версія','Sprzedaż z Telegrama · wersja próbna'));
 heading.style.cssText='cursor:pointer;font-size:20px;font-weight:700;padding:12px 0';
 el(panel,'p',L('Лише кліки зі згодою на аналітику. Статуси й суми зберігаються локально в цьому браузері. Використовуй особистий пристрій і експортуй CSV перед очищенням даних.','Tylko kliknięcia za zgodą na analitykę. Statusy i kwoty są lokalne w tej przeglądarce. Używaj prywatnego urządzenia i eksportuj CSV przed usunięciem danych.'));
 const stats=el(panel,'p');stats.style.fontWeight='700';
 el(panel,'small',L('Оплати й валова маржа за датою оплати у Варшаві. Конверсія показує частку оплачених кліків вибраного періоду. Спершу познач оплату, потім завершення.','Płatności i marża brutto według daty płatności w Warszawie. Konwersja to udział opłaconych kliknięć z okresu. Przed zakończeniem potwierdź płatność.'));
 const bar=el(panel,'div');bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:12px 0';
 const search=el(bar,'input');search.type='search';search.placeholder=L('Номер HM… або товар','Numer HM… lub produkt');search.style.cssText='padding:10px;max-width:100%;flex:1;min-width:150px';
 const status=el(panel,'p');status.role='status';
 const list=el(panel,'div');list.style.cssText='max-height:520px;overflow:auto;overflow-wrap:anywhere';
 const error=L('Не вдалося зберегти. Перевір суму, статус і доступ до сховища.','Nie zapisano. Sprawdź kwotę, status i pamięć przeglądarki.');
 const read=()=>JSON.parse(localStorage.getItem(key)||'{}');
 let rows=[];
 function draw(){
  list.replaceChildren();
  const data=new Map(records);
  try{for(const r of Object.values(read()))if(pattern.test(r.code))data.set(r.code,r)}
  catch{status.textContent=error;return}
  const inRange=d=>d>=range.from&&d<=range.to;
  rows=[...data.values()].filter(r=>inRange(r.created)||inRange(r.paid)).sort((a,b)=>b.created.localeCompare(a.created));
  const [clicks,contacts,count,revenue,margin,rate]=totals(rows,range);
  stats.textContent=[L('Кліки','Kliknięcia')+' '+clicks,L('Звернення','Kontakty')+' '+contacts,L('Оплати','Płatności')+' '+count,L('Оборот','Obrót')+' '+money(revenue),L('Валова маржа','Marża brutto')+' '+money(margin),L('Конверсія','Konwersja')+' '+rate].join(' · ');
  const term=search.value.trim().replace(/^#/,'').toLowerCase();
  for(const row of rows.filter(r=>(r.code+' '+r.title+' '+r.source).toLowerCase().includes(term))){
   const box=el(list,'details');box.style.cssText='padding:12px 0;border-top:1px solid #8885';
   const label=el(box,'summary',[row.code,row.created,row.title,row.source,labels[states.indexOf(row.stage)],money(row.amount)].join(' · '));label.style.cursor='pointer';
   box.ontoggle=()=>{
    if(!box.open||box.children.length>1)return;
    const tools=el(box,'div');tools.style.cssText='display:flex;gap:10px;align-items:end;flex-wrap:wrap;padding:10px 0';
    const field=(tag,name)=>{const l=el(tools,'label',name);const x=el(l,tag);x.style.cssText='display:block;padding:9px;max-width:100%;width:145px';return x};
    const select=field('select',L('Статус','Status'));states.forEach((v,i)=>el(select,'option',labels[i]).value=v);select.value=row.stage;
    const price=field('input',L('Продаж, zł','Sprzedaż, zł')),cost=field('input',L('Собівартість, zł','Koszt, zł'));
    for(const input of [price,cost]){input.type='number';input.min='0';input.step='0.01';input.max='99999999'}
    price.value=(row.amount/100).toFixed(2);cost.value=row.cost===null?'':(row.cost/100).toFixed(2);
    const msg=el(box,'small',row.paid?L('Оплата ','Płatność ')+row.paid+' · '+L('Валова маржа ','Marża brutto ')+money(row.cost===null?null:row.amount-row.cost):'');
    btn(tools,L('Зберегти','Zapisz'),()=>{
     try{
      if(!price.value||!price.checkValidity()||!cost.checkValidity())throw Error();
      const next=changeSale(row,select.value,Math.round(price.valueAsNumber*100),cost.value===''?null:Math.round(cost.valueAsNumber*100),day(Date.now()));
      const saved=read();saved[row.code]=next;localStorage.setItem(key,JSON.stringify(saved));
      status.textContent=row.code+' · '+L('Збережено локально','Zapisano lokalnie');draw();
     }catch{msg.textContent=error}
    });
   };
  }
  if(!list.children.length)el(list,'p',L('За цей період немає відповідних записів.','Brak pasujących wpisów w tym okresie.'));
 }
 search.oninput=draw;
 btn(bar,L('CSV за період','CSV za okres'),()=>{
  const matrix=[['ID','Click','Product','Source','Status','PLN','Cost PLN','Paid','Margin PLN'],...rows.map(r=>[r.code,r.created,r.title,r.source,labels[states.indexOf(r.stage)],r.amount/100,r.cost===null?'':r.cost/100,r.paid,r.paid&&r.cost!==null?(r.amount-r.cost)/100:''])];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+matrix.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Hugo-'+range.from+'-'+range.to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 });
 draw();
}