// The app's own merge code, taken from src/bin-to-bottle.html: node supabase/tests/sync.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../../src/bin-to-bottle.html'), 'utf8');
const from = src.indexOf('const clone=o=>'), to = src.indexOf('function raiseClashes('), m3 = src.indexOf('function merge3('), end = src.indexOf('function setSync(');
assert(from > 0 && to > from && m3 > to && end > m3, 'the sync code moved: update the markers in this test');
const lib = new Function(src.slice(from, to).replace(/\/\/ Merges that need a person[^\n]*\n$/, '') + src.slice(m3, end) +
  ';return{clone,merge3,makePatch,applyPatch,adopt,same,clashes:()=>{const c=clashes;clashes=[];return c}}')();
const { clone, merge3, makePatch, applyPatch, adopt, clashes } = lib;
const tank = (id, gal, lotId = gal ? 'l1' : null) => ({ id, code: id, cap: 2000, gal, lotId, needsClean: false });
const base = () => ({ vessels: [tank('T-01', 1000), tank('T-02', 0), tank('T-03', 0)], runs: [], workOrders: [], next: { wo: 1 } });
const V = (d, id) => d.vessels.find(v => v.id === id), total = d => d.vessels.reduce((a, v) => a + v.gal, 0);
const move = (d, a, b, g) => { d = clone(d); const f = V(d, a), t = V(d, b); t.lotId = f.lotId; t.gal += g; f.gal -= g; if (f.gal <= 0.5) Object.assign(f, { gal: 0, lotId: null, needsClean: true }); return d };
const tests = {
  'two moves from one tank both count'() {
    const m = merge3(base(), move(base(), 'T-01', 'T-02', 300), move(base(), 'T-01', 'T-03', 400));
    assert.deepEqual(m.vessels.map(v => v.gal), [300, 300, 400]); assert.deepEqual(clashes(), []) },
  'taking more than there was keeps the total and is flagged'() {
    const m = merge3(base(), move(base(), 'T-01', 'T-02', 300), move(base(), 'T-01', 'T-03', 1000));
    assert.equal(total(m), 1000); assert.equal(V(m, 'T-01').gal, -300); assert.equal(V(m, 'T-01').lotId, 'l1'); assert.deepEqual(clashes(), [{ id: 'T-01', why: 'neg' }]) },
  'two moves that empty the tank leave it empty and dirty'() {
    const t = V(merge3(base(), move(base(), 'T-01', 'T-02', 600), move(base(), 'T-01', 'T-03', 400)), 'T-01');
    assert.deepEqual([t.gal, t.lotId, t.needsClean], [0, null, true]); clashes() },
  'different lots into one tank are flagged'() {
    const b = base(); b.vessels.push(tank('T-04', 500, 'l2'));
    const m = merge3(b, move(b, 'T-01', 'T-02', 300), move(b, 'T-04', 'T-02', 200));
    assert.equal(total(m), 1500); assert.deepEqual(clashes(), [{ id: 'T-02', why: 'lots' }]) },
  'bins scanned by one and gallons logged by another both stay on the run'() {
    const b = { runs: [{ id: 'r1', status: 'loading', binIds: ['a'], fractions: [] }] }, l = clone(b), r = clone(b);
    l.runs[0].binIds.push('b', 'c'); r.runs[0].fractions.push({ id: 'f1', gal: 500 }); r.runs[0].status = 'pressing'; r.runs[0].binIds.push('d');
    assert.deepEqual(merge3(b, l, r).runs[0], { id: 'r1', status: 'pressing', binIds: ['a', 'd', 'b', 'c'], fractions: [{ id: 'f1', gal: 500 }] }) },
  'a bin taken off a run stays off'() {
    const b = { runs: [{ id: 'r1', binIds: ['a', 'b'] }] }, l = clone(b), r = clone(b); l.runs[0].binIds = ['b']; r.runs[0].binIds.push('c');
    assert.deepEqual(merge3(b, l, r).runs[0].binIds, ['b', 'c']) },
  'checklist steps ticked by two people both count'() {
    const b = { workOrders: [{ id: 'w', status: 'open', checklist: [{ t: 'x', done: false }, { t: 'y', done: false }] }] }, l = clone(b), r = clone(b);
    l.workOrders[0].checklist[0].done = true; r.workOrders[0].checklist[1].done = true;
    assert.deepEqual(merge3(b, l, r).workOrders[0].checklist.map(c => c.done), [true, true]) },
  'a finished work order is not reopened'() {
    assert.equal(merge3({ workOrders: [] }, { workOrders: [{ id: 'w', status: 'open' }] }, { workOrders: [{ id: 'w', status: 'done' }] }).workOrders[0].status, 'done') },
  'empty lists are saved for a new company, and never empty a list that has records'() {
    const p = makePatch({}, { machines: [], bins: [] }); assert.deepEqual(p.up, { machines: [], bins: [] });
    assert.deepEqual(applyPatch({}, p), { machines: [], bins: [] }); assert.equal(applyPatch({ machines: [{ id: 'm1' }] }, p).machines.length, 1);
    assert.equal(makePatch({ machines: [], bins: [] }, { machines: [], bins: [] }), null) },
  'an open form keeps the record it holds'() {
    const db = base(), held = db.vessels[0], now = adopt(db, merge3(base(), db, move(base(), 'T-01', 'T-03', 400)));
    assert.strictEqual(now.vessels[0], held); assert.equal(held.gal, 600) },
};
let bad = 0;
for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok   ' + n) } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message) } }
process.exit(bad ? 1 : 0);
