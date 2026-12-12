import { describe, it, expect } from 'vitest'
import {
    REST_IDLE, restRemainingMs, restDisplaySeconds, restIsFinished,
    startRest, toggleRest, addRest,
} from './restCountdown.js'

const T0 = 1_700_000_000_000

describe('rest countdown keeps time while the app is in the background', () => {
    it('a 60s rest left alone for 40s shows 20s on return', () => {
        const s = startRest(60_000, T0)
        // No ticks at all in between — the phone froze the app.
        expect(restDisplaySeconds(s, T0 + 40_000)).toBe(20)
        expect(restIsFinished(s, T0 + 40_000)).toBe(false)
    })

    it('a rest that ended while away is finished on return and shows 0', () => {
        const s = startRest(60_000, T0)
        expect(restIsFinished(s, T0 + 5 * 60_000)).toBe(true)
        expect(restDisplaySeconds(s, T0 + 5 * 60_000)).toBe(0)
    })
})

describe('display', () => {
    it('rounds up so it reads 60 at the start and 1 in the last second', () => {
        const s = startRest(60_000, T0)
        expect(restDisplaySeconds(s, T0)).toBe(60)
        expect(restDisplaySeconds(s, T0 + 59_001)).toBe(1)
        expect(restDisplaySeconds(s, T0 + 60_000)).toBe(0)
    })

    it('idle shows 0 and is never finished', () => {
        expect(restDisplaySeconds(REST_IDLE, T0)).toBe(0)
        expect(restIsFinished(REST_IDLE, T0)).toBe(false)
    })

    it('finishes exactly at the end time', () => {
        const s = startRest(1000, T0)
        expect(restIsFinished(s, T0 + 999)).toBe(false)
        expect(restIsFinished(s, T0 + 1000)).toBe(true)
    })
})

describe('pause and resume', () => {
    it('pausing freezes the remaining time, however long it stays paused', () => {
        const paused = toggleRest(startRest(90_000, T0), T0 + 30_000)
        expect(paused.status).toBe('paused')
        expect(restDisplaySeconds(paused, T0 + 10 * 60_000)).toBe(60)
        expect(restIsFinished(paused, T0 + 10 * 60_000)).toBe(false)
    })

    it('resuming continues from what was left', () => {
        const paused = toggleRest(startRest(90_000, T0), T0 + 30_000)
        const resumed = toggleRest(paused, T0 + 500_000)
        expect(resumed.status).toBe('running')
        expect(restDisplaySeconds(resumed, T0 + 500_000 + 15_000)).toBe(45)
    })

    it('toggling idle does nothing', () => {
        expect(toggleRest(REST_IDLE, T0)).toBe(REST_IDLE)
    })

    it('resuming a paused rest with nothing left goes idle', () => {
        expect(toggleRest({ status: 'paused', remainingMs: 0 }, T0)).toEqual(REST_IDLE)
    })
})

describe('+15s / +30s', () => {
    it('adds to a running rest', () => {
        const s = addRest(startRest(60_000, T0), 30_000, T0 + 10_000)
        expect(restDisplaySeconds(s, T0 + 10_000)).toBe(80)
    })

    it('adds to a paused rest and stays paused', () => {
        const s = addRest(toggleRest(startRest(60_000, T0), T0 + 10_000), 15_000, T0 + 20_000)
        expect(s.status).toBe('paused')
        expect(restDisplaySeconds(s, T0 + 99_000)).toBe(65)
    })

    it('starts a rest when nothing is set', () => {
        const s = addRest(REST_IDLE, 15_000, T0)
        expect(s.status).toBe('running')
        expect(restDisplaySeconds(s, T0)).toBe(15)
    })

    it('adds from now, not from a moment already passed', () => {
        // Running rest whose end passed (the finish tick has not run yet).
        const s = addRest(startRest(1000, T0), 15_000, T0 + 5000)
        expect(restDisplaySeconds(s, T0 + 5000)).toBe(15)
    })

    it('two quick taps both count', () => {
        let s = startRest(60_000, T0)
        s = addRest(s, 15_000, T0 + 100)
        s = addRest(s, 15_000, T0 + 200)
        expect(restDisplaySeconds(s, T0 + 200)).toBe(90)
    })
})

describe('start', () => {
    it('replaces whatever was running', () => {
        const s = startRest(120_000, T0 + 1000)
        expect(restDisplaySeconds(s, T0 + 1000)).toBe(120)
    })

    it('a zero or bad length stays idle', () => {
        expect(startRest(0, T0)).toEqual(REST_IDLE)
        expect(startRest(NaN, T0)).toEqual(REST_IDLE)
    })
})
