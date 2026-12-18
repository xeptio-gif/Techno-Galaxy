
// Requirements
const { app, BrowserWindow, ipcMain, Menu, shell, dialog } = require('electron')
const autoUpdater                       = require('electron-updater').autoUpdater
const ejse                              = require('ejs-electron')
const fs                                = require('fs')
const isDev                             = require('./app/assets/js/isdev')
const path                              = require('path')
const semver                            = require('semver')
const { pathToFileURL }                 = require('url')
const { AZURE_CLIENT_ID, MSFT_OPCODE, MSFT_REPLY_TYPE, MSFT_ERROR, SHELL_OPCODE } = require('./app/assets/js/ipcconstants')
const LangLoader                        = require('./app/assets/js/langloader')

// Setup Lang
LangLoader.setupLanguage()

// Setup auto updater.
let updaterInitialized = false
let updateDownloaded = false
function initAutoUpdater(event, data) {
    if (updaterInitialized) return
    updaterInitialized = true

    if(data){
        autoUpdater.allowPrerelease = true
    } else {
        // Defaults to true if application version contains prerelease components (e.g. 0.12.1-alpha.1)
        // autoUpdater.allowPrerelease = true
    }
    
    if(isDev){
        autoUpdater.autoInstallOnAppQuit = false
        autoUpdater.updateConfigPath = path.join(__dirname, 'dev-app-update.yml')
    }
    if(process.platform === 'darwin'){
        autoUpdater.autoDownload = false
    }
    autoUpdater.on('update-available', (info) => {
        updateDownloaded = false
        event.sender.send('autoUpdateNotification', 'update-available', info)
    })
    autoUpdater.on('update-downloaded', (info) => {
        updateDownloaded = true
        event.sender.send('autoUpdateNotification', 'update-downloaded', info)
    })
    autoUpdater.on('update-not-available', (info) => {
        updateDownloaded = false
        event.sender.send('autoUpdateNotification', 'update-not-available', info)
    })
    autoUpdater.on('checking-for-update', () => {
        event.sender.send('autoUpdateNotification', 'checking-for-update')
    })
    autoUpdater.on('error', (err) => {
        event.sender.send('autoUpdateNotification', 'realerror', err)
    }) 
}

// Open channel to listen for update actions.
ipcMain.on('autoUpdateAction', (event, ...args) => {
    const [arg, data] = args
    if (args.length < 1 || args.length > 2) return
    const allowedActions = [
        'initAutoUpdater',
        'checkForUpdate',
        'allowPrereleaseChange',
        'installUpdateNow'
    ]

    if(!allowedActions.includes(arg)) return

    if(arg === 'initAutoUpdater' ||
       arg === 'allowPrereleaseChange') {
        if(typeof data !== 'boolean') return
    } else {
        if(data !== undefined) return
    }

    if(!isTrustedIPC(event)) return
    switch(arg){
        case 'initAutoUpdater':
            console.log('Initializing auto updater.')
            initAutoUpdater(event, data)
            event.sender.send('autoUpdateNotification', 'ready')
            break
        case 'checkForUpdate':
            autoUpdater.checkForUpdates()
                .catch(err => {
                    event.sender.send('autoUpdateNotification', 'realerror', err)
                })
            break
        case 'allowPrereleaseChange':
            if(!data){
                const preRelComp = semver.prerelease(app.getVersion())
                if(preRelComp != null && preRelComp.length > 0){
                    autoUpdater.allowPrerelease = true
                } else {
                    autoUpdater.allowPrerelease = data
                }
            } else {
                autoUpdater.allowPrerelease = data
            }
            break
        case 'installUpdateNow':
            if (!updateDownloaded) return
            requestShutdown(() => autoUpdater.quitAndInstall())
            break
        default:
            console.log('Unknown argument', arg)
            break
    }
})
// Redirect distribution index event from preloader to renderer.
ipcMain.on('distributionIndexDone', (event, ...args) => {
    if (args.length !== 1) return
    const [res] = args
    if(!isTrustedIPC(event)) return
    if(typeof res !== 'boolean') return
    event.sender.send('distributionIndexDone', res)
})

