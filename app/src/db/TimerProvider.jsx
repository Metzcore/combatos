/**
 * TimerProvider.jsx — the timers' own provider (W48).
 *
 * The stopwatch, the countdown and Custom Rounds used to keep their state in
 * DBProvider. Its context value is a fresh object on every render, so every
 * timer tick redrew every useDB() user, AppShell included. Timer state now
 * lives here, in two contexts:
 *
 *   Controls — running flags, actions, alertState, rounds status/phase/round/
 *              config, saved setups, block order, and derived "started" /
 *              "active" flags. Changes only when a timer starts, stops or
 *              changes state, so screens that read it do not redraw on ticks.
 *   Clock    — swTime (ms), cdTime (s), rounds timeRemaining (ms). Changes on
 *              display ticks. Read it only from small readout components.
 *
 * The timers still run here whatever tab is shown, exactly as before.
 * DBProvider renders this inside its own provider, after its loading screen,
 * and hands over the two stored timer settings it already read at startup.
 */
import { useState, useEffect, useRef, useCallback, useMemo, createContext, useContext } from 'react'
import useRoundsTimer from '../hooks/useRoundsTimer.js'
import { moveBlock } from '../utils/blockOrder.js'
import { primeBell, ringBell, pruneBellCache } from '../utils/bellAudio.js'
import { createWakeLockKeeper } from '../utils/wakeLockKeeper.js'
import { timerWantsWakeLock } from '../utils/wakeLock.js'
import { anyTimerActive } from '../utils/updateBanner.js'
import {
    REST_IDLE, restDisplaySeconds, restIsFinished, startRest, toggleRest, addRest,
} from '../utils/restCountdown.js'

// Timer bell files. Bump ?v= whenever a bell file changes: the service worker
// serves bells cache-first ('bell-audio', vite.config.js), so a new file at an
// unchanged URL would never reach phones that already cached the old one.
// v=2 (2026-12-12): louder three-ring round bell.
const BELL_URL = '/bell.mp3?v=2'
const INTERIM_BELL_URL = '/bell-interim.mp3'

// How often the running stopwatch updates its display. Only the small
// stopwatch readout redraws this often; 20 a second reads as smooth.
const STOPWATCH_DISPLAY_MS = 50

const TimerControlsContext = createContext(null)
const TimerClockContext = createContext(null)

/**
 * @param {{
 *   children: React.ReactNode,
 *   initialSavedRoundsSetups: object[],
 *   initialBasicTimerBlockOrder: string[],
 *   persistSetting: (key: string, value: unknown) => Promise<unknown>,
 * }} props
 */
