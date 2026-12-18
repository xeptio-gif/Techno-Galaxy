// Coordinate accepted configuration saves and orderly shutdown.
module.exports = function createSaveCoordinator(persist, wait, notify) {
    let latest = null
    let closing = false
    let pending = null
    function save(snapshot) {
        if (closing) return Promise.reject(new Error('Configuration save refused'))
        const entry = { snapshot, failed: false }
        latest = entry
        entry.operation = Promise.resolve().then(() => persist(snapshot)).catch(() => {
            entry.failed = true
            if (latest === entry && !closing) notify()
            throw new Error('Configuration save failed')
        })
        return entry.operation
    }
    function drain() {
        if (pending) return pending
        closing = true
        pending = (async () => {
            try {
                if (latest) {
                    await latest.operation.catch(() => {})
                    if (latest.failed) {
                        await persist(latest.snapshot)
                        latest.failed = false
                    }
                }
                await wait()
                return true
            } catch (_) {
                closing = false
                notify()
                return false
            }
        })().finally(() => { pending = null })
        return pending
    }
    return { save, drain }
}
