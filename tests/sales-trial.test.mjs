import test from 'node:test';
import assert from 'node:assert/strict';
import {eventRows,changeSale,totals,csvCell,makeReference} from '../src/sales-trial.js';
const date='2026-12-14',range={from:date,to:date};
const event={event_type:'telegram_click',destination:'telegram_order',placement:'HM123456789ABC:163900',created_at:'2026-12-13T23:15:00Z',traffic_source:'tiktok',product_id:83};
const [row]=eventRows([event],[{id:83,name:'Dell'}]).values();
test('consented order references, dates and deduplication',()=>{
 assert.match(makeReference(),/^HM[A-F0-9]{12}$/);
 assert.equal(eventRows([event,event,{...event,placement:'product'}],[]).size,1);
 assert.equal(row.created,date);assert.equal(row.title,'Dell');assert.equal(row.amount,163900);
 assert.equal(eventRows([{...event,destination:'telegram_cart_order',product_id:null}],[]).size,1);
});
test('cash on delivery, confirmation and cancellation',()=>{
 const sent=changeSale(row,'shipped',row.amount,null,date);
 assert.deepEqual(totals([sent],range),[1,1,0,0,0,'0.0%']);
 assert.throws(()=>changeSale(sent,'done',row.amount,null,date));
 const paid=changeSale(sent,'paid',row.amount,null,date);
 assert.equal(totals([paid],range)[4],null);
 const done=changeSale(changeSale(paid,'shipped',row.amount,100000,date),'done',row.amount,100000,'2026-12-15');
 assert.deepEqual(totals([done],range),[1,1,1,163900,63900,'100.0%']);
 assert.equal(totals([changeSale(done,'lost',row.amount,100000,date)],range)[3],0);
 assert.equal(totals([changeSale(row,'paid',row.amount,null,'2026-12-15')],range)[2],0);
});
test('CSV escapes user-controlled cells',()=>{assert.equal(csvCell('=2+2'),'"\'=2+2"');assert.equal(csvCell('a"b'),'"a""b"')});