export function TimerProvider({ children, initialSavedRoundsSetups, initialBasicTimerBlockOrder, persistSetting }) {
    // ── In-memory timer state (not persisted to Dexie) ────────────────────────
    const [swTime, setSwTime] = useState(0)
    const [swRunning, setSwRunning] = useState(false)
    const [cdTime, setCdTime] = useState(0)
    const [cdRunning, setCdRunning] = useState(false)
    const [alertState, setAlertState] = useState('none')

    // Refs for intervals and audio — not React state, no serialisation needed
    const swIntervalRef = useRef(null)
    const swStartRef = useRef(0)       // timestamp anchor for accurate elapsed ms
    const swRunningRef = useRef(false) // read by the actions without a re-render
    const cdIntervalRef = useRef(null)
    const restRef = useRef(REST_IDLE)  // rest countdown source of truth (end time / paused ms)
    const audioRef = useRef(null)
    const interimAudioRef = useRef(null)
    const wakeLockKeeperRef = useRef(null)

    // ── Preload bell audio once at mount ──────────────────────────────────────
    useEffect(() => {
        audioRef.current = new Audio(BELL_URL)
        audioRef.current.volume = 1.0
        interimAudioRef.current = new Audio(INTERIM_BELL_URL)
        interimAudioRef.current.volume = 1.0

        // Fill the offline bell cache (vite.config.js, 'bell-audio'). <audio>
        // only asks for byte ranges, which the service worker never caches,
        // so fetch each file once in full. Served from cache once it is there.
        if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
            for (const url of [BELL_URL, INTERIM_BELL_URL]) {
                fetch(url).catch(() => { })
            }
            // Drop copies of bell files the app no longer plays (old ?v=).
            pruneBellCache(window.caches, 'bell-audio', [BELL_URL, INTERIM_BELL_URL])
        }

        // Unlock both bells on a tap so timers can ring them later. The unlock
        // plays MUTED (see utils/bellAudio.js): an audible play-then-pause kept
        // other apps' music turned down until a bell next played to its end.
        // Stops listening once both unlocked; otherwise retries on the next tap.
        let unlocked = false
        let unlocking = false
        const unlockAudio = () => {
            if (unlocked || unlocking) return
            unlocking = true
            Promise.all([primeBell(audioRef.current), primeBell(interimAudioRef.current)])
                .then(([main, interim]) => {
                    unlocking = false
                    if (main && interim) {
                        unlocked = true
                        document.removeEventListener('click', unlockAudio)
                    }
                })
        }
        document.addEventListener('click', unlockAudio)
        return () => document.removeEventListener('click', unlockAudio)
    }, [])

    // ── WakeLock helpers ──────────────────────────────────────────────────────
    // The phone drops the lock whenever the app is hidden; the keeper asks for
    // it again when the app is visible while a timer still wants it.
    if (wakeLockKeeperRef.current === null) {
        wakeLockKeeperRef.current = createWakeLockKeeper({
            getWakeLock: () => (typeof navigator !== 'undefined' ? navigator.wakeLock : undefined),
            doc: typeof document !== 'undefined' ? document : undefined,
        })
    }

    useEffect(() => {
        const onVisibility = () => { wakeLockKeeperRef.current.handleVisibilityChange() }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [])

    const requestWakeLock = useCallback(() => wakeLockKeeperRef.current.request(), [])

    const releaseWakeLock = useCallback(() => wakeLockKeeperRef.current.release(), [])

    // ── Alarm (bell + vibrate + flash) ────────────────────────────────────────
    const triggerAlarm = useCallback(() => {
        ringBell(audioRef.current).catch(console.error)
        try {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                navigator.vibrate([500, 200, 500])
            }
        } catch (e) {
            console.warn('Vibration not supported', e)
        }
        setAlertState('main')
        setTimeout(() => setAlertState(prev => prev === 'main' ? 'none' : prev), 800)
    }, [])

    const triggerInterimAlarm = useCallback(() => {
        ringBell(interimAudioRef.current).catch(console.error)
        try {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                navigator.vibrate([200]) // Short vibrate for interim
            }
        } catch (e) {
            console.warn('Vibration not supported', e)
        }
        setAlertState('interim')
        setTimeout(() => setAlertState(prev => prev === 'interim' ? 'none' : prev), 400)
    }, [])

    // ── Custom Rounds Timer ───────────────────────────────────────────────────
    const roundsTimer = useRoundsTimer({
        triggerMainAlarm: triggerAlarm,
        triggerInterimAlarm: triggerInterimAlarm
    })

    // ── Screen wake lock: one owner for all three timers (W47) ───────────────
    // Held exactly while any timer runs. Timers used to release it on their
    // own stop, checking only some of the others, so stopping one could let
    // the screen sleep while another still ran.
    const wantsWakeLock = timerWantsWakeLock({ swRunning, cdRunning, roundsStatus: roundsTimer.status })
    useEffect(() => {
        if (wantsWakeLock) requestWakeLock()
        else releaseWakeLock()
    }, [wantsWakeLock, requestWakeLock, releaseWakeLock])

    const [savedRoundsSetups, setSavedRoundsSetups] = useState(initialSavedRoundsSetups)

    const saveRoundsSetup = useCallback(async (setup) => {
        setSavedRoundsSetups(prev => {
            if (prev.length >= 10) {
                alert("Maximum 10 saved setups reached. Please delete one first.");
                return prev;
            }
            const newSetups = [...prev, { ...setup, id: Date.now() }];
            persistSetting('savedRoundsTimers', newSetups).catch(console.error);
            return newSetups;
        });
    }, [persistSetting]);

    const deleteRoundsSetup = useCallback(async (id) => {
        setSavedRoundsSetups(prev => {
            const newSetups = prev.filter(s => s.id !== id);
            persistSetting('savedRoundsTimers', newSetups).catch(console.error);
            return newSetups;
        });
    }, [persistSetting]);

    // ── Basic Timer block order (W15) ─────────────────────────────────────────
    // LAYOUT ONLY: which order the Stopwatch / Timer cards render in on the
    // Basic tab. The timers themselves tick here regardless of display
    // position. Persisted in the settings table (fallback-on-read, no eager
    // write — same pattern as savedRoundsTimers above).
    const [basicTimerBlockOrder, setBasicTimerBlockOrder] = useState(initialBasicTimerBlockOrder)

    const moveBasicTimerBlock = useCallback((id, delta) => {
        setBasicTimerBlockOrder(prev => {
            const next = moveBlock(prev, id, delta)
            if (next !== prev) {
                persistSetting('basicTimerBlockOrder', next).catch(console.error)
            }
            return next
        })
    }, [persistSetting])

    // ── Stopwatch interval — runs in provider, survives tab unmount ───────────
    useEffect(() => {
        if (swRunning) {
            // Re-anchor start time against current swTime so pausing preserves progress
            swStartRef.current = Date.now() - swTime
            swIntervalRef.current = setInterval(() => {
                setSwTime(Date.now() - swStartRef.current)
            }, STOPWATCH_DISPLAY_MS)
        } else {
            clearInterval(swIntervalRef.current)
        }
        return () => clearInterval(swIntervalRef.current)
    }, [swRunning]) // intentionally excludes swTime — anchor is set once on start

    // ── Rest countdown — clock-driven, runs in provider, survives tab unmount ─
    // restRef holds the source of truth (utils/restCountdown.js): the END time
    // while running, so time keeps passing while the phone has the app frozen
    // in the background. cdTime/cdRunning are the displayed copy.
    const applyRest = useCallback((next) => {
        restRef.current = next
        setCdRunning(next.status === 'running')
        setCdTime(restDisplaySeconds(next, Date.now()))
    }, [])

    useEffect(() => {
        if (!cdRunning) return undefined
        const tick = () => {
            const now = Date.now()
            const rest = restRef.current
            if (restIsFinished(rest, now)) {
                // Going idle first means a second tick (interval and
                // visibilitychange together) cannot ring the bell twice.
                applyRest(REST_IDLE)
                triggerAlarm()
                return
            }
            setCdTime(restDisplaySeconds(rest, now)) // no re-render unless the second changed
        }
        // On return from another app, catch up straight away: show the right
        // time, or ring now if the rest ran out while the app was away.
        const onVisibility = () => { if (document.visibilityState === 'visible') tick() }
        cdIntervalRef.current = setInterval(tick, 250)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            clearInterval(cdIntervalRef.current)
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [cdRunning, applyRest, triggerAlarm])

    // ── Timer actions ─────────────────────────────────────────────────────────

    const toggleStopwatch = useCallback(() => {
        if (swRunningRef.current) {
            // Pausing: store the exact elapsed time, not the last display
            // tick, so a pause never loses the part of a tick since then.
            swRunningRef.current = false
            setSwTime(Date.now() - swStartRef.current)
            setSwRunning(false)
        } else {
            swRunningRef.current = true
            setSwRunning(true)
        }
    }, [])

    const resetStopwatch = useCallback(() => {
        swRunningRef.current = false
        setSwRunning(false)
        setSwTime(0)
    }, [])

    const startCountdown = useCallback((minutes) => {
        applyRest(startRest(Math.round(minutes * 60) * 1000, Date.now()))
    }, [applyRest])

    const toggleCountdown = useCallback(() => {
        applyRest(toggleRest(restRef.current, Date.now()))
    }, [applyRest])

    const cancelCountdown = useCallback(() => {
        applyRest(REST_IDLE)
    }, [applyRest])

    const addCountdownTime = useCallback((seconds) => {
        applyRest(addRest(restRef.current, seconds * 1000, Date.now()))
    }, [applyRest])

    // ── Context values ────────────────────────────────────────────────────────
    // Derived flags change only on start / stop / reset, never on a tick.
    const swStarted = swTime > 0
    const cdStarted = cdTime > 0
    const timersActive = anyTimerActive({
        swRunning, swTime, cdRunning, cdTime, roundsStatus: roundsTimer.status,
    })

    const {
        timeRemaining: roundsTimeRemaining,
        config: roundsConfig, setConfig: roundsSetConfig, status: roundsStatus, phase: roundsPhase,
        currentRound: roundsCurrentRound, nextInterimTarget: roundsNextInterimTarget,
        start: roundsStart, pause: roundsPause, reset: roundsReset, loadSetup: roundsLoadSetup,
    } = roundsTimer

    const roundsControls = useMemo(() => ({
        config: roundsConfig,
        setConfig: roundsSetConfig,
        status: roundsStatus,
        phase: roundsPhase,
        currentRound: roundsCurrentRound,
        nextInterimTarget: roundsNextInterimTarget,
        start: roundsStart,
        pause: roundsPause,
        reset: roundsReset,
        loadSetup: roundsLoadSetup,
    }), [roundsConfig, roundsSetConfig, roundsStatus, roundsPhase, roundsCurrentRound,
        roundsNextInterimTarget, roundsStart, roundsPause, roundsReset, roundsLoadSetup])

    const controls = useMemo(() => ({
        swRunning, swStarted, toggleStopwatch, resetStopwatch,
        cdRunning, cdStarted, startCountdown, toggleCountdown, cancelCountdown, addCountdownTime,
        alertState,
        timersActive,
        basicTimerBlockOrder, moveBasicTimerBlock,
        roundsTimer: roundsControls,
        savedRoundsSetups, saveRoundsSetup, deleteRoundsSetup,
    }), [swRunning, swStarted, toggleStopwatch, resetStopwatch,
        cdRunning, cdStarted, startCountdown, toggleCountdown, cancelCountdown, addCountdownTime,
        alertState, timersActive, basicTimerBlockOrder, moveBasicTimerBlock, roundsControls,
        savedRoundsSetups, saveRoundsSetup, deleteRoundsSetup])

    const clock = useMemo(() => ({
        swTime, cdTime, roundsTimeRemaining,
    }), [swTime, cdTime, roundsTimeRemaining])

    return (
        <TimerControlsContext.Provider value={controls}>
            <TimerClockContext.Provider value={clock}>
                {children}
            </TimerClockContext.Provider>
        </TimerControlsContext.Provider>
    )
}

/** Timer state and actions that change only when a timer starts, stops or changes state. */
export function useTimerControls() {
    const ctx = useContext(TimerControlsContext)
    if (!ctx) throw new Error('useTimerControls must be used within TimerProvider')
    return ctx
}

/** The ticking times. Read only from small readout components. */
export function useTimerClock() {
    const ctx = useContext(TimerClockContext)
    if (!ctx) throw new Error('useTimerClock must be used within TimerProvider')
    return ctx
}

/**
 * Everything, with the field names useDB() used to carry (swTime, cdTime,
 * roundsTimer.timeRemaining, …). Redraws on every tick: prefer
 * useTimerControls() plus a readout that reads useTimerClock().
 */
export function useTimer() {
    const controls = useTimerControls()
    const clock = useTimerClock()
    return {
        ...controls,
        swTime: clock.swTime,
        cdTime: clock.cdTime,
        roundsTimer: { ...controls.roundsTimer, timeRemaining: clock.roundsTimeRemaining },
    }
}
