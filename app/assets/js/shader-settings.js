const fs = require('node:fs')
const path = require('node:path')
const {randomUUID} = require('node:crypto')
const resolveFolder = require('./instance-folder')
function location(root, server) {
    const dir = resolveFolder(root, server, 'shaderpacks')
    return {dir, file:path.join(path.dirname(dir),'optionsshaders.txt')}
}
function read(file) {
    let stat
    try { stat = fs.lstatSync(file) } catch(e) { if(e.code === 'ENOENT') return null; throw e }
    if(!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1 || stat.size > 1048576) throw new Error('Invalid shader settings')
    return fs.readFileSync(file,'utf8')
}
exports.get = (root,server) => {
    const {file} = location(root,server)
    const matches = [...(read(file) || '').matchAll(/^shaderPack=([^\r\n]*)/gm)]
    return matches.at(-1)?.[1] || 'OFF'
}
exports.set = (root,server,pack) => {
    const {dir,file} = location(root,server)
    if(pack !== 'OFF') {
        if(typeof pack !== 'string' || pack.length > 255 || /[\\/:*?"<>|\x00-\x1f]/.test(pack) || !/\.zip$/i.test(pack)) throw new Error('Invalid pack')
        const stat = fs.lstatSync(path.join(dir,pack))
        if(!stat.isFile() || stat.isSymbolicLink()) throw new Error('Invalid pack')
    }
    const old = read(file)
    const text = old || ''
    const newline = text.includes('\r\n') ? '\r\n' : '\n'
    const line = 'shaderPack='+pack
    const next = /^shaderPack=/m.test(text) ? text.replace(/^shaderPack=[^\r\n]*/gm,()=>line) : text + (text && !text.endsWith('\n') ? newline : '') + line + newline
    if(next === old) return true
    const temp = file+'.'+randomUUID()+'.tmp'
    let fd, created=false
    try {
        fd=fs.openSync(temp,'wx',0o600); created=true
        fs.writeFileSync(fd,next,'utf8'); fs.fsyncSync(fd); fs.closeSync(fd); fd=undefined
        if(read(file)!==old) throw new Error('Settings changed concurrently')
        fs.renameSync(temp,file); created=false
    } finally { if(fd!==undefined) fs.closeSync(fd); if(created) fs.unlinkSync(temp) }
    return true
}
