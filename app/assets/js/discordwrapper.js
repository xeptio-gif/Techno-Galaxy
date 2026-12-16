const { LoggerUtil } = require('helios-core')
const logger = LoggerUtil.getLogger('DiscordWrapper')
const { Client } = require('discord-rpc-patch')
const Lang = require('./langloader')

let client = null
let activity = null
let clientId = null
let reconnectTimer = null
let connected = false
let connecting = false
let enabled = false

function scheduleReconnect() {
    if (!enabled || reconnectTimer) return

    reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        connectRPC()
    }, 15000)
}

function destroyClient(rpc) {
    if (!rpc) return

    Promise.resolve()
        .then(() => rpc.destroy())
        .catch(() => {})
}

function connectionLost(rpc) {
    if (client !== rpc) return

    client = null
    connected = false
    connecting = false

    destroyClient(rpc)
    scheduleReconnect()
}

async function sendActivity() {
    const rpc = client

    if (!rpc || !connected || !activity) return

    try {
        await rpc.setActivity(activity)
    } catch (err) {
        logger.info('Discord RPC: ' + err.message)
        connectionLost(rpc)
    }
}

async function connectRPC() {
    if (!enabled || connected || connecting) return

    connecting = true

    const rpc = new Client({ transport: 'ipc' })
    client = rpc

    rpc.on('ready', () => {
        if (client !== rpc || !enabled) return

        connected = true
        connecting = false

        logger.info('Discord RPC Connected')
        sendActivity()
    })

    rpc.on('disconnected', () => {
        connectionLost(rpc)
    })

    rpc.on('error', () => {
        connectionLost(rpc)
    })

    try {
        await rpc.login({ clientId })
    } catch (err) {
        connectionLost(rpc)
    }
}

exports.initRPC = function(genSettings, servSettings, initialDetails = Lang.queryJS('discord.waiting')) {
    if (enabled) return

    clientId = genSettings.clientId
    enabled = true

    activity = {
        details: initialDetails,
        state: Lang.queryJS('discord.state', {
            shortId: servSettings.shortId
        }),
        largeImageKey: servSettings.largeImageKey,
        largeImageText: servSettings.largeImageText,
        smallImageKey: genSettings.smallImageKey,
        smallImageText: genSettings.smallImageText,
        startTimestamp: Date.now(),
        instance: false,
        buttons: [
            {
                label: 'Télécharger le launcher',
                url: 'https://github.com/xeptio-gif/Techno-Galaxy/releases/latest'
            },
            {
                label: 'Rejoindre notre Discord',
                url: 'https://discord.gg/vAMYwrpFVf'
            }
        ]
    }

    connectRPC()
}

exports.updateDetails = function(details) {
    if (!activity) return

    activity.details = details
    sendActivity()
}

exports.shutdownRPC = function() {
    enabled = false

    if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
    }

    const rpc = client
    const wasConnected = connected

    client = null
    activity = null
    connected = false
    connecting = false

    if (rpc) {
        Promise.resolve()
            .then(() => {
                if (wasConnected) return rpc.clearActivity()
            })
            .catch(() => {})
            .finally(() => destroyClient(rpc))
    }
}