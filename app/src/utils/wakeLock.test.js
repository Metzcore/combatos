import { describe, it, expect } from 'vitest'
import { timerWantsWakeLock } from './wakeLock.js'

describe('timerWantsWakeLock (W47)', () => {
    it('is false when nothing runs', () => {
        expect(timerWantsWakeLock()).toBe(false)
        expect(timerWantsWakeLock({ swRunning: false, cdRunning: false, roundsStatus: 'idle' })).toBe(false)
    })

    it('is true while any one timer runs', () => {
        expect(timerWantsWakeLock({ swRunning: true })).toBe(true)
        expect(timerWantsWakeLock({ cdRunning: true })).toBe(true)
        expect(timerWantsWakeLock({ roundsStatus: 'running' })).toBe(true)
    })

    it('paused or finished Custom Rounds do not keep the screen awake', () => {
        for (const roundsStatus of ['idle', 'paused', 'done']) {
            expect(timerWantsWakeLock({ roundsStatus })).toBe(false)
        }
    })

    // The bug: stopping one timer released the lock while another still ran.
    it('stays true when one timer stops while another still runs', () => {
        // Stopwatch stopped, Custom Rounds still running.
        expect(timerWantsWakeLock({ swRunning: false, cdRunning: false, roundsStatus: 'running' })).toBe(true)
        // Countdown finished, stopwatch still running.
        expect(timerWantsWakeLock({ swRunning: true, cdRunning: false, roundsStatus: 'idle' })).toBe(true)
        // Custom Rounds paused or done, countdown still running.
        expect(timerWantsWakeLock({ cdRunning: true, roundsStatus: 'paused' })).toBe(true)
        expect(timerWantsWakeLock({ cdRunning: true, roundsStatus: 'done' })).toBe(true)
    })
})
