const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const token = require.resolve('./app/assets/js/tokenstorage-main')
require.cache[token] = { exports: { encrypt: async v => v, decrypt: async v => v } }
const storage = require('./app/assets/js/configstorage-main')
async function run() {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'TG-errors-'))
    const f = path.join(dir, 'config.json')
    const other = path.join(dir, 'other.json')
    try {
        await storage.saveConfig(f, { revision: 1 })
        const original = await fs.readFile(f, 'utf8')
        for (const method of ['open', 'rename']) {
            const old = fs[method]
            fs[method] = async () => { throw new Error('Injected failure') }
            try { await assert.rejects(storage.saveConfig(f, { revision: 2 })) }
            finally { fs[method] = old }
            await assert.rejects(storage.waitForPendingSaves())
            assert.equal(await fs.readFile(f, 'utf8'), original)
            assert.equal((await fs.readdir(dir)).filter(x => x.endsWith('.tmp')).length, 0)
            await storage.saveConfig(other, { revision: 3 })
            await assert.rejects(storage.waitForPendingSaves())
            await storage.saveConfig(f, { revision: 1 })
            await storage.waitForPendingSaves()
            console.log('[OK] Failure and recovery: ' + method)
        }
        const circular = {}; circular.self = circular
        await assert.rejects(storage.saveConfig(f, circular))
        await assert.rejects(storage.waitForPendingSaves())
        await storage.saveConfig(f, { revision: 4 })
        await storage.waitForPendingSaves()
        assert.equal(JSON.parse(await fs.readFile(f, 'utf8')).revision, 4)
        console.log('[OK] Snapshot failure and recovery')
    } finally { await fs.rm(dir, { recursive: true, force: true }) }
}
run().catch(err => { console.error(err.message); process.exitCode = 1 })
