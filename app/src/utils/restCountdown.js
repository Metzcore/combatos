/**
 * restCountdown.js — the Basic tab's rest timer, driven by the clock.
 *
 * The old rest timer took one second off every second. When the user switched
 * to another app, the phone stopped those ticks, so the timer froze and picked
 * up where it left off on return, as if no time had passed. The rounds timer
 * and stopwatch never had this problem because they work from timestamps.
 *
 * This module does the same: while running it stores the moment the rest ENDS
 * (endAt) and the remaining time is always endAt − now, however long the app
 * was in the background. While paused it stores the remaining milliseconds.
 *
 * Pure functions over a small immutable state, with `now` passed in, so the
 * logic is tested without timers or React.
 *
 * State shapes:
 *   { status: 'idle' }
 *   { status: 'running', endAt: <ms epoch> }
 *   { status: 'paused',  remainingMs: <ms> }
 */

export const REST_IDLE = Object.freeze({ status: 'idle' })

/** Milliseconds left (never negative). */
export function restRemainingMs(state, now) {
    if (state.status === 'running') return Math.max(0, state.endAt - now)
    if (state.status === 'paused') return Math.max(0, state.remainingMs)
    return 0
}

/**
 * Whole seconds to show, rounded UP so the display reads 1 until the very
 * end and 0 only when the rest is over (matches the old per-second display).
 */
export function restDisplaySeconds(state, now) {
    return Math.ceil(restRemainingMs(state, now) / 1000)
}

/** True when a running rest has reached zero. */
export function restIsFinished(state, now) {
    return state.status === 'running' && state.endAt <= now
}

/** Start a fresh rest of `ms`, replacing whatever was there. */
export function startRest(durationMs, now) {
    if (!(durationMs > 0)) return REST_IDLE
    return { status: 'running', endAt: now + durationMs }
}

/** Pause/resume toggle. Idle stays idle. */
export function toggleRest(state, now) {
    if (state.status === 'running') {
        return { status: 'paused', remainingMs: restRemainingMs(state, now) }
    }
    if (state.status === 'paused') {
        return state.remainingMs > 0 ? { status: 'running', endAt: now + state.remainingMs } : REST_IDLE
    }
    return state
}

/**
 * +15s / +30s. Running: pushes the end time back. Paused: adds to what is
 * left and stays paused. Idle: starts a rest of that length (the existing
 * behaviour of the +15s/+30s buttons with nothing set).
 */
export function addRest(state, addMs, now) {
    if (state.status === 'running') return { status: 'running', endAt: Math.max(state.endAt, now) + addMs }
    if (state.status === 'paused') return { status: 'paused', remainingMs: state.remainingMs + addMs }
    return startRest(addMs, now)
}