function validateModTrashPath(filePath) {
    if(typeof filePath !== 'string' || !path.isAbsolute(filePath)) {
        throw new Error('Invalid file path')
    }

    const configPath = path.join(app.getPath('userData'), 'config.json')
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    const dataDir = config.settings.launcher.dataDirectory

    if(typeof dataDir !== 'string' || !path.isAbsolute(dataDir)) {
        throw new Error('Invalid data directory')
    }

    if(config.selectedServer !== 'Techno-Galaxy-1.20.1') {
        throw new Error('Invalid server')
    }

    const root = fs.realpathSync(dataDir)
    const modsDir = path.join(
        root, 'instances', 'Techno-Galaxy-1.20.1', 'mods'
    )

    const relative = path.relative(
        path.join(dataDir, 'instances', 'Techno-Galaxy-1.20.1', 'mods'),
        filePath
    )

    const parts = relative.split(path.sep)

    if(path.isAbsolute(relative) ||
       parts.some(p => !p || p === '..' || p === '.') ||
       parts.length > 2 ||
       (parts.length === 2 && parts[0] !== '1.20.1') ||
       !/\.(jar|zip|litemod)(\.disabled)?$/i.test(parts[parts.length - 1])) {
        throw new Error('File not allowed')
    }

    let current = root
    const segments = [
        'instances', 'Techno-Galaxy-1.20.1', 'mods', ...parts
    ]

    for(const segment of segments) {
        current = path.join(current, segment)
        if(fs.lstatSync(current).isSymbolicLink()) {
            throw new Error('Symbolic link not allowed')
        }
    }

    if(!fs.lstatSync(current).isFile()) {
        throw new Error('Not a regular file')
    }

    const realFile = fs.realpathSync(current)
    const check = path.relative(modsDir, realFile)

    if(!check || path.isAbsolute(check) ||
       check === '..' || check.startsWith('..' + path.sep)) {
        throw new Error('Access denied')
    }

    return realFile
}

// Handle trash item.
ipcMain.handle(SHELL_OPCODE.TRASH_ITEM, async (event, ...args) => {
    if(!isTrustedIPC(event) || args.length !== 1) return { result: false, error: 'Access denied' }
    try {
        await shell.trashItem(validateModTrashPath(args[0]))
        return {
            result: true
        }
    } catch(error) {
        return {
            result: false,
            error: 'Unable to trash item'
        }
    }
})

// Disable hardware acceleration.
// https://electronjs.org/docs/tutorial/offscreen-rendering
app.disableHardwareAcceleration()


const REDIRECT_URI_PREFIX = 'https://login.microsoftonline.com/common/oauth2/nativeclient?'

// Microsoft Auth Login
let msftAuthWindow
let msftAuthSuccess
let msftAuthViewSuccess
let msftAuthViewOnClose
ipcMain.on(MSFT_OPCODE.OPEN_LOGIN, (ipcEvent, ...arguments_) => {
    const allowedViews = [
        '#landingContainer',
        '#loginOptionsContainer',
        '#loginContainer',
        '#settingsContainer',
        '#welcomeContainer',
        '#waitingContainer'
    ]

    if(arguments_.length !== 2 ||
       !allowedViews.includes(arguments_[0]) ||
       !allowedViews.includes(arguments_[1])) {
        return
    }

    if(!isTrustedIPC(ipcEvent)) return
    if (msftAuthWindow) {
        ipcEvent.reply(MSFT_OPCODE.REPLY_LOGIN, MSFT_REPLY_TYPE.ERROR, MSFT_ERROR.ALREADY_OPEN, msftAuthViewOnClose)
        return
    }
    msftAuthSuccess = false
    msftAuthViewSuccess = arguments_[0]
    msftAuthViewOnClose = arguments_[1]
    msftAuthWindow = new BrowserWindow({
        title: LangLoader.queryJS('index.microsoftLoginTitle'),
        backgroundColor: '#222222',
        width: 520,
        height: 600,
        frame: true,
        icon: getPlatformIcon('SealCircle')
    })

    msftAuthWindow.on('closed', () => {
        msftAuthWindow = undefined
    })

    msftAuthWindow.on('close', () => {
        if(!msftAuthSuccess) {
            ipcEvent.reply(MSFT_OPCODE.REPLY_LOGIN, MSFT_REPLY_TYPE.ERROR, MSFT_ERROR.NOT_FINISHED, msftAuthViewOnClose)
        }
    })

    msftAuthWindow.webContents.on('did-navigate', (_, uri) => {
        if (uri.startsWith(REDIRECT_URI_PREFIX)) {
            let queryMap = {}
            
            new URL(uri).searchParams.forEach((v, k) => {
                queryMap[k] = v;
            });

            ipcEvent.reply(MSFT_OPCODE.REPLY_LOGIN, MSFT_REPLY_TYPE.SUCCESS, queryMap, msftAuthViewSuccess)

            msftAuthSuccess = true
            msftAuthWindow.close()
            msftAuthWindow = null
        }
    })

    msftAuthWindow.removeMenu()
    msftAuthWindow.loadURL(`https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize?prompt=select_account&client_id=${AZURE_CLIENT_ID}&response_type=code&scope=XboxLive.signin%20offline_access&redirect_uri=https://login.microsoftonline.com/common/oauth2/nativeclient`)
})

