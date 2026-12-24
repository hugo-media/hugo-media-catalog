import {UPGRADES,upgradeOptions,configuration,bundleLabel,extrasFor,effectivePrice,capacityGB,ramUpgradesSupported} from './core.js';
export function adminUpgrades(p,lang,esc){
 if(Number(p.cat)!==0)return '';
 const L=(u,pl)=>lang==='pl'?pl:u, ramAllowed=ramUpgradesSupported(p);
 return `<section class="hp-form-section"><h3>${L('Апгрейди RAM / SSD','Rozbudowa RAM / SSD')}</h3><p class="hp-muted">${L('Тільки для ноутбуків. Увімкни опцію лише після перевірки слотів, сумісності та максимального обсягу. Нові компоненти; доплата включає монтаж і перевірку. Ціни можна змінити.','Tylko dla laptopów. Włącz opcję po sprawdzeniu gniazd, zgodności i maksymalnej pojemności. Nowe części; dopłata obejmuje montaż i test. Ceny można zmienić.')}</p>${ramAllowed?'':`<p class="hp-inline-error">${L('У цій моделі пам’ять розпаяна: апгрейд RAM недоступний.','W tym modelu pamięć jest wlutowana: rozbudowa RAM jest niedostępna.')}</p>`}<div class="hp-form-grid">${Object.entries(UPGRADES).map(([key,o])=>{const blocked=o.group==='ram'&&!ramAllowed;const suggested=key==='ram16'?399:key==='ram32'?999:key==='ssd512'?499:capacityGB(p.ssd)>=512?649:749;return `<fieldset class="hm-upgrade-admin"><legend>${o.group==='ram'?'RAM': 'SSD'} → ${o.target===1024?'1 TB':o.target+' GB'}</legend><label class="hp-field">${L('Доступність','Dostępność')}${blocked?`<input type="hidden" name="${key}Enabled" value="">`:''}<select name="${key}Enabled" ${blocked?'disabled':''}><option value="">${L('Недоступно / не перевірено','Niedostępne / niesprawdzone')}</option><option value="true" ${!blocked&&p[key+'Enabled']==='true'?'selected':''}>${L('Доступно — сумісність перевірена','Dostępne — zgodność sprawdzona')}</option></select></label><label class="hp-field">${L('Доплата з монтажем, zł','Dopłata z montażem, zł')}<input type="number" name="${key}Price" min="0" max="10000" step="0.01" value="${esc(p[key+'Price']??String(suggested))}"></label></fieldset>`}).join('')}</div><p class="hp-muted">${L('32 GB: орієнтир +599 zł, якщо достатньо однієї планки 16 GB; +999 zł, якщо потрібні дві нові. Вкажи відповідну доплату. Клієнт обирає кінцевий обсяг, а не кількість доданих гігабайтів.','32 GB: orientacyjnie +599 zł za jedną kość 16 GB lub +999 zł za dwie nowe. Ustaw właściwą dopłatę. Klient wybiera docelową pojemność.')}</p></section>`;
}
// A product page starts afresh. Only the cart's edit action restores a saved selection.
export function productDraft(id,saved=null){
 return {id,editing:!!saved,bundles:saved?.bundles[id]||'',upgrades:{...saved?.upgrades[id]}};
}

export function orderChoices(cartOrder,saved,draft,id){
 if(cartOrder)return saved;
 if(!draft||draft.id!==id)return {bundles:{},upgrades:{}};
 return {bundles:{[id]:draft.bundles},upgrades:{[id]:draft.upgrades}};
}

function capacityLabel(value,lang){
 const raw=String(value??'').trim();
 const match=raw.match(/^(\d+(?:[.,]\d+)?)\s*(GB|ГБ|TB|ТБ)?(?:\s+(?:RAM|SSD))?$/i);
 if(!match)return raw;
 const gb=capacityGB(raw);
 const tb=gb>=1024&&gb%1024===0;
 return (tb?gb/1024:gb)+' '+(lang==='pl'?(tb?'TB':'GB'):(tb?'ТБ':'ГБ'));
}

