import { describe, it, expect } from 'vitest'
import { shownSecondsChanged } from './timerDisplay.js'

describe('shownSecondsChanged (W48)', () => {
    it('is false while both shown values stay the same', () => {
        // 2:59 on the clock (floor 179) and 180 for "bell in" (ceil) throughout.
        expect(shownSecondsChanged(179_900, 179_800)).toBe(false)
        expect(shownSecondsChanged(179_900, 179_001)).toBe(false)
    })

    it('is true when the clock (rounded down) changes', () => {
        expect(shownSecondsChanged(179_050, 178_950)).toBe(true)
    })

    it('is true when only the rounded-up value changes (exact second)', () => {
        // 179.1 s → 179.0 s: floor stays 179, ceil goes 180 → 179.
        expect(shownSecondsChanged(179_100, 179_000)).toBe(true)
    })

    it('is true on reaching zero', () => {
        expect(shownSecondsChanged(50, 0)).toBe(true)
    })

    it('a run of 100 ms ticks redraws once per second, not ten times', () => {
        let stored = 10_000
        let redraws = 0
        for (let ms = 9_950; ms > 0; ms -= 100) {
            if (shownSecondsChanged(stored, ms)) { stored = ms; redraws++ }
        }
        expect(redraws).toBe(10)
    })
})
