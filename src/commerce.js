import {BUNDLES,UPGRADES,effectivePrice,bundleLabel,warsawDate} from './core.js';
import {availableProduct} from './enhancement-core.js';
import {comparison} from './value.js';

const click=e=>e.event_type==='telegram_click'&&['telegram_order','telegram_cart_order','telegram_reserve'].includes(e.destination);
const option=key=>typeof key==='string'&&(key==='bag'||Object.hasOwn(UPGRADES,key)||Object.hasOwn(BUNDLES,key));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
export function orderLines(event,total){
  const items=event.order_items;
  if(Array.isArray(items)&&items.length&&items.length<=100&&items.every(i=>i&&integer(i.id)&&i.id>0&&integer(i.amount)&&Array.isArray(i.options)&&i.options.length<=10&&i.options.every(option))&&
     new Set(items.map(i=>i.id)).size===items.length&&items.reduce((s,i)=>s+i.amount,0)===total){
    return items.map(({id,amount,options})=>({id,amount,options:[...new Set(options)],cost:null}));
  }
  return Number(event.product_id)>0?[{id:Number(event.product_id),amount:total,cost:null,options:null}]:[];
}
export function configName(opts,lang){
  if(!opts)return '—';
  return opts.length?opts.map(k=>{
    if(!Object.hasOwn(UPGRADES,k))return bundleLabel(k,lang);
    const o=UPGRADES[k];
    return o.group.toUpperCase()+' '+(o.target===1024?'1 TB':o.target+' GB');
  }).join(' + '):lang==='pl'?'Podstawowa':'Базова';
}
const sum=(list,field)=>list.reduce((v,i)=>v+i[field],0);
export function lineTotals(items){
  if(!items.length||items.some(l=>!integer(l.amount)||l.cost!==null&&!integer(l.cost)))throw Error('invalid lines');
  return {amount:sum(items,'amount'),cost:items.some(i=>i.cost===null)?null:sum(items,'cost')};
}
export function commerce(events,records,products,range,today=warsawDate()){
  const sessions=new Map(),demand=new Map(),sources=new Map(),options=new Map(),configs=new Map(),paid=new Map();
  const inc=(m,k)=>m.set(k,(m.get(k)||0)+1);
  const within=d=>d>=range.from&&d<=range.to;
  for(const e of events){
    const sid=e.session_id;
    if(!sid)continue;
    const id=Number(e.product_id);
    if(e.event_type==='product_view'&&id>0){
      if(!demand.has(id))demand.set(id,new Set());
      demand.get(id).add(sid);
    }
    if(e.event_type==='bundle_select'&&option(e.destination))inc(options,e.destination);
    const stage=click(e)?4:e.event_type==='cart_add'?3:e.event_type==='bundle_select'?2:e.event_type==='product_view'?1:e.event_type==='page_view'?0:-1;
    if(stage>=0)sessions.set(sid,Math.max(stage,sessions.get(sid)??-1));
  }
  const ends=[0,0,0,0,0];
  for(const v of sessions.values())ends[v]++;
  for(const row of records){
    const key=JSON.stringify([row.source,row.campaign||'']);
    const s=sources.get(key)||{label:[row.source,row.campaign].filter(Boolean).join(' / '),clicks:0,converted:0,count:0,amount:0,margin:0};
    sources.set(key,s);
    if(!row.manual&&within(row.created)){
      s.clicks++;
      if(row.paid)s.converted++;
      for(const line of row.items||[])if(line.options)inc(configs,[...line.options].sort().join(',')||'base');
    }
    if(!within(row.paid))continue;
    s.count++;s.amount+=row.amount;
    s.margin=s.margin===null||row.cost===null?null:s.margin+row.amount-row.cost;
    for(const i of row.items||[]){
      const p=paid.get(i.id)||{id:i.id,count:0,amount:0,cost:0};
      p.count++;p.amount+=i.amount;p.cost=p.cost===null||i.cost===null?null:p.cost+i.cost;
      paid.set(i.id,p);
    }
  }
  const cold=[];
  for(const p of products){
    const views=demand.get(p.id)?.size||0;
    if(!views||paid.has(p.id)||!availableProduct(p))continue;
    const ref=comparison(p,today);
    const current=Math.round(effectivePrice(p)*100);
    const target=views>=10&&ref&&ref.age<7&&current>Math.round(ref.price*100)?Math.round(ref.price*100):null;
    cold.push({id:p.id,views,current,target,reason:views<10?'sample':!ref||ref.age>=7?'verify':target?'match':'review'});
  }
  return {ends,options,configs,paid:[...paid.values()],cold:cold.sort((a,b)=>b.views-a.views),sources:[...sources.values()].sort((a,b)=>b.count-a.count||b.clicks-a.clicks)};
}

