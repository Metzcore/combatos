import { describe, it, expect } from 'vitest'
import { primeBell, ringBell, pruneBellCache } from './bellAudio.js'

// A stand-in for HTMLAudioElement that records what was audible.
function fakeAudio({ rejectPlay = false, throwPlay = false } = {}) {
    const el = {
        muted: false,
        paused: true,
        currentTime: 0,
        audiblePlays: 0,
        mutedPlays: 0,
        pauses: 0,
        play() {
            if (throwPlay) throw new Error('play threw')
            if (rejectPlay) return Promise.reject(new DOMException('blocked', 'NotAllowedError'))
            this.paused = false
            if (this.muted) this.mutedPlays += 1
            else this.audiblePlays += 1
            return Promise.resolve()
        },
        pause() {
            this.paused = true
            this.pauses += 1
        },
    }
    return el
}

describe('primeBell', () => {
    it('unlocks without ever playing out loud', async () => {
        const el = fakeAudio()
        await expect(primeBell(el)).resolves.toBe(true)
        expect(el.mutedPlays).toBe(1)
        expect(el.audiblePlays).toBe(0)
    })

    it('leaves the bell paused, rewound and unmuted, ready to ring', async () => {
        const el = fakeAudio()
        el.currentTime = 0.4
        await primeBell(el)
        expect(el.paused).toBe(true)
        expect(el.currentTime).toBe(0)
        expect(el.muted).toBe(false)
    })

    it('reports failure and unmutes when the phone blocks the unlock', async () => {
        const el = fakeAudio({ rejectPlay: true })
        await expect(primeBell(el)).resolves.toBe(false)
        expect(el.muted).toBe(false)
    })

    it('reports failure when play throws synchronously', async () => {
        const el = fakeAudio({ throwPlay: true })
        await expect(primeBell(el)).resolves.toBe(false)
        expect(el.muted).toBe(false)
    })

    it('does not cut off a bell that starts ringing while the unlock is in flight', async () => {
        const el = fakeAudio()
        const priming = primeBell(el)
        await ringBell(el) // a timer fires before the unlock's play() settles
        await priming
        expect(el.audiblePlays).toBe(1)
        expect(el.pauses).toBe(0)
        expect(el.paused).toBe(false)
    })

    it('handles a missing element', async () => {
        await expect(primeBell(null)).resolves.toBe(false)
    })
})

describe('ringBell', () => {
    it('plays out loud from the start', async () => {
        const el = fakeAudio()
        el.muted = true
        el.currentTime = 1.2
        await ringBell(el)
        expect(el.audiblePlays).toBe(1)
        expect(el.currentTime).toBe(0)
    })

    it('passes a blocked play back to the caller', async () => {
        const el = fakeAudio({ rejectPlay: true })
        await expect(ringBell(el)).rejects.toThrow('blocked')
    })

    it('handles a missing element', async () => {
        await expect(ringBell(undefined)).resolves.toBeUndefined()
    })
})

describe('pruneBellCache', () => {
    const ORIGIN = 'https://train.example'
    function fakeCaches(urls, { exists = true } = {}) {
        let entries = urls.map(u => ({ url: ORIGIN + u }))
        const cache = {
            keys: async () => entries.slice(),
            delete: async (req) => { entries = entries.filter(e => e !== req); return true },
        }
        return {
            has: async () => exists,
            open: async () => cache,
            remaining: () => entries.map(e => e.url.slice(ORIGIN.length)),
        }
    }

    it('removes the old round bell once a new version is current', async () => {
        const cs = fakeCaches(['/bell.mp3', '/bell-interim.mp3', '/bell.mp3?v=2'])
        const removed = await pruneBellCache(cs, 'bell-audio', ['/bell.mp3?v=2', '/bell-interim.mp3'])
        expect(removed).toEqual(['/bell.mp3'])
        expect(cs.remaining()).toEqual(['/bell-interim.mp3', '/bell.mp3?v=2'])
    })

    it('keeps everything when nothing is out of date', async () => {
        const cs = fakeCaches(['/bell.mp3?v=2', '/bell-interim.mp3'])
        await expect(pruneBellCache(cs, 'bell-audio', ['/bell.mp3?v=2', '/bell-interim.mp3'])).resolves.toEqual([])
        expect(cs.remaining()).toHaveLength(2)
    })

    it('does not create or touch a cache that does not exist yet', async () => {
        const cs = fakeCaches([], { exists: false })
        cs.open = async () => { throw new Error('should not open') }
        await expect(pruneBellCache(cs, 'bell-audio', ['/bell.mp3?v=2'])).resolves.toEqual([])
    })

    it('does nothing without Cache Storage, and never throws', async () => {
        await expect(pruneBellCache(undefined, 'bell-audio', [])).resolves.toEqual([])
        const broken = { has: async () => { throw new Error('denied') } }
        await expect(pruneBellCache(broken, 'bell-audio', [])).resolves.toEqual([])
    })
})
