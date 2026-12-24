import test from 'node:test';
import assert from 'node:assert/strict';
import {fromRow,toRow,warsawDate} from '../src/core.js';
import {productIssues} from '../src/enhancement-core.js';
import {productSignals,passport} from '../src/shop-tools.js';
import {eventRows} from '../src/sales-trial.js';
import {photoCaption,photoRequest,proofLink,deviceEvidence,checkSummary,conditionNotice,proofQueue,purchaseGuide,feedbackLink,inviteReview} from '../src/trust.js';
const p={id:82,brand:'HP',name:'HP test',price:1649,cat:0,status:0,quantity:'1',images:['photo.webp']};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const noIcon=()=>'', c={lang:'uk',esc,icon:noIcon,localizedValue:s=>s,t:s=>s};
const terms={payment:'Оплата <b>',inspection:'Перевірка',delivery:'InPost',returns:'Повернення',warranty:'Store terms'};
test('requests use the correct device and locale, without creating an order',()=>{
 for(const lang of ['uk','pl']){
  const url=new URL(photoRequest({...p,name:'HP & Foo #1'},lang));
  assert.equal(url.origin+url.pathname,'https://t.me/HGM_Manager');
  assert.match(url.searchParams.get('text'),/HP & Foo #1 · HMG-082/);
  assert.ok(url.searchParams.get('text').includes('/'+lang+'/product/82-'));
  assert.ok(url.searchParams.get('text').includes('SSD'));
  assert.doesNotMatch(new URL(photoRequest({...p,cat:1},lang)).searchParams.get('text'),/SSD/);
  const a=proofLink(p,lang,noIcon,esc,true);
  assert.match(a,/telegram_proof/);assert.doesNotMatch(a,/disabled|telegram_order/);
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
 assert.equal(deviceEvidence({...p,benefits:'tested',checkedOn:warsawDate()},'uk',noIcon,esc,false),'');
 assert.equal(deviceEvidence({...p,ssdHealth:'101',testPower:'no'},'pl',noIcon,esc,false),'');
 assert.doesNotMatch(deviceEvidence({...p,status:2},'uk',noIcon,esc,true),/telegram_proof/);
});
test('issues remain visible with a closed report and bilingual notes round trip safely',()=>{
 const built=fromRow(toRow({...p,wearUk:'Є слід <script>',wearPl:'Rysa',testAudio:'issue',testWifi:'pass',caseScore:7,checkedOn:warsawDate()}));
 const uk=deviceEvidence(built,'uk',noIcon,esc,true);
 assert.match(uk,/hm-caution.*Звук.*<details.* open>/s);
 assert.match(uk,/&lt;script>/);assert.doesNotMatch(uk,/<script>|Rysa/);
 const pl=deviceEvidence(built,'pl',noIcon,esc,true);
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
