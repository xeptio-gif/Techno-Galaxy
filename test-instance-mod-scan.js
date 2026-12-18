const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const scan = require('./app/assets/js/instance-mod-scan')
const resolve = require('./app/assets/js/instance-folder')
const root = fs.mkdtempSync(path.join(os.tmpdir(),'tg-scan-')), server = 'Techno-Galaxy-1.20.1'
try {
 const mods = resolve(root,server,'mods'), shaders = resolve(root,server,'shaderpacks')
 fs.writeFileSync(path.join(mods,'a.jar'),''); fs.writeFileSync(path.join(mods,'b.jar.disabled'),''); fs.writeFileSync(path.join(mods,'notjar'),''); fs.mkdirSync(path.join(mods,'fake.jar'))
 fs.mkdirSync(path.join(mods,'1.20.1')); fs.writeFileSync(path.join(mods,'1.20.1','c.zip'),'')
 assert.deepEqual(scan.scanMods(root,server).map(x=>x.fullName).sort(),[path.join('1.20.1','c.zip'),'a.jar','b.jar.disabled'].sort())
 assert.equal(scan.scanMods(root,server).find(x=>x.fullName==='b.jar.disabled').disabled,true)
 fs.writeFileSync(path.join(shaders,'a.zip'),''); fs.mkdirSync(path.join(shaders,'fake.zip'))
 assert.deepEqual(scan.scanShaders(root,server).map(x=>x.fullName),['OFF','a.zip'])
 assert.throws(()=>scan.scanMods(root,'other'))
 fs.rmSync(path.join(mods,'1.20.1'),{recursive:true}); fs.symlinkSync(root,path.join(mods,'1.20.1'),'junction'); assert.throws(()=>scan.scanMods(root,server))
 console.log('[OK] 5 mod and shader scan cases')
} finally {fs.rmSync(root,{recursive:true,force:true})}
