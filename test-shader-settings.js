const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const api=require('./app/assets/js/shader-settings'), folder=require('./app/assets/js/instance-folder')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'tg-shader-')), server='Techno-Galaxy-1.20.1'
try {
 const dir=folder(root,server,'shaderpacks'), file=path.join(path.dirname(dir),'optionsshaders.txt')
 assert.equal(api.get(root,server),'OFF')
 fs.writeFileSync(path.join(dir,'a$.zip'),'test'); api.set(root,server,'a$.zip'); assert.equal(api.get(root,server),'a$.zip')
 fs.writeFileSync(file,'#keep\r\nquality=2\r\nshaderPack=OFF\r\n'); api.set(root,server,'a$.zip'); assert.equal(fs.readFileSync(file,'utf8'),'#keep\r\nquality=2\r\nshaderPack=a$.zip\r\n')
 fs.writeFileSync(file,'quality=2'); api.set(root,server,'OFF'); assert.equal(fs.readFileSync(file,'utf8'),'quality=2\nshaderPack=OFF\n')
 for(const name of ['../a.zip','a\n.zip','missing.zip',null]) assert.throws(()=>api.set(root,server,name))
 assert.throws(()=>api.get(root,'other'))
 fs.unlinkSync(file); fs.mkdirSync(file); assert.throws(()=>api.set(root,server,'OFF')); fs.rmdirSync(file)
 const outside=path.join(root,'outside'); fs.writeFileSync(outside,'original'); fs.linkSync(outside,file); assert.throws(()=>api.set(root,server,'OFF')); assert.equal(fs.readFileSync(outside,'utf8'),'original')
 console.log('[OK] Shader settings: 11 cases')
} finally {fs.rmSync(root,{recursive:true,force:true})}
