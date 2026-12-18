const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const create = require('./app/assets/js/launcher-api')
const ipc = new EventEmitter(); const calls = []
ipc.send = (...args) => calls.push(args)
ipc.invoke = (...args) => { calls.push(args); return Promise.resolve(true) }
const api = create(ipc)
api.close(); api.progress(0.5); api.login('a','b'); api.logout('id',true); api.checkUpdate(); api.selectPath('java'); api.trashMod('test.jar')
assert.deepEqual(calls, [['tg:window-action','close'],['tg:window-action','progress',0.5],['MSFT_AUTH_OPEN_LOGIN','a','b'],['MSFT_AUTH_OPEN_LOGOUT','id',true],['autoUpdateAction','checkForUpdate'],['tg:select-path','java'],['TRASH_ITEM','test.jar']])
api.memoryInfo(); api.openExternal('https://example.com/'); assert.deepEqual(calls.slice(-2), [['tg:memory-info'], ['tg:open-external','https://example.com/']]);
let received; const stop = api.onLogin((...args)=>{received=args}); ipc.emit('MSFT_AUTH_REPLY_LOGIN',{sender:'private'},'ok',42); assert.deepEqual(received,['ok',42]); stop(); assert.equal(ipc.listenerCount('MSFT_AUTH_REPLY_LOGIN'),0)
assert.equal(api.send,undefined); assert.equal(api.invoke,undefined); assert.ok(Object.isFrozen(api)); console.log('[OK] Fixed IPC routes, event stripping, unsubscribe, no generic IPC')

api.discordStart(); api.discordStatus('joined'); assert.deepEqual(calls.slice(-2), [['tg:discord-start'], ['tg:discord-status','joined']]); console.log('[OK] Discord IPC routes')
api.openInstanceFolder('mods'); assert.deepEqual(calls.at(-1), ['tg:open-instance-folder','mods']); console.log('[OK] Instance folder IPC route')
api.scanMods(); api.scanShaders(); assert.deepEqual(calls.slice(-2), [['tg:scan-mods'], ['tg:scan-shaders']]); console.log('[OK] Scan IPC routes')

api.getShaderSetting(); api.setShaderSetting('OFF'); assert.deepEqual(calls.slice(-2), [['tg:get-shader-setting'],['tg:set-shader-setting','OFF']]); console.log('[OK] Shader settings IPC routes')

const snapshot = {settings:{game:{resWidth:1280}}}; ipc.sendSync = (...args) => { calls.push(args); return {config:snapshot,firstLaunch:false} }; assert.deepEqual(api.configStartup(),{config:snapshot,firstLaunch:false}); api.configSave(snapshot); assert.deepEqual(calls.slice(-2),[['tg:config-startup'],['tg:config-save',snapshot]]); console.log('[OK] Configuration IPC routes')
