/**
 * timerDisplay.js — when a ticking timer needs to redraw (W48).
 *
 * Custom Rounds checks the time every 100 ms so its bells ring on time, but
 * the screen only shows whole seconds: the clock rounds DOWN (mm:ss) and the
 * "bell in Ns" line rounds UP. Storing a new time only when either shown
 * value changes keeps the display exactly as before with about one redraw a
 * second instead of ten.
 *
 * @param {number} prevMs time left last stored
 * @param {number} nextMs time left now
 * @returns {boolean} true when the screen would show something different
 */
export function shownSecondsChanged(prevMs, nextMs) {
    return Math.floor(prevMs / 1000) !== Math.floor(nextMs / 1000)
        || Math.ceil(prevMs / 1000) !== Math.ceil(nextMs / 1000)
}
