/**
 * bellAudio.js — unlocking and ringing the timer bells without holding the
 * phone's audio.
 *
 * Phones only let a page play sound from a timer once that sound has been
 * started during a tap. The old unlock played each bell out loud and paused it
 * straight away. A sound that is paused part-way (instead of playing to its
 * end) keeps the page's audio session open, so the phone kept other apps'
 * music turned down until a bell next played to the end.
 *
 * primeBell unlocks the bell MUTED. Muted playback does not open an audio
 * session, so music keeps its volume; the tap still counts as the unlock.
 * ringBell always unmutes before playing, and the bell plays to its end, so the
 * phone lowers the music only while the bell rings and then restores it.
 *
 * Both take a plain HTMLAudioElement (or anything with the same fields), so
 * they can be tested without a browser.
 */

/**
 * Unlocks a bell for later playback from a timer, silently.
 * Resolves true when the unlock play succeeded, false otherwise (the caller
 * can try again on the next tap).
 *
 * @param {HTMLAudioElement | null | undefined} el
 * @returns {Promise<boolean>}
 */
export function primeBell(el) {
    if (!el) return Promise.resolve(false)
    el.muted = true
    let playing
    try {
        playing = el.play()
    } catch {
        el.muted = false
        return Promise.resolve(false)
    }
    return Promise.resolve(playing).then(
        () => {
            // If ringBell took the element over while the unlock was starting,
            // it unmuted it — leave that real ring alone.
            if (el.muted) {
                el.pause()
                el.currentTime = 0
                el.muted = false
            }
            return true
        },
        () => {
            if (el.muted) el.muted = false
            return false
        }
    )
}

/**
 * Plays a bell from the start, out loud, to its end.
 *
 * @param {HTMLAudioElement | null | undefined} el
 * @returns {Promise<void>}
 */
export function ringBell(el) {
    if (!el) return Promise.resolve()
    el.muted = false
    el.currentTime = 0
    let playing
    try {
        playing = el.play()
    } catch (err) {
        return Promise.reject(err)
    }
    return Promise.resolve(playing)
}

/**
 * Deletes bell files in the offline bell cache that are not the current ones
 * (e.g. '/bell.mp3' once the app plays '/bell.mp3?v=2'). Does nothing if the
 * cache does not exist yet. Never throws.
 *
 * @param {CacheStorage | undefined} cacheStorage  usually `caches`
 * @param {string} cacheName
 * @param {string[]} keep  current bell URLs, path + query ('/bell.mp3?v=2')
 * @returns {Promise<string[]>} the URLs it deleted (path + query)
 */
export async function pruneBellCache(cacheStorage, cacheName, keep) {
    try {
        if (!cacheStorage || !(await cacheStorage.has(cacheName))) return []
        const cache = await cacheStorage.open(cacheName)
        const removed = []
        for (const req of await cache.keys()) {
            const u = new URL(req.url)
            const key = u.pathname + u.search
            if (!keep.includes(key)) {
                await cache.delete(req)
                removed.push(key)
            }
        }
        return removed
    } catch {
        return []
    }
}