export function drawCommerce(node,events,rows,products,range,lang,el,money){
  node.replaceChildren();
  const L=(a,b)=>lang==='pl'?b:a,data=commerce(events,rows,products,range);
  const names=new Map(products.map(p=>[p.id,p.name]));
  const name=id=>names.get(id)||'HMG-'+id;
  function report(title,head,lines,note){
    const section=el(node,'details','','hm-report');
    el(section,'summary',title);
    if(note)el(section,'p',note);
    if(!lines.length){el(section,'p',L('Поки немає даних за цей період.','Brak danych za ten okres.'));return}
    const wrap=el(section,'div','','hm-report-scroll'),table=el(wrap,'table');
    const header=el(el(table,'thead'),'tr');
    head.forEach(label=>el(header,'th',label));
    const body=el(table,'tbody');
    for(const line of lines){
      const tr=el(body,'tr');
      line.forEach((value,i)=>el(tr,'td',value).dataset.caption=head[i]);
    }
  }
  const product=L('Товар','Produkt'),amount=L('Виторг','Przychód'),count=L('Оплати','Płatności'),margin=L('Валова маржа','Marża brutto');
  const levels=L(['Без перегляду товару','Картка товару','Вибір опцій','Додавання в кошик','Перехід до замовлення або бронювання'],['Bez wyświetlenia produktu','Karta produktu','Wybór opcji','Dodanie do koszyka','Przejście do zamówienia lub rezerwacji']);
  report(L('Де зупиняються покупці','Na którym etapie kończy się wizyta'),[L('Етап','Etap'),L('Сеанси','Sesje')],data.ends.map((n,i)=>[levels[i],n]),
    L('Кожен сеанс враховано один раз за найдальшим етапом у періоді. Замовити можна і без кошика. Перехід не підтверджує оплату.','Każda sesja jest liczona raz według najdalszego etapu w okresie. Można zamówić bez koszyka. Kliknięcie nie potwierdza płatności.'));
  const reason={
    sample:L('Менше 10 сеансів. Збирати дані','Mniej niż 10 sesji. Zbierz dane'),
    verify:L('Оновити ціну й джерело для порівняння','Uzupełnij cenę i źródło porównania'),
    match:L('Розглянути ціну','Rozważ cenę'),
    review:L('Перевірити фото й опис','Sprawdź zdjęcia i opis')
  };
  report(L('Перегляди без зафіксованих оплат','Oglądane bez odnotowanej płatności'),[product,L('Сеанси','Sesje'),L('Ціна зараз','Cena teraz'),L('Рекомендація','Sugestia')],
    data.cold.map(r=>[name(r.id),r.views,money(r.current),reason[r.reason]+(r.target?' '+money(r.target):'')]),
    L('Враховано оплати, прив’язані до товару за період. Після 10 сеансів пропонуємо ціну зі звіреної дешевшої пропозиції за останні 7 днів. Перед зміною перевір собівартість.','Uwzględniamy płatności przypisane do produktu w okresie. Od 10 sesji sugerujemy cenę z tańszej, sprawdzonej oferty z ostatnich 7 dni. Przed zmianą sprawdź koszt.'));
  const ranking=m=>[...m].sort((a,b)=>b[1]-a[1]).map(([k,n])=>[configName(k==='base'?[]:k.split(','),lang),n]);
  report(L('Комплектації в запитах Telegram','Konfiguracje w zapytaniach Telegram'),[L('Опції до бази','Dodatki do zestawu'),L('Товари в запитах','Produkty w zapytaniach')],ranking(data.configs));
  report(L('Що обирають у конфігураторі','Wybory w konfiguratorze'),[L('Опція','Opcja'),L('Виборів','Wybrano')],ranking(data.options));
  report(L('Джерела та рекламні кампанії','Źródła i kampanie'),[L('Джерело / кампанія','Źródło / kampania'),L('Кліки','Kliknięcia'),L('З них оплачено','Opłacone z nich'),count,amount,margin],
    data.sources.map(s=>[s.label,s.clicks,s.converted,s.count,money(s.amount),money(s.margin)]),
    L('Перші два показники за датою кліку. Оплати та суми за датою оплати. Джерело й кампанія беруться з посилання у візиті покупця.','Pierwsze dwie liczby według daty kliknięcia. Płatności i kwoty według daty zapłaty. Źródło i kampania z linku podczas wizyty.'));
  report(L('Валова маржа за товарами','Marża brutto według produktów'),[product,count,amount,L('Собівартість','Koszt'),margin],
    data.paid.map(r=>[name(r.id),r.count,money(r.amount),money(r.cost),money(r.cost===null?null:r.amount-r.cost)]),
    L('Виторг мінус внесена собівартість. Прочерк означає, що бракує собівартості. Старі кошики без складу є лише в загальному звіті.','Przychód minus wpisany koszt. Kreska oznacza brak kosztu. Starsze koszyki bez listy produktów są tylko w sumie ogólnej.'));
}
