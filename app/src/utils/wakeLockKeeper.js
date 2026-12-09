/**
 * wakeLockKeeper.js — keeps the screen awake while a timer runs, including
 * after the user switches away and back.
 *
 * The phone cancels a screen wake lock by itself whenever the page is hidden
 * (switching to Spotify to skip a song, pulling down the notification shade on
 * some phones). Nothing asked for it again on return, so the screen could go
 * dark mid-round. The keeper remembers that a lock is WANTED and asks again
 * when the page is visible.
 *
 * It also fixes a race: if a timer stopped while the lock request was still
 * pending, the lock used to arrive afterwards and stay on. Now it is released
 * as soon as it arrives.
 *
 * @param {{ getWakeLock: () => (WakeLock | null | undefined), doc?: { visibilityState: string } }} deps
 */
export function createWakeLockKeeper({ getWakeLock, doc }) {
    let wanted = false
    let sentinel = null
    let pending = null

    const isVisible = () => !doc || doc.visibilityState === 'visible'

    function acquire() {
        if (!wanted || pending || (sentinel && !sentinel.released)) return pending || Promise.resolve()
        // A request made while hidden is rejected; the visibility handler retries.
        if (!isVisible()) return Promise.resolve()
        const api = getWakeLock()
        if (!api) return Promise.resolve()
        let request
        try {
            request = Promise.resolve(api.request('screen'))
        } catch (err) {
            request = Promise.reject(err)
        }
        pending = request.then(
            (lock) => {
                pending = null
                if (!wanted) {
                    // The timer stopped while we were waiting — let go at once.
                    Promise.resolve(lock.release()).catch(() => { })
                    return
                }
                sentinel = lock
            },
            (err) => {
                pending = null
                console.warn('WakeLock rejected or not supported:', err)
            }
        )
        return pending
    }

    return {
        /** A timer started: keep the screen awake until release(). */
        request() {
            wanted = true
            return acquire()
        },
        /** No timer needs the screen any more. */
        release() {
            wanted = false
            if (sentinel) {
                const lock = sentinel
                sentinel = null
                Promise.resolve(lock.release()).catch(() => { })
            }
        },
        /** Call on document visibilitychange. */
        handleVisibilityChange() {
            if (wanted && isVisible()) return acquire()
            return Promise.resolve()
        },
    }
}