// Microsoft Auth Logout
let msftLogoutWindow
let msftLogoutSuccess
let msftLogoutSuccessSent
ipcMain.on(MSFT_OPCODE.OPEN_LOGOUT, (ipcEvent, uuid, isLastAccount) => {
    if(typeof uuid !== 'string' ||
       !/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(uuid) ||
       typeof isLastAccount !== 'boolean') {
        return
    }

    if(!isTrustedIPC(ipcEvent)) return
    if (msftLogoutWindow) {
        ipcEvent.reply(MSFT_OPCODE.REPLY_LOGOUT, MSFT_REPLY_TYPE.ERROR, MSFT_ERROR.ALREADY_OPEN)
        return
    }

    msftLogoutSuccess = false
    msftLogoutSuccessSent = false
    msftLogoutWindow = new BrowserWindow({
        title: LangLoader.queryJS('index.microsoftLogoutTitle'),
        backgroundColor: '#222222',
        width: 520,
        height: 600,
        frame: true,
        icon: getPlatformIcon('SealCircle')
    })

    msftLogoutWindow.on('closed', () => {
        msftLogoutWindow = undefined
    })

    msftLogoutWindow.on('close', () => {
        if(!msftLogoutSuccess) {
            ipcEvent.reply(MSFT_OPCODE.REPLY_LOGOUT, MSFT_REPLY_TYPE.ERROR, MSFT_ERROR.NOT_FINISHED)
        } else if(!msftLogoutSuccessSent) {
            msftLogoutSuccessSent = true
            ipcEvent.reply(MSFT_OPCODE.REPLY_LOGOUT, MSFT_REPLY_TYPE.SUCCESS, uuid, isLastAccount)
        }
    })
    
    msftLogoutWindow.webContents.on('did-navigate', (_, uri) => {
        if(uri.startsWith('https://login.microsoftonline.com/common/oauth2/v2.0/logoutsession')) {
            msftLogoutSuccess = true
            setTimeout(() => {
                if(!msftLogoutSuccessSent) {
                    msftLogoutSuccessSent = true
                    ipcEvent.reply(MSFT_OPCODE.REPLY_LOGOUT, MSFT_REPLY_TYPE.SUCCESS, uuid, isLastAccount)
                }

                if(msftLogoutWindow) {
                    msftLogoutWindow.close()
                    msftLogoutWindow = null
                }
            }, 5000)
        }
    })
    
    msftLogoutWindow.removeMenu()
    msftLogoutWindow.loadURL('https://login.microsoftonline.com/common/oauth2/v2.0/logout')
})

// Keep a global reference of the window object, if you don't, the window will
// be closed automatically when the JavaScript object is garbage collected.
let win

