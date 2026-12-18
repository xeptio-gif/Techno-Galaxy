// Narrow IPC adapter. Transitional: Node integration is still enabled.
function createLauncherAPI(ipc) {
    const subscribe = (channel, callback) => {
        if (typeof callback !== 'function') throw new TypeError('Callback required')
        const listener = (_event, ...args) => callback(...args)
        ipc.on(channel, listener)
        return () => ipc.removeListener(channel, listener)
    }
    return Object.freeze({
        configStartup: () => ipc.sendSync('tg:config-startup'),
        configSave: snapshot => ipc.invoke('tg:config-save', snapshot),
        discordStart: () => ipc.invoke('tg:discord-start'),
        discordStatus: status => ipc.invoke('tg:discord-status', status),
        openInstanceFolder: kind => ipc.invoke('tg:open-instance-folder', kind),
        importInstanceFiles: (kind, sources) => ipc.invoke('tg:import-instance-files', kind, sources),
        toggleInstanceMod: (name, enable) => ipc.invoke('tg:toggle-instance-mod', name, enable),
        trashInstanceMod: name => ipc.invoke('tg:trash-instance-mod', name),
        scanMods: () => ipc.invoke('tg:scan-mods'),
        getShaderSetting: () => ipc.invoke('tg:get-shader-setting'),
        setShaderSetting: pack => ipc.invoke('tg:set-shader-setting', pack),
        scanShaders: () => ipc.invoke('tg:scan-shaders'),
        memoryInfo: () => ipc.invoke('tg:memory-info'),
        openExternal: url => ipc.invoke('tg:open-external', url),
        close: () => ipc.send('tg:window-action', 'close'),
        minimize: () => ipc.send('tg:window-action', 'minimize'),
        toggleMaximize: () => ipc.send('tg:window-action', 'toggleMaximize'),
        progress: value => ipc.send('tg:window-action', 'progress', value),
        selectPath: type => ipc.invoke('tg:select-path', type),
        toggleDevTools: () => ipc.send('tg:devtools-toggle'),
        onDevToolsOpened: cb => subscribe('tg:devtools-opened', cb),
        initUpdater: value => ipc.send('autoUpdateAction', 'initAutoUpdater', value),
        checkUpdate: () => ipc.send('autoUpdateAction', 'checkForUpdate'),
        installUpdate: () => ipc.send('autoUpdateAction', 'installUpdateNow'),
        allowPrerelease: value => ipc.send('autoUpdateAction', 'allowPrereleaseChange', value),
        onUpdate: cb => subscribe('autoUpdateNotification', cb),
        login: (success, cancel) => ipc.send('MSFT_AUTH_OPEN_LOGIN', success, cancel),
        logout: (uuid, last) => ipc.send('MSFT_AUTH_OPEN_LOGOUT', uuid, last),
        onLogin: cb => subscribe('MSFT_AUTH_REPLY_LOGIN', cb),
        onLogout: cb => subscribe('MSFT_AUTH_REPLY_LOGOUT', cb),
        trashMod: path => ipc.invoke('TRASH_ITEM', path)
    })
}
module.exports = createLauncherAPI
