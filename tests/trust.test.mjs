import test from 'node:test';
import assert from 'node:assert/strict';
import {fromRow,toRow,warsawDate} from '../src/core.js';
import {productIssues} from '../src/enhancement-core.js';
import {productSignals,passport} from '../src/shop-tools.js';
import {eventRows} from '../src/sales-trial.js';
import {productMediaAction} from '../src/storefront.js';
import {photoCaption,deviceEvidence,checkSummary,conditionNotice,proofQueue,purchaseSummary,purchaseGuide,feedbackLink,inviteReview} from '../src/trust.js';
const p={id:82,brand:'HP',name:'HP test',price:1649,cat:0,status:0,quantity:'1',images:['photo.webp']};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const noIcon=()=>'', c={lang:'uk',esc,icon:noIcon,localizedValue:s=>s,t:s=>s};
const terms={payment:'Оплата <b>',inspection:'Перевірка',delivery:'InPost',returns:'Повернення',warranty:'Store terms'};
test('the only product media action opens its post, with no request or fallback for missing reviews',()=>{
 for(const lang of ['uk','pl']){
  for(const url of ['',null,'https://t.me/h_m_g_pl','https://t.me/other/34']){
   assert.equal(productMediaAction(url,lang,noIcon,esc),'');
  }
  const action=productMediaAction('https://t.me/h_m_g_pl/1875?single',lang,noIcon,esc);
  assert.ok(action.includes('href="https://t.me/h_m_g_pl/1875"'));
  assert.ok(action.includes(lang==='uk'?'Фото та відеоогляд у Telegram':'Zdjęcia i prezentacja w Telegramie'));
  assert.match(action,/data-track-target="telegram_product"/);
  assert.doesNotMatch(action,/HGM_Manager|telegram_proof|disabled/);
  assert.equal(deviceEvidence({...p,telegramPost:'https://t.me/h_m_g_pl/1875'},lang,noIcon,esc),'');
 }
});
test('photo origin is never inferred from a URL or the number of images',()=>{
 assert.equal(photoCaption(p,'uk'),'Зображення товару');
 assert.match(photoCaption({...p,photoKind:'actual'},'pl'),/tego egzemplarza/);
 assert.match(photoCaption({...p,photoKind:'actual',quantity:2},'uk'),/партії/);
 assert.match(photoCaption({...p,photoKind:'mixed'},'pl'),/Model i/);
 assert.equal(photoCaption({...p,photoKind:'actual',images:[]},'uk'),'');
});
test('empty diagnostic fields never produce a test report',()=>{
 assert.equal(deviceEvidence({...p,benefits:'tested',checkedOn:warsawDate()},'uk',noIcon,esc),'');
 assert.equal(deviceEvidence({...p,ssdHealth:'101',testPower:'no'},'pl',noIcon,esc),'');
 assert.doesNotMatch(deviceEvidence({...p,status:2},'uk',noIcon,esc),/telegram_proof/);
});
test('issues remain visible with a closed report and bilingual notes round trip safely',()=>{
 const built=fromRow(toRow({...p,wearUk:'Є слід <script>',wearPl:'Rysa',testAudio:'issue',testWifi:'pass',caseScore:7,checkedOn:warsawDate()}));
 const uk=deviceEvidence(built,'uk',noIcon,esc);
 assert.match(uk,/hm-caution.*Звук.*<details.* open>/s);
 assert.match(uk,/&lt;script>/);assert.doesNotMatch(uk,/<script>|Rysa/);
 const pl=deviceEvidence(built,'pl',noIcon,esc);
 assert.match(pl,/Rysa/);assert.match(pl,/Dźwięk/);
 assert.ok(conditionNotice(built,'pl').includes('Dźwięk'));
 assert.ok(passport(built,'uk',true).includes('&lt;script>'));
 assert.throws(()=>toRow({...p,wearUk:'x'.repeat(501)}),/validation/);
});
test('store terms never override manufacturer warranty or an explicit absence of warranty',()=>{
 for(const warranty of ['Без гарантії','Bez gwarancji','12 місяців від виробника','12 miesięcy gwarancji producenta od aktywacji','']){
   const html=purchaseGuide({...p,warranty},c,terms,{...terms,warranty:'Гарантія'});
   assert.doesNotMatch(html,/Store terms/);
   assert.match(html,/Повернення/);assert.match(html,/HGM_Manager/);
 }
 const html=purchaseGuide({...p,warranty:'6 місяців'},c,terms,{...terms,warranty:'Гарантія'});
 assert.match(html,/Store terms/);assert.match(html,/6 місяців/);
 assert.match(html,/Оплата &lt;b>/);assert.match(html,/InPost/);
});
test('quality checklist counts only in-stock laptops, with measured capacity distinct from current charge',()=>{
 const measured={...p,photoKind:'actual',batteryHealth:0,checkedOn:warsawDate()};
 assert.deepEqual(checkSummary(measured).metrics,['batteryHealth']);
 assert.equal(productIssues(measured).includes('batteryMissing'),false);
 const html=proofQueue([p,{...measured,id:83},{...p,id:84,status:1},{...p,id:85,cat:1},{...p,id:86,quantity:0}],c);
 assert.match(html,/наявності · 2/);assert.match(html,/HMG-082/);
 assert.doesNotMatch(html,/HMG-08[3456]/);
 assert.match(proofQueue([{...p,testCamera:'issue'}],c),/data-part="issue"/);
});
test('review invitation asks permission and remains a draft',()=>{
 for(const lang of ['uk','pl']){
  const a=inviteReview(lang,esc);
  assert.match(a,lang==='uk'?/Чи можна опублікувати/:/Czy możemy opublikować/);
  assert.doesNotMatch(a,/href=|submit/);
  assert.match(feedbackLink(lang,noIcon,esc),/telegram_feedback/);
 }
});
test('photo and review clicks stay distinct from orders',()=>{
 const events=['telegram_proof','telegram_feedback'].map(destination=>({destination,product_id:82,event_type:'telegram_click',placement:'HMAAAAAAAAAAAA:1000'}));
 assert.equal(eventRows(events,[p]).size,0);
 assert.match(productSignals(events,[p],'uk',esc),/HP test<\/th><td>0<\/td><td>0<\/td><td>0<\/td><td>1<\/td><td>0<\/td>/);
});

test('order summary links to real terms and reflects the warranty and custom settings',()=>{
 const labels={delivery:'Доставка',payment:'Оплата',warranty:'Гарантія'};
 const noWarranty={...p,warranty:'Без гарантії'};
 const summary=purchaseSummary(noWarranty,c,{},labels);
 const guide=purchaseGuide(noWarranty,c,terms,labels);
 for(const key of Object.keys(labels)){
  assert.ok(summary.includes('aria-controls="hm-trust-'+key+'"'));
  assert.ok(guide.includes('id="hm-trust-'+key+'"'));
 }
 assert.match(summary,/InPost або DPD/);
 assert.match(summary,/Узгодимо в чаті/);
 assert.match(summary,/Без гарантії/);
 const pl={...c,lang:'pl'};
 const customized=purchaseSummary({...p,warranty:'12 <m>'},pl,{delivery:{pl:'Odbiór osobisty'},payment:{pl:'Przelew'}},labels);
 assert.doesNotMatch(customized,/InPost|DPD|czacie|<m>/);
 assert.match(customized,/Szczegóły/);
 assert.match(customized,/12 &lt;m/);
 assert.match(purchaseSummary(p,pl,{},labels),/Zapytaj/);
});
