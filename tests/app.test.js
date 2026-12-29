// Drives the built app's real forms in a browser and checks gallons and TTB totals.
//   python3 build_index.py src/bin-to-bottle.html && node tests/app.test.js [--site public] [name…]
// Needs Playwright with Chromium. It opens the practice app only, on an empty company, and never uses the network.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
let pw; try { pw = require('playwright') } catch (e) { pw = require('/opt/node-tools/node_modules/playwright') }
const args = process.argv.slice(2), si = args.indexOf('--site'), site = path.resolve(si >= 0 ? args.splice(si, 2)[1] : 'public'), only = args;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(site, decodeURIComponent(q.url.split(/[?#]/)[0])); if (f.endsWith('/') || !path.extname(f)) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d) }) });

let page;
const ev = s => page.evaluate(s => window.eval(s), s);
const act = (name, data = {}) => ev(`A.${name}(${JSON.stringify(data)})`);
// fill the open form and press its button; returns the error it shows, or ''
async function submit(vals = {}) {
  for (const [k, v] of Object.entries(vals)) {
    const s = '#f_' + k, tag = await page.$eval(s, e => e.tagName + ':' + e.type).catch(() => { throw new Error('no field ' + k) });
    if (tag.startsWith('SELECT')) { await page.$eval(s, (e, v) => { if (e.id === 'f_additive' && ![...e.options].some(o => o.value === v)) e.add(new Option(v, v)) }, String(v)); await page.selectOption(s, String(v)) } else if (tag.endsWith('checkbox')) await page.setChecked(s, v); else await page.fill(s, String(v));
  }
  await page.click('#sheetForm button[type=submit]'); await page.waitForTimeout(20);
  return ev(`document.querySelector('#sheet').hidden||document.querySelector('#sheetErr').hidden?'':document.querySelector('#sheetErr').textContent`);
}
const ok = async (name, data, vals) => { await act(name, data); assert.equal(await submit(vals), '', name) };
const refuse = async (re, name, data, vals) => { await act(name, data); assert.match(await submit(vals), re); await ev('closeSheet()') };
const gal = id => ev(`V('${id}').gal`), near = (a, b, m) => assert(Math.abs(a - b) < 0.02, `${m || ''} got ${a}, want ${b}`);
// one report figure
const line = (k, c, period = '2026-10', bond = 'OURS', sec = 'A') => ev(`(GEN++,lineOf(ttb('${bond}','${period}'),'${sec}','${k}','${c}'))`);
// what the ledger says is on hand must be what the tanks and the shelves hold
async function balanced(why = '') {
  const r = await ev(`(()=>{GEN++;const t=ttb('OURS','2026-12'),c=['a','b','c','d','e','f'],s=k=>c.reduce((a,x)=>a+t[k+x],0);return{bulk:s('endA'),tanks:db.vessels.filter(v=>v.lotId&&isWine(L(v.lotId))&&bondOf(L(v.lotId))==='OURS').reduce((a,v)=>a+v.gal,0),
    cased:s('endB'),shelf:skus().reduce((a,k)=>a+k.onHand*k.galPer,0),low:Math.min(...c.map(x=>Math.min(t['endA'+x],t['endB'+x])))}})()`);
  near(r.bulk, r.tanks, why + ' bulk against tanks:'); near(r.cased, r.shelf, why + ' packaged against the shelf:'); assert(r.low > -0.02, why + ' a column went below zero: ' + r.low);
}
const lot = (id, o = {}) => `db.lots.push({id:'${id}',code:'${id.toUpperCase()}',varietal:'Dabinett',vintage:2026,owner:'OURS',color:'white',state:'juice',kind:'cider',base:'apple',tons:0,abv:null,pH:3.6,TA:6,brix0:12.6,blocks:[],parentId:null,...${JSON.stringify(o)}});`;
const setup = (js = '') => ev(`db=blankDb('Test Cider','t@x.test');db.facility={types:['cidery'],permits:{},tier:1,configured:true};db.parties.push({id:'cu',type:'customer',name:'Pub'},{id:'ve',type:'vendor',name:'Press Co',bondNo:'BW-9'},{id:'ap',type:'client',name:'Alt Co',bondType:'ap',bondNo:'BW-2'});
  for(let i=1;i<=6;i++)db.vessels.push({id:'T-0'+i,code:'T-0'+i,cap:3000,kind:'Stainless tank',location:'',lotId:null,gal:0,sensor:''});${js};save();render()`);
// a finished lot, through the real "Fermentation complete" form
async function finished(id, tank, g, date = '2026-10-10', x = {}, o = {}) { await ev(lot(id, o) + `Object.assign(V('${tank}'),{lotId:'${id}',gal:${g},needsClean:false});save()`); await ok('complete', { id: tank }, { date, abv: 6.5, ...x }) }
const pack = (tank, units, sku, date, x = {}) => ok('bottle', { id: tank }, { date, format: 'can12', units, sku, ...x });
const ship = async (sku, qty, date) => { await ev(`db.sos.push({id:'s${Math.random()}',no:'SO-x',date:'${date}',partyId:'cu',status:'draft',notes:'',lines:[{type:'cased',sku:'${sku}',qty:${qty},unit:'cases',price:1}]});save()`); await act('shipSO', { id: await ev('db.sos.at(-1).id') }); return submit({ date }) };
const additive = (name, cat, extra = '{}') => `db.additives.push({id:uid('ad'),name:'${name}',rate:8,unit:'pct_vol',cat:'${cat}',tax:CAT_TAX['${cat}']||'none',alcPct:0,...${extra}});`;
const RASP = additive('Rasp', 'Fruit or fruit juice (not apple or pear)');

const tests = {
  async 'juice to shipment balances'() {
    await setup(); await ok('juiceIn', {}, { partyId: 've', product: 'Dabinett juice', gal: 2000, vesselId: 'T-01', brix: 12, date: '2026-10-02' });
    assert.match(await ev(`view={page:'ttb',id:null,tab:'2026-10'};wineReport()`), /Apple juice<\/td><td class="r num">2,000 gal[\s\S]*Not finished at the end/);
    await ok('complete', { id: 'T-01' }, { date: '2026-10-20', abv: 6.5 }); near(await line('produced', 'f'), 2000);
    await ok('transfer', { id: 'T-01' }, { to: 'T-02', gal: 1900, loss: 50, date: '2026-11-03' }); await pack('T-02', 400, 'DB', '2026-11-10', { loss: 10 });
    assert.equal(await ship('DB', 100, '2026-12-01'), ''); await balanced(); near(await line('begin', 'f', '2026-12'), 2000 - 50 - 900 - 10); near(await line('b_taxpaid', 'f', '2026-12', 'OURS', 'B'), 225) },
  async 'a later CO2 entry leaves earlier months alone'() {
    await setup(); await finished('l1', 'T-01', 2000); await ok('labResults', { id: 'l1' }, { co2: 0.75, date: '2026-12-05' });
    near(await line('produced', 'f'), 2000); near(await line('produced', 'd'), 0); near(await line('classOut', 'f', '2026-12'), 2000); near(await line('endA', 'd', '2026-12'), 2000); near(await line('endA', 'f', '2026-12'), 0); await balanced();
    await ok('labResults', { id: 'l1' }, { co2: 0.7, date: '2026-10-10' }); near(await line('produced', 'd'), 2000) },
  async 'fruit added later moves only what is left'() {
    await setup(RASP); await finished('l1', 'T-01', 1000); await pack('T-01', 200, 'PLAIN', '2026-11-05'); await ok('addAddition', { id: 'T-01' }, { additive: 'Rasp', rate: 10, unit: 'pct_vol', date: '2026-12-02' });
    near(await gal('T-01'), 605); near(await line('bottled', 'f', '2026-11'), 450); near(await line('classOut', 'f', '2026-12'), 550); near(await line('added', 'a', '2026-12'), 605); near(await line('sweetUsed', 'a', '2026-12'), 550);
    assert.equal(await ship('PLAIN', 50, '2026-12-10'), ''); near(await line('b_taxpaid', 'f', '2026-12', 'OURS', 'B'), 112.5); await balanced() },
  async 'fruit in a parent after a blend does not reach the blend'() {
    await setup(RASP); await finished('l1', 'T-01', 1000); await finished('l2', 'T-02', 700);
    await act('newBlend'); await ev(`Object.assign(draft,{date:'2026-11-04',lines:[{vesselId:'T-01',gal:300},{vesselId:'T-02',gal:700}],dest:'T-03',code:'BLD'});A.saveBlend()`); near(await gal('T-03'), 1000);
    await ok('addAddition', { id: 'T-01' }, { additive: 'Rasp', rate: 8, unit: 'pct_vol', date: '2026-12-02' }); assert.equal(await ev(`GEN++;taxClass(db.lots.find(l=>l.code==='BLD'))`), 'f'); near(await line('blendProd', 'a', '2026-11'), 0); await balanced() },
  async 'blending two classes reports the whole blend, and CO2 is carried'() {
    await setup(RASP); await finished('l1', 'T-01', 300); await ok('addAddition', { id: 'T-01' }, { additive: 'Rasp', rate: 1, unit: 'pct_vol', addGal: 0, date: '2026-10-11' }); await finished('l2', 'T-02', 700);
    await act('newBlend'); await ev(`Object.assign(draft,{date:'2026-11-04',lines:[{vesselId:'T-01',gal:300},{vesselId:'T-02',gal:700}],dest:'T-03',code:'BLD'});A.saveBlend()`); near(await line('blendProd', 'a', '2026-11'), 1000); near(await line('blendUsed', 'f', '2026-11'), 700); near(await line('blendUsed', 'a', '2026-11'), 300); await balanced();
    await setup(); await finished('l1', 'T-01', 1000, '2026-10-10', { co2: 0.75 }); await finished('l2', 'T-02', 1000, '2026-10-10', { co2: 0.75 });
    await act('newBlend'); await ev(`Object.assign(draft,{date:'2026-11-04',lines:[{vesselId:'T-01',gal:1000},{vesselId:'T-02',gal:1000}],dest:'T-03',code:'FIZZ'});A.saveBlend()`); near(await line('endA', 'd', '2026-11'), 2000); near(await line('blendProd', 'd', '2026-11'), 0) },
  async 'tax classes'() {
    await setup(RASP + additive('Lime flavor', 'Flavor containing alcohol') + additive('Vanilla flavor', 'Flavor containing alcohol', '{fruit:false}'));
    const c = (abv, co2, adds = [], x = {}) => ev(`classify({kind:'cider',base:'apple',abv:${abv},co2:${co2},carb:'forced',tier:1,adds:${JSON.stringify(adds.map(a => ({ additive: a, amount: 1, amountUnit: 'gal' })))},...${JSON.stringify(x)}}).col`);
    for (const [want, ...a] of [['f', 6.5, 0.5], ['d', 6.5, 0.7], ['a', 6.5, 0.3, ['Rasp']], ['d', 6.5, 0.5, ['Rasp']], ['d', 9, 0.5], ['a', 9, 0.3], ['d', 12, 0.5, [], { kind: 'wine', base: 'grape' }], ['a', 7, 0.5, [], { kind: 'wine', base: 'grape' }], ['a', 7, 0.5, [], { kind: 'mead', base: 'honey' }], ['d', 7, 0.7, [], { kind: 'mead', base: 'honey' }], ['a', 6.5, null, ['Lime flavor']], ['f', 6.5, null, ['Vanilla flavor']], ['b', 17, null]]) assert.equal(await c(...a), want, JSON.stringify(a));
    const cat = (n, k = 'purée') => ev(`additiveForStock({product:'${n}',cat:'${k}',unit:'gal'}).cat`);
    assert.match(await cat('Dabinett juice', 'juice'), /^Apple/); assert.match(await cat('Apple raspberry purée'), /^Fruit/); assert.match(await cat('Natural raspberry flavor', 'flavor'), /^Flavor/); assert.match(await cat('Mystery juice', 'juice'), /^Fruit/) },
  async 'every fruit makes it wine, and ginger does not'() {
    const F = 'Fruit or fruit juice (not apple or pear)', FL = 'Flavor containing alcohol';
    await setup(RASP + additive('Fresh ginger juice', F) + additive('Natural ginger flavor (contains alcohol)', FL) + additive('Raspberry ginger purée', F) + additive('Dragonfruit ginger juice', F) + additive('Mystery ginger flavor', FL));
    const c = a => ev(`classify({kind:'cider',base:'apple',abv:6.5,co2:null,tier:1,gal:1000,adds:[{additive:${JSON.stringify(a)},amount:0.1,amountUnit:'gal'}]}).col`);
    for (const [a, want] of [['Rasp', 'a'], ['Fresh ginger juice', 'f'], ['Natural ginger flavor (contains alcohol)', 'f'], ['Raspberry ginger purée', 'a'], ['Dragonfruit ginger juice', 'a'], ['Mystery ginger flavor', 'a']]) assert.equal(await c(a), want, a);
    const cat = (n, k) => ev(`additiveForStock({product:'${n}',cat:'${k}',unit:'gal'}).cat`); assert.equal(await cat('Ginger purée', 'purée'), 'Spice or botanical'); assert.equal(await cat('Organic ginger root concentrate', 'concentrate'), 'Spice or botanical'); assert.match(await cat('Pineapple ginger purée', 'purée'), /^Fruit/) },
  async 'a blend with a fruit-based lot is wine whichever lot comes first'() {
    for (const [x, y] of [['T-01', 'T-02'], ['T-02', 'T-01']]) { await setup(); await finished('l1', 'T-01', 900); await finished('l2', 'T-02', 100, '2026-10-10', {}, { base: 'fruit' });
      await act('newBlend'); await ev(`Object.assign(draft,{date:'2026-11-04',lines:[{vesselId:'${x}',gal:${x === 'T-01' ? 900 : 100}},{vesselId:'${y}',gal:${y === 'T-01' ? 900 : 100}}],dest:'T-03',code:'B'});A.saveBlend()`); near(await line('endA', 'a', '2026-11'), 1000, x); near(await line('endA', 'f', '2026-11'), 0); await balanced() } },
  async 'bought juice with another fruit in its name is questioned once'() {
    await setup(); const v = { partyId: 've', product: 'Raspberry apple juice', gal: 100, vesselId: 'T-01', brix: 12, date: '2026-10-02' }; await act('juiceIn'); assert.match(await submit(v), /choose Other fruit/); assert.equal(await submit({ base: 'fruit' }), ''); assert.equal(await ev('db.lots[0].base'), 'fruit');
    await act('juiceIn'); assert.match(await submit({ ...v, product: 'Winter Banana juice', vesselId: 'T-02' }), /tap Receive juice again/); assert.equal(await submit(), ''); assert.equal(await ev('db.lots[1].base'), 'apple'); await ok('juiceIn', {}, { ...v, product: 'Dabinett juice', vesselId: 'T-03' }) },
  async 'ingredients logged into a tank are listed for Part IV'() {
    await setup(RASP); await finished('l1', 'T-01', 1000); await ok('addAddition', { id: 'T-01' }, { additive: 'Rasp', rate: 8, unit: 'pct_vol', date: '2026-11-05' }); assert.deepEqual(await ev(`materials('OURS','2026-11-01','2026-12-01').rows`), [['Rasp (logged into a tank)', 80, 'gal']]); assert.deepEqual(await ev(`materials('OURS','2026-10-01','2026-11-01').rows`), []) },
  async 'additions can be taken back with their gallons and stock'() {
    await setup(`db.stock.push({id:'st1',tag:'S-1',product:'Dabinett juice',cat:'juice',unit:'gal',qty:50,left:50,container:'drum',status:'ok',received:'2026-10-01',use:[]})`); await finished('l1', 'T-01', 1000);
    await ok('useStock', { id: 'st1', v: 'T-01' }, { amt: 50, addGal: 50, date: '2026-11-01' }); near(await gal('T-01'), 1050); near(await line('added', 'f', '2026-11'), 1050); near(await line('sweetUsed', 'f', '2026-11'), 1000); await balanced();
    await ok('delAddition', { id: await ev('db.additions[0].id') }, { reason: 'Wrong tank' }); near(await gal('T-01'), 1000); assert.equal(await ev('db.stock[0].left'), 50); near(await line('added', 'f', '2026-11'), 0); await balanced() },
  async 'a work order that adds juice raises the gallons'() {
    await setup(additive('Apple juice', 'Apple or pear juice')); await finished('l1', 'T-01', 1000, '2026-10-10'); await ev(`newWO({type:'addition',title:'Sweeten',vesselIds:['T-01'],lotId:'l1',gal:1000,items:[calcItem({additive:'Apple juice',rate:5,unit:'pct_vol'},1000)],due:today(),checklist:[]});save()`);
    await ok('doneWO', { id: await ev('db.workOrders.at(-1).id') }); near(await gal('T-01'), 1050); await balanced() },
  async 'shipping the same SKU from two lots books each lot'() {
    await setup(); await finished('l1', 'T-01', 700); await finished('l2', 'T-02', 700, '2026-10-12'); await pack('T-01', 300, 'DJ', '2026-11-01'); await pack('T-02', 300, 'DJ', '2026-11-02');
    assert.equal(await ship('DJ', 500, '2026-12-01'), ''); assert.deepEqual(await ev(`db.ops.filter(o=>o.kind==='b_taxpaid').map(o=>[o.lotId,o.gal])`), [['l1', 675], ['l2', 450]]); assert.match(await ship('DJ', 101, '2026-12-02'), /Only 100/); await balanced();
    await finished('l3', 'T-03', 700, '2026-10-12', {}, { owner: 'ap' }); await refuse(/belongs to someone else/, 'bottle', { id: 'T-03' }, { date: '2026-11-03', format: 'can12', units: 10, sku: 'DJ' }) },
  async 'one case at a time does not drift'() {
    await setup(); await finished('l1', 'T-01', 1000); await ok('bottle', { id: 'T-01' }, { date: '2026-11-01', format: 'btl750', units: 40, sku: 'B' }); for (let i = 0; i < 40; i++) assert.equal(await ship('B', 1, '2026-12-01'), ''); near(await line('endB', 'f', '2026-12', 'OURS', 'B'), 0); await balanced() },
  async 'adjusting, dumping back, returns and corrections'() {
    await setup(); await finished('l1', 'T-01', 1000); await ok('adjustTank', { id: 'T-01' }, { why: 'inv_loss', gal: 12, date: '2026-11-01', note: 'Dipstick' }); await ok('adjustTank', { id: 'T-01' }, { why: 'loss', gal: 8, date: '2026-11-01', note: 'Hose' }); near(await line('inv_loss', 'f', '2026-11'), 12);
    await pack('T-01', 400, 'X', '2026-11-05'); await ok('fixOp', { id: await ev(`db.ops.find(o=>o.kind==='bottled').id`) }, { n: 40, why: 'Typed 400' }); near(await gal('T-01'), 890); assert.equal(await ev('skus()[0].onHand'), 40); await balanced('after a correction');
    for (const [why, n, x] of [['b_break', 0.5], ['b_taste', 1], ['b_dump', 10, { to: 'T-01' }], ['b_short', 1], ['b_return', 2], ['b_export', 3]]) await ok('adjustCases', { sku: 'X' }, { why, n, date: '2026-12-01', note: 'x', ...x }); near(await ev('skus()[0].onHand'), 26.5); near(await gal('T-01'), 912.5); await balanced('after case adjustments');
    await refuse(/only has/, 'adjustTank', { id: 'T-01' }, { why: 'loss', gal: 5000, date: '2026-12-01', note: 'x' }) },
  async 'received in bond and opening cases'() {
    await setup(); await ok('bondIn', {}, { partyId: 've', product: 'Bulk cider', abv: 6, gal: 1500, vesselId: 'T-01', date: '2026-11-02' }); near(await line('received', 'f', '2026-11'), 1500);
    await ok('openingCases', {}, { product: 'Old stock', abv: 6, format: 'can12', units: 100, sku: 'OLD', date: '2026-10-01' }); near(await line('begin', 'f', '2026-10', 'OURS', 'B'), 225); assert.equal(await ship('OLD', 60, '2026-12-01'), ''); await balanced() },
  async 'topping and barrels'() {
    await setup(`for(let i=1;i<=3;i++)db.vessels.push({id:'BRL-00'+i,code:'BRL-00'+i,cap:i===3?30:59,kind:'Barrel',location:'',lotId:null,gal:0,oak:'French',cooperage:'x',toast:'M',year:2024})`); await finished('l1', 'T-01', 500);
    await act('barrelDown'); await ev(`document.querySelectorAll('input[name="f_barrels"]').forEach(x=>x.checked=x.value!=='BRL-003')`); assert.equal(await submit({ per: 59, date: '2026-11-01' }), ''); near(await gal('T-01'), 382);
    await act('topLot', { id: 'l1' }); assert.equal(await submit({ gal: 2, from: 'T-01', skip: true }), ''); near(await gal('T-01'), 380); await ev(`GEN++`);
    near(await ev(`ttb('OURS',today().slice(0,7)).A.loss.f`), 2) },
  async 'the last of a tank is written off'() {
    await setup(); await finished('l1', 'T-01', 1000); await ok('transfer', { id: 'T-01' }, { to: 'T-02', gal: 999.6, loss: 0, date: '2026-11-01' }); near(await line('loss', 'f', '2026-11'), 0.4); await balanced() },
  async 'dates and filed periods'() {
    await setup(); await finished('l1', 'T-01', 1000, '2026-10-10'); await refuse(/finished on/, 'transfer', { id: 'T-01' }, { to: 'T-02', gal: 10, date: '2026-10-01' }); await refuse(/future/, 'transfer', { id: 'T-01' }, { to: 'T-02', gal: 10, date: '2099-01-01' }); await refuse(/less than zero/, 'transfer', { id: 'T-01' }, { to: 'T-02', gal: 10, loss: -5, date: '2026-11-01' });
    await act('fileTTB', { id: 'OURS', p: '2026-Q4' }); assert.equal(await ev('db.ttbFiled.length'), 0, 'a period that has not ended'); await act('fileTTB', { id: 'OURS', p: '2026-10' }); assert.equal(await ev('db.ttbFiled.length'), 1);
    await refuse(/marked as filed/, 'transfer', { id: 'T-01' }, { to: 'T-02', gal: 10, date: '2026-10-20' }); await refuse(/marked as filed/, 'labResults', { id: 'l1' }, { co2: 0.8, date: '2026-10-10' }); await ok('transfer', { id: 'T-01' }, { to: 'T-02', gal: 10, date: '2026-11-01' });
    assert.doesNotMatch(await ev(`view={page:'ttb',id:'OURS',tab:'2026-10'};wineReport()`), /changed since/); await ev(`db.ops.find(o=>o.kind==='produced').gal=900;GEN++`); assert.match(await ev(`wineReport()`), /changed since[\s\S]*filed 1,000\.0, now 900\.0/) },
  async 'quarters and years add up the months'() {
    await setup(); await finished('l1', 'T-01', 1000, '2026-10-10'); await finished('l2', 'T-02', 500, '2026-11-10'); near(await line('produced', 'f', '2026-Q4'), 1500); near(await line('produced', 'f', '2026'), 1500); near(await line('begin', 'f', '2026-Q4'), 0); assert.deepEqual(await ev(`['2026-Q4','2026','2026-12','2026-Q1'].map(monthRange)`), [['2026-10-01', '2027-01-01'], ['2026-01-01', '2027-01-01'], ['2026-12-01', '2027-01-01'], ['2026-01-01', '2026-04-01']]) },
  async 'an import that was worked on cannot be undone'() {
    await setup(`Object.assign(V('T-01'),{lotId:'l9',gal:500});${lot('l9', { state: 'wine', abv: 6, producedDate: '2026-10-01' })}logOp({date:'2026-10-01',kind:'opening',lotId:'l9',gal:800,ref:'',note:''});db.imports.push({id:'im',target:'lots',added:1,updated:1,entries:[{coll:'lots',id:'l9',before:null},{coll:'vessels',id:'T-01',before:{id:'T-01',code:'T-01',cap:3000,kind:'Stainless tank',lotId:null,gal:0}},{coll:'ops',id:db.ops.at(-1).id,before:null}]});Object.assign(V('T-02'),{lotId:'l9',gal:300})`);
    await act('importUndo', { id: 'im' }); await act('importUndo', { id: 'im' }); assert.equal(await ev('db.lots.length'), 1); await ev(`Object.assign(V('T-02'),{lotId:null,gal:0})`); await act('importUndo', { id: 'im' }); await act('importUndo', { id: 'im' }); assert.equal(await ev('db.lots.length+db.ops.length'), 0) },
  async 'press fractions keep what was in the fermenter'() {
    await setup(RASP + `db.additions.push({id:'a1',date:'2026-10-01',lotId:'l1',vesselIds:['T-01'],items:[{additive:'Rasp',amount:80,amountUnit:'gal'}],ref:''});` + lot('l1', { state: 'must' }) + lot('l2', { parentId: 'l1', startDate: '2026-10-05' }) + lot('l3', { parentId: 'l1', startDate: '2026-09-01' }));
    assert.deepEqual(await ev(`GEN++,['l2','l3'].map(i=>classAt(Object.assign(L(i),{state:'wine',abv:6}),'2026-11-01'))`), ['a', 'f']) },
  async 'every theme is readable, light and dark'() {
    const bad = await ev(`(()=>{const L_=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]},cr=(a,b)=>{const x=L_(a),y=L_(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)},out=[];
      for(const k in LOOKS)for(const m of['light','dark']){const v=lookVars(k,m);if(Object.values(v).some(c=>!/^#[0-9A-F]{6}$/i.test(c||'')))out.push(k+' '+m+' is missing a color');
        for(const[a,b]of[['ink','bg'],['ink','surface'],['ink','surface-2'],['ink','accent-soft'],['ink','warn-soft'],['ink','bad-soft'],['muted','bg'],['muted','surface'],['muted','surface-2'],['accent','surface'],['accent','bg'],['accent','accent-soft'],['accent-ink','accent'],['ok','ok-soft'],['warn','warn-soft'],['warn','surface'],['bad','bad-soft'],['bad','surface'],['rail-ink','rail'],['rail-muted','rail'],['rail-on','rail-2'],['rail','mark'],['warn','warn-soft']])if(cr(v[a],v[b])<4.5)out.push([k,m,a,b,cr(v[a],v[b]).toFixed(2)].join(' '))}return out})()`);
    assert.deepEqual(bad, []); assert.equal(await ev('look'), 'tokyo', 'the theme people start with');
    await act('setLook', { t: 'copper' }); await act('setTheme', { t: 'dark' }); assert.equal(await ev(`getComputedStyle(document.body).backgroundColor`), 'rgb(20, 16, 13)');
    await act('setLook', { t: 'nope' }); assert.equal(await ev('look'), 'copper'); await act('setLook', { t: 'tokyo' }); await act('setTheme', { t: 'auto' }) },
  async 'a lot takes the color of what is in it'() {
    const hsl = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; return { l: (M + m) / 2, h: !d ? 0 : ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 } };
    const hue = async (id, date) => hsl(await ev(`GEN++,lotHue(L('${id}')${date ? `,'${date}'` : ''})`)), gold = x => x.h > 35 && x.h < 50, purple = x => x.h > 270 && x.h < 325 && x.l < 0.45;
    await setup(additive('Marionberry purée', 'Fruit or fruit juice (not apple or pear)') + additive('Natural marionberry flavor', 'Flavor containing alcohol') + additive('Lime juice', 'Fruit or fruit juice (not apple or pear)'));
    await finished('l1', 'T-01', 1000); await finished('l2', 'T-02', 1000); await finished('l3', 'T-04', 500); assert(gold(await hue('l1')));
    for (const a of ['Natural marionberry flavor', 'Lime juice']) await ok('addAddition', { id: 'T-04' }, { additive: a, rate: 2, unit: 'pct_vol', date: '2026-11-01' }); assert(gold(await hue('l3')), 'clear flavor and lime');
    await ok('addAddition', { id: 'T-02' }, { additive: 'Marionberry purée', rate: 8, unit: 'pct_vol', date: '2026-11-05' }); assert(purple(await hue('l2')), 'marionberry'); assert(gold(await hue('l2', '2026-11-04')), 'before the purée');
    assert.equal(await ev(`L('l2').color`), 'white', 'the choice addition rules use'); const rgb = await ev(`nav('cellar');getComputedStyle([...document.querySelectorAll('.tank')].find(t=>/T-02/.test(t.textContent)).querySelector('.fill i')).backgroundColor`); assert.equal('#' + rgb.match(/\d+/g).map(x => (+x).toString(16).padStart(2, '0')).join('').toUpperCase(), await ev(`lotHue(L('l2'))`));
    await act('newBlend'); await ev(`Object.assign(draft,{date:'2026-11-10',lines:[{vesselId:'T-01',gal:1000},{vesselId:'T-02',gal:100}],dest:'T-03',code:'MIX'});A.saveBlend()`); const mix = await hue(await ev(`db.lots.find(l=>l.code==='MIX').id`)); assert(!purple(mix) && mix.h < (await hue('l1')).h - 3, 'a tenth of marionberry only blushes');
    await ok('juiceIn', {}, { partyId: 've', product: 'Boysenberry juice', base: 'fruit', gal: 100, vesselId: 'T-05', brix: 10, date: '2026-11-02' }); assert(purple(await hue(await ev(`db.juiceIn[0].lotId`))), 'bought as juice') },
  async 'the menu follows the role, and nobody gains a page'() {
    await setup(); const as = r => ev(`db.users=[{id:'u',name:'A B',roleId:'${r}',active:true}];db.settings.currentUser='u';nav('today');[...document.querySelectorAll('#nav [data-go]')].map(b=>b.dataset.go)`);
    assert.deepEqual(await as('owner'), ['today', 'plan', 'work', 'intake', 'cellar', 'runs', 'packaging', 'packruns', 'qa', 'shipping', 'stock', 'orders', 'contacts', 'ttb', 'equipment', 'setup', 'users', 'help']);
    const crew = await as('cellar'); for (const k of ['qa', 'shipping', 'orders', 'ttb']) assert(!crew.includes(k), 'crew sees ' + k); for (const k of ['runs', 'packaging', 'cellar', 'stock']) assert(crew.includes(k), 'crew lost ' + k);
    for (const k of ['qa', 'shipping']) assert.match(await ev(`nav('${k}');document.querySelector('#main').textContent`), /No access/); assert.equal(await ev(`allowed('shipSO')||allowed('poStatus')`), false); assert.equal(await ev(`allowed('labResults')`), true);
    const ship = await as('shipping'), lab = await as('lab'); assert.deepEqual(ship, ['today', 'plan', 'work', 'intake', 'packaging', 'packruns', 'shipping', 'stock', 'equipment', 'help']); assert.deepEqual(lab, ['today', 'plan', 'work', 'intake', 'cellar', 'runs', 'packaging', 'packruns', 'qa', 'stock', 'equipment', 'help']);
    assert.equal(await ev(`allowed('labResults')&&allowed('stockHold')&&allowed('logReading')&&!allowed('shipSO')&&!allowed('transfer')&&!allowed('bottle')&&!allowed('receiveStock')`), true, 'lab');
    await as('shipping'); assert.equal(await ev(`allowed('shipSO')&&allowed('receiveStock')&&allowed('poStatus')&&!allowed('editSO')&&!allowed('labResults')&&!allowed('receive')&&canPage('bol')&&!canPage('so')&&!canPage('po')`), true, 'shipping'); assert.doesNotMatch(await ev(`nav('shipping',null,'in');document.querySelector('#main').textContent`), /Receive fruit|Juice arrival/) },
  async 'packaging runs are kept by machine'() {
    await setup(`db.assets.push({id:'c1',name:'Canner 1',cat:'Canner',code:'E1',perHour:100},{id:'b1',name:'Bottler 1',cat:'Bottler',code:'E2'},{id:'k1',name:'Kegger',cat:'Keg machine',code:'E3'},{id:'old',name:'Canning line',cat:'Packaging line',code:'E4'})`); await finished('l1', 'T-01', 2000);
    const text = () => ev(`document.querySelector('#main').textContent`); await ev(`nav('packruns')`); assert.match(await text(), /Canner 1[\s\S]*Bottler 1[\s\S]*Kegger/);
    // the machine picks the format, and the format picks the machine
    await act('startPack', { line: 'k1' }); assert.deepEqual(await ev(`[$('#f_lineId').value,fmtKind($('#f_format').value)]`), ['k1', 'keg']); await page.selectOption('#f_format', 'btl750'); assert.equal(await ev(`$('#f_lineId').value`), 'b1');
    await ev(`$('#f_lineId').value='k1'`); await page.click('#sheetForm button[type=submit]'); assert.match(await ev(`$('#sheetErr').textContent`), /Kegger is a keg machine/); await ev('closeSheet()');
    await ok('startPack', { line: 'c1' }, { v: 'T-01' }); assert.equal(await ev('view.page'), 'packruns'); await refuse(/still running on Canner 1/, 'startPack', { line: 'c1' }, { v: 'T-01' }); await ok('startPack', { line: 'b1' }, { v: 'T-01' });
    await ev(`nav('packruns',null,'btl')`); assert.equal(await ev(`document.querySelectorAll('[data-act="packFinish"]').length`), 1); await page.clock.fastForward('02:00:00');
    await act('packFinish', { id: await ev(`db.packRuns.find(r=>r.lineId==='c1').id`) }); assert.equal(await submit({ units: 100 }), ''); await act('packFinish', { id: await ev(`db.packRuns.find(r=>r.lineId==='b1').id`) }); assert.equal(await submit({ units: 40, sku: 'B1' }), '');
    assert.deepEqual(await ev(`db.bottlings.map(b=>[b.lineId,packStats(b).rate])`), [['c1', 100], ['b1', 75]], 'each against its own target'); near(await ev(`packRate('cases','b1').rate`), 1 / 3 * 20 + 2 / 3 * 75, 'a bottler learns only from its own runs');
    await ev(`nav('packruns','b1')`); assert.match(await text(), /Bottler 1 only/); assert.equal(await ev(`document.querySelectorAll('#main table tbody tr').length`), 1);
    // goods packed before the app are inventory, not a run
    await ev(`db.bottlings.push({...db.bottlings[0],id:'op',no:'BT-OPEN',opening:true,sku:'OP'});nav('packruns')`); assert.doesNotMatch(await text(), /BT-OPEN/); await ev(`db.bottlings.pop();nav('packaging',null,'runs')`); assert.equal(await ev('view.page'), 'packruns'); await balanced();
    assert.deepEqual(await ev(`['Kegging line','Bottling line','Canning line','Seamer','Case packer','Labeler'].map(impEqCat)`), ['Keg machine', 'Bottler', 'Canner', 'Canner', 'Packaging line', 'Packaging line']) },
  async 'an older company gets the lab and shipping roles once'() {
    await setup(); const names = () => ev(`db.roles.map(r=>r.name)`); assert.deepEqual((await names()).slice(-2), ['Lab', 'Shipping']); assert.equal(await ev(`addNewRoles(db)`), false);
    await ev(`db.roles=db.roles.filter(r=>!['lab','shipping'].includes(r.id));delete db._roles2;db.roles.push({id:'own1',name:'shipping ',perms:{plan:'view'}})`); assert.equal(await ev(`addNewRoles(db)`), true); assert.deepEqual((await names()).slice(-2), ['shipping ', 'Lab'], 'their own role is kept');
    await ev(`db.roles=db.roles.filter(r=>r.id!=='lab')`); assert.equal(await ev(`addNewRoles(db)`), false, 'not added again after it is gone');
    // what goes to the database: the two roles and the marker, nothing else
    await setup(); const sent = await ev(`(()=>{db.roles=db.roles.filter(r=>!['lab','shipping'].includes(r.id));delete db._roles2;const was=clone(db);addNewRoles(db);const p=makePatch(was,db);return{up:Object.keys(p.up||{}),ids:Object.keys(p.up?.roles||{}).length?JSON.stringify(p.up.roles).match(/"id":"\\w+"/g):[],set:(p.set||[]).map(x=>x[0].join('.')),del:Object.keys(p.del||{}),unset:(p.unset||[]).length}})()`);
    assert.deepEqual(sent, { up: ['roles'], ids: ['"id":"lab"', '"id":"shipping"'], set: ['_roles2'], del: [], unset: 0 }) },
  async 'brightness follows the device until someone picks'() {
    assert.equal(await ev(`theme`), 'auto'); await setup(); const mode = () => ev(`document.documentElement.dataset.theme`); for (const c of ['dark', 'light']) { await page.emulateMedia({ colorScheme: c }); await page.waitForFunction(c => document.documentElement.dataset.theme === c, c) }
    await page.click('#themeDesk [data-t="dark"]'); assert.equal(await mode(), 'dark'); assert.equal(await ev(`document.querySelector('#themeDesk [aria-pressed="true"]').textContent`), 'Dark'); await page.click('#themeDesk [data-t="auto"]'); assert.equal(await mode(), 'light') },
  async 'a cidery that buys its juice gets the intake page without fruit'() {
    await setup(); await ev(`db.facility.press=false;save();nav('intake')`); const t = await ev(`document.querySelector('#main').textContent+document.querySelector('#nav').textContent`); assert.match(t, /Juice intake/); assert.doesNotMatch(t, /Weigh tags|Receive fruit/); await ev(`nav('compare')`); assert.equal(await ev('view.page'), 'today') },
  async 'shipping says what is ready, and ships without prices'() {
    await setup(); await finished('l1', 'T-01', 1000); await pack('T-01', 100, 'DB', '2026-11-10');
    await ev(`db.sos.push({id:'a',no:'SO-1',date:'2026-12-01',partyId:'cu',status:'draft',notes:'',lines:[{type:'cased',sku:'DB',qty:60,unit:'cases',price:33}]},{id:'b',no:'SO-2',date:'2026-12-01',partyId:'cu',status:'draft',notes:'',lines:[{type:'cased',sku:'DB',qty:140,unit:'cases',price:33}]},{id:'c',no:'SO-3',date:'2026-12-01',partyId:'cu',status:'draft',notes:'',lines:[{type:'bulk_wine',lotId:'l1',vesselId:'T-02',qty:10,unit:'gal',price:9}]},{id:'d',no:'SO-4',date:'2026-12-01',partyId:'cu',status:'draft',notes:'',lines:[{type:'service',desc:'Pressing',qty:1,unit:'job',price:9}]});save();nav('shipping')`);
    assert.deepEqual(await ev(`toShip().map(s=>shipShort(s).length)`), [0, 1, 1]); assert.doesNotMatch(await ev(`document.querySelector('#main').textContent`), /\$/);
    await act('shipSO', { id: 'a' }); assert.equal(await submit({ date: '2026-12-02' }), ''); assert.equal(await ev(`toShip().length`), 2); assert.match(await ev(`nav('shipping',null,'bol');document.querySelector('#main').textContent`), /SO-1/); await balanced() },
  async 'QA lists what needs a look and nothing else'() {
    await setup(); const kinds = () => ev(`GEN++,qaFlags().map(f=>f.kind).sort()`); await finished('l1', 'T-01', 1000); await ev(`L('l1').pH=3.6;L('l1').TA=6;save()`); assert.deepEqual(await kinds(), []);
    await ev(`L('l1').pH=null;` + lot('l2', { state: 'fermenting' }) + `Object.assign(V('T-02'),{lotId:'l2',gal:500});[['2026-12-10',6.1],['2026-12-13',6],['2026-12-15',5.95]].forEach(([date,brix],i)=>db.readings.push({id:'r'+i,lotId:'l2',vesselId:'T-02',date,brix,temp:i===2?70:60,note:''}));save()`);
    assert.deepEqual(await kinds(), ['Lab numbers missing', 'May be stuck', 'Warm']); for (const tab of ['look', 'lab', 'ferm', 'adds', 'fruit']) await ev(`nav('qa',null,'${tab}')`); assert.match(await ev(`nav('qa',null,'lab');document.querySelector('#main').textContent`), /L1[\s\S]*L2|L2[\s\S]*L1/) },
  async 'the feedback button works from any page and keeps what was typed'() {
    await setup(); await ev(`nav('cellar',null,'barrels')`); await page.click('#fab'); assert.match(await submit({ msg: '  ' }), /Write what/); await page.fill('#f_msg', 'Bigger buttons'); await page.click('#sheetForm button[type=submit]'); await page.waitForFunction(() => document.querySelector('#sheet').hidden);
    assert.deepEqual(await ev(`(({message,page,kind})=>[message,page,kind])(db.feedback[0])`), ['Bigger buttons', 'cellar/barrels', 'problem']); assert.equal(await ev('view.page'), 'cellar') },
  async 'tabs never get a scroll bar, and the open tab is in view'() {
    await setup(); const tall = () => ev(`[...document.querySelectorAll('.tabs')].map(e=>e.scrollHeight-e.clientHeight).filter(x=>x>0)`);
    for (const g of [`'packaging'`, `'packruns'`, `'packaging',null,'downtime'`, `'cellar'`, `'users',null,'roles'`, `'qa'`, `'orders'`]) { await ev(`nav(${g})`); assert.deepEqual(await tall(), [], g) }
    await page.setViewportSize({ width: 390, height: 800 }); try { await ev(`nav('qa',null,'fruit')`); assert.deepEqual(await tall(), []); assert(await ev(`(()=>{const c=document.querySelector('.tabs [aria-selected="true"]').getBoundingClientRect();return c.left>=0&&c.right<=innerWidth})()`), 'last tab on a phone') } finally { await page.setViewportSize({ width: 1280, height: 720 }) } },
  async 'on a phone the open page shows in the menu strip'() {
    await setup(); await page.setViewportSize({ width: 390, height: 800 }); try { for (const p of ['ttb', 'packaging', 'today']) { await ev(`nav('${p}')`); assert(await ev(`(()=>{const c=document.querySelector('#nav [aria-current]').getBoundingClientRect();return c.left>=0&&c.right<=innerWidth})()`), p) }
      for (const p of ['today', 'intake', 'runs', 'qa', 'shipping', 'users']) { await ev(`nav('${p}')`); assert(await ev(`document.documentElement.scrollWidth<=innerWidth`), p + ' is wider than the phone') }
      await page.click('#menuBtn'); assert(await page.isVisible('#nav .grp')); await page.click('#nav [data-go="qa"]'); assert.equal(await ev(`view.page+document.body.classList.contains('menu-open')`), 'qafalse') } finally { await page.setViewportSize({ width: 1280, height: 720 }) } },
  async 'the sample company opens every page'() {
    await ev(`db=seed();migrate();practiceReady()`); const bad = await ev(`Object.keys(PAGES).filter(p=>{try{view={page:p,id:null,tab:null};draft=null;render();return false}catch(e){return p+': '+e.message}}).filter(p=>!['soedit','poedit'].includes(p))`); assert.deepEqual(bad, []) },
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/practice/`, br = await pw.chromium.launch();
  const ctx = await br.newContext({ timezoneId: 'America/Los_Angeles' }); await ctx.route(u => !String(u).startsWith('http://127.0.0.1'), r => r.abort());
  page = await ctx.newPage(); page.setDefaultTimeout(4000); const errs = []; page.on('pageerror', e => errs.push(e.message)); await page.clock.install({ time: new Date('2026-12-15T10:00:00-08:00') }); await page.goto(url); await page.waitForSelector('#main .page');
  let bad = 0; for (const [n, f] of Object.entries(tests)) { if (only.length && !only.some(o => n.includes(o))) continue; errs.length = 0;
    try { await f(); assert.deepEqual(errs, [], 'page errors'); console.log('ok   ' + n) } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + String(e.message).slice(0, 600).replace(/\n/g, '\n     ')); await ev('closeSheet()').catch(() => {}) } }
  await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
