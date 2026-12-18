// Validate the existing full-snapshot IPC contract before queuing writes.
const path = require('path')
module.exports = function validateSnapshot(value) {
    const fail = () => { throw new Error('Invalid configuration snapshot') }
    let nodes = 0
    function walk(v, depth, field = "config") {
        if (++nodes > 100000 || depth > 32) fail()
        if (v === null || typeof v === 'boolean') return
        if (typeof v === 'string') { if (v.length > 1048576) fail(); return }
        if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error("INVALID NUMBER: " + field + " = " + String(v)); return }
        if (typeof v !== 'object') throw new Error('Invalid field: ' + field + ' (' + typeof v + ')')
        if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) fail()
        for (const k of Object.keys(v)) {
            if (['__proto__', 'constructor', 'prototype'].includes(k)) fail()
            if (v[k] === undefined && !Array.isArray(v)) continue; walk(v[k], depth + 1, field + "." + k)
        }
    }
    const record = v => v !== null && typeof v === 'object' && !Array.isArray(v)
    walk(value, 0)
    if (!record(value) || !record(value.settings) || !record(value.settings.game) || !record(value.settings.launcher) || !record(value.authenticationDatabase) || !record(value.javaConfig) || !Array.isArray(value.modConfigurations)) fail()
    const dir = value.settings.launcher.dataDirectory
    if (typeof dir !== 'string' || !path.isAbsolute(dir) || dir.includes(String.fromCharCode(0))) fail()
    if (value.selectedAccount !== null && (typeof value.selectedAccount !== 'string' || !Object.hasOwn(value.authenticationDatabase, value.selectedAccount))) fail()
    for (const [id, account] of Object.entries(value.authenticationDatabase)) {
        if (!record(account) || account.type !== 'microsoft' || account.uuid !== id || !record(account.microsoft)) fail()
        for (const token of [account.accessToken, account.microsoft.access_token, account.microsoft.refresh_token]) {
            if (typeof token !== 'string' || !token.length || token.startsWith('encrypted:v1:')) fail()
        }
    }
    const json = JSON.stringify(value)
    if (Buffer.byteLength(json) > 8388608) fail()
    return JSON.parse(json)
}
