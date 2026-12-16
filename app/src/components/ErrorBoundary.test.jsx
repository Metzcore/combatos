/**
 * ErrorBoundary.test.jsx (W49)
 *
 * The vitest environment is node (no DOM, D14 unruled), and react-dom/server
 * does not run error boundaries, so the class is exercised directly: its static
 * getDerivedStateFromError, its render switch, and its reset-on-key rule. The
 * fallbacks are rendered to static markup. The real catch-and-recover path was
 * checked by hand in the browser (see the PR).
 */
import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ErrorBoundary, {
    shouldResetOnKeyChange,
    errorSummary,
    HubErrorFallback,
    AppErrorFallback,
} from './ErrorBoundary.jsx'

describe('shouldResetOnKeyChange', () => {
    it('resets only when an error is showing and the key changed', () => {
        expect(shouldResetOnKeyChange('train:today', 'log:overview', true)).toBe(true)
        expect(shouldResetOnKeyChange('train:today', 'train:today', true)).toBe(false)
        expect(shouldResetOnKeyChange('train:today', 'log:overview', false)).toBe(false)
        expect(shouldResetOnKeyChange(undefined, undefined, true)).toBe(false)
    })
})

describe('errorSummary', () => {
    it('shows the message, prefixed with the type unless it is a plain Error', () => {
        expect(errorSummary(new Error('boom'))).toBe('boom')
        expect(errorSummary(new TypeError('x is undefined'))).toBe('TypeError: x is undefined')
    })

    it('copes with non-Error throws', () => {
        expect(errorSummary('a string')).toBe('a string')
        expect(errorSummary(null)).toBe('Unknown error')
        expect(errorSummary({})).toBe('[object Object]')
    })
})

describe('ErrorBoundary', () => {
    const fallback = vi.fn(({ error }) => `FALLBACK:${error.message}`)

    it('turns a thrown error into state, never null', () => {
        const err = new Error('render failed')
        expect(ErrorBoundary.getDerivedStateFromError(err)).toEqual({ error: err })
        expect(ErrorBoundary.getDerivedStateFromError(undefined).error).toBeInstanceOf(Error)
    })

    it('renders children until an error is caught, then the fallback with a working reset', () => {
        const b = new ErrorBoundary({ fallback, children: 'CHILDREN' })
        expect(b.render()).toBe('CHILDREN')

        b.state = ErrorBoundary.getDerivedStateFromError(new Error('boom'))
        expect(b.render()).toBe('FALLBACK:boom')
        const { reset } = fallback.mock.calls.at(-1)[0]

        b.setState = vi.fn()
        reset()
        expect(b.setState).toHaveBeenCalledWith({ error: null })
    })

    it('clears the error when resetKey changes (hub or tab switch)', () => {
        const b = new ErrorBoundary({ fallback, resetKey: 'log:overview' })
        b.state = { error: new Error('boom') }
        b.setState = vi.fn()

        b.componentDidUpdate({ resetKey: 'log:overview' })
        expect(b.setState).not.toHaveBeenCalled()

        b.componentDidUpdate({ resetKey: 'train:today' })
        expect(b.setState).toHaveBeenCalledWith({ error: null })
    })

    it('logs the caught error to the console with the boundary name', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const b = new ErrorBoundary({ fallback, name: 'hub' })
        b.componentDidCatch(new Error('boom'), { componentStack: '\n at X' })
        expect(spy.mock.calls[0][0]).toBe('[ErrorBoundary:hub]')
        spy.mockRestore()
    })
})

describe('fallback screens', () => {
    it('hub fallback offers Try again and Reload app, says the workout is saved, and shows details', () => {
        const html = renderToStaticMarkup(
            <HubErrorFallback error={new TypeError('bad thing')} reset={() => {}} />
        )
        expect(html).toContain('role="alert"')
        expect(html).toContain('This screen hit a problem')
        expect(html).toContain('A workout in progress is saved on this phone')
        expect(html).toContain('>Try again</button>')
        expect(html).toContain('>Reload app</button>')
        expect(html).toContain('TypeError: bad thing')
    })

    it('app fallback offers only Reload app', () => {
        const html = renderToStaticMarkup(<AppErrorFallback error={new Error('shell broke')} />)
        expect(html).toContain('Combat OS hit a problem')
        expect(html).toContain('>Reload app</button>')
        expect(html).not.toContain('Try again')
        expect(html).toContain('shell broke')
    })
})
