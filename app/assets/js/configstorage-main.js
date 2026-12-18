const TokenStorage = require('./tokenstorage-main')
const fs = require('fs/promises')
const path = require('path')
const { randomUUID } = require('crypto')

function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

async function transformStoredTokens(source, transform) {
    if (!object(source)) throw new Error('Invalid configuration')
    const copy = JSON.parse(JSON.stringify(source))
    const accounts = copy.authenticationDatabase === undefined ? {} : copy.authenticationDatabase
    if (!object(accounts)) throw new Error('Invalid account database')
    for (const account of Object.values(accounts)) {
        if (!object(account)) throw new Error('Invalid account')
        if (account.accessToken != null) account.accessToken = await transform(account.accessToken)
        if (account.microsoft != null) {
            if (!object(account.microsoft)) throw new Error('Invalid Microsoft account')
            for (const key of ['access_token', 'refresh_token']) {
                if (account.microsoft[key] != null) account.microsoft[key] = await transform(account.microsoft[key])
            }
        }
    }
    return copy
}

exports.encryptConfig = source => transformStoredTokens(source, TokenStorage.encrypt)
exports.decryptConfig = source => transformStoredTokens(source, value => {
    if (typeof value !== 'string') throw new Error('Invalid token format')
    return TokenStorage.decrypt(value)
})

async function writeConfig(filePath, source) {
    const encrypted = await exports.encryptConfig(source)
    const temporaryPath = filePath + '.' + randomUUID() + '.tmp'
    let handle
    let created = false
    try {
        handle = await fs.open(temporaryPath, 'wx', 0o600)
        created = true
        await handle.writeFile(JSON.stringify(encrypted, null, 4), 'utf8')
        await handle.sync()
        await handle.close()
        handle = null
        await fs.rename(temporaryPath, filePath)
    } catch (err) {
        if (handle) await handle.close().catch(() => {})
        if (created) await fs.unlink(temporaryPath).catch(() => {})
        throw err
    }
}

let saveQueue = Promise.resolve()
const failures = new Map()
exports.saveConfig = function(filePath, source) {
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) {
        return Promise.reject(new Error('Invalid configuration path'))
    }
    filePath = path.normalize(filePath)
    const key = process.platform === 'win32' ? filePath.toLowerCase() : filePath
    let snapshot, snapshotError
    try { snapshot = JSON.parse(JSON.stringify(source)) } catch (err) { snapshotError = err }
    const operation = saveQueue.then(async () => {
        try {
            if (snapshotError) throw snapshotError
            await writeConfig(filePath, snapshot)
            failures.delete(key)
        } catch (err) {
            failures.set(key, true)
            throw err
        }
    })
    saveQueue = operation.catch(() => {})
    return operation
}

exports.waitForPendingSaves = async function() {
    let pending
    do {
        pending = saveQueue
        await pending
    } while (pending !== saveQueue)
    if (failures.size) throw new Error('Configuration save failed')
}
