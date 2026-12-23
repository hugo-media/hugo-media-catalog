import test from 'node:test';
import assert from 'node:assert/strict';
import {renderTabs,tabMemory} from '../src/mobile-shop.js';

test('shop tabs keep independent filters, sort and position even when a live filter is changed',()=>{
  const memory=tabMemory();
  const catalog={cat:0,search:'',sort:'cheap',filters:{max:'1600'},scroll:842};
  memory.save('catalog',catalog);
  catalog.filters.max='700';
  const results=memory.read('search');
  assert.equal(results.cat,-1);
  assert.deepEqual(results.filters,{});
  results.search='Lenovo';
  memory.save('search',results);
  assert.equal(memory.read('saved').filters.saved,true);
  assert.equal(memory.read('search').search,'Lenovo');
  assert.equal(memory.read('catalog').scroll,842);
  assert.equal(memory.read('catalog').sort,'cheap');
  memory.read('catalog').filters.max='999';
  assert.equal(memory.read('catalog').filters.max,'1600');
});

test('localized navigation has one active tab, accessible text and selection count',()=>{
  let position;
  const dock={style:{setProperty(_,value){position=value}},classList:{toggle(){}}};
  renderTabs(dock,'uk','saved',3);
  assert.equal(position,3);
  assert.equal(dock.innerHTML.match(/data-tab=/g).length,5);
  assert.equal(dock.innerHTML.match(/aria-current="page"/g).length,1);
  assert.match(dock.innerHTML,/data-tab="saved" aria-current="page"/);
  assert.match(dock.innerHTML,/Мій вибір<\/span><b>3<\/b>/);
  renderTabs(dock,'pl','search',0);
  assert.equal(position,2);
  assert.match(dock.innerHTML,/Szukaj/);
  assert.doesNotMatch(dock.innerHTML,/<b>/);
});
