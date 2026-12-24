import {telegramLink,warsawDate} from './core.js';
import {productPath} from './seo-core.js';
import {availableProduct} from './enhancement-core.js';
import {inspections,passport} from './shop-tools.js';
import {validDay} from './value.js';

const locale=lang=>(uk,pl)=>lang==='pl'?pl:uk;
const number=p=>'HMG-'+String(p.id).padStart(3,'0');
const multipleUnits=p=>Number(p.quantity)>1;
const present=value=>String(value??'').trim()!=='';
export function warrantyKind(value){
  const text=String(value||'').trim();
  if(!text)return 'missing';
  if(/без гарантії|bez gwarancji/i.test(text))return 'none';
  if(/виробник|producent/i.test(text))return 'maker';
  return 'store';
}
export function photoCaption(p,lang){
  const L=locale(lang);
  if(!p.images?.length)return '';
  if(p.photoKind==='actual')return multipleUnits(p)?L('Фото з цієї партії','Zdjęcia z tej partii'):L('Фото цього пристрою','Zdjęcia tego egzemplarza');
  if(p.photoKind==='mixed')return L('Фото моделі й пристрою','Model i konkretny egzemplarz');
  if(p.photoKind==='model')return L('Ілюстрація моделі','Zdjęcie poglądowe');
  return L('Зображення товару','Zdjęcie produktu');
}
export function photoRequest(p,lang){
  const L=locale(lang);
  const message=[
    L('Вітаю! Цікавить','Dzień dobry! Interesuje mnie')+' '+p.name+' · '+number(p)+'.',
    L('Можна побачити фото саме того пристрою, який ви відправите? Покажіть, будь ласка, сліди використання, якщо вони є, і що входить у комплект.',
      'Czy mogę zobaczyć zdjęcia egzemplarza, który Państwo wyślą? Proszę również pokazać ewentualne ślady użytkowania i zawartość zestawu.'),
    p.cat===0?L('Якщо є результати перевірки екрана, батареї та SSD, надішліть їх, будь ласка.','Jeśli są dostępne, proszę o wyniki kontroli ekranu, baterii i SSD.'):
      L('Чи є результати перевірки?','Czy są dostępne wyniki kontroli?'),
    'https://www.hugomedia.pl'+productPath(p,lang)
  ].join('\n');
  return telegramLink(message);
}
export function proofLink(p,lang,icon,esc,asMain=false){
  const L=locale(lang);
  const title=asMain?L('Запросити фото в Telegram','Poproś o zdjęcia na Telegramie'):
    L('Запросити фото й результати перевірки','Poproś o zdjęcia i wyniki kontroli');
  return '<a class="'+(asMain?'hp-button hp-channel-button':'hm-proof-link')+'" href="'+esc(photoRequest(p,lang))+'" target="_blank" rel="noopener noreferrer" data-track-target="telegram_proof" data-track-placement="product">'+icon('camera')+'<span>'+title+'</span>'+icon('arrow-up-right')+'</a>';
}
export function conditionNotice(p,lang){
  const L=locale(lang);
  const names=Object.keys(inspections).filter(k=>p[k]==='issue').map(k=>inspections[k][lang==='pl'?1:0]);
  if(names.length)return L('Виявлено проблему','Wykryto problem')+' · '+names.join(', ');
  return present(p.wearUk)||present(p.wearPl)?L('Є примітка про стан','Uwagi o stanie'):'';
}
export function checkSummary(p){
  const tests=Object.keys(inspections).filter(k=>['issue','pass'].includes(p[k]));
  const issues=tests.filter(k=>p[k]==='issue');
  const metrics=['batteryHealth','ssdHealth','caseScore'].filter(k=>present(p[k])&&/^\d{1,3}$/.test(String(p[k]).trim())&&Number(p[k])<=(k==='caseScore'?10:100));
  const dated=validDay(p.checkedOn)&&p.checkedOn<=warsawDate();
  return {issues,metrics,tests,dated};
}
export function deviceEvidence(p,lang,icon,esc,hasPost){
  const L=locale(lang);
  const note=String((lang==='pl'?p.wearPl:p.wearUk)||p.wearUk||p.wearPl||'').trim();
  const {issues,tests,metrics,dated}=checkSummary(p);
  const report=passport(p,lang,false,esc,true);
  const warning=issues.map(k=>inspections[k][lang==='pl'?1:0]).join(', ');
  const info=tests.length?L('Перевірено пунктів','Sprawdzone elementy')+' · '+tests.length:
    L('Заміри','Pomiary')+' · '+metrics.length;
  const multiple=multipleUnits(p)&&(note||report||p.photoKind==='actual'||p.photoKind==='mixed');
  return (note?'<div class="hm-wear"><b>'+L('Особливості стану','Stan egzemplarza')+'</b><p>'+esc(note)+'</p></div>':'')
    +(warning?'<p class="hm-caution">'+icon('circle-alert')+'<span><b>'+L('Виявлено проблему','Wykryto problem')+'</b> · '+esc(warning)+'</span></p>':'')
    +(multiple?'<p class="hm-lot">'+L('У наявності кілька пристроїв. Уточни стан і попроси фото свого екземпляра.','Dostępnych jest kilka sztuk. Zapytaj o stan i zdjęcia swojego egzemplarza.')+'</p>':'')
    +(report?'<details id="hm-device-report" class="hm-evidence"'+(warning?' open':'')+'><summary>'+icon('clipboard-list')+'<span><b>'+L('Паспорт перевірки HUGO','Kontrola HUGO')+'</b><small>'+info+(dated?' · '+esc(p.checkedOn):'')+'</small></span>'+icon('chevron-down')+'</summary>'+report+'</details>':'')
    +(hasPost&&availableProduct(p)?proofLink(p,lang,icon,esc):'');
}