function upgradeHelp(group,lang){
 const pl=lang==='pl';
 if(group==='ram')return pl?'Więcej RAM ułatwia pracę z wieloma programami i kartami jednocześnie.':'Більше RAM допоможе працювати з багатьма програмами й вкладками одночасно.';
 return pl?'Więcej miejsca na zdjęcia, filmy i pliki. Wybrany dysk zastąpi obecny.':'Більше місця для фото, відео та файлів. Вибраний SSD замінить поточний диск.';
}

export function configPanel(p,bundles,upgrades,lang,esc,money){
 const L=(u,pl)=>lang==='pl'?pl:u, result=configuration(p,bundles,upgrades,lang),opts=upgradeOptions(p);
 const extras=extrasFor(p),available=Object.keys(extras).filter(k=>!(k==='upgrade'&&opts.length));
 if(!opts.length&&!available.length)return '';
 const capacity=group=>capacityLabel(p[group],lang);
 const baseSpecs=Number(p.cat)===0?['ram','ssd'].filter(k=>capacity(k)).map(k=>capacity(k)+' '+k.toUpperCase()).join(' · '):'';
 const base=`<div class="hm-config-base" tabindex="-1">
   <div><strong>${L('Базова комплектація','Konfiguracja bazowa')}</strong><b>${money(effectivePrice(p))} zł</b></div>
   ${baseSpecs?`<span>${esc(baseSpecs)}</span>`:''}
   ${result.lines.length?`<button type="button" data-reset-config>${L('Повернути базову комплектацію','Przywróć konfigurację bazową')}</button>`:''}
 </div>`;
 return `<section class="hm-configurator" data-config-panel="${p.id}"><h3>${L('Збери свій комплект','Skonfiguruj zestaw')}</h3>${base}<div class="hm-config-options">${['ram','ssd'].map(group=>{const list=opts.filter(o=>o.group===group);if(!list.length)return '';return `<fieldset class="hm-upgrade-group"><legend>${group==='ram'?L('Оперативна пам’ять','Pamięć RAM'):L('Накопичувач SSD','Dysk SSD')}</legend><p class="hm-upgrade-help">${upgradeHelp(group,lang)}</p><div class="hm-upgrade-tiles">${[{key:'',label:capacity(group)||'—',price:0},...list.map(o=>({key:o.key,label:capacityLabel(o.target,lang),price:o.price}))].map(o=>`<label class="hm-upgrade-tile"><input type="radio" name="upgrade-${p.id}-${group}" data-upgrade="${group}" data-product="${p.id}" value="${esc(o.key)}" ${(result.upgrades[group]||'')===o.key?'checked':''}><span class="hm-upgrade-tile-content"><strong>${esc(o.label)}</strong><small>${o.key?'+'+money(o.price)+' zł':L('Базова','Podstawowa')}</small></span></label>`).join('')}</div></fieldset>`;}).join('')}</div>${opts.length?`<p class="hp-muted hp-small">${L('Монтаж нових компонентів входить у доплату.','Dopłata obejmuje montaż nowych części.')}</p>`:''}${available.length?`<div id="hm-config-extras" class="hm-config-extras"><div class="hm-extras-heading">${L('Аксесуари та послуги','Akcesoria i usługi')}${result.bundles.length?`<span>${L('Вибрано: ','Wybrano: ')+result.bundles.length}</span>`:''}</div><div class="hp-bundle-list">${available.map(k=>`<label><input type="checkbox" data-bundle="${k}" data-product="${p.id}" ${result.bundles.includes(k)?'checked':''}><span>${esc(bundleLabel(k,lang))}${extras[k]?` +${money(extras[k])} zł`:''}</span></label>`).join('')}</div></div>`:''}<div class="hm-config-breakdown"><div><span>${L('Ноутбук / товар','Laptop / produkt')}</span><b>${money(effectivePrice(p))} zł</b></div>${result.lines.map(l=>`<div><span>${esc(l.label)}</span><b>${l.pending?L('Уточнити','Do ustalenia'):'+'+money(l.price)+' zł'}</b></div>`).join('')}<div class="hm-config-total" aria-live="polite"><span>${L('Разом','Razem')}</span><strong>${money(result.total)} zł</strong></div>${result.pending?`<p>${L('Послуги за запитом не включені в суму. Їхню ціну погодимо окремо.','Usługi na zapytanie nie są wliczone. Ich cenę uzgodnimy osobno.')}</p>`:''}</div></section>`;
}
