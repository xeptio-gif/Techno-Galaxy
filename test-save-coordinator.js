const assert = require('node:assert/strict')
const create = require('./app/assets/js/save-coordinator')
async function run() {
    let fail = true, notices = 0, writes = 0
    const c = create(async () => { writes++; if (fail) throw Error('test') }, async () => {}, () => notices++)
    await assert.rejects(c.save({})); assert.equal(notices, 1)
    assert.equal(await c.drain(), false); assert.equal(notices, 2)
    fail = false; assert.equal(await c.drain(), true); assert.equal(writes, 3)
    await assert.rejects(c.save({})); console.log('[OK] Failure, retry, shutdown gate')
    let release; const gate = new Promise(r => release = r)
    const d = create(() => gate, async () => {}, () => {})
    const saving = d.save({}); const closing = d.drain(); assert.equal(d.drain(), closing)
    let done = false; closing.then(() => done = true); await Promise.resolve(); assert.equal(done, false)
    release(); await saving; assert.equal(await closing, true); console.log('[OK] Pending save and duplicate shutdown')
    let count = 0; const e = create(async () => { count++ }, async () => {}, () => {})
    await e.save({}); assert.equal(await e.drain(), true); assert.equal(count, 1); console.log('[OK] No redundant write')
}
run().catch(e => { console.error(e); process.exitCode = 1 })