export function sellerCard(p,lang,icon,esc){
  const L=locale(lang);
  const msg=p?L('Вітаю! Маю запитання перед купівлею','Dzień dobry! Mam pytanie przed zakupem')+' · '+p.name+' · '+number(p)+'\nhttps://www.hugomedia.pl'+productPath(p,lang):
    L('Вітаю! Маю запитання щодо покупки в HUGO MEDIA.','Dzień dobry! Mam pytanie o zakup w HUGO MEDIA.');
  return '<a class="hm-manager" target="_blank" rel="noopener noreferrer" href="'+esc(telegramLink(msg))+'" data-track-target="telegram_contact" data-track-placement="terms"><span class="hm-manager-mark" aria-hidden="true">H</span><span><b>'+L('Менеджер HUGO MEDIA','Kontakt z HUGO MEDIA')+'</b><small>Telegram · @HGM_Manager</small></span>'+icon('arrow-up-right')+'</a>';
}

export function purchaseGuide(p,c,terms,labels){
  const {lang,icon,esc:E}=c,L=locale(lang);
  const summary=(key,sign,hint,body)=>'<details id="hm-trust-'+key+'"><summary>'+icon(sign)+'<span><b>'+E(labels[key])+'</b>'+(hint?'<small>'+E(hint)+'</small>':'')+'</span>'+icon('chevron-down')+'</summary><div class="hm-answer">'+body+'</div></details>';
  const paragraphs=value=>String(value).trim().split(/\n+/).filter(Boolean).map(s=>'<p>'+E(s)+'</p>').join('');
  const kind=p?warrantyKind(p.warranty):'store';
  const warranty=p?c.localizedValue(p.warranty):L('Залежить від товару','Zależy od produktu');
  const scope=!p?L('Перевір строк і тип гарантії в картці кожного товару. Умови нижче стосуються гарантії магазину.','Sprawdź okres i rodzaj gwarancji na karcie każdego produktu. Poniższe warunki dotyczą gwarancji sklepu.')+'\n'+terms.warranty:kind==='maker'?L('Уточни дату активації та документи для звернення до виробника в менеджера.','Zapytaj o datę aktywacji i dokumenty potrzebne do zgłoszenia u producenta.'):
    kind==='none'?L('Магазин не пропонує додаткової гарантії на цей товар. Умови повернення наведено нижче.','Sklep nie oferuje dodatkowej gwarancji na ten produkt. Warunki zwrotu znajdziesz poniżej.'):
    kind==='missing'?L('Уточни умови для цієї моделі в менеджера до замовлення.','Zapytaj sprzedawcę o warunki dla tego modelu przed zamówieniem.'):terms.warranty;
  return '<section class="hm-guide" aria-label="'+E(c.t('trustDetails'))+'"><h2>'+c.t('trustDetails')+'</h2><div class="hm-guide-list">'+
    sellerCard(p,lang,icon,E)+
    summary('warranty',kind==='store'?'shield-check':'file-text',warranty,paragraphs(scope))+
    summary('payment','wallet',L('Як узгодити суму','Jak ustalić kwotę'),paragraphs(terms.payment)+paragraphs(L('Перед оплатою звір у чаті модель, комплектацію й суму з доставкою.','Przed zapłatą sprawdź na czacie model, konfigurację i kwotę z dostawą.')))+
    summary('delivery','truck','',paragraphs(terms.delivery))+
    summary('inspection','clipboard-list','',paragraphs(terms.inspection))+
    summary('returns','rotate-ccw','',paragraphs(terms.returns))+
    '</div></section>';
}

