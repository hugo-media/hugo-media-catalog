import {orderLines,lineTotals,configName,drawCommerce} from './commerce.js';
import {effectivePrice} from './core.js';
const pattern=/^HM[A-F0-9]{12}$/;
const day=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date(value));
const states=['click','contact','agreed','paid','shipped','done','lost'];
export function makeReference(){
 return 'HM'+Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function eventRows(events,products){
 const rows=new Map(),names=new Map(products.map(p=>[p.id,p.name]));
 for(const e of events){
  if(e.event_type!=='telegram_click'||!['telegram_order','telegram_cart_order','telegram_reserve'].includes(e.destination))continue;
  const [code,sum]=String(e.placement||'').split(':');
  if(!pattern.test(code)||!/^\d{1,12}$/.test(sum)||rows.has(code))continue;
  const items=orderLines(e,Number(sum));
  const title=items.map(i=>names.get(i.id)||'HMG-'+i.id).join(' + ')||'🛒';
  rows.set(code,{code,created:day(e.created_at),source:e.traffic_source||'—',title,items,reserve:e.destination==='telegram_reserve',campaign:e.campaign||'',amount:Number(sum),cost:null,stage:'click',paid:''});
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
 const clicks=rows.filter(r=>!r.manual&&within(r.created)),sales=rows.filter(r=>within(r.paid));
 return [clicks.length,clicks.filter(r=>r.stage!=='click').length,sales.length,sales.reduce((n,r)=>n+r.amount,0),
 sales.some(r=>r.cost===null)?null:sales.reduce((n,r)=>n+r.amount-r.cost,0),
 clicks.length?(100*clicks.filter(r=>r.paid).length/clicks.length).toFixed(1)+'%':'—'];
}
export function csvCell(v){
 const s=String(v??'');
 return '"'+(/^[\s\uFEFF]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
}
export function mountSales(panel,events,products,range,lang,user,db){
 if(!user)return;
 const L=(a,b)=>lang==='pl'?b:a;
 const labels=L(['Клік','Звернувся','Узгоджено','Оплачено','Відправлено','Завершено','Відмовився'],['Kliknięcie','Kontakt','Uzgodniono','Opłacono','Wysłano','Zakończono','Rezygnacja']);
 const key='hmg-sales-trial-v1:'+user;
 const el=(parent,tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n};
 const btn=(p,label,fn)=>{const b=el(p,'button',label,'hp-button');b.type='button';b.onclick=fn;return b};
 const money=v=>v===null?'—':(v/100).toFixed(2)+' zł';
 const records=eventRows(events,products),names=new Map(products.map(p=>[p.id,p.name]));
 const title=id=>names.get(id)||'HMG-'+id;
 const cloud=new Map(),legacy=new Map();
 panel.classList.add('hm-sales');
 el(panel,'summary',L('Продажі, бронювання й прибуток','Sprzedaż, rezerwacje i zysk'));
 el(panel,'p',L('Знайди номер HM з повідомлення клієнта й підтвердь оплату. Бронювання погодь у Telegram та зміни статус товару в каталозі. Кліки враховуються лише за згодою.','Znajdź numer HM z wiadomości i potwierdź płatność. Uzgodnij rezerwację w Telegramie i zmień status w katalogu. Kliknięcia są liczone tylko za zgodą.'));
 const status=el(panel,'p');status.role='status';
 const stats=el(panel,'p','','hm-sales-totals');
 const reports=el(panel,'div','','hm-reports');
 const bar=el(panel,'div','','hm-sale-tools');
 const search=el(bar,'input');search.type='search';search.placeholder=L('Номер HM, кампанія або товар','Numer HM, kampania lub produkt');
 search.setAttribute('aria-label',search.placeholder);
 const list=el(panel,'div','','hm-sale-list');
 const oldLabel=L('Лише у цьому браузері. Збережи запис для синхронізації.','Tylko w tej przeglądarce. Zapisz wpis, aby go zsynchronizować.');
 const error=L('Перевір суму, дату й статус. Перед завершенням зафіксуй оплату.','Sprawdź kwotę, datę i status. Przed zakończeniem potwierdź płatność.');
 const failed=L('Не збережено. Онови дані й перевір, чи запис уже змінено на іншому пристрої.','Nie zapisano. Odśwież dane i sprawdź, czy wpis zmieniono na innym urządzeniu.');
 let rows=[],loaded=false,busy=false;
 const inRange=d=>d>=range.from&&d<=range.to;
 function draw(){
  const data=new Map(records);
  for(const [code,old] of legacy){
    const original=records.get(code);
    const items=original?.items?.length===1?[{...original.items[0],amount:old.amount,cost:old.cost}]:[];
    data.set(code,{...original,...old,items});
  }
  for(const [code,row] of cloud)data.set(code,row.entry);
  rows=[...data.values()].filter(r=>(!r.manual&&inRange(r.created))||inRange(r.paid)||(r.manual&&!r.paid&&inRange(r.created))).sort((a,b)=>b.created.localeCompare(a.created));
  const [clicks,contacts,count,revenue,margin,rate]=totals(rows,range);
  stats.textContent=[L('Кліки','Kliknięcia')+' '+clicks,L('Контакти','Kontakty')+' '+contacts,L('Оплати','Płatności')+' '+count,L('Виторг','Przychód')+' '+money(revenue),L('Валова маржа','Marża brutto')+' '+money(margin),L('Оплачені кліки','Opłacone kliknięcia')+' '+rate].join(' · ');
  drawCommerce(reports,events,rows,products,range,lang,el,money);
  filter();
 }
 function filter(){
  list.replaceChildren();
  const term=search.value.trim().replace(/^#/,'').toLowerCase();
  for(const row of rows.filter(r=>[r.code,r.title,r.source,r.campaign].join(' ').toLowerCase().includes(term))){
    const box=el(list,'details');
    const kind=row.reserve?L('Бронювання','Rezerwacja'):row.manual?L('Вручну','Ręcznie'):'';
    el(box,'summary',[kind,row.code,row.created,row.title,row.source,row.campaign,labels[states.indexOf(row.stage)],money(row.amount)].filter(Boolean).join(' · '));
    if(legacy.has(row.code)&&!cloud.has(row.code))el(box,'p',oldLabel);
    box.ontoggle=()=>{
      if(!box.open||box.querySelector('.hm-entry'))return;
      editor(box,row);
    };
  }
  if(!list.children.length)el(list,'p',L('За цей період немає відповідних записів.','Brak pasujących wpisów w tym okresie.'));
 }
 function editor(box,row){
  const area=el(box,'div','','hm-entry');
  const field=(parent,tag,label)=>el(el(parent,'label',label),tag);
  const select=field(area,'select',L('Статус','Status'));
  states.forEach((v,i)=>el(select,'option',labels[i]).value=v);select.value=row.stage;
  const paid=field(area,'input',L('Дата оплати у Варшаві','Data płatności w Warszawie'));
  paid.type='date';paid.min=row.manual?'':row.created;paid.max=day(Date.now());paid.value=row.paid||paid.max;
  const lineFields=(row.items?.length?row.items:[row]).map(line=>{
    const block=el(area,'div','','hm-sale-line');
    if(line.id)el(block,'strong',title(line.id)+' · '+configName(line.options,lang));
    const price=field(block,'input',L('Продаж, zł','Sprzedaż, zł')),cost=field(block,'input',L('Собівартість, zł','Koszt, zł'));
    for(const input of [price,cost]){input.type='number';input.inputMode='decimal';input.min='0';input.step='0.01';input.max='99999999'}
    price.required=true;price.value=(line.amount/100).toFixed(2);cost.value=line.cost==null?'':(line.cost/100).toFixed(2);
    return ()=>{
      if(!price.checkValidity()||!cost.checkValidity())throw Error();
      return {...line,amount:Math.round(price.valueAsNumber*100),cost:cost.value===''?null:Math.round(cost.valueAsNumber*100)};
    };
  });
  const msg=el(area,'small',row.paid?L('Оплата ','Płatność ')+row.paid+' · '+L('Валова маржа ','Marża brutto ')+money(row.cost===null?null:row.amount-row.cost):'');
  msg.role='status';
  const save=btn(area,L('Зберегти','Zapisz'),async()=>{
    if(busy)return;
    let next;
    try{
      const lines=lineFields.map(read=>read()),{amount,cost}=lineTotals(lines);
      next=changeSale(row,select.value,amount,cost,paid.max);
      if(next.paid){
        if(!paid.value||!paid.checkValidity())throw Error();
        next.paid=paid.value;if(row.manual)next.created=paid.value;
      }
      next.items=row.items?.length?lines:[];
    }catch{msg.textContent=error;return}
    busy=true;save.disabled=true;
    try{
      const revision=await db.saveSale(next,cloud.get(next.code)?.revision);
      cloud.set(next.code,{entry:next,revision});
      status.textContent=next.code+' · '+L('Збережено','Zapisano');
      if(row.manual)manualBody.replaceChildren();
      draw();
    }catch{msg.textContent=failed}
    finally{busy=false;save.disabled=false}
  });
 }
 search.oninput=filter;
 const manual=el(panel,'details','','hm-report');
 el(manual,'summary',L('Додати продаж без номера HM','Dodaj sprzedaż bez numeru HM'));
 const item=el(el(manual,'div','','hm-select-wrap'),'select');item.setAttribute('aria-label',L('Товар','Produkt'));
 for(const p of products)el(item,'option',title(p.id)+' · HMG-'+p.id).value=p.id;
 const manualBody=el(manual,'div');
 const start=btn(manual,L('Внести оплату','Wprowadź płatność'),()=>{
   const p=products.find(p=>p.id===Number(item.value));if(!p||!loaded)return;
   const amount=Math.round(effectivePrice(p)*100);
   manualBody.replaceChildren();
   editor(manualBody,{manual:true,source:L('Вручну','Ręcznie'),code:makeReference(),title:title(p.id),stage:'paid',created:range.from,paid:range.to,amount,cost:null,items:[{id:p.id,amount,cost:null,options:null}]});
 });
 item.onchange=()=>manualBody.replaceChildren();
 manual.append(manualBody);bar.before(manual);
 const csv=btn(bar,L('CSV за період','CSV za okres'),()=>{
   const matrix=[['ID','Click','Item ID','Product','Source','Campaign','Status','PLN','Cost PLN','Paid','Margin PLN'],...rows.flatMap(r=>(r.items?.length?r.items:[r]).map(i=>[r.code,r.manual?'':r.created,i.id||'',i.id?title(i.id):r.title,r.source,r.campaign||'',labels[states.indexOf(r.stage)],i.amount/100,i.cost===null?'':i.cost/100,r.paid,r.paid&&i.cost!==null?(i.amount-i.cost)/100:'']))];
   const url=URL.createObjectURL(new Blob(['\uFEFF'+matrix.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download='Hugo-'+range.from+'-'+range.to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 });
 async function load(){
   if(busy)return;
   busy=true;loaded=false;start.disabled=csv.disabled=true;
   status.textContent=L('Завантажую продажі…','Wczytuję sprzedaż…');
   try{
     const fresh=await db.listSales();
     cloud.clear();
     for(const r of fresh)if(pattern.test(r.code)&&r.entry?.code===r.code)cloud.set(r.code,r);
     try{for(const r of Object.values(JSON.parse(localStorage.getItem(key)||'{}')))if(pattern.test(r?.code))legacy.set(r.code,r)}catch{}
     status.textContent=L('Оплати за датою оплати у Варшаві. Збережені записи синхронізуються між пристроями власника.','Płatności według daty w Warszawie. Zapisane wpisy synchronizują się na urządzeniach właściciela.');
     draw();loaded=true;start.disabled=csv.disabled=false;
   }catch{status.textContent=L('Не вдалося завантажити продажі. Спробуй оновити.','Nie udało się wczytać sprzedaży. Odśwież dane.')}
   finally{busy=false}
 }
 btn(bar,L('Оновити','Odśwież'),load);
 panel.ontoggle=()=>{if(panel.open&&!loaded)load()};
}
