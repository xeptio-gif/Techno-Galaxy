const { safeStorage } = require('@electron/remote')

const PREFIX = 'encrypted:v1:'

function isAvailable() {
    if(!safeStorage.isEncryptionAvailable()) {
        return false
    }

    if(process.platform === 'linux') {
        const backend = safeStorage.getSelectedStorageBackend()

        if(!['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(backend)) {
            return false
        }
    }

    return true
}

function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(PREFIX)
}

function encrypt(value) {
    if(value == null || value === '') {
        return value
    }

    if(typeof value !== 'string') {
        throw new Error('Invalid token format')
    }

    if(isEncrypted(value)) {
        return value
    }

    if(!isAvailable()) {
        throw new Error('Secure storage unavailable')
    }

    return PREFIX + safeStorage.encryptString(value).toString('base64')
}

function decrypt(value) {
    if(!isEncrypted(value)) {
        return value
    }

    if(!isAvailable()) {
        throw new Error('Secure storage unavailable')
    }

    const buffer = Buffer.from(
        value.slice(PREFIX.length), 'base64'
    )

    return safeStorage.decryptString(buffer)
}

module.exports = {
    isAvailable,
    isEncrypted,
    encrypt,
    decrypt
}