export function feedbackLink(lang,icon,esc){
  const L=locale(lang);
  const message=L('Вітаю! Хочу залишити відгук про покупку в HUGO MEDIA.\nМодель, враження та оцінка від 1 до 5: ','Dzień dobry! Chcę przekazać opinię o zakupie w HUGO MEDIA.\nModel, wrażenia i ocena od 1 do 5: ');
  return '<a class="hm-feedback" href="'+esc(telegramLink(message))+'" data-track-target="telegram_feedback" data-track-placement="reviews" target="_blank" rel="noopener noreferrer">'+icon('message-square-text')+L('Надіслати відгук у Telegram','Wyślij opinię na Telegramie')+icon('arrow-up-right')+'</a>';
}

export function proofQueue(products,c){
  const L=locale(c.lang),E=c.esc;
  const stock=products.filter(p=>p.cat===0&&availableProduct(p));
  if(!stock.length)return '';
  const groups=[
    ['photo',L('Без позначки «Фото екземпляра»','Bez oznaczenia zdjęć egzemplarza'),
      L('Познач джерело фото. Якщо є кілька екземплярів, уточни, якого стосується огляд.','Oznacz źródło zdjęć. W przypadku kilku sztuk podaj, której dotyczy prezentacja.'),
      p=>!p.images?.length||!['actual','mixed'].includes(p.photoKind)],
    ['report',L('Немає результатів із датою','Brak wyników z datą'),
      L('Внеси дату й фактичні результати. Достатньо заповнити тільки перевірені пункти.','Podaj datę i rzeczywiste wyniki. Wypełnij tylko sprawdzone pozycje.'),
      (p,s)=>!s.dated||!(s.tests.length+s.metrics.length)],
    ['battery',L('Без заміру батареї в паспорті','Brak pomiaru baterii w raporcie'),
      L('Якщо є звіт, вкажи залишкову ємність у відсотках, а не поточний заряд.','Jeśli masz raport, podaj procent pozostałej pojemności, nie poziom naładowania.'),
      (p,s)=>!s.metrics.includes('batteryHealth')],
    ['issue',L('Виявлені проблеми','Wykryte problemy'),
      L('Опиши недоліки та покажи їх крупним планом на фото.','Opisz wady i pokaż je na zbliżeniach.'),
      (p,s)=>s.issues.length>0]
  ];
  const entries=stock.map(p=>[p,checkSummary(p)]);
  return '<section class="hm-proof-queue"><h2>'+L('Довіра до товару','Zaufanie do oferty')+'</h2><p>'+L('Ноутбуків у наявності','Laptopy w sprzedaży')+' · '+stock.length+'</p>'+
    groups.map(([key,label,help,match])=>{
      const list=entries.filter(([p,s])=>match(p,s));
      const row=([p])=>'<button type="button" data-grow="proof-edit" data-part="'+key+'" data-id="'+p.id+'"><span>'+E(p.name)+'</span><small>'+number(p)+' ↗︎</small></button>';
      return '<details><summary>'+label+' <b>'+list.length+'</b></summary><p>'+help+'</p>'+list.map(row).join('')+'</details>';
    }).join('')+'</section>';
}

export function inviteReview(lang,esc){
  const L=locale(lang);
  const msg=L('Вітаю! Як працює твоя покупка з HUGO MEDIA? Напиши, будь ласка, яку модель ти отримав чи отримала, що сподобалось і що нам варто покращити. Оціни покупку від 1 до 5. Якщо зручно, додай фото без особистих даних. Чи можна опублікувати твій відгук і фото на сайті? Вкажи, як тебе підписати або чи залишити відгук анонімним.',
    'Dzień dobry! Jak sprawdza się sprzęt z HUGO MEDIA? Prosimy o nazwę modelu i szczerą opinię. Co się podoba, a co możemy poprawić? Prosimy o ocenę od 1 do 5. Można też dołączyć zdjęcie bez danych osobowych. Czy możemy opublikować opinię i zdjęcie na stronie? Prosimy o podanie podpisu lub informację, czy opinia ma być anonimowa.');
  return '<details class="hm-invite"><summary>'+L('Попросити відгук після покупки','Poproś o opinię po zakupie')+'</summary><textarea rows="6" aria-label="'+L('Запит на відгук','Prośba o opinię')+'">'+esc(msg)+'</textarea><button type="button" class="hp-button" data-grow="copy-feedback">'+L('Скопіювати текст','Kopiuj tekst')+'</button><small role="status"></small></details>';
}