function isTrustedIPC(event) {
    return Boolean(
        win &&
        !win.isDestroyed() &&
        event.sender === win.webContents &&
        event.senderFrame &&
        event.senderFrame === win.webContents.mainFrame &&
        event.senderFrame.url === pathToFileURL(
            path.join(__dirname, 'app', 'app.ejs')
        ).toString()
    )
}

const DiscordMain = require('./app/assets/js/discordwrapper')
const discordStatuses = Object.freeze({ launcher: 'Dans le launcher', starting: 'Lancement de Minecraft...', loading: LangLoader.queryJS('landing.discord.loading'), menu: 'Dans le menu Minecraft', joining: LangLoader.queryJS('landing.discord.joining'), joined: LangLoader.queryJS('landing.discord.joined') })
ipcMain.handle('tg:discord-start', (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 0) throw new Error('Access denied')
    DiscordMain.initRPC({ clientId: '1582735699562463274' }, { shortId: 'Techno-Galaxy', largeImageKey: 'techno_galaxy', largeImageText: 'Techno-Galaxy' }, discordStatuses.launcher)
})
ipcMain.handle('tg:discord-status', (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 1 || typeof args[0] !== 'string' || !Object.hasOwn(discordStatuses, args[0])) throw new Error('Access denied')
    DiscordMain.updateDetails(discordStatuses[args[0]])
})

ipcMain.handle('tg:open-instance-folder', async (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 1) throw new Error('Access denied')
    try {
        const folder = require('./app/assets/js/instance-folder')(ConfigManagerMain.getDataDirectory(), ConfigManagerMain.getSelectedServer(), args[0])
        if (await shell.openPath(folder)) throw new Error('Open failed')
        return true
    } catch (_) { throw new Error('Unable to open instance folder') }
})
const InstanceModWrite = require('./app/assets/js/instance-mod-write')
for (const [channel, count, operation] of [
    ['tg:import-instance-files', 2, InstanceModWrite.importFiles],
    ['tg:toggle-instance-mod', 2, InstanceModWrite.toggle],
    ['tg:trash-instance-mod', 1, async (root, server, name) => { await shell.trashItem(InstanceModWrite.modPath(root, server, name)); return true }]
]) {
    ipcMain.handle(channel, async (event, ...args) => {
        if (!isTrustedIPC(event) || args.length !== count) throw new Error('Access denied')
        try { return await operation(ConfigManagerMain.getDataDirectory(), ConfigManagerMain.getSelectedServer(), ...args) }
        catch (_) { throw new Error('Unable to modify instance files') }
    })
}
const InstanceModScan = require('./app/assets/js/instance-mod-scan')
for (const [channel, scan] of [['tg:scan-mods', InstanceModScan.scanMods], ['tg:scan-shaders', InstanceModScan.scanShaders]]) {
    ipcMain.handle(channel, (event, ...args) => {
        if (!isTrustedIPC(event) || args.length !== 0) throw new Error('Access denied')
        try { return scan(ConfigManagerMain.getDataDirectory(), ConfigManagerMain.getSelectedServer()) }
        catch (_) { throw new Error('Unable to scan instance files') }
    })
}
const ShaderSettings = require('./app/assets/js/shader-settings')
for (const [channel,count,operation] of [['tg:get-shader-setting',0,ShaderSettings.get],['tg:set-shader-setting',1,ShaderSettings.set]]) {
    ipcMain.handle(channel,(event,...args)=>{
        if(!isTrustedIPC(event) || args.length !== count) throw new Error('Access denied')
        try { return operation(ConfigManagerMain.getDataDirectory(),ConfigManagerMain.getSelectedServer(),...args) }
        catch (_) { throw new Error('Unable to access shader settings') }
    })
}
ipcMain.handle('tg:memory-info', (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 0) throw new Error('Access denied')
    const os = require('os')
    return { total: os.totalmem(), free: os.freemem() }
})
ipcMain.handle('tg:open-external', async (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 1 || typeof args[0] !== 'string' || args[0].length > 4096) throw new Error('Access denied')
    const url = new URL(args[0])
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid URL')
    await shell.openExternal(url.href)
})

