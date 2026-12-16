/**
 * components/ErrorBoundary.jsx — W49.
 *
 * Before W49 there was no error boundary anywhere, so one component throwing
 * while it rendered unmounted the whole React tree: a blank screen, mid-workout,
 * with no way back except killing the app.
 *
 * Two boundaries use this class:
 *   - AppShell wraps the active hub (HubErrorFallback). The bottom nav stays
 *     outside it, so the user can always leave the broken screen, and
 *     `resetKey={activeHub}` clears the error on a hub switch.
 *   - main.jsx wraps everything (AppErrorFallback), for a crash in the shell,
 *     the providers or sign-in. That one can only offer a reload.
 *
 * What a boundary does NOT catch (React's rules): errors in event handlers,
 * timers and promises. Those never blanked the screen in the first place.
 *
 * Work in progress: when the boundary swaps in its fallback, the crashed
 * subtree unmounts, and useWorkoutDraftPersistence flushes the draft on
 * unmount (A6.5). That is why the copy can say the workout is saved.
 */
import { Component } from 'react'

// Pure: should a caught error be cleared because resetKey changed? Exported
// for tests (the vitest environment is node, so no DOM to mount into).
export function shouldResetOnKeyChange(prevKey, nextKey, hasError) {
    return hasError && !Object.is(prevKey, nextKey)
}

export function errorSummary(error) {
    if (error && typeof error.message === 'string' && error.message) {
        return error.name && error.name !== 'Error'
            ? `${error.name}: ${error.message}`
            : error.message
    }
    return String(error ?? 'Unknown error')
}

export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props)
        this.state = { error: null }
        this.reset = this.reset.bind(this)
    }

    static getDerivedStateFromError(error) {
        return { error: error ?? new Error('Unknown error') }
    }

    componentDidCatch(error, info) {
        // Console only: there is no error reporting service (yet). The message
        // is also shown under "Details" so a user can read it out or screenshot it.
        console.error(`[ErrorBoundary:${this.props.name ?? 'unnamed'}]`, error, info?.componentStack)
    }

    componentDidUpdate(prevProps) {
        if (shouldResetOnKeyChange(prevProps.resetKey, this.props.resetKey, this.state.error !== null)) {
            this.reset()
        }
    }

    reset() {
        this.setState({ error: null })
    }

    render() {
        if (this.state.error !== null) {
            return this.props.fallback({ error: this.state.error, reset: this.reset })
        }
        return this.props.children
    }
}

function reloadApp() {
    window.location.reload()
}

function ErrorDetails({ error }) {
    return (
        <details className="error-fallback__details">
            <summary>Details</summary>
            <code>{errorSummary(error)}</code>
        </details>
    )
}

/** Fallback for one hub. The bottom nav is still on screen below it. */
export function HubErrorFallback({ error, reset }) {
    return (
        <div className="library-state error-fallback" role="alert">
            <div className="library-state__title">This screen hit a problem</div>
            <div className="library-state__copy">
                A workout in progress is saved on this phone. Try again, or switch tabs
                and come back. If it keeps happening, reload the app.
            </div>
            <div className="error-fallback__actions">
                <button type="button" className="btn-secondary" onClick={reset}>
                    Try again
                </button>
                <button type="button" className="btn-secondary" onClick={reloadApp}>
                    Reload app
                </button>
            </div>
            <ErrorDetails error={error} />
        </div>
    )
}

/** Last-resort fallback for the whole app. Nothing else is mounted. */
export function AppErrorFallback({ error }) {
    return (
        <div className="error-fallback error-fallback--app" role="alert">
            <div className="library-state">
                <div className="library-state__title">Combat OS hit a problem</div>
                <div className="library-state__copy">
                    A workout in progress is saved on this phone. Reload the app to carry on.
                </div>
                <div className="error-fallback__actions">
                    <button type="button" className="btn-secondary" onClick={reloadApp}>
                        Reload app
                    </button>
                </div>
                <ErrorDetails error={error} />
            </div>
        </div>
    )
}
