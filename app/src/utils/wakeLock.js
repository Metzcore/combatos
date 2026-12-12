/**
 * wakeLock.js — when the screen should stay awake (W47).
 *
 * Each timer used to release the screen wake lock when it stopped,
 * checking only some of the others, so stopping one timer could let the
 * screen sleep while another was still running. DBProvider now holds the
 * lock in one place, for exactly as long as this returns true.
 *
 * Paused and finished timers do not keep the screen awake, as before.
 *
 * @param {{ swRunning?: boolean, cdRunning?: boolean, roundsStatus?: string }} timers
 * @returns {boolean}
 */
export function timerWantsWakeLock({ swRunning = false, cdRunning = false, roundsStatus = 'idle' } = {}) {
    return Boolean(swRunning || cdRunning || roundsStatus === 'running')
}
