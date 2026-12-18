const assert = require('node:assert/strict')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const api = require('./app/assets/js/instance-mod-write')
const root = fs.mkdtempSync(path.join(os.tmpdir(),'tg-write-')), server = 'Techno-Galaxy-1.20.1'
try {
 const src = path.join(root,'example.jar'); fs.writeFileSync(src,'test')
 api.importFiles(root,server,'mods',[src]); assert.equal(fs.readFileSync(src,'utf8'),'test')
 assert.throws(()=>api.importFiles(root,server,'mods',[src]))
 api.toggle(root,server,'example.jar',false); assert.ok(api.modPath(root,server,'example.jar.disabled'))
 api.toggle(root,server,'example.jar.disabled',true); assert.ok(api.modPath(root,server,'example.jar'))
 assert.throws(()=>api.modPath(root,server,'../example.jar'))
 assert.throws(()=>api.toggle(root,server,'example.jar','false'))
 const zip=path.join(root,'shader.zip'); fs.writeFileSync(zip,'shader'); api.importFiles(root,server,'shaderpacks',[zip]); assert.ok(fs.existsSync(zip))
 assert.throws(()=>api.importFiles(root,server,'shaderpacks',[src]))
 const target=api.modPath(root,server,'example.jar'); fs.writeFileSync(target+'.disabled','existing'); assert.throws(()=>api.toggle(root,server,'example.jar',false)); assert.equal(fs.readFileSync(target+'.disabled','utf8'),'existing'); assert.ok(fs.existsSync(target))
 console.log('[OK] 9 mod write cases')
} finally {fs.rmSync(root,{recursive:true,force:true})}
