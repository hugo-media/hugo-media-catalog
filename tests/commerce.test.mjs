import test from 'node:test';
import assert from 'node:assert/strict';
import {fromRow,toRow,warsawDate} from '../src/core.js';
import {comparison} from '../src/value.js';
import {stepUp,buyingInfo,toggleWatch,priceDrops} from '../src/buying.js';
import {passport} from '../src/shop-tools.js';
import {commerce,orderLines,lineTotals} from '../src/commerce.js';
import {eventRows,totals,changeSale} from '../src/sales-trial.js';
const p={id:1,brand:'HP',name:'HP test',ram:'16',ssd:'256',price:1400,status:0,cat:0,quantity:'1',images:[]};
const ref={marketMatched:'true',marketPrice:'1589.99',marketSource:'https://example.com/item',marketDate:warsawDate()};
const today='2026-12-24',range={from:today,to:today};
const input={products:[],base:true,lang:'uk',esc:String,money:String,warranty:'',listed:[]};
test('passport and manual comparisons persist with the product and never invent results',()=>{
 assert.equal(passport(p,'uk'),'');
 const q=fromRow(toRow({...p,...ref,caseScore:'9',batteryHealth:'0',ssdHealth:'88',checkedOn:warsawDate(),testCooling:'issue',testPorts:'pass'}));
 assert.match(passport(q,'uk'),/Здоров’я батареї<\/span><b>0%/);
 assert.match(passport(q,'pl'),/Porty.*Sprawne/);
 assert.match(passport(q,'pl'),/Wykryto problem/);
 assert.doesNotMatch(passport(q,'uk'),/Дисплей/);
 assert.equal(q.marketPrice,ref.marketPrice);
 for(const bad of [{caseScore:11},{ssdHealth:101},{batteryHealth:'-2'},{checkedOn:'2026-02-31'},{testPorts:'bogus'}])assert.throws(()=>toRow({...p,...bad}),/validation/);
});
test('only show positive savings on a checked same-spec offer for seven calendar days',()=>{
 assert.match(buyingInfo({...p,...ref},input).savings,/189.99/);
 assert.equal(buyingInfo({...p,...ref},{...input,base:false}).savings,'');
 for(const bad of [{marketMatched:''},{marketDate:'2020-12-01'},{marketDate:'2999-12-01'},{marketPrice:'1399'},{marketSource:'javascript:alert(1)'},{marketSource:'https://www.hugomedia.pl/x'}])
   assert.equal(buyingInfo({...p,...ref,...bad},input).savings,'');
 assert.equal(comparison({...ref,marketDate:'2026-12-18'},today).age,6);
});
test('step-up has more memory or storage with neither reduced, costs at most 200 PLN and is available',()=>{
 const better={...p,id:2,price:1600,ssd:'1 TB'};
 assert.equal(stepUp(p,[better]).delta,20000);
 for(const bad of [{cat:1},{quantity:0},{status:1},{price:1600.01},{price:1399},{ram:'8'},{ssd:'256'},{ssd:'unknown'}])assert.equal(stepUp(p,[{...better,...bad}]),null);
 assert.equal(stepUp(p,[better,{...better,id:3,price:1500}]).item.id,3);
});
test('watch is per browser, watches the actual discounted price and can be removed',()=>{
 const store={},read=(k,d)=>store[k]||d,write=(k,v)=>store[k]=v;
 assert.ok(toggleWatch({...p,discount:10},read,write));
 const check=patch=>priceDrops([{...p,...patch}],store['hmg-price-watch-v1']).length;
 assert.equal(check({price:1260}),0);assert.equal(check({price:1259.99}),1);
 assert.equal(check({status:1,price:1000}),0);
 assert.ok(toggleWatch(p,read,write));assert.equal(check({price:999}),0);
});
const line={id:1,amount:140000,options:['ram32']};
const cart={event_type:'telegram_click',destination:'telegram_cart_order',created_at:today+'T13:00:00Z',placement:'HM123456789ABC:240000',traffic_source:'tiktok',campaign:'X',order_items:[line,{id:2,amount:100000,options:[]}]};
test('ignore malformed or inconsistent anonymous item metadata',()=>{
 for(const a of [[line,line],[{...line,options:['bad']}],[{...line,amount:-20}],['bad'],[null]])assert.deepEqual(orderLines({order_items:a},140000),[]);
 assert.deepEqual(orderLines({product_id:8},500),[{id:8,amount:500,options:null,cost:null}]);
});
test('campaign and per-product margins use paid amounts only, keep missing costs unknown',()=>{
 const [row]=eventRows([cart],[p]).values();
 row.items[0].cost=100000;
 assert.deepEqual(lineTotals(row.items),{amount:240000,cost:null});
 const paid=changeSale(row,'paid',240000,null,today);
 const agg=commerce([], [paid],[p],range);
 assert.equal(agg.sources[0].label,'tiktok / X');
 assert.equal(agg.sources[0].converted,1);
 assert.equal(agg.sources[0].margin,null);
 assert.equal(agg.paid[0].amount-agg.paid[0].cost,40000);
 assert.equal(agg.paid[1].cost,null);
 assert.equal(agg.configs.get('ram32'),1);
 assert.equal(agg.configs.get('base'),1);
 assert.equal(commerce([],[changeSale(paid,'lost',240000,null,today)],[p],range).paid.length,0);
});
test('reservation is only a click until confirmed, manual payment is not an advertising click',()=>{
 const [row]=eventRows([{...cart,destination:'telegram_reserve'}],[p]).values();
 assert.ok(row.reserve);
 const manual=changeSale({...row,manual:true,source:'manual',campaign:''},'paid',240000,null,today);
 assert.deepEqual(totals([row,manual],range),[1,0,1,240000,null,'0.0%']);
 const report=commerce([],[manual],[p],range);
 assert.equal(report.sources[0].clicks,0);
 assert.equal(report.sources[0].count,1);
 assert.equal(report.configs.size,0);
});
test('a visit counts once even if ordering directly, and price guidance requires current evidence',()=>{
 const views=Array.from({length:10},(_,i)=>({event_type:'product_view',product_id:1,session_id:'s'+i}));
 const events=[...views,...views,{...cart,session_id:'s1'},{event_type:'bundle_select',destination:'ram32',session_id:'s2'}];
 const product={...p,...ref,marketDate:today,marketPrice:'1300'};
 const result=commerce(events,[],[product],range,today);
 assert.deepEqual(result.ends,[0,8,1,0,1]);
 assert.equal(result.options.get('ram32'),1);
 assert.equal(result.cold[0].target,130000);
 assert.equal(commerce(events,[],[product],range,'2027-01-03').cold[0].target,null);
 assert.equal(commerce(views.slice(1),[],[product],range,today).cold[0].target,null);
});
test('bag price comes from the seller, only charged once after explicit selection',async()=>{
 const {configuration,orderText}=await import('../src/core.js');
 const {configPanel}=await import('../src/configurator.js');
 const priced=fromRow(toRow({...p,bagPrice:'79.55'}));
 assert.equal(configuration(priced).total,1400);
 assert.equal(configuration(p,'bag').total,1400);
 assert.equal(configuration(priced,'bag,bag').total,1479.55);
 assert.equal(configuration({...priced,cat:1},'bag').total,1400);
 assert.throws(()=>toRow({...p,bagPrice:'-5'}),/validation/);
 assert.match(configPanel(priced,'',{},'uk',String,String),/Сумка для ноутбука/);
 assert.match(orderText([{...priced,id:1}],'pl','',{1:'bag'}),/Torba na laptopa/);
});
