const fs = require('node:fs')
const path = require('node:path')
const resolveFolder = require('./instance-folder')
const modPattern = /^(.+\.(jar|zip|litemod))(?:\.(disabled))?$/i
const shaderPattern = /^(.+)\.zip$/i
function files(dir) {
    return fs.readdirSync(dir, {withFileTypes:true}).filter(e => e.isFile() && !e.isSymbolicLink()).map(e => e.name)
}
exports.scanMods = (root, server) => {
    const dir = resolveFolder(root, server, 'mods')
    const result = []
    function scan(folder, prefix) {
        for (const file of files(folder)) {
            const m = modPattern.exec(file)
            if (m) result.push({fullName: prefix ? path.join(prefix,file) : file, name:m[1], ext:m[2], disabled:!!m[3]})
        }
    }
    scan(dir, '')
    const version = path.join(dir,'1.20.1')
    try {
        const stat = fs.lstatSync(version)
        if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Invalid version folder')
        scan(version,'1.20.1')
    } catch (e) { if (e.code !== 'ENOENT') throw e }
    return result
}
exports.scanShaders = (root, server) => {
    const dir = resolveFolder(root, server, 'shaderpacks')
    return [{fullName:'OFF',name:'Off (Default)'}, ...files(dir).filter(f => shaderPattern.test(f)).map(f => ({fullName:f,name:f.slice(0,-4)}))]
}
