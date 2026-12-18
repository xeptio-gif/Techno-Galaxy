const fs = require('node:fs')
const path = require('node:path')
const resolveFolder = require('./instance-folder')
const mod = /\.(jar|zip|litemod)(\.disabled)?$/i
const shader = /\.zip$/i
function nameOK(name, pattern) {
    return typeof name === 'string' && name.length <= 255 && !/[\\/:*?"<>|\x00-\x1f]/.test(name) && !/[. ]$/.test(name) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) && pattern.test(name)
}
function regular(p) {
    const s = fs.lstatSync(p)
    if (!s.isFile() || s.isSymbolicLink()) throw new Error('Invalid file')
    return p
}
function modPath(root, server, name) {
    if (typeof name !== 'string') throw new Error('Invalid name')
    const parts = name.split(/[\\/]/)
    if (parts.length > 2 || (parts.length === 2 && parts[0] !== '1.20.1') || !nameOK(parts.at(-1), mod)) throw new Error('Invalid name')
    let dir = resolveFolder(root, server, 'mods')
    if (parts.length === 2) {
        dir = path.join(dir, parts[0]); const s = fs.lstatSync(dir)
        if (!s.isDirectory() || s.isSymbolicLink()) throw new Error('Invalid directory')
    }
    return regular(path.join(dir, parts.at(-1)))
}
exports.modPath = modPath
exports.importFiles = (root, server, kind, sources) => {
    const dir = resolveFolder(root, server, kind)
    if (!Array.isArray(sources) || sources.length > 100 || !sources.length) throw new Error('Invalid selection')
    const pattern = kind === 'mods' ? mod : shader
    const plan = sources.map(src => {
        if (typeof src !== 'string' || !path.isAbsolute(src) || !nameOK(path.basename(src), pattern)) throw new Error('Invalid source')
        regular(src)
        return [src, path.join(dir,path.basename(src))]
    })
    for (const [src,dest] of plan) fs.copyFileSync(src,dest,fs.constants.COPYFILE_EXCL)
    return true
}
exports.toggle = (root,server,name,enable) => {
    if (typeof enable !== 'boolean') throw new Error('Invalid state')
    const src = modPath(root,server,name)
    const disabled = /\.disabled$/i.test(src)
    if (enable === !disabled) return true
    const dest = enable ? src.slice(0,-9) : src+'.disabled'
    // Exclusive hard link avoids overwriting an existing file. If unlink fails, retain both.
    fs.linkSync(src,dest)
    fs.unlinkSync(src)
    return true
}
