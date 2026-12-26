import {purchaseSummary,purchaseGuide,proofQueue,inviteReview} from './trust.js';
import {renderHomepageEditor,mountHomepageEditor} from './homepage-editor.js';
import { productContentIssues } from './catalog-content.js';
import {deviceSpecRows,customSpecsText} from './device-fields.js';
import { createInsights } from './insights.js';
import { effectivePrice, csv, TELEGRAM_CHANNEL, fromRow, promotionState, activeHomePromotion } from './core.js';
import { productPath, catalogPath } from './seo-core.js';
import { categories, labels, matchesCatalogCategory, catalogSeoPage } from './seo-core.js';
import { LINK_SLOTS, TRUST_SECTIONS, validateSettings, normalizeInvite, productIssues, productReadiness, rankLaptops, laptopHighlights, selectionIds, shareSelection, availableProduct, publicProduct, draftValues } from './enhancement-core.js';
import * as drafts from './drafts.js';

export function createEnhancements(c) {
 const L=(uk,pl)=>c.lang==='pl'?pl:uk, E=c.esc;
 const insights=createInsights(c);
 const issueLabels=()=>({cpuMismatch:L('Процесор у тексті не збігається з характеристиками','Procesor w opisie nie zgadza się z parametrami'),storageMismatch:L('Обсяг SSD у тексті не збігається з характеристиками','Pojemność SSD w opisie nie zgadza się z parametrami'),screenMismatch:L('Діагональ екрана в описі та характеристиках різна','Przekątna ekranu różni się między opisem a parametrami'),gpuMismatch:L('Модель графіки в описі та характеристиках різна','Model grafiki różni się między opisem a parametrami'),ramUpgrade:L('RAM розпаяна — вимкни недоступний апгрейд','RAM jest wlutowana — wyłącz niedostępną rozbudowę'),seoPrice:L('Ціна в SEO не збігається з поточною ціною','Cena w SEO nie zgadza się z aktualną ceną'),plTranslation:L('У польському описі залишився український текст','W polskim opisie pozostał tekst cyrylicą'),touchMismatch:L('Touch Bar не означає сенсорний екран — перевір позначку','Touch Bar nie oznacza ekranu dotykowego — sprawdź oznaczenie'),singlePhoto:L('Лише одне фото — додай інші ракурси','Tylko jedno zdjęcie — dodaj inne ujęcia'),batteryMissing:L('Не вказано перевірений стан акумулятора','Brak zmierzonej kondycji baterii'),conditionUnknown:L('Стан потребує уточнення','Stan wymaga potwierdzenia'),price:L('Некоректна ціна','Nieprawidłowa cena'),stock:L('У наявності, але кількість нуль','Dostępny, ale ilość zero'),mismatch:L('Назва, опис і характеристики відрізняються — перевір','Nazwa, opis i parametry różnią się — sprawdź'),broken:L('Фото не завантажилось — перевір','Zdjęcie nie załadowało się — sprawdź'),photos:L('Немає фото','Brak zdjęć'),post:L('Немає посилання на пост','Brak linku do posta'),warranty:L('Не вказана гарантія','Brak gwarancji'),condition:L('Не вказано стан','Brak stanu'),charger:L('Не вказана комплектація зарядки','Brak informacji o ładowarce'),uk:L('Немає українського опису','Brak opisu ukraińskiego'),pl:L('Немає польського опису','Brak opisu polskiego'),photoKind:L('Не вказано джерело фото','Brak źródła zdjęć'),stale:L('Не оновлювався понад 30 днів','Nieaktualizowany ponad 30 dni')});
 const slotLabels=()=>({start:L('Стартовий екран','Ekran startowy'),catalog:L('Головна й каталог','Strona główna i katalog'),product:L('Картка товару: підписка','Produkt: subskrypcja'),footer:L('Низ сайту','Stopka'),floating:L('Плаваюча кнопка','Przycisk pływający')});
 const trustLabels=()=>({warranty:L('Гарантія','Gwarancja'),payment:L('Оплата','Płatność'),delivery:L('Доставка','Dostawa'),inspection:L('Перевірка','Sprawdzenie'),returns:L('Повернення й обмін','Zwroty i wymiany')});
 const photoLabels=()=>({'':L('Джерело фото не вказано','Źródło zdjęć niepodane'),actual:L('Фото цього екземпляра','Zdjęcia tego egzemplarza'),model:L('Ілюстративне фото моделі','Zdjęcie poglądowe modelu'),mixed:L('Фото моделі та цього екземпляра','Zdjęcia modelu i tego egzemplarza')});
 let settings={links:{},trust:{}}, settingsError=false, promotionClock;
 let telegramReportState={config:null,loading:false,error:false,message:'',preview:''};
 let deviceChoice=null;
 let quiz={budget:'1500',purpose:'study',size:'any'}, quizStep=0, quizResults=false;
 let recent=c.readLocal('hmg-recent-products',[]);if(!Array.isArray(recent))recent=[];
 let shared=selectionIds(new URLSearchParams(location.search).get('selection')||'');
 let versions=[], versionProduct=null, versionError=false, versionLoading=false;
 let draftTimer, draftChain=Promise.resolve(), editorForm=null, editorBase=null, draftPending=null, dirty=false, draftError=false, restoring=false, editGeneration=0;
 const q=(s)=>c.root.querySelector(s), content=()=>q('#hp-content');
 const button=(action,label,primary=false,extra='')=>`<button type="button" class="hp-button ${primary?'hp-primary':''}" data-grow="${action}" ${extra}>${label}</button>`;
 function message(err){return /editConflict/.test(err?.message||'')?L('Товар або налаштування вже змінив інший адміністратор. Онови сторінку; чернетка залишиться на цьому пристрої.','Produkt lub ustawienia zmienił inny administrator. Odśwież stronę; szkic pozostanie na tym urządzeniu.'):err?.message==='invalidInvite'?L('Встав посилання https://t.me/+… зі свого каналу або https://t.me/h_m_g_pl.','Wklej link https://t.me/+… ze swojego kanału lub https://t.me/h_m_g_pl.'):L('Не вдалося зберегти. Перевір з’єднання та повтори.','Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.');}
 async function reloadSettings(publicRoute=false){try{
  settings=publicRoute ? await c.db.publicStore().then(s=>s.settings).catch(()=>c.db.readSettings()) : await c.db.readSettings();
  settingsError=false;}catch{settingsError=true;}}
 function channelUrl(slot){return normalizeInvite(settings.links?.[slot])||TELEGRAM_CHANNEL;}
 function sectionHeader(title,desc=''){return `<div class="hp-intro"><div><h1>${title}</h1>${desc?`<p class="hp-muted">${desc}</p>`:''}</div></div>`;}
 function adminTabs(){return `<div class="hp-admin-tabs hp-extra-tabs">${['quality','drafts','settings','seo'].map((v,i)=>button(v,[L('Потребує уваги','Wymaga uwagi'),L('Чернетки','Szkice'),L('Головна, Telegram і довіра','Strona główna, Telegram i zaufanie'),L('SEO та видача','SEO i wyniki')][i],c.view===v)).join('')}</div>`;}
function seoPages(){
  return [
    {key:'home',uk:'Головна',pl:'Strona główna',indexable:true},
    {key:'start',uk:'Старт',pl:'Start',indexable:false},
    {key:'catalog',uk:'Каталог',pl:'Katalog',indexable:true},
    ...categories.map((s,i)=>({key:'category:'+s,uk:'Категорія: '+labels.uk[i],pl:'Kategoria: '+labels.pl[i],cat:i,indexable:true}))
  ];
}
function seoNormalize(value){return String(value||'').toLocaleLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
function seoIssues(t,d,focus,intro){
  t=String(t||'').trim();d=String(d||'').trim();const a=[];
  if(!t)a.push(L('немає SEO-заголовка','brak tytułu SEO'));
  else if(t.length<25||t.length>65)a.push(L('заголовок поза орієнтиром 25–65 символів','tytuł poza zalecanym zakresem 25–65'));
  if(!d)a.push(L('немає SEO-опису','brak opisu SEO'));
  else if(d.length<70||d.length>170)a.push(L('опис поза орієнтиром 70–170 символів','opis poza zalecanym zakresem 70–170'));
  if(focus!==undefined){
    const phrase=seoNormalize(focus);
    if(!phrase)a.push(L('не задано цільовий пошуковий запит','brak frazy docelowej'));
    else {
      if(!seoNormalize(t).includes(phrase))a.push(L('цільовий запит відсутній у заголовку та H1','fraza nie występuje w tytule i H1'));
      if(!seoNormalize(d).includes(phrase))a.push(L('цільовий запит відсутній в описі','fraza nie występuje w opisie'));
      const copy=String(intro||'').trim();
      if(copy.length<300)a.push(L('додай корисний текст сторінки (від 300 символів)','dodaj użyteczną treść (min. 300 znaków)'));
      if(!seoNormalize(copy).includes(phrase))a.push(L('цільовий запит відсутній у тексті сторінки','fraza nie występuje w treści strony'));
    }
  }
  return a;
}
function renderSeo(){
  const ps=seoPages(),products=c.products.filter(publicProduct);
  const stockCount=cat=>c.products.filter(p=>matchesCatalogCategory(p,cat)&&Number(p.status)===0&&Number(c.stockQty(p))>0).length;
  const items=ps.flatMap(p=>['uk','pl'].map(l=>({p,l,v:catalogSeoPage(settings.seo,p.key,l),available:p.cat===undefined||stockCount(p.cat)>0})));
  const eligible=items.filter(x=>x.p.indexable&&x.available);
  const pageProblems=x=>seoIssues(x.v.title,x.v.description,x.p.indexable?x.v.focus:undefined,x.p.indexable?x.v.intro:undefined);
  const titleCounts=new Map(),descriptionCounts=new Map();
  const metadataEntries=[...eligible.map(x=>({lang:x.l,title:x.v.title,description:x.v.description})),...products.flatMap(p=>['uk','pl'].map(lang=>({lang,title:p['seoTitle'+(lang==='uk'?'Uk':'Pl')],description:p['seoDescription'+(lang==='uk'?'Uk':'Pl')]})))];
  for(const x of metadataEntries){const t=seoNormalize(x.title),d=seoNormalize(x.description),prefix=x.lang+'|';if(t)titleCounts.set(prefix+t,(titleCounts.get(prefix+t)||0)+1);if(d)descriptionCounts.set(prefix+d,(descriptionCounts.get(prefix+d)||0)+1);}
  const issuesForPage=x=>{const a=pageProblems(x);if(x.v.title&&titleCounts.get(x.l+'|'+seoNormalize(x.v.title))>1)a.push(L('повторюється SEO-заголовок','powtarza się tytuł SEO'));if(x.v.description&&descriptionCounts.get(x.l+'|'+seoNormalize(x.v.description))>1)a.push(L('повторюється SEO-опис','powtarza się opis SEO'));return a;};
  const needs=eligible.filter(x=>issuesForPage(x).length).length,ready=eligible.length-needs;
  const hidden=items.filter(x=>x.p.indexable&&!x.available).length,noindex=items.filter(x=>!x.p.indexable).length;
  const pageForms=ps.map(p=>`<details class="hp-form-section"><summary><strong>${E(p[c.lang])}</strong></summary>${['uk','pl'].map(l=>{
    const v=catalogSeoPage(settings.seo,p.key,l),entry={p,l,v,available:p.cat===undefined||stockCount(p.cat)>0};
    const problems=pageProblems(entry);
    const status=!p.indexable?L('Сторінка-перехід: noindex, у Google не просувається.','Strona przejściowa: noindex, nie jest pozycjonowana.'):
      !entry.available?L('Немає товарів у наявності — сторінка автоматично закрита від індексації до появи товару.','Brak dostępnych produktów — strona jest automatycznie wyłączona z indeksowania do czasu dodania oferty.'):
      problems.length?problems.join('; '):L('Базова перевірка пройдена: запит є в title, описі та тексті сторінки. H1 береться із заголовка.','Kontrola podstawowa zaliczona: fraza jest w title, opisie i treści. H1 korzysta z tytułu.');
    return `<div class="hp-form-grid" data-seo-group><h3>${l.toUpperCase()}</h3>
      <label class="hp-field hp-wide">${L('Цільовий пошуковий запит','Docelowa fraza wyszukiwania')}<input name="seo__${p.key}__${l}__focus" maxlength="100" value="${E(v.focus||'')}" data-seo-live></label>
      <label class="hp-field hp-wide">SEO-заголовок / Tytuł SEO<input name="seo__${p.key}__${l}__title" maxlength="80" value="${E(v.title||'')}" data-seo-live></label>
      <label class="hp-field hp-wide">SEO-опис / Opis SEO<textarea name="seo__${p.key}__${l}__description" maxlength="300" data-seo-live>${E(v.description||'')}</textarea></label>
      ${p.indexable?`<label class="hp-field hp-wide">${L('Текст сторінки для відвідувачів і Google','Treść strony dla użytkowników i Google')}<textarea name="seo__${p.key}__${l}__intro" maxlength="1600" data-seo-live>${E(v.intro||'')}</textarea><span class="hp-muted hp-small">${L('Текст відображається на сторінці. Перевірка просить від 300 символів і наявність цільового запиту.','Tekst jest widoczny na stronie. Kontrola wymaga co najmniej 300 znaków i frazy docelowej.')}</span></label>`:''}
      <p class="hp-muted" data-seo-status>${E(status)}</p></div>`;
  }).join('')}</details>`).join('');
  const productRows=products.map(p=>{
    const issues=['uk','pl'].flatMap(l=>{
      const problems=seoIssues(p['seoTitle'+(l==='uk'?'Uk':'Pl')],p['seoDescription'+(l==='uk'?'Uk':'Pl')]);
      if(titleCounts.get(l+'|'+seoNormalize(p['seoTitle'+(l==='uk'?'Uk':'Pl')]))>1)problems.push(l.toUpperCase()+': '+L('повторюється SEO-заголовок','powtarza się tytuł SEO'));
      if(descriptionCounts.get(l+'|'+seoNormalize(p['seoDescription'+(l==='uk'?'Uk':'Pl')]))>1)problems.push(l.toUpperCase()+': '+L('повторюється SEO-опис','powtarza się opis SEO'));
      if(String((l==='uk'?p.descUk:p.descPl)||'').trim().length<180)problems.push(L('короткий опис товару','krótki opis produktu'));
      return problems;
    });
    issues.push(...productContentIssues(p).map(key=>issueLabels()[key]||key));
    if(!p.images?.length)issues.push(L('немає фото для картки товару','brak zdjęcia produktu'));
    return `<article><div><strong>${E(p.name)}</strong><small>HMG-${p.id}</small><div class="hp-issue-tags">${issues.length?issues.map(i=>`<span>${E(i)}</span>`).join(''):`<span>${L('Базова перевірка пройдена','Kontrola podstawowa zaliczona')}</span>`}</div></div><button type="button" class="hp-button" data-edit="${p.id}">${c.t('edit')}</button></article>`;
  }).join('');
  content().innerHTML=`${c.adminNav('seo')}${sectionHeader(L('SEO та пошукова видача','SEO i wyniki wyszukiwania'),L('Перевіряємо не лише довжину метаданих: цільовий запит, видимий текст, унікальність заголовків і наявність товарів. Це on-page перевірка, а не прогноз позиції Google.','Sprawdzamy nie tylko długość metadanych, ale też frazę docelową, widoczną treść, unikalność tytułów i dostępność produktów. To kontrola on-page, nie prognoza pozycji w Google.'))}
  <div class="hp-quality-summary"><strong>${ready}/${eligible.length}</strong><span>${L('мовних сторінок проходять базову перевірку','wersji językowych przechodzi kontrolę podstawową')}</span></div>
  <p class="hp-muted">${hidden?L(`${hidden/2} категорії без товарів приховані від індексації; вони з’являться в sitemap автоматично після появи товару.`,`${hidden/2} kategorii bez produktów jest ukrytych przed indeksowaniem; po dodaniu produktu automatycznie trafią do sitemapy.`):''} ${noindex?L(`${noindex/2} службові сторінки мають noindex.`,`${noindex/2} stron pomocniczych ma noindex.`):''}</p>
  <form id="hp-seo-form" class="hp-form"><section class="hp-form-section"><h2>${L('Головна, каталог і категорії','Strona główna, katalog i kategorie')}</h2>${pageForms}
    <button class="hp-button hp-primary" type="submit">${L('Зберегти SEO сторінок','Zapisz SEO stron')}</button><p id="hp-seo-message" role="status"></p></section></form>
  <section class="hp-form-section"><h2>${L('Товари','Produkty')}</h2><p>${L('Перевірка шукає заповнені унікальні метадані, опис і фото. H1 та alt фото беруться з назви товару.','Kontrola sprawdza unikalne metadane, opis i zdjęcie. H1 oraz alt zdjęcia pochodzą z nazwy produktu.')}</p><div class="hp-quality-list">${productRows||L('Товарів поки немає.','Brak produktów.')}</div></section>
  <section class="hp-form-section"><h2>Google Search Console</h2><p>${L('Індексування, реальні пошукові запити й позиції тут не вигадуються: їхній статус можна перевірити у Search Console.','Indeksowanie, rzeczywiste zapytania i pozycje sprawdzisz w Search Console.')}</p><a class="hp-button" href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Google Search Console ↗</a></section>
  <p class="hp-muted">${L('Google може переписати заголовок або опис і сам обирає, які сторінки показувати. Довжини 25–65 / 70–170 символів — лише редакційні орієнтири.','Google może zmienić tytuł lub opis i sam wybiera strony do wyświetlenia. Zakresy 25–65 / 70–170 znaków to wskazówki redakcyjne.')}</p>`;
}
 function navigate(view){c.setView(view);history.replaceState(null,'',view==='finder'?'/?finder':view==='shared'?`/?selection=${shared.join(',')}`:`/?admin=${view}`);c.render();window.scrollTo(0,0);}
 function finderCTA(){return `<section class="hp-finder-cta"><div><strong>${L('Який ноутбук підійде саме тобі?','Jaki laptop będzie dla Ciebie?')}</strong><p>${L('Бюджет, задачі, розмір — підберемо до трьох моделей.','Budżet, zastosowanie, rozmiar — wybierzemy do trzech modeli.')}</p></div>${button('finder',L('Підібрати за 30 секунд','Dobierz w 30 sekund'),true)}</section>`;}
 function renderFinder(){
  const stock=c.products.filter(availableProduct);
  const consoles=categories.indexOf('game-consoles');
  const choices=[...new Set([...stock.map(p=>p.cat),consoles])].sort((a,b)=>a-b);
  if(deviceChoice===null){
    content().innerHTML=`${button('catalog',c.t('back'))}
      <section class="hp-quiz"><h1>${L('Що підбираємо?','Czego szukasz?')}</h1>
      <div class="hm-device-list">${choices.map(cat=>button('choose-device',labels[c.lang][cat],false,'data-device="'+cat+'"')).join('')}</div></section>`;
    return;
  }
  const pool=stock.filter(p=>p.cat===deviceChoice);
  if(deviceChoice===consoles&&!pool.length){
    content().innerHTML=`<section class="hp-quiz">${button('change-device',L('Змінити категорію','Zmień kategorię'))}
      <h1>${labels[c.lang][consoles]}</h1>
      <p>${L('Зараз ігрових консолей немає в наявності.','Obecnie nie mamy dostępnych konsol do gier.')}</p>
      <a class="hp-button hp-primary" href="${catalogPath(c.lang,consoles)}">${L('Переглянути консолі в каталозі','Zobacz konsole w katalogu')}</a></section>`;
    return;
  }
  const options=(key,display)=>[...new Set(pool.map(p=>p[key]).filter(Boolean))]
    .sort((a,b)=>String(a).localeCompare(String(b),c.lang,{numeric:true}))
    .map(v=>`<option value="${E(v)}" ${quiz[key]===v?'selected':''}>${E(display(v))}</option>`).join('');
  const any=L('Без обмежень','Dowolne');
  const select=(key,label,display=v=>v)=>`<label class="hp-field">${label}<select name="${key}"><option value="">${any}</option>${options(key,display)}</select></label>`;
  const condition=select('condition',c.t('condition'),c.localizedValue);
  const filtered=pool.filter(p=>!quiz.condition||quiz.condition===p.condition);
  const change=button('change-device',L('Змінити категорію','Zmień kategorię'));
  if(deviceChoice!==0){
    const tasks=[...new Set(pool.flatMap(p=>csv(p.purposes)))];
    const featureRows=p=>deviceSpecRows(p,c.lang).slice(0,6).map(([name,value])=>name+' · '+value);
    const purposeText=key=>c.t('purpose'+key[0].toUpperCase()+key.slice(1));
    const matches=filtered.filter(p=>effectivePrice(p)<=Number(quiz.budget)&&(!quiz.brand||p.brand===quiz.brand)
      &&(!quiz.task||csv(p.purposes).includes(quiz.task))
      &&(!quiz.feature||featureRows(p).includes(quiz.feature)))
      .sort((a,b)=>effectivePrice(a)-effectivePrice(b)).slice(0,3);
    const features=new Set();
    for(const product of pool){
      for(const feature of featureRows(product)){
        if(feature.length<=82)features.add(feature);
      }
    }
    const form=`<form id="hm-device-picker">
      <label class="hp-field">${L('Бюджет, zł','Budżet, zł')}<input type="number" name="budget" value="${E(quiz.budget)}" min="1" required></label>
      ${condition}${select('brand',c.t('brand'))}
      ${tasks.length?`<label class="hp-field">${L('Для яких задач','Zastosowanie')}<select name="task"><option value="">${any}</option>${tasks.map(k=>`<option value="${E(k)}" ${quiz.task===k?'selected':''}>${E(purposeText(k))}</option>`).join('')}</select></label>`:''}
      ${features.size?`<label class="hp-field">${L('Важлива характеристика','Ważna cecha')}<select name="feature"><option value="">${any}</option>${[...features].map(value=>`<option value="${E(value)}" ${quiz.feature===value?'selected':''}>${E(value)}</option>`).join('')}</select></label>`:''}
      <button type="submit" class="hp-button hp-primary">${L('Підібрати','Dobierz')}</button></form>`;
    const results=`<div class="hp-grid">${matches.map(p=>`<div class="hp-recommendation"><span>${L('У межах бюджету','W budżecie')} · ${E(quiz.feature||c.localizedValue(p.condition)||p.brand)}</span>${c.productCard(p)}</div>`).join('')||c.t('empty')}</div>`;
    content().innerHTML=`<section class="hp-quiz hp-quiz-wide">${change}<h1>${labels[c.lang][deviceChoice]}</h1>${form}${quizResults?results:''}</section>`;
    return;
  }
 const purposeOptions=['study','office','programming','editing','gaming','travel'];
 const titles=[L('Який твій бюджет?','Jaki masz budżet?'),L('Для чого потрібен ноутбук?','Do czego potrzebujesz laptopa?'),L('Який розмір зручний?','Jaki rozmiar będzie wygodny?')];
 let body='';
 if(quizResults){
 const results=rankLaptops(filtered,quiz);
 const highlighted=laptopHighlights(results,quiz);
 const highlightLabels={
  match:L('Найкраще відповідає твоїй задачі','Najlepiej pasuje do Twoich potrzeb'),
  price:L('Найнижча ціна серед моделей','Najniższa cena wśród modeli'),
  ramValue:L('Найбільше RAM за ціну','Najwięcej RAM w tej cenie'),
  compact:L('Найкомпактніший екран','Najbardziej kompaktowy ekran')
 };
 const purposeLabel=c.t('purpose'+quiz.purpose[0].toUpperCase()+quiz.purpose.slice(1));
 const compareMoney=value=>{const number=Number(value);return new Intl.NumberFormat(c.lang==='pl'?'pl-PL':'uk-UA',{minimumFractionDigits:Number.isInteger(number)?0:2,maximumFractionDigits:2}).format(number);};
 const compareFields=[
  [L('Ціна','Cena'),p=>`${compareMoney(effectivePrice(p))} zł`],
  [L('Процесор','Procesor'),p=>p.cpu||'—'],
  [L('Оперативна пам’ять','Pamięć RAM'),p=>p.ram?`${p.ram} GB`:'—'],
  [L('Накопичувач','Dysk SSD'),p=>p.ssd?`${p.ssd} GB SSD`:'—'],
  [L('Екран','Ekran'),p=>p.screen?`${p.screen}″`:'—']
 ];
 const comparison=results.length>1?`<section class='hp-finder-compare-section'><h3>${L('Коротке порівняння','Krótkie porównanie')}</h3><div class='hp-finder-compare-scroll' role='region' aria-label='${L('Порівняння моделей','Porównanie modeli')}' tabindex='0'><table class='hp-finder-compare-table'><thead><tr><th scope='col'>${L('Параметр','Parametr')}</th>${results.map(({product:p})=>`<th scope='col'>${E(p.name)}</th>`).join('')}</tr></thead><tbody>${compareFields.map(([label,value])=>`<tr><th scope='row'>${E(label)}</th>${results.map(({product:p})=>`<td>${E(value(p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`:'';
 body=`<h2>${L('Твій підбір','Twój wybór')}</h2><p>${L('До','Do')} ${E(quiz.budget)} zł · ${E(purposeLabel)}</p>${results.length?`<p class='hp-muted'>${L('Показую, чому кожна модель підійшла, і коротко порівнюю характеристики.','Zobacz, dlaczego każdy model pasuje, i porównaj najważniejsze parametry.')}</p><div class='hp-finder-results'>${results.map(({product:p,reasons})=>{const badges=highlighted.find(item=>item.product.id===p.id)?.highlights||[];const why=reasons.includes('purpose')?L('Позначений для обраної задачі й у межах бюджету.','Oznaczony do wybranego zadania i mieści się w budżecie.'):L('Відповідає бюджету та вибраному розміру екрана.','Mieści się w budżecie i pasuje do wybranego rozmiaru ekranu.');return `<div class='hp-finder-result'>${badges.length?`<div class='hp-finder-result-badges'>${badges.map(key=>`<span class='hp-finder-badge hp-finder-badge-${E(key)}'>${E(highlightLabels[key])}</span>`).join('')}</div>`:''}<p class='hp-match-reason'>${why} · ${E(p.ram)} GB RAM${p.ssd?` · ${E(p.ssd)} GB SSD`:''}${p.screen?` · ${E(p.screen)}″`:''}</p>${c.productCard(p)}</div>`}).join('')}</div>${comparison}`:`<div class='hp-empty'><h3>${L('Точного збігу поки немає','Na razie brak dokładnego dopasowania')}</h3><p>${L('Зміни бюджет або параметри. Можеш написати нам — допоможемо з підбором.','Zmień budżet lub parametry albo napisz do nas — pomożemy.')}</p><a class='hp-button hp-primary' href='https://t.me/HGM_Manager' data-track-target='telegram_contact' target='_blank' rel='noopener noreferrer'>${c.t('writeTelegram')}</a></div>`}${button('quiz-reset',L('Змінити відповіді','Zmień odpowiedzi'))}`;
 }else{body=`<div class="hp-quiz-progress" aria-label="${L('Крок','Krok')} ${quizStep+1}/3">${titles.map((_,i)=>`<span class="${i<=quizStep?'is-active':''}"></span>`).join('')}</div><p class="hp-kicker">${L('Крок','Krok')} ${quizStep+1} / 3</p><h2>${titles[quizStep]}</h2><form id="hp-quiz-form">${quizStep===0?`<label class="hp-field">${L('Максимальна ціна, zł','Maksymalna cena, zł')}<input type="number" name="budget" min="1" max="10000000" step="1" value="${E(quiz.budget)}" required></label>${condition}<div class="hp-quiz-options">${[1000,1500,2000,3000].map(v=>button('budget',`${v} zł`,false,`data-value="${v}"`)).join('')}</div>`:quizStep===1?`<fieldset class="hp-choice-grid"><legend class="hp-sr-only">${titles[1]}</legend>${purposeOptions.map(v=>`<label><input type="radio" name="purpose" value="${v}" ${quiz.purpose===v?'checked':''}><span>${c.t('purpose'+v[0].toUpperCase()+v.slice(1))}</span></label>`).join('')}</fieldset>`:`<fieldset class="hp-choice-grid"><legend class="hp-sr-only">${titles[2]}</legend>${[['any',L('Будь-який','Dowolny')],['compact',L('Компактний — до 14″','Kompaktowy — do 14″')],['large',L('Більший екран — понад 14″','Większy ekran — ponad 14″')]].map(([v,l])=>`<label><input type="radio" name="size" value="${v}" ${quiz.size===v?'checked':''}><span>${l}</span></label>`).join('')}</fieldset>`}<div class="hp-form-actions">${quizStep?button('quiz-back',L('Назад','Wstecz')):''}<button class="hp-button hp-primary" type="submit">${quizStep===2?L('Показати моделі','Pokaż modele'):L('Далі','Dalej')}</button></div></form>`;}
 content().innerHTML=`${change}<section class="hp-quiz ${quizResults?'hp-quiz-wide':''}">${body}</section>`;
 }
 function remember(id){if(c.admin)return;recent=[id,...recent.filter(v=>v!==id)].slice(0,8);c.writeLocal('hmg-recent-products',recent);}
 function recentBlock(){const items=recent.filter(id=>id!==c.selected||c.view!=='detail').map(id=>c.products.find(p=>p.id===id&&availableProduct(p))).filter(Boolean).slice(0,8);if(!items.length)return '';
 return `<section class="hp-home-section hp-recent"><div class="hp-section-title"><h2>${L('Нещодавно переглянуті','Ostatnio oglądane')}</h2>${button('clear-recent',L('Очистити','Wyczyść'))}</div><div class="hp-grid">${items.map(c.productCard).join('')}</div></section>`;}
 function renderShared(){const items=shared.map(id=>c.products.find(p=>p.id===id&&publicProduct(p))).filter(Boolean), missing=shared.length-items.length;
 content().innerHTML=`${sectionHeader(L('З тобою поділилися вибором','Udostępniona lista'),L('Ціни та наявність актуальні на момент відкриття.','Ceny i dostępność są aktualne w chwili otwarcia.'))}${missing?`<p class="hp-note">${L('Деякі товари з цього списку вже недоступні.','Niektóre produkty z tej listy są już niedostępne.')}</p>`:''}${items.length?`<div class="hp-grid">${items.map(p=>`<section>${availableProduct(p)?c.productCard(p):`<article class="hp-shared-unavailable"><h3>${E(p.name)}</h3><p>${c.t('statuses')[p.status]}</p><button type="button" class="hp-button" data-detail="${p.id}">${c.t('cardDetails')}</button></article>`}</section>`).join('')}</div>${button('shared-add',L('Додати доступні товари до мого вибору','Dodaj dostępne produkty do mojej listy'),true)}`:`<p class="hp-empty">${L('У списку немає доступних товарів.','Brak dostępnych produktów na liście.')}</p>`}${button('catalog',c.t('continue'))}`;
 }
 let photoFailures=new Set(),photoChecking=false,photoChecked=false;
 async function checkPhotos(){
  if(photoChecking)return;photoChecking=true;photoChecked=false;photoFailures.clear();renderQuality();
  const tasks=c.products.filter(p=>[0,3].includes(p.status)).flatMap(p=>(p.images||[]).map(path=>({id:p.id,path})));
  let cursor=0;await Promise.all(Array.from({length:4},async()=>{while(cursor<tasks.length){const task=tasks[cursor++];const ok=await new Promise(resolve=>{const img=new Image();const timer=setTimeout(()=>{img.src="";resolve(false);},10000);img.onload=()=>{clearTimeout(timer);resolve(img.naturalWidth>0);};img.onerror=()=>{clearTimeout(timer);resolve(false);};img.src=c.db.photoUrl(task.path);});if(!ok)photoFailures.add(task.id);}}));
  photoChecking=false;photoChecked=true;if(c.view==="quality"&&c.admin)renderQuality();
 }
 function renderQuality(){
 const labels=issueLabels();
 const items=c.products.filter(p=>[0,3,4,5].includes(Number(p.status))).map(p=>{
  const state=productReadiness(p);
  if(photoFailures.has(p.id))state.issues.push('broken');
  return {p,...state};
 });
 const urgent=items.filter(x=>x.issues.length).sort((a,b)=>b.issues.length-a.issues.length);
 const advisory=items.filter(x=>x.advisories.length);
 const row=(item,keys)=>`<article><div><strong>${E(item.p.name)}</strong><small>HMG-${item.p.id} · ${c.t('statuses')[item.p.status]}</small><div class="hp-issue-tags">${keys.map(key=>`<span>${E(labels[key]||key)}</span>`).join('')}</div></div><button type="button" class="hp-button" data-edit="${item.p.id}">${c.t('edit')}</button></article>`;
 content().innerHTML=`${c.adminNav('quality')}${sectionHeader(L('Готовність товарів','Gotowość produktów'),L('Спочатку виправ ціну, наявність і основні дані. Додаткові підказки винесені окремо.','Najpierw sprawdź cenę, dostępność i podstawowe dane. Dodatkowe wskazówki są osobno.'))}
 ${proofQueue(c.products,c)}
 ${button('check-photos',photoChecking?L('Перевіряю фото…','Sprawdzam zdjęcia…'):L('Перевірити завантаження фото','Sprawdź ładowanie zdjęć'),false,photoChecking?'disabled':'')}
 <p class="hp-muted">${photoChecked?L('Перевірку фото завершено. Тимчасову помилку перевір перед заміною зображення.','Sprawdzono zdjęcia. Przed wymianą potwierdź, czy błąd nie jest chwilowy.'):L('Завантаження фото перевіряється за кнопкою. Джерело фото й посилання на Telegram можна доповнити окремо.','Ładowanie zdjęć sprawdzamy po kliknięciu. Źródło zdjęć i link Telegram możesz uzupełnić osobno.')}</p>
 <div class="hp-quality-summary"><strong>${urgent.length}</strong><span>${L('карток потребують перевірки основних даних','kart wymaga sprawdzenia podstawowych danych')}</span></div>
 <div class="hp-quality-list">${urgent.map(item=>row(item,item.issues)).join('')||`<p>${L('Основні дані заповнені.','Podstawowe dane są uzupełnione.')}</p>`}</div>
 <details class="hp-form-section"><summary><strong>${L('Додаткові підказки','Dodatkowe wskazówki')} · ${advisory.length}</strong></summary><p class="hp-muted">${L('Ці підказки допомагають доповнити картки. Вони не означають помилку ціни чи наявності.','Te wskazówki pomagają uzupełnić karty. Nie oznaczają błędnej ceny ani dostępności.')}</p><div class="hp-quality-list">${advisory.map(item=>row(item,item.advisories)).join('')||`<p>${L('Немає додаткових підказок.','Brak dodatkowych wskazówek.')}</p>`}</div></details>`;
}
 function renderSettings(){const slots=slotLabels(), trusts=trustLabels();
 const editorContext={lang:c.lang,esc:E,photoUrl:c.db.photoUrl};
 const homepageEditor=renderHomepageEditor(c.products,settings.homepage,editorContext);
 content().innerHTML=`${c.adminNav('settings')}${sectionHeader(L('Головна, Telegram і довіра','Strona główna, Telegram i zaufanie'))}${settingsError?`<p role="alert">${L('Не вдалося завантажити налаштування. Онови їх перед редагуванням.','Nie udało się załadować ustawień. Odśwież je przed edycją.')}</p>${button('reload-settings',L('Повторити','Ponów'))}`:`<form id="hp-settings-form" class="hp-form">${homepageEditor}<section class="hp-form-section"><h2>${L('Запрошення в Telegram','Zaproszenia do Telegrama')}</h2><p>${L('У Telegram: профіль каналу → Редагувати → Запрошувальні посилання. Створи окреме посилання для кожного місця й встав сюди. Порожнє поле використовує основну адресу каналу.','W Telegramie: profil kanału → Edytuj → Linki zaproszeń. Utwórz osobny link dla każdego miejsca i wklej tutaj. Puste pole używa głównego adresu kanału.')}</p><p class="hp-muted">${L('Натискання видно в аналітиці сайту. Фактичні приєднання — у статистиці запрошувальних посилань Telegram.','Kliknięcia widać w analityce strony. Faktyczne dołączenia — w statystykach linków zaproszeń Telegrama.')}</p><div class="hp-form-grid">${LINK_SLOTS.map(k=>`<label class="hp-field">${slots[k]}<input name="link_${k}" type="url" maxlength="300" placeholder="https://t.me/+…" value="${E(settings.links?.[k]||'')}"></label>`).join('')}</div></section><section class="hp-form-section"><h2>${L('Умови для покупців','Warunki dla kupujących')}</h2><p>${L('Заповни фактичні умови українською й польською. Вони з’являться на головній і в картках товарів. Якщо поле порожнє, залишається поточний текст.','Wpisz rzeczywiste warunki po ukraińsku i polsku. Pojawią się na stronie głównej i przy produktach. Puste pole zachowuje dotychczasowy tekst.')}</p>${TRUST_SECTIONS.map(k=>`<fieldset class="hp-trust-editor"><legend>${trusts[k]}</legend><div class="hp-form-grid">${['uk','pl'].map(l=>`<label class="hp-field">${l==='uk'?'Українська':'Polski'}<textarea name="trust_${k}_${l}" maxlength="2000" rows="4">${E(settings.trust?.[k]?.[l]||'')}</textarea></label>`).join('')}</div></fieldset>`).join('')}</section><p id="hp-settings-message" role="status"></p><button type="submit" class="hp-button hp-primary">${c.t('save')}</button></form>`}`;
 mountHomepageEditor(q('[data-home-editor]'),c.products,editorContext);
 }
 function trustBlock(product=null){
   const terms=Object.fromEntries(TRUST_SECTIONS.map(k=>[k,settings.trust?.[k]?.[c.lang]?.trim()||c.t('trust'+k[0].toUpperCase()+k.slice(1)+'Text')]));
   return purchaseGuide(product,c,terms,trustLabels());
 }
 function renderPlacements(){const events=c.analyticsEvents.filter(e=>e.event_type==='telegram_click'&&e.destination==='telegram_channel'),labels=slotLabels();return `<section class="hp-stat-panel hp-placements"><h3>${L('Звідки переходять у канал','Skąd przechodzą do kanału')}</h3><p>${L('Натискання за вибраний період, серед відвідувачів зі згодою на аналітику. Це переходи, а не підтверджені підписки. Старі події без позначки місця винесено окремо.','Kliknięcia w wybranym okresie wśród odwiedzających ze zgodą na analitykę. To przejścia, nie potwierdzone subskrypcje. Starsze zdarzenia bez oznaczenia miejsca są osobno.')}</p><div class="hp-table-scroll"><table><thead><tr><th>${L('Місце','Miejsce')}</th><th>${L('Кліки','Kliknięcia')}</th><th>${L('Відвідувачі','Odwiedzający')}</th><th>${L('Джерела','Źródła')}</th></tr></thead><tbody>${[...LINK_SLOTS,''].map(slot=>{const rows=events.filter(e=>(e.placement||'')===slot),sources={};rows.forEach(e=>{const key=e.traffic_source||'direct';sources[key]=(sources[key]||0)+1;});return `<tr><th>${labels[slot]||L('Раніше, без позначки','Starsze, bez oznaczenia')}</th><td>${rows.length}</td><td>${new Set(rows.map(e=>e.visitor_id)).size}</td><td>${Object.entries(sources).map(([k,v])=>`${E(k)}: ${v}`).join(' · ')||'—'}</td></tr>`;}).join('')}</tbody></table></div>${button('settings',L('Налаштувати посилання','Ustaw linki'))}</section>`;}
 async function renderDraftList(){const user=c.db.currentUserId;content().innerHTML=`${c.adminNav('drafts')}${sectionHeader(L('Чернетки на цьому пристрої','Szkice na tym urządzeniu'),L('Текст і вибрані фото зберігаються у цьому браузері окремо для твого облікового запису. Очищення даних браузера видалить їх.','Tekst i zdjęcia są zapisane w tej przeglądarce osobno dla Twojego konta. Wyczyszczenie danych przeglądarki je usunie.'))}<div id="hp-draft-list">${c.t('loading')}</div>`;
 try{const rows=await drafts.listDrafts(user);if(c.view!=='drafts'||c.db.currentUserId!==user)return;q('#hp-draft-list').innerHTML=rows.map(d=>`<article class="hp-draft-row"><div><strong>${E(d.values.name||L('Новий товар','Nowy produkt'))}</strong><small>${new Date(d.savedAt).toLocaleString(c.lang==='pl'?'pl-PL':'uk-UA')}</small></div>${button('open-draft',L('Продовжити','Kontynuuj'),false,`data-id="${d.id||''}"`)}${button('delete-draft',c.t('delete'),false,`data-id="${d.id||''}"`)}</article>`).join('')||`<p>${L('Немає незавершених чернеток.','Brak niedokończonych szkiców.')}</p>`;}catch{if(q('#hp-draft-list'))q('#hp-draft-list').textContent=L('Браузер не дозволив доступ до чернеток.','Przeglądarka nie pozwoliła na dostęp do szkiców.');}}
 async function loadVersions(id){versionProduct=c.products.find(p=>p.id===id);versions=[];versionError=false;versionLoading=true;navigate('versions');try{versions=await c.db.listVersions(id);}catch{versionError=true;}finally{versionLoading=false;if(c.view==='versions')c.render();}}
 function renderVersions(){content().innerHTML=`${c.adminNav('versions')}${sectionHeader(L('Історія версій','Historia wersji'),E(versionProduct?.name||''))}${versionLoading?c.t('loading'):versionError?`<p role="alert">${c.t('error')}</p>${button('versions',L('Повторити','Ponów'),false,`data-id="${versionProduct?.id}"`)}`:`<p>${L('Останні 50 збережень. Відновлення повертає назву, ціну, статус, фото й характеристики та створює новий запис в історії.','Ostatnie 50 zapisów. Przywrócenie odtwarza nazwę, cenę, status, zdjęcia i parametry oraz tworzy nowy wpis w historii.')}</p>${versions.map((v,i)=>{const p=fromRow(v.snapshot);return `<article class="hp-version-row"><div><strong>${new Date(v.saved_at).toLocaleString(c.lang==='pl'?'pl-PL':'uk-UA')}</strong><p>${E(p.name)} · ${effectivePrice(p)} zł · ${c.t('statuses')[p.status]}</p><details><summary>${L('Переглянути дані','Zobacz dane')}</summary><div class="hp-version-data"><p>${E(p.condition)} · ${E(p.warranty)}</p><p>${E([p.cpu,p.ram&&p.ram+' GB RAM',p.ssd&&p.ssd+' GB',p.gpu,p.screen].filter(Boolean).join(' · '))}</p><p>${E(p.descUk)}</p><p>${E(p.descPl)}</p><div class="hp-version-images">${(p.images||[]).map(path=>`<img src="${E(c.db.photoUrl(path))}" alt="${E(p.name)}" loading="lazy">`).join('')}</div></div></details></div>${i===0?`<span>${L('Поточна','Aktualna')}</span>`:button('restore-version',L('Відновити цю версію','Przywróć tę wersję'),false,`data-id="${v.id}"`)}</article>`;}).join('')}`}`;}
 function readForm(){const form=q('#hp-form');if(!form)return null;return {...draftValues(new FormData(form)),id:c.editId,updated_at:editorBase};}
 function draftStatus(text,error=false){const el=q('#hp-draft-status');if(el){el.textContent=text;el.classList.toggle('hp-draft-error',error);}}
 function captureDraft(){clearTimeout(draftTimer);const values=readForm();if(!c.admin||!values||!dirty||draftPending)return draftChain;const user=c.db.currentUserId,id=c.editId,generation=editGeneration;
 const images=c.images.map(p=>typeof p==='string'?p:{blob:p.blob});draftStatus(L('Зберігаємо чернетку…','Zapisywanie szkicu…'));
 const job=()=>drafts.saveDraft(user,id,{values,images,baseUpdatedAt:editorBase}).then(()=>{if(generation===editGeneration){draftError=false;draftStatus(L('Чернетку збережено лише на цьому пристрої. Щоб оновити сайт, натисни «Зберегти в базу».','Szkic zapisany tylko na tym urządzeniu. Aby zaktualizować stronę, kliknij „Zapisz w bazie”.'));}}).catch(()=>{if(generation===editGeneration){draftError=true;draftStatus(L('Чернетку не збережено: перевір вільне місце та дозвіл браузера.','Nie zapisano szkicu: sprawdź miejsce i uprawnienia przeglądarki.'),true);}});
 draftChain=draftChain.then(job,job);return draftChain;
 }
 function changed(){if(restoring||!q('#hp-form'))return;dirty=true;if(draftPending){draftStatus(L('Спочатку віднови або відкинь попередню чернетку.','Najpierw przywróć lub odrzuć poprzedni szkic.'),true);return;}draftStatus(L('Є правки, ще не збережені в базу. Натисни «Зберегти в базу».','Zmiany nie są jeszcze zapisane w bazie. Kliknij „Zapisz w bazie”.'));clearTimeout(draftTimer);draftTimer=setTimeout(captureDraft,450);}
 function fillForm(values){restoring=true;c.formCategory(Number(values.cat||0),values);const form=q('#hp-form');for(const el of form.elements){if(!el.name||el.type==='file')continue;if(el.type==='checkbox')el.checked=csv(values[el.name]).includes(el.value);else if(values[el.name]!==undefined)el.value=el.name==='customSpecs'?customSpecsText(values[el.name]):String(values[el.name]);}restoring=false;}
 async function formReady(p){const form=q('#hp-form');if(!form||form===editorForm)return;editorForm=form;editorBase=p.updated_at||null;draftPending=null;dirty=false;draftError=false;const generation=++editGeneration;
 form.insertAdjacentHTML('afterbegin',`<div class="hp-draft-tools"><span id="hp-draft-status" role="status">${L('Автоматично зберігається лише чернетка на пристрої. Правки на сайт — кнопкою «Зберегти в базу».','Automatycznie zapisuje się tylko szkic na urządzeniu. Zmiany na stronie — przyciskiem „Zapisz w bazie”.')}</span><button type="submit" class="hp-button hp-primary">${L('Зберегти в базу','Zapisz w bazie')}</button>${button('preview',L('Переглянути перед публікацією','Podgląd przed publikacją'))}${p.id?button('versions',L('Історія версій','Historia wersji'),false,`data-id="${p.id}"`):''}</div><div id="hp-draft-restore"></div>`);
 q('#hp-upload')?.insertAdjacentHTML('afterend','<small class="hm-photo-advice">'+L('Зніми пристрій з обох боків, увімкнений екран, порти, сліди використання й комплект. Приховай серійні номери та особисті дані.','Pokaż obie strony urządzenia, włączony ekran, porty, ślady użytkowania i akcesoria. Zasłoń numery seryjne i dane osobowe.')+'</small>');
 const media=form.querySelector('input[name="telegramPost"]')?.closest('.hp-field');media?.insertAdjacentHTML('afterend',`<label class="hp-field hp-wide">${L('Які фото показано','Jakie zdjęcia pokazujesz')}<select name="photoKind">${Object.entries(photoLabels()).map(([v,l])=>`<option value="${v}" ${p.photoKind===v?'selected':''}>${l}</option>`).join('')}</select></label>`);
 try{const saved=await drafts.readDraft(c.db.currentUserId,p.id);if(generation!==editGeneration||q('#hp-form')!==form)return;if(saved){draftPending=saved;q('#hp-draft-restore').innerHTML=`<div class="hp-draft-banner"><strong>${L('Є незавершена чернетка','Jest niedokończony szkic')}</strong><span>${new Date(saved.savedAt).toLocaleString(c.lang==='pl'?'pl-PL':'uk-UA')}</span>${saved.baseUpdatedAt!==editorBase&&p.id?`<p>${L('Опублікований товар змінився після створення чернетки. Перед збереженням перевір актуальні дані.','Opublikowany produkt zmienił się po utworzeniu szkicu. Sprawdź aktualne dane przed zapisaniem.')}</p>`:''}${button('resume-draft',L('Відновити чернетку','Przywróć szkic'),true)}${button('discard-draft',L('Відкинути чернетку','Odrzuć szkic'))}</div>`;}}catch{draftError=true;draftStatus(L('Автозбереження недоступне у цьому браузері.','Autozapis niedostępny w tej przeglądarce.'),true);}
 }
 async function afterSave(){clearTimeout(draftTimer);await draftChain;await drafts.removeDraft(c.db.currentUserId,c.editId).catch(()=>{});dirty=false;draftPending=null;editorForm=null;editGeneration++;}
 function beforeLeave(){return captureDraft();}
 function preview(){const p=readForm();if(!p)return;const issues=productIssues({...p,images:c.images});const dialog=document.createElement('dialog');dialog.className='hp-preview-dialog';dialog.innerHTML=`<div class="hp-preview-head"><h2>${L('Попередній перегляд','Podgląd')}</h2>${button('close-preview',L('Закрити','Zamknij'))}</div><p class="hp-muted">${L('Товар ще не опубліковано.','Produkt nie został jeszcze opublikowany.')}</p><div class="hp-preview-layout"><div class="hp-preview-images">${c.images.map(p=>`<img src="${E(typeof p==='string'?c.db.photoUrl(p):p.url)}" alt="${L('Фото товару','Zdjęcie produktu')}">`).join('')}</div><div><h2>${E(p.name||L('Назва товару','Nazwa produktu'))}</h2><strong class="hp-money">${effectivePrice({...p,price:Number(p.price)||0})} zł</strong><p>${deviceSpecRows(p,c.lang).slice(0,5).map(([label,value])=>E(label)+": "+E(value)).join(" · ")}</p><p>${E(p.condition)} · ${E(p.warranty)}</p><p>${photoLabels()[p.photoKind||'']}</p><p class="hp-description">${E(c.lang==='pl'?p.descPl:p.descUk)}</p></div></div>${issues.length?`<p class="hp-note">${issues.map(k=>issueLabels()[k]).join(' · ')}</p>`:''}`;c.root.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();}
 function renderTelegramBanner(){
  let banner=q('#hm-telegram-banner');
  if(!banner){banner=document.createElement('aside');banner.id='hm-telegram-banner';banner.className='hm-top-banner';q('#hp-categories')?.after(banner);}
  const publicView=['home','catalog','detail','start','finder','shared','compare','cart'].includes(c.view);
  banner.hidden=!publicView;
  if(!publicView){banner.innerHTML='';return;}
  const slot=c.view==='start'?'start':c.view==='detail'?'product':'catalog';
  banner.setAttribute('aria-label',L('Переваги Telegram-каналу','Korzyści kanału Telegram'));
  banner.innerHTML=`<a href="${E(channelUrl(slot))}" target="_blank" rel="noopener noreferrer" data-track-target="telegram_channel" data-track-placement="${slot}"><svg class="hm-banner-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg><span class="hm-banner-copy"><strong>${L('Унікальні пропозиції та безкоштовна доставка','Wyjątkowe oferty i bezpłatna dostawa')}</strong><span>${L('Для підписників нашого Telegram-каналу','Dla subskrybentów naszego kanału Telegram')}</span></span><span class="hm-banner-cta">${L('Підписатися','Dołącz do kanału')} <span aria-hidden="true">↗</span></span></a>`;
 }
 function renderTelegramReportPanel(){
 const state=telegramReportState,config=state.config,ready=!!config&&!state.loading&&!state.error;
 const status=state.loading?L('Завантажую стан…','Wczytuję status…'):state.error?L('Не вдалося завантажити стан. Повтори перевірку.','Nie udało się wczytać statusu. Spróbuj ponownie.'):config?.configured?(!config.recipientVerified?L('Налаштовано · перевір підключення','Skonfigurowano · sprawdź połączenie'):config.enabled?L('Налаштовано · щодня о 09:00','Skonfigurowano · codziennie o 09:00'):L('Налаштовано · відправка вимкнена','Skonfigurowano · wysyłka wyłączona')):L('Не налаштовано','Nie skonfigurowano');
 const deliveryLabels={pending:L('У черзі','W kolejce'),preparing:L('Готується','W przygotowaniu'),sending:L('Надсилається','Wysyłanie'),sent:L('Надіслано','Wysłano'),retry:L('Повторна спроба запланована','Zaplanowano ponowną próbę'),failed:L('Помилка доставки','Błąd wysyłki'),uncertain:L('Доставку треба перевірити','Sprawdź dostarczenie')};
 const last=config?.lastDelivery,date=last?.sentAt?new Intl.DateTimeFormat(c.lang==='pl'?'pl-PL':'uk-UA',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Warsaw'}).format(new Date(last.sentAt)):'';
 const canConfigure=ready&&config.canConfigure!==false;
 return `<section id="hm-telegram-report-settings" class="hp-form-section"><h2>${L('Щоденний звіт у Telegram','Codzienny raport Telegram')}</h2><p>${L('Короткий звіт за завершений учорашній день: трафік, перегляди товарів, кліки замовлення, головний товар і підказки. Час — Europe/Warsaw.','Krótki raport za zakończony wczorajszy dzień: ruch, wyświetlenia produktów, kliknięcia zamówień, główny produkt i wskazówki. Czas — Europe/Warsaw.')}</p><p role="status"><strong>${E(status)}</strong></p>${config?.botUsername&&/^[A-Za-z0-9_]{5,32}$/.test(config.botUsername)?`<p><a class="hp-button" href="https://t.me/${E(config.botUsername)}" target="_blank" rel="noopener noreferrer">${L('Відкрити свого бота','Otwórz swojego bota')} ↗</a></p>`:''}${last?`<p class="hp-muted">${L('Остання доставка','Ostatnia wysyłka')}: ${E(last.reportDate||'')} · ${E(deliveryLabels[last.status]||last.status||'')}${date?' · '+E(date):''}${last.lastError?' · '+E(last.lastError):''}</p>`:''}
 ${canConfigure?`<form id="hm-telegram-report-form" class="hp-form"><div class="hp-form-grid"><label class="hp-field">${L('Токен твого Telegram-бота','Token Twojego bota Telegram')}<input type="password" name="telegram_report_token" autocomplete="new-password" maxlength="160" placeholder="${config.configured?L('Залиш порожнім, щоб зберегти поточний','Pozostaw puste, aby zachować obecny'):'123456789:…'}"></label><label class="hp-field">${L('ID твого приватного чату з ботом','ID Twojego prywatnego czatu z botem')}<input type="text" name="telegram_report_chat" inputmode="numeric" autocomplete="off" maxlength="30" placeholder="${config.configured?L('Порожнє поле збереже поточний ID','Puste pole zachowa obecne ID'):'123456789'}"></label></div><p class="hp-muted">${L('Створи власного бота через @BotFather, відкрий його приватний чат і натисни Start. Внеси токен та ID свого чату. Збережені значення не показуються в адмінці.','Utwórz własnego bota przez @BotFather, otwórz jego prywatny czat i naciśnij Start. Wpisz token i ID swojego czatu. Zapisane wartości nie są wyświetlane w panelu.')}</p><label class="hp-check"><input type="checkbox" name="telegram_report_enabled" ${config.enabled?'checked':''}><span>${L('Надсилати щодня о 09:00 за часом Варшави','Wysyłaj codziennie o 09:00 czasu Warszawy')}</span></label><button type="submit" class="hp-button hp-primary">${L('Зберегти налаштування звіту','Zapisz ustawienia raportu')}</button></form><div class="hp-form-actions">${button('telegram-report-test',L('Перевірити підключення','Sprawdź połączenie'),false,config.configured?'':'disabled')}${button('telegram-report-send',L('Надіслати доступний звіт','Wyślij dostępny raport'),false,config.configured&&config.recipientVerified?'':'disabled')}</div>`:ready?`<p class="hp-muted">${L('Налаштування бота доступні власнику магазину.','Ustawienia bota są dostępne właścicielowi sklepu.')}</p>`:''}
 ${button('telegram-report-reload',L('Оновити стан','Odśwież status'),false,state.loading?'disabled':'')}<p id="hm-telegram-report-message" role="status">${E(state.message||'')}</p>${state.preview?`<details class="hp-form-section" open><summary>${L('Попередній перегляд звіту','Podgląd raportu')}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${E(state.preview)}</pre></details>`:''}</section>`;
}
 async function refreshTelegramReport(){
 if(!c.admin||c.view!=='settings')return;
 telegramReportState.loading=true;telegramReportState.error=false;
 q('#hm-telegram-report-settings')?.outerHTML&&(q('#hm-telegram-report-settings').outerHTML=renderTelegramReportPanel());
 try{telegramReportState.config=await c.db.getTelegramReportSettings();}
 catch{telegramReportState.error=true;}
 finally{telegramReportState.loading=false;if(c.admin&&c.view==='settings'&&q('#hm-telegram-report-settings'))q('#hm-telegram-report-settings').outerHTML=renderTelegramReportPanel();}
}
 async function runTelegramReport(action){
 if(!c.admin)return;
 telegramReportState.message='';telegramReportState.preview='';
 await c.run(async()=>{
  try{
   const result=action==='test'?await c.db.testTelegramReport():await c.db.sendTelegramReport();
   telegramReportState.message=action==='test'?L('Підключення перевірено. Попередній перегляд нижче.','Połączenie sprawdzone. Podgląd znajduje się poniżej.'):L('Запит на звіт виконано. Перевір останню доставку нижче.','Żądanie raportu wykonane. Sprawdź ostatnią wysyłkę poniżej.');
   if(action==='test'&&typeof result?.preview==='string')telegramReportState.preview=result.preview.slice(0,6000);
  }catch{telegramReportState.message=L('Не вдалося виконати запит. Перевір токен, приватний чат із ботом і стан доставки.','Nie udało się wykonać żądania. Sprawdź token, prywatny czat z botem i status wysyłki.');}
 });
}
 function renderPromotion(){
 const p=activeHomePromotion(c.products);
 if(!p)return '';
 const state=promotionState(p),price=effectivePrice({...p,promoBundle:''}),money=value=>new Intl.NumberFormat(c.lang==='pl'?'pl-PL':'uk-UA',{maximumFractionDigits:0}).format(value);
 const title=c.lang==='pl'?p.promoTitlePl:p.promoTitleUk;
 const date=new Intl.DateTimeFormat(c.lang==='pl'?'pl-PL':'uk-UA',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'}).format(state.endsAt);
 return `<section class="hp-home-section hm-weekly-offer" aria-labelledby="hm-weekly-offer-title" data-promo-id="${p.id}"><div class="hm-weekly-offer-copy"><span class="hp-kicker">${L('ОБМЕЖЕНА ПРОПОЗИЦІЯ','OFERTA CZASOWA')}</span><h2 id="hm-weekly-offer-title">${E(title||L('Пропозиція тижня','Oferta tygodnia'))}</h2><h3>${E(p.name)}</h3><div class="hm-weekly-offer-prices"><del>${money(Number(p.price))} zł</del><strong>${money(price)} zł</strong></div><p class="hm-weekly-offer-saving">${L('Економія','Oszczędzasz')}: ${money(Number(p.price)-price)} zł</p><div class="hm-weekly-offer-countdown"><span>${L('Акція до','Oferta do')} <time datetime="${E(new Date(state.endsAt).toISOString())}">${E(date)}</time> · ${L('час Варшави','czas Warszawy')}</span><strong data-promo-countdown aria-label="${L('До завершення акції','Do końca oferty')}"></strong></div>${p.promoBundle==='true'?`<button type="button" class="hp-button hm-telegram-order" data-grow="promo-terms" data-id="${p.id}">${L('Умови акції','Warunki promocji')}</button>`:`<button type="button" class="hp-button hm-telegram-order" data-order-one="${p.id}">${c.icon('send')}${L('Замовити в Telegram','Zamów w Telegramie')}</button>`}<button type="button" class="hp-button" data-detail="${p.id}">${L('Детальніше про товар','Szczegóły produktu')}</button></div><div class="hm-weekly-offer-media"><div class="hp-photo">${p.images?.[0]?`<img src="${E(c.db.photoUrl(p.images[0]))}" alt="${E(p.name)}" width="640" height="480" loading="lazy" decoding="async">`:''}</div></div></section>`;
}
 function renderStartPromotion(){
  const p=activeHomePromotion(c.products);
  if(!p)return '';
  const price=effectivePrice({...p,promoBundle:''});
  const title=(c.lang==='pl'?p.promoTitlePl:p.promoTitleUk)||L('Акція обмежена в часі','Oferta ograniczona w czasie');
  const money=value=>new Intl.NumberFormat(c.lang==='pl'?'pl-PL':'uk-UA',{maximumFractionDigits:0}).format(value);
  return `<aside class="hm-start-promotion" data-promo-id="${p.id}" aria-label="${E(L('Акція з таймером','Promocja z licznikiem'))}"><span class="hm-start-promotion-label">${L('ОБМЕЖЕНА ПРОПОЗИЦІЯ','OFERTA CZASOWA')}</span><h2>${E(title)}</h2><p>${E(p.name)}</p><div class="hm-start-promotion-bottom"><span class="hm-start-promotion-prices"><del>${money(Number(p.price))} zł</del><strong>${money(price)} zł</strong></span><span class="hm-start-promotion-clock" data-promo-countdown aria-label="${L('До завершення акції','Do końca oferty')}"></span></div>${p.promoBundle==='true'?`<button type="button" class="hp-button hm-start-promotion-link" data-grow="promo-terms" data-id="${p.id}">${L('Умови акції','Warunki promocji')}</button>`:`<a class="hm-start-promotion-link" href="${productPath(p,c.lang)}">${L('Переглянути акцію','Zobacz promocję')} ${c.icon('arrow-right')}</a>`}</aside>`;
 }

 function bundleNotice(p){
  const price=effectivePrice({...p,promoBundle:''});
  return `<button type="button" class="hp-button" style="white-space:normal;text-align:left;color:#5a2686;background:#f3e8ff;border:1px solid #c9a4e7" data-grow="promo-terms" data-id="${p.id}">${E(L('AirPods Pro 3 за '+price+' zł при купівлі будь-якого товару Apple · Умови акції','AirPods Pro 3 za '+price+' zł przy zakupie dowolnego produktu Apple · Warunki promocji'))}</button>`;
 }
 function showPromotionTerms(id){
  const p=activeHomePromotion(c.products.filter(item=>item.id===id));if(!p)return;
  q('#hm-promo-terms')?.remove();
  const dialog=document.createElement('dialog');dialog.id='hm-promo-terms';
  dialog.style.cssText='max-width:520px;width:calc(100% - 32px);max-height:85dvh;overflow:auto;padding:24px;border:1px solid #c9a4e7;border-radius:20px;background:#fff;color:#25212e;box-shadow:0 20px 70px #0006';
  const date=new Intl.DateTimeFormat(c.lang==='pl'?'pl-PL':'uk-UA',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'}).format(promotionState(p).endsAt);
  dialog.innerHTML=`<h2 style="margin-top:0">${L('Умови акції AirPods','Warunki promocji AirPods')}</h2><p style="font-size:20px;font-weight:800">${L('100 zł — при купівлі будь-якого товару Apple','100 zł — przy zakupie dowolnego produktu Apple')}</p><p>${L('Придбай будь-який товар Apple у Hugo Media та додай AirPods Pro 3 до цього самого замовлення за 100 zł. Акція діє на всю продукцію Apple, зокрема iPhone, iPad і Mac. Окремо, без іншого товару Apple, навушники за 100 zł не продаються.','Kup dowolny produkt Apple w Hugo Media i dodaj AirPods Pro 3 do tego samego zamówienia za 100 zł. Promocja obejmuje wszystkie produkty Apple, w tym iPhone, iPad i Mac. Słuchawki osobno, bez innego produktu Apple, nie są sprzedawane za 100 zł.')}</p><p><strong>${L('Окремо навушники коштують','Słuchawki osobno kosztują')} ${E(String(p.price))} zł.</strong></p><p>${L('Акція діє до','Promocja trwa do')} ${E(date)} (${L('час Варшави','czas Warszawy')}).</p><div style="display:flex;flex-wrap:wrap;gap:10px"><a class="hp-button hp-primary" href="/${c.lang}/catalog/apple">${L('Обрати техніку Apple','Wybierz produkt Apple')}</a><a class="hp-button" href="https://t.me/HGM_Manager" target="_blank" rel="noopener noreferrer">${L('Запитати в Telegram','Zapytaj w Telegramie')}</a><button type="button" class="hp-button" data-grow="close-promo-terms">${L('Закрити','Zamknij')}</button></div>`;
  c.root.appendChild(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 function renderBundleNotices(){
  const p=activeHomePromotion(c.products);if(!p||p.promoBundle!=='true')return;
  const eligible=item=>item.id===p.id||String(item.brand).trim().toLowerCase()==='apple';
  const notice=item=>item.id===p.id?bundleNotice(p):`<button type="button" class="hp-button hm-bundle-notice" data-grow="promo-terms" data-id="${p.id}">${p.images?.[0]?`<img src="${E(c.db.photoUrl(p.images[0]))}" alt="" width="44" height="44" loading="lazy">`:''}<span class="hm-bundle-copy"><strong>${L('+ AirPods за 100 zł','+ AirPods za 100 zł')}</strong><span>${L('З цим товаром','Z tym produktem')}</span></span><span class="hm-bundle-terms">${L('Умови ↗','Warunki ↗')}</span></button>`;
  for(const item of c.products.filter(eligible)){
   for(const link of c.root.querySelectorAll('a[data-detail="'+item.id+'"]')){
    const card=link.closest('.hp-product');
    if(card&&!card.querySelector('[data-grow="promo-terms"]'))card.querySelector('.hp-product-foot')?.insertAdjacentHTML('beforeend',notice(item));
   }
   if(c.view==='detail'&&Number(c.selected)===item.id)(q('.hm-order-summary')||q('.hp-buy-panel'))?.insertAdjacentHTML('beforeend',notice(item));
  }
 }

 function startPromotionClock(){
 clearInterval(promotionClock);
 if(!['start','home','catalog','detail','cart','compare','finder','shared'].includes(c.view))return;
 const scheduled=c.products.filter(p=>['upcoming','active'].includes(promotionState(p).status));
 if(!scheduled.length)return;
 const snapshot=()=>scheduled.map(p=>`${p.id}:${promotionState(p).status}`).join('|');
 const baseline=snapshot();
 const tick=()=>{
  if(snapshot()!==baseline){clearInterval(promotionClock);if(!document.hidden)c.render();return;}
  const offer=q('[data-promo-id]'),timer=q('[data-promo-countdown]');
  if(!offer||!timer)return;
  const p=scheduled.find(item=>Number(item.id)===Number(offer.dataset.promoId)),state=p&&promotionState(p);
  if(!state||state.status!=='active'){offer.hidden=true;return;}
  const seconds=Math.max(0,Math.ceil(state.remainingMs/1000)),days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60),secs=seconds%60;
  timer.textContent=`${days?`${days} ${L('дн.','dni')} `:''}${[hours,minutes,secs].map(v=>String(v).padStart(2,'0')).join(':')}`;
 };
 tick();
 promotionClock=setInterval(tick,1000);
}
 function afterRender(){
 const view=c.view;
 renderTelegramBanner();
 if(['quality','settings','seo','drafts','versions'].includes(view)&&!c.admin)return;
 if(view==='quality')renderQuality();if(view==='settings'){renderSettings();content().insertAdjacentHTML('beforeend',renderTelegramReportPanel());void refreshTelegramReport();}if(view==='seo')renderSeo();if(view==='drafts')renderDraftList();if(view==='versions')renderVersions();
 if(view==='finder')renderFinder();if(view==='shared')renderShared();
 if(c.admin&&['admin','picks','quality','settings','seo','drafts','versions','reviews','stats','activity'].includes(view)){q('.hp-admin-tabs')?.insertAdjacentHTML('afterend',adminTabs());}
 if(view==='admin'){const count=c.products.filter(p=>[0,3,4,5].includes(Number(p.status))&&productReadiness(p).issues.length).length;q('.hp-intro')?.insertAdjacentHTML('afterend',`<aside class="hp-admin-health"><span>${L('Основні дані для перевірки','Podstawowe dane do sprawdzenia')}: <b>${count}</b></span>${button('quality',L('Перевірити','Sprawdź'))}${button('drafts',L('Мої чернетки','Moje szkice'))}</aside>`);}
 if(view==='reviews'){q('.hp-intro')?.insertAdjacentHTML('afterend',inviteReview(c.lang,E));const complete=c.reviews.filter(r=>r.is_published&&r.image_path&&r.purchased_model&&r.customer_name).length;q('.hp-intro')?.insertAdjacentHTML('afterend',`<aside class="hp-admin-health"><div><strong>${L('Повні відгуки зі скрином і моделлю','Pełne opinie ze zrzutem i modelem')}: ${complete}</strong><p>${L('Рекомендовано 4–6 реальних відгуків. Додай ім’я, придбану модель і текст клієнта. Перед публікацією приховай особисті контакти на скриншоті.','Warto dodać 4–6 prawdziwych opinii: imię, kupiony model i tekst klienta. Przed publikacją ukryj prywatne dane na zrzucie.')}</p></div></aside>`);}
 if(view==='stats'&&!c.statsLoading&&!c.statsError)content().insertAdjacentHTML('beforeend',renderPlacements()+insights.render());
 if(view==='home'){q('#hm-home-terms')?.insertAdjacentHTML('beforeend',trustBlock());const offer=renderPromotion();if(offer)(q('.hm-daily')||q('.hm-selection'))?.insertAdjacentHTML('beforebegin',offer);}
 if(view==='start'){const offer=renderStartPromotion();if(offer)q('.hm-start>p')?.insertAdjacentHTML('afterend',offer);}
 startPromotionClock();
 renderBundleNotices();

 if(view==='detail'){const p=c.products.find(p=>p.id===c.selected);if(p){remember(p.id);q('#hm-purchase-guide')?.insertAdjacentHTML('beforeend',trustBlock(p));
   const summary=q('#hm-order-terms');
   if(summary)summary.innerHTML=purchaseSummary(p,c,settings.trust,trustLabels());
 const reviews=q('#hm-shop-reviews');
 if(reviews)q('.hm-guide-list')?.insertAdjacentHTML('beforeend','<button type="button" data-shop-reviews>'+c.icon('messages-square')+'<span>'+L('Відгуки про магазин','Opinie o sklepie')+'</span>'+c.icon('chevron-right')+'</button>');
 q('.hp-buy-panel')?.insertAdjacentHTML('beforeend',`<div class="hp-product-subscribe"><div class="hp-product-subscribe-copy"><strong>${L('Безкоштовна доставка','Bezpłatna dostawa')}</strong><span>${L('Для підписників нашого Telegram-каналу. Плюс спеціальні пропозиції.','Dla subskrybentów naszego kanału Telegram. Do tego oferty specjalne.')}</span></div><a class="hp-product-subscribe-cta" href="${E(channelUrl('product'))}" data-track-target="telegram_channel" data-track-placement="product" target="_blank" rel="noopener noreferrer">${c.icon('send')}<span>${L('Підписатися в Telegram','Dołącz do Telegrama')}</span>${c.icon('arrow-up-right')}</a></div>`);}}
 if(['home','catalog','detail'].includes(view))content().insertAdjacentHTML('beforeend',recentBlock());
 if(view==='cart'&&c.cart.length){q('.hp-summary')?.insertAdjacentHTML('beforeend',trustBlock());q('.hp-summary')?.insertAdjacentHTML('beforeend',`<div class="hp-share-selection">${button('share-selection',L('Поділитися моїм вибором','Udostępnij moją listę'))}<p>${L('Посилання містить лише список товарів.','Link zawiera wyłącznie listę produktów.')}</p></div>`);}
 for(const el of c.root.querySelectorAll('a[data-track-target="telegram_channel"]')){const slot=el.dataset.trackPlacement||(el.closest('.hp-bottom')?'footer':el.classList.contains('hp-mobile-telegram')?'floating':view==='start'?'start':'catalog');el.dataset.trackPlacement=slot;el.href=channelUrl(slot);}
 for(const el of c.root.querySelectorAll('.hp-trust-grid > div')){const i=[...el.parentElement.children].indexOf(el);const value=settings.trust?.[TRUST_SECTIONS[i]]?.[c.lang];if(value)el.querySelector('p').textContent=value;}
 if(['home','catalog'].includes(view)){for(const label of c.root.querySelectorAll('.hp-hero-proof span,.hp-stock-benefit small'))if(label.textContent.trim()===c.t('realPhotos'))label.textContent=L('Живі огляди в Telegram','Prezentacje w Telegramie');}
 }
 async function handleClick(b){
 const action=b.dataset.grow;if(!action)return false;
 if(action==='choose-device'||action==='change-device'){
   deviceChoice=action==='choose-device'?Number(b.dataset.device):null;
   quiz={budget:deviceChoice===0?'1500':String(Math.ceil(Math.max(1,...c.products.filter(p=>p.cat===deviceChoice&&availableProduct(p)).map(p=>effectivePrice(p))))),purpose:'study',size:'any'};
   quizStep=0;quizResults=false;c.render();window.scrollTo(0,0);return true;
 }
 if(action==='copy-feedback'){
   if(!c.admin||c.view!=='reviews')return true;
   const field=b.parentElement.querySelector('textarea'),status=b.parentElement.querySelector('[role=status]');
   try{await navigator.clipboard.writeText(field.value);status.textContent=L('Скопійовано','Skopiowano');}
   catch{field.select();status.textContent=L('Скопіюй виділений текст','Skopiuj zaznaczony tekst');}
   return true;
 }
 if(action==='proof-edit'){
   if(!c.admin||c.view!=='quality')return true;
   await c.openEditor(Number(b.dataset.id));
   const photo=b.dataset.part==='photo';
   const section=photo?q('#hp-form [name=photoKind]')?.closest('label'):q('.hm-proof-editor');
   if(section){
     for(let el=section;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
     section.scrollIntoView({block:'start',behavior:'instant'});
   }
   return true;
 }
 if(action==='promo-terms'){showPromotionTerms(Number(b.dataset.id));return true;}
 if(action==='close-promo-terms'){b.closest('dialog')?.close();return true;}
 if(action==='telegram-report-reload'){if(c.admin)await refreshTelegramReport();return true;}
 if(action==='telegram-report-test'||action==='telegram-report-send'){if(c.admin)await runTelegramReport(action==='telegram-report-test'?'test':'send');return true;}
 if(action==="check-photos"){if(c.admin)await checkPhotos();return true;}
 if(['quality','settings','seo','drafts','versions','open-draft','delete-draft','restore-version','resume-draft','discard-draft','preview','reload-settings'].includes(action)&&!c.admin)return true;
 if(action==='finder')deviceChoice=null;
 if(['quality','settings','seo','drafts','finder'].includes(action)){await beforeLeave();navigate(action);}
 else if(action==='catalog'){c.setView('catalog');history.replaceState(null,'','/');c.render();window.scrollTo(0,0);}
 else if(action==='budget'){q('#hp-quiz-form input[name="budget"]').value=b.dataset.value;}
 else if(action==='quiz-back'){Object.assign(quiz,Object.fromEntries(new FormData(q('#hp-quiz-form'))));quizStep=Math.max(0,quizStep-1);c.render();}
 else if(action==='quiz-reset'){quizStep=0;quizResults=false;c.render();}
 else if(action==='clear-recent'){recent=[];c.writeLocal('hmg-recent-products',recent);c.render();}
 else if(action==='share-selection'){const url=shareSelection(c.cart,location.origin);try{await navigator.clipboard.writeText(url);c.notify(L('Посилання на вибір скопійовано.','Link do listy skopiowany.'));}catch{const box=document.createElement('input');box.readOnly=true;box.value=url;box.className='hp-share-fallback';b.after(box);box.select();}}
 else if(action==='shared-add'){c.addSelection(shared.filter(id=>c.products.some(p=>p.id===id&&availableProduct(p))));c.notify(L('Додано до твого вибору.','Dodano do Twojej listy.'));}
 else if(action==='versions'){await beforeLeave();await loadVersions(Number(b.dataset.id));}
 else if(action==='restore-version'){const v=versions.find(v=>v.id===Number(b.dataset.id));if(!v||!confirm(L('Відновити цю версію? Поточні ціна, статус, фото й характеристики будуть замінені.','Przywrócić tę wersję? Obecna cena, status, zdjęcia i parametry zostaną zastąpione.')))return true;await c.run(async()=>{await c.db.restoreVersion(v.id,versionProduct.updated_at);await c.refresh();await loadVersions(v.product_id);c.notify(L('Версію відновлено. Зміна записана в журналі.','Wersja przywrócona. Zmiana zapisana w dzienniku.'));});}
 else if(action==='preview'){await captureDraft();preview();}
 else if(action==='close-preview'){b.closest('dialog')?.close();}
 else if(action==='resume-draft'){if(draftPending){const d=draftPending;draftPending=null;c.setImages(d.images.map(x=>typeof x==='string'?x:{blob:x.blob,url:URL.createObjectURL(x.blob)}));fillForm(d.values);dirty=true;q('#hp-draft-restore').innerHTML='';c.showUploads();await captureDraft();}}
 else if(action==='discard-draft'){await drafts.removeDraft(c.db.currentUserId,c.editId);draftPending=null;q('#hp-draft-restore').innerHTML='';draftStatus(L('Редагуй товар, потім натисни «Зберегти в базу». Автоматично зберігається лише чернетка на пристрої.','Edytuj produkt, następnie kliknij „Zapisz w bazie”. Automatycznie zapisuje się tylko szkic na urządzeniu.'));if(dirty)await captureDraft();}
 else if(action==='open-draft'){await c.openEditor(Number(b.dataset.id)||null);}
 else if(action==='delete-draft'){if(confirm(L('Видалити цю локальну чернетку?','Usunąć ten lokalny szkic?'))){await drafts.removeDraft(c.db.currentUserId,Number(b.dataset.id)||null);await renderDraftList();}}
 else if(action==='reload-settings'){await reloadSettings();c.render();}
 return true;
 }
 async function handleSubmit(form){
 if(form.id==='hm-device-picker'){
   Object.assign(quiz,Object.fromEntries(new FormData(form)));
   quizResults=true;c.render();q('.hp-quiz .hp-grid')?.scrollIntoView({block:'start'});return true;
 }
 if(form.id==='hp-form'&&draftPending){c.notify(L('Спочатку віднови або відкинь попередню чернетку.','Najpierw przywróć lub odrzuć poprzedni szkic.'));return true;}if(form.id==='hp-quiz-form'){Object.assign(quiz,Object.fromEntries(new FormData(form)));if(quizStep<2)quizStep++;else quizResults=true;c.render();window.scrollTo(0,0);return true;}
 if(form.id==='hm-telegram-report-form'){if(!c.admin)return true;const d=new FormData(form);await c.run(async()=>{try{await c.db.saveTelegramReportSettings({token:String(d.get('telegram_report_token')||'').trim(),chatId:String(d.get('telegram_report_chat')||'').trim(),enabled:d.has('telegram_report_enabled')});telegramReportState.message=L('Налаштування збережено. Перевір підключення перед першою відправкою.','Ustawienia zapisane. Sprawdź połączenie przed pierwszą wysyłką.');telegramReportState.preview='';}catch{telegramReportState.message=L('Не вдалося зберегти. Перевір токен, числовий ID приватного чату й доступ власника.','Nie udało się zapisać. Sprawdź token, liczbowy ID prywatnego czatu i uprawnienia właściciela.');}});return true;}
 if(form.id==='hp-settings-form'){if(!c.admin)return true;const d=Object.fromEntries(new FormData(form));await c.run(async()=>{try{const value=validateSettings({homepage:{holiday:{enabled:d.holiday_enabled==='on',endsOn:d.holiday_ends},carouselProductIds:[0,1,2].map(index=>d['home_carousel_'+index]),featuredLabel:{uk:d.home_label_uk,pl:d.home_label_pl}},links:Object.fromEntries(LINK_SLOTS.map(k=>[k,d['link_'+k]])),trust:Object.fromEntries(TRUST_SECTIONS.map(k=>[k,Object.fromEntries(['uk','pl'].map(l=>[l,d['trust_'+k+'_'+l]]))]))});await c.db.saveSettings({...value,updated_at:settings.updated_at});await reloadSettings();if(settingsError)throw Error('saveUnconfirmed');c.render();for(const el of c.root.querySelectorAll('#hp-settings-message,#hp-home-settings-message'))el.textContent=L('Збережено. Зміни вже використовуються на сайті.','Zapisano. Zmiany są już używane na stronie.');}catch(err){for(const el of c.root.querySelectorAll('#hp-settings-message,#hp-home-settings-message'))el.textContent=message(err);}});return true;}if(form.id==='hp-seo-form'){
    if(!c.admin)return true;
    const d=Object.fromEntries(new FormData(form)),seo={...(settings.seo||{}),pages:{...(settings.seo?.pages||{})}};
    for(const p of seoPages()){
      seo.pages[p.key]={...(seo.pages[p.key]||{})};
      for(const l of ['uk','pl']){
        const existing=seo.pages[p.key][l]||{};
        const title=String(d['seo__'+p.key+'__'+l+'__title']||'').trim();
        const description=String(d['seo__'+p.key+'__'+l+'__description']||'').trim();
        const focus=String(d['seo__'+p.key+'__'+l+'__focus']||'').trim();
        const intro=String(d['seo__'+p.key+'__'+l+'__intro']||'').trim();
        if(title.length>80||description.length>300||focus.length>100||intro.length>1600){
          q('#hp-seo-message').textContent=L('Перевір довжину полів: заголовок до 80, опис до 300, запит до 100, текст до 1600 символів.','Sprawdź długość pól: tytuł do 80, opis do 300, fraza do 100, treść do 1600 znaków.');
          return true;
        }
        seo.pages[p.key][l]={...existing,title,description};
        if(p.indexable)Object.assign(seo.pages[p.key][l],{focus,intro});
      }
    }
    await c.run(async()=>{try{
      await c.db.saveSettings({...settings,seo,updated_at:settings.updated_at});
      await reloadSettings();if(settingsError)throw Error('saveUnconfirmed');c.render();
      if(q('#hp-seo-message'))q('#hp-seo-message').textContent=L('Збережено. Заголовки, описи й текст сторінок одразу передаються у серверну HTML-сторінку.','Zapisano. Tytuły, opisy i treść są od razu dodawane do serwerowego HTML strony.');
    }catch(err){if(q('#hp-seo-message'))q('#hp-seo-message').textContent=message(err);}});
    return true;
  }return false;}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&['start','home','catalog','detail','cart','compare','finder','shared'].includes(c.view)&&c.products.some(p=>promotionState(p).scheduled))c.render();});
 c.root.addEventListener('input',e=>{if(e.target.closest('#hp-form'))changed();});
 c.root.addEventListener('change',e=>{if(e.target.closest('#hp-form')&&e.target.type!=='file')changed();});
 c.root.addEventListener('input',e=>{
    if(!e.target.matches('[data-seo-live]'))return;
    const group=e.target.closest('[data-seo-group]');if(!group)return;
    const name=e.target.name||'',pageField=name.startsWith('seo__'),productField=!pageField;
    const lang=pageField?(name.includes('__uk__')?'uk':'pl'):(name.endsWith('Uk')||name.includes('Uk')?'uk':'pl');
    const title=group.querySelector(pageField?`[name$="__${lang}__title"]`:`[name="seoTitle${lang==='uk'?'Uk':'Pl'}"]`)?.value||'';
    const description=group.querySelector(pageField?`[name$="__${lang}__description"]`:`[name="seoDescription${lang==='uk'?'Uk':'Pl'}"]`)?.value||'';
    const focus=pageField?group.querySelector(`[name$="__${lang}__focus"]`)?.value||'':undefined;
    const intro=pageField?group.querySelector(`[name$="__${lang}__intro"]`)?.value||'':undefined;
    const problems=seoIssues(title,description,focus,intro),status=group.querySelector('[data-seo-status]');
    if(status&&pageField)status.textContent=problems.length?problems.join('; '):L('Базова перевірка пройдена. H1 формується із заголовка.','Kontrola podstawowa zaliczona. H1 korzysta z tytułu.');
    else if(status&&productField)status.textContent=problems.length?problems.join('; '):L('Заголовок та опис у рекомендованих межах.','Tytuł i opis mieszczą się w zalecanym zakresie.');
  });
 return {afterRender,handleClick,handleSubmit,reloadSettings,formReady,changed,captureDraft,beforeLeave,afterSave,message,get homepage(){return settings.homepage||{};},get seo(){return settings.seo||{};},get editorBase(){return editorBase;},get dirty(){return dirty;},get draftPending(){return !!draftPending;}};
}