ipcMain.on('tg:window-action', (event, ...args) => {
    if (!isTrustedIPC(event)) return
    const [action, value] = args
    if (action === 'progress') {
        if (args.length !== 2 || typeof value !== 'number' || !Number.isFinite(value)) return
        if (!(value === -1 || value === 2 || (value >= 0 && value <= 1))) return
        win.setProgressBar(value)
        return
    }
    if (args.length !== 1) return
    switch (action) {
        case 'close': win.close(); break
        case 'minimize': win.minimize(); break
        case 'toggleMaximize':
            if (win.isMaximized()) win.unmaximize()
            else win.maximize()
            break
    }
})

ipcMain.handle('tg:select-path', async (event, ...args) => {
    const canceled = { canceled: true, filePaths: [] }
    if (!isTrustedIPC(event) || args.length !== 1) return canceled
    const [type] = args
    if (type !== 'java' && type !== 'directory') return canceled
    const options = type === 'java' ? { title: 'Selectionner Java', properties: ['openFile'] } : { title: 'Selectionner le dossier Minecraft', properties: ['openDirectory', 'createDirectory'] }
    if (type === 'java' && process.platform === 'win32') {
        options.filters = [{ name: 'Executables', extensions: ['exe'] }, { name: 'Tous les fichiers', extensions: ['*'] }]
    }
    try {
        return await dialog.showOpenDialog(win, options)
    } catch (err) {
        return canceled
    }
})

ipcMain.on('tg:devtools-toggle', (event, ...args) => {
    if (!isTrustedIPC(event) || args.length !== 0) return
    win.webContents.toggleDevTools()
})

const validateSnapshot = require('./app/assets/js/ipc-config-validator')
const ConfigManagerMain = require('./app/assets/js/configmanager')
const ConfigStorageMain = require('./app/assets/js/configstorage-main')
let closeAllowed = false
let shutdownPending = false
let saveDialogOpen = false
function notifySaveFailure() {
    if (saveDialogOpen) return
    saveDialogOpen = true
    const options = { type: 'error', title: 'Techno-Galaxy', message: 'Impossible de sauvegarder la configuration.', detail: 'Les modifications peuvent ne pas etre enregistrees. Verifiez le disque et le coffre de cles, puis reessayez. En cas d echec a la fermeture, le launcher reste ouvert.', buttons: ['OK'] }
    const result = win && !win.isDestroyed() ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)
    result.catch(() => {}).finally(() => { saveDialogOpen = false })
}
const saveCoordinator = require('./app/assets/js/save-coordinator')(snapshot => ConfigManagerMain.persistSnapshot(snapshot), () => ConfigStorageMain.waitForPendingSaves(), notifySaveFailure)
ipcMain.on('tg:config-startup', (event, ...args) => {
    if (args.length !== 0 || !isTrustedIPC(event)) { event.returnValue = null; return }
    try { event.returnValue = ConfigManagerMain.getStartupSnapshot() }
    catch (_) { event.returnValue = null }
})
ipcMain.handle('tg:config-save', async (event, ...args) => {
    if (args.length !== 1 || !isTrustedIPC(event)) throw new Error('Configuration save refused')
    return saveCoordinator.save(validateSnapshot(args[0]))
})
async function requestShutdown(action) {
    if (shutdownPending || closeAllowed) return
    shutdownPending = true
    try {
        if (await saveCoordinator.drain()) {
            closeAllowed = true
            action()
        }
    } finally { shutdownPending = false }
}
function createWindow() {

    win = new BrowserWindow({
        width: 980,
        height: 552,
        icon: getPlatformIcon('SealCircle'),
        frame: false,
        webPreferences: {
            preload: path.join(__dirname, 'app', 'assets', 'js', 'preloader.js'),
            additionalArguments: ['--tg-user-data=' + Buffer.from(app.getPath('userData'), 'utf8').toString('base64')],
            nodeIntegration: true,
            contextIsolation: false
        },
        backgroundColor: '#171614'
    })
    win.webContents.on('devtools-opened', () => {
        if (!win.isDestroyed()) win.webContents.send('tg:devtools-opened')
    })

    // TECHNO-GALAXY - SECURE STARTUP
    win.webContents.once('preload-error', () => {

        dialog.showErrorBox(
            'Techno-Galaxy - Erreur de demarrage',
            'Impossible de charger le launcher en toute securite.\n\n' +
            'Verifiez votre configuration et la disponibilite du coffre de cles du systeme.\n\n' +
            'Le launcher va maintenant se fermer.'
        )

        app.exit(1)
    })

    // TECHNO-GALAXY - ELECTRON SECURITY
    win.webContents.on('will-navigate', (event) => {
        event.preventDefault()
    })

    win.webContents.setWindowOpenHandler(() => {
        return { action: 'deny' }
    })

    win.webContents.on('will-attach-webview', (event) => {
        event.preventDefault()
    })


    const data = {
        bkid: Math.floor((Math.random() * fs.readdirSync(path.join(__dirname, 'app', 'assets', 'images', 'backgrounds')).length)),
        lang: (str, placeHolders) => LangLoader.queryEJS(str, placeHolders)
    }
    Object.entries(data).forEach(([key, val]) => ejse.data(key, val))

    win.loadURL(pathToFileURL(path.join(__dirname, 'app', 'app.ejs')).toString())

    /*win.once('ready-to-show', () => {
        win.show()
    })*/

    win.removeMenu()

    win.resizable = true

    win.on('close', event => {
        if (closeAllowed) return
        event.preventDefault()
        requestShutdown(() => { if (win && !win.isDestroyed()) win.close() })
    })
    win.on('closed', () => {
        DiscordMain.shutdownRPC()
        win = null
    })
}

