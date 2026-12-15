/**
 * TimerReadouts.jsx — the ticking numbers on the timer screens (W48).
 *
 * These are the only components that read the timer Clock, so a tick
 * redraws a line of text, not the whole timer screen. Each renders the
 * same text the screens showed before.
 */
import { useTimerClock, useTimerControls } from '../db/index.jsx'

function pad2(n) {
    return n.toString().padStart(2, '0')
}

/** mm:ss.cc from milliseconds (Stopwatch). */
export function formatStopwatch(ms) {
    const totalSeconds = Math.floor(ms / 1000)
    const m = Math.floor(totalSeconds / 60)
    const s = totalSeconds % 60
    const cs = Math.floor((ms % 1000) / 10)
    return `${pad2(m)}:${pad2(s)}.${pad2(cs)}`
}

/** mm:ss from whole seconds (Basic Timer countdown). */
export function formatCountdown(sec) {
    return `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`
}

/** mm:ss from milliseconds, rounded down (Custom Rounds clock). */
export function formatRoundsClock(ms) {
    const totalSeconds = Math.floor(ms / 1000)
    return `${pad2(Math.floor(totalSeconds / 60))}:${pad2(totalSeconds % 60)}`
}

export function StopwatchReadout() {
    const { swTime } = useTimerClock()
    return formatStopwatch(swTime)
}

export function CountdownReadout() {
    const { cdTime } = useTimerClock()
    return formatCountdown(cdTime)
}

export function RoundsClockReadout() {
    const { roundsTimeRemaining } = useTimerClock()
    return formatRoundsClock(roundsTimeRemaining)
}

/** "⚡ BELL IN Ns" during a work phase with an interim bell, else nothing. */
export function RoundsInterimReadout() {
    const { roundsTimeRemaining } = useTimerClock()
    const { roundsTimer } = useTimerControls()
    const { phase, config, nextInterimTarget } = roundsTimer
    if (!(phase === 'work' && config.interim > 0 && nextInterimTarget > 0)) return ''
    const timeToNextInterim = Math.ceil(roundsTimeRemaining / 1000) - nextInterimTarget
    return `⚡ BELL IN ${timeToNextInterim}s`
}
