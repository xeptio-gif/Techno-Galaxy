const { app, safeStorage } = require('electron')

const PREFIX = 'encrypted:v1:'
const SECURE_BACKENDS = ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6']

async function isAvailable() {
    await app.whenReady()
    if (!(await safeStorage.isAsyncEncryptionAvailable())) return false
    if (process.platform === 'linux') {
        return SECURE_BACKENDS.includes(safeStorage.getSelectedStorageBackend())
    }
    return true
}

function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(PREFIX)
}

async function encrypt(value) {
    if (value == null || value === '') return value
    if (typeof value !== 'string') throw new Error('Invalid token format')
    if (isEncrypted(value)) {
        await decrypt(value)
        return value
    }
    if (!(await isAvailable())) throw new Error('Secure storage unavailable')
    const encrypted = await safeStorage.encryptStringAsync(value)
    return PREFIX + encrypted.toString('base64')
}

async function decrypt(value) {
    if (!isEncrypted(value)) return value
    if (!(await isAvailable())) throw new Error('Secure storage unavailable')
    const encoded = value.slice(PREFIX.length)
    const buffer = Buffer.from(encoded, 'base64')
    if (!buffer.length || buffer.toString('base64') !== encoded) {
        throw new Error('Invalid encrypted token')
    }
    let decrypted; try { decrypted = await safeStorage.decryptStringAsync(buffer) } catch (err) { if (process.platform !== "linux" || !safeStorage.isEncryptionAvailable() || !SECURE_BACKENDS.includes(safeStorage.getSelectedStorageBackend())) throw err; decrypted = { result: safeStorage.decryptString(buffer) } }
    if (typeof decrypted.result !== 'string') throw new Error('Invalid decrypted token')
    return decrypted.result
}

module.exports = { isAvailable, isEncrypted, encrypt, decrypt }