function createMenu() {
    
    if(process.platform === 'darwin') {

        // Extend default included application menu to continue support for quit keyboard shortcut
        let applicationSubMenu = {
            label: 'Application',
            submenu: [{
                label: 'About Application',
                selector: 'orderFrontStandardAboutPanel:'
            }, {
                type: 'separator'
            }, {
                label: 'Quit',
                accelerator: 'Command+Q',
                click: () => {
                    app.quit()
                }
            }]
        }

        // New edit menu adds support for text-editing keyboard shortcuts
        let editSubMenu = {
            label: 'Edit',
            submenu: [{
                label: 'Undo',
                accelerator: 'CmdOrCtrl+Z',
                selector: 'undo:'
            }, {
                label: 'Redo',
                accelerator: 'Shift+CmdOrCtrl+Z',
                selector: 'redo:'
            }, {
                type: 'separator'
            }, {
                label: 'Cut',
                accelerator: 'CmdOrCtrl+X',
                selector: 'cut:'
            }, {
                label: 'Copy',
                accelerator: 'CmdOrCtrl+C',
                selector: 'copy:'
            }, {
                label: 'Paste',
                accelerator: 'CmdOrCtrl+V',
                selector: 'paste:'
            }, {
                label: 'Select All',
                accelerator: 'CmdOrCtrl+A',
                selector: 'selectAll:'
            }]
        }

        // Bundle submenus into a single template and build a menu object with it
        let menuTemplate = [applicationSubMenu, editSubMenu]
        let menuObject = Menu.buildFromTemplate(menuTemplate)

        // Assign it to the application
        Menu.setApplicationMenu(menuObject)

    }

}

function getPlatformIcon(filename){
    let ext
    switch(process.platform) {
        case 'win32':
            ext = 'ico'
            break
        case 'darwin':
        case 'linux':
        default:
            ext = 'png'
            break
    }

    return path.join(__dirname, 'app', 'assets', 'images', `${filename}.${ext}`)
}

app.on('ready', async () => {
    try { await ConfigManagerMain.loadMain(); createWindow() }
    catch (_) { dialog.showErrorBox('Techno-Galaxy', 'Impossible de charger la configuration en toute securite.'); app.exit(1) }
})
app.on('ready', createMenu)

app.on('before-quit', event => {
    if (closeAllowed) return
    event.preventDefault()
    requestShutdown(() => app.quit())
})

app.on('window-all-closed', () => {
    // On macOS it is common for applications and their menu bar
    // to stay active until the user quits explicitly with Cmd + Q
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (win === null) {
        createWindow()
    }
})
