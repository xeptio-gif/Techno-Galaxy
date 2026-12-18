const assert = require('node:assert/strict')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const resolve = require('./app/assets/js/instance-folder')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-folder-'))
const server = 'Techno-Galaxy-1.20.1'
try {
    for (const kind of ['mods','shaderpacks']) assert.equal(resolve(root, server, kind), path.join(fs.realpathSync(root),'instances',server,kind))
    for (const kind of ['../mods','other',null,{}]) assert.throws(() => resolve(root,server,kind))
    assert.throws(() => resolve(root,'other','mods'))
    assert.throws(() => resolve('relative',server,'mods'))
    const mods = path.join(root,'instances',server,'mods'); fs.rmdirSync(mods); fs.writeFileSync(mods,'test'); assert.throws(() => resolve(root,server,'mods')); fs.unlinkSync(mods)
    fs.symlinkSync(root,mods,'junction'); assert.throws(() => resolve(root,server,'mods'))
    console.log('[OK] 10 instance folder cases')
} finally { fs.rmSync(root,{recursive:true,force:true}) }
