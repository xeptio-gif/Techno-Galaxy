const fs = require('node:fs')
const path = require('node:path')
module.exports = function resolveFolder(dataDir, server, kind) {
    if (server !== 'Techno-Galaxy-1.20.1' || !['mods', 'shaderpacks'].includes(kind) || typeof dataDir !== 'string' || !path.isAbsolute(dataDir)) throw new Error('Access denied')
    const root = fs.realpathSync(dataDir)
    let current = root
    for (const segment of ['instances', server, kind]) {
        current = path.join(current, segment)
        try { fs.mkdirSync(current) } catch (err) { if (err.code !== 'EEXIST') throw err }
        const stat = fs.lstatSync(current)
        if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Access denied')
    }
    return current
}
