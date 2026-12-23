import test from 'node:test';import assert from 'node:assert/strict';
import {configuration,upgradeOptions,orderText,toRow,fromRow} from '../src/core.js';
import {configPanel,productDraft,orderChoices} from '../src/configurator.js';
const p={id:1,name:'Laptop',brand:'HP',cat:0,status:0,price:1000,discount:'10',ram:'8',ssd:'256',bundles:'mouse,office,software',ram16Enabled:'true',ram16Price:'399',ram32Enabled:'true',ram32Price:'999',ssd512Enabled:'true',ssd512Price:'499',ssd1024Enabled:'true',ssd1024Price:'749'};
test('one option per group, discount only on laptop, exact same total in Telegram',()=>{
 const upgrades={ram:'ram16',ssd:'ssd1024'};const c=configuration(p,'mouse,office,mouse,software',upgrades);
 assert.equal(c.total,2293);assert.equal(c.pending,true);assert.equal(c.lines.length,5);
 assert.match(orderText([p],'uk','',{1:'mouse,office,software'},{1:upgrades}),/Разом: 2293.00 zł/);
 assert.match(orderText([p],'pl','',{1:'mouse'},{1:upgrades}),/SSD → 1 TB/);
});
test('disabled, stale, wrong group or manipulated choices cannot add phantom prices',()=>{
 assert.equal(configuration({...p,ram16Enabled:''},'photoshop,evil',{ram:'ram16',ssd:'ram32'}).total,900);
 assert.equal(upgradeOptions({...p,cat:1}).length,0);
 assert.equal(upgradeOptions({...p,ram:'32',ssd:'1 TB'}).length,0);
 assert.equal(configuration(p,'',null).total,900);
});
test('product persistence roundtrips editable configuration and validates enabled prices/capacity',()=>{
 const restored=fromRow(toRow(p));assert.equal(restored.ram16Price,'399');assert.equal(restored.ssd1024Enabled,'true');
 for(const value of ['-1','NaN','10001',''])assert.throws(()=>toRow({...p,ram16Price:value}),/validation/);
 assert.throws(()=>toRow({...p,ram:'16'}),/validation/);
 assert.equal(configuration({...p,ram16Price:'0'},'',{ram:'ram16'}).total,900);
});
test('per-product configurations do not leak into another cart item and decimals are rounded once in cents',()=>{
 const other={...p,id:2,price:10.15,discount:'0',bundles:'mouse'};
 const text=orderText([p,other],'uk','',{2:'mouse'},{1:{ram:'ram16'}});
 assert.match(text,/Разом: 1354.15 zł/);
});

test('opening a product starts at its discounted base and only cart editing restores saved extras',()=>{
 const saved={bundles:{1:'mouse'},upgrades:{1:{ram:'ram16',ssd:'ssd1024'}}};
 const draft=productDraft(p.id);
 assert.equal(configuration(p,draft.bundles,draft.upgrades).total,900);
 const html=configPanel(p,draft.bundles,draft.upgrades,'uk',String,String);
 assert.match(html,/Базова комплектація<\/strong><b>900 zł/);
 assert.match(html,/8 ГБ RAM · 256 ГБ SSD/);
 assert.equal((html.match(/value="" checked/g)||[]).length,2);
 assert.doesNotMatch(html,/data-reset-config|type="checkbox"[^>]+checked/);
 const editing=productDraft(p.id,saved);
 assert.equal(configuration(p,editing.bundles,editing.upgrades).total,2093);
 editing.upgrades.ssd='ssd512';
 assert.equal(saved.upgrades[1].ssd,'ssd1024');
 assert.equal(productDraft(p.id).editing,false);
});

test('the base remains visible after customization, including when only accessories are offered',()=>{
 const fixed={...p,ram:'16 GB',ssd:'1024',ram32Enabled:''};
 const html=configPanel(fixed,'mouse',{},'pl',String,String);
 assert.match(html,/16 GB RAM · 1 TB SSD/);
 assert.match(html,/Konfiguracja bazowa<\/strong><b>900 zł/);
 assert.match(html,/data-reset-config/);
 assert.match(html,/Razem<\/span><strong>945 zł/);
 assert.doesNotMatch(html,/type="radio"/);
});

test('Telegram uses only the visible order context, including a quick order for a cart item',()=>{
 const saved={bundles:{1:'mouse'},upgrades:{1:{ram:'ram16'}}};
 const draft={...productDraft(1),bundles:'office',upgrades:{ssd:'ssd512'}};
 const text=(cartOrder,current)=>{
   const {bundles,upgrades}=orderChoices(cartOrder,saved,current,1);
   return orderText([p],'uk','',bundles,upgrades);
 };
 assert.match(text(false,null),/Разом: 900.00 zł/);
 assert.match(text(false,productDraft(1)),/Разом: 900.00 zł/);
 assert.match(text(false,{...draft,id:2}),/Разом: 900.00 zł/);
 assert.match(text(false,draft),/Разом: 1599.00 zł/);
 assert.match(text(true,draft),/Разом: 1344.00 zł/);
});
