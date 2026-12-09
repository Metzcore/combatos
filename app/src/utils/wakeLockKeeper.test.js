import { describe, it, expect, vi } from 'vitest'
import { createWakeLockKeeper } from './wakeLockKeeper.js'

// Fake WakeLock API. Each request returns a sentinel the test can "lose"
// (as the phone does when the page is hidden).
function setup({ visible = true, deferred = false, reject = false } = {}) {
    const doc = { visibilityState: visible ? 'visible' : 'hidden' }
    const sentinels = []
    let resolvers = []
    const api = {
        request: vi.fn(() => {
            if (reject) return Promise.reject(new Error('NotAllowedError'))
            const s = {
                released: false,
                release: vi.fn(function () { this.released = true; return Promise.resolve() }),
            }
            sentinels.push(s)
            if (!deferred) return Promise.resolve(s)
            return new Promise(r => resolvers.push(() => r(s)))
        }),
    }
    const keeper = createWakeLockKeeper({ getWakeLock: () => api, doc })
    const flushRequests = async () => { resolvers.forEach(r => r()); resolvers = []; await Promise.resolve(); await Promise.resolve() }
    return { doc, api, sentinels, keeper, flushRequests }
}

describe('createWakeLockKeeper', () => {
    it('takes a lock when a timer starts and lets go when it stops', async () => {
        const { api, sentinels, keeper } = setup()
        await keeper.request()
        expect(api.request).toHaveBeenCalledWith('screen')
        keeper.release()
        expect(sentinels[0].release).toHaveBeenCalled()
    })

    it('takes the lock again when the user comes back to the app', async () => {
        const { doc, api, sentinels, keeper } = setup()
        await keeper.request()
        // Phone hides the page and drops the lock by itself.
        doc.visibilityState = 'hidden'
        sentinels[0].released = true
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(1)
        doc.visibilityState = 'visible'
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(2)
    })

    it('does not take a lock on return when no timer is running', async () => {
        const { api, keeper } = setup()
        await keeper.request()
        keeper.release()
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(1)
    })

    it('does not ask twice while it still holds a lock', async () => {
        const { api, keeper } = setup()
        await keeper.request()
        await keeper.request()
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(1)
    })

    it('lets go of a lock that arrives after the timer already stopped', async () => {
        const { sentinels, keeper, flushRequests } = setup({ deferred: true })
        const p = keeper.request()
        keeper.release()
        await flushRequests()
        await p
        expect(sentinels[0].release).toHaveBeenCalled()
    })

    it('keeps a pending lock if the timer stopped and started again', async () => {
        const { api, sentinels, keeper, flushRequests } = setup({ deferred: true })
        const p = keeper.request()
        keeper.release()
        keeper.request()
        await flushRequests()
        await p
        expect(api.request).toHaveBeenCalledTimes(1)
        expect(sentinels[0].release).not.toHaveBeenCalled()
    })

    it('waits until the page is visible before asking', async () => {
        const { doc, api, keeper } = setup({ visible: false })
        await keeper.request()
        expect(api.request).not.toHaveBeenCalled()
        doc.visibilityState = 'visible'
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(1)
    })

    it('survives a refused request and tries again on return', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => { })
        const { api, keeper } = setup({ reject: true })
        await keeper.request()
        await keeper.handleVisibilityChange()
        expect(api.request).toHaveBeenCalledTimes(2)
        warn.mockRestore()
    })

    it('does nothing on phones without wake lock', async () => {
        const keeper = createWakeLockKeeper({ getWakeLock: () => undefined, doc: { visibilityState: 'visible' } })
        await expect(keeper.request()).resolves.toBeUndefined()
        expect(() => keeper.release()).not.toThrow()
    })
})
