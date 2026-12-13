import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FETCH_STATUS } from './Redux/Actions/index'

vi.mock('./Util/dev', () => ({ isMaintaining: false }))
vi.mock('./Components/navbar', () => ({ default: () => null }))
vi.mock('./Components/FullLoading', () => ({ default: () => null }))
vi.mock('./Pages/login', () => ({ default: () => <div>page-login</div> }))
vi.mock('./Pages/tutorial', () => ({ default: () => <div>page-tutorial</div> }))
vi.mock('./Pages/gpa', () => ({ default: () => <div>page-gpa</div> }))
vi.mock('./Pages/gpa/import', () => ({ default: () => <div>page-gpa-import</div> }))
vi.mock('./Pages/gpa/history', () => ({ default: () => <div>page-coursehistory</div> }))
vi.mock('./Pages/simulator', () => ({ default: () => <div>page-simulator</div> }))
vi.mock('./Pages/profile', () => ({ default: () => <div>page-profile</div> }))
vi.mock('./Pages/simulation/history', () => ({ default: () => <div>page-simulation-history</div> }))
vi.mock('./Pages/simulation', () => ({
    default: props => <div>page-simulation {JSON.stringify(props)}</div>,
}))
vi.mock('./Pages/simulation/prettiertable', () => ({
    default: props => <div>page-export {JSON.stringify(props)}</div>,
}))

import { renderToString } from 'react-dom/server'
import Router, { HardRedirectHome } from './Router'

const storeFor = user => ({
    getState: () => ({ user }),
    subscribe: () => () => { },
    dispatch: () => { },
})

const setLocation = (path) => window.history.pushState({}, '', path)
const renderRouter = (user) => render(<Provider store={storeFor(user)}><Router /></Provider>)
const member = { status: FETCH_STATUS.SUCCESS, is_anonymous: false }

describe('Router', () => {
    let hrefSet
    let pathnameSet
    beforeEach(() => {
        hrefSet = vi.fn()
        pathnameSet = vi.fn()
        const real = window.location
        vi.spyOn(window, 'location', 'get').mockImplementation(() => ({
            get search() { return real.search },
            get hash() { return real.hash },
            get pathname() { return real.pathname },
            set pathname(v) { pathnameSet(v) },
            get origin() { return real.origin },
            get href() { return real.href },
            set href(v) { hrefSet(v) },
        }))
    })
    afterEach(() => { cleanup(); setLocation('/') })

    it.each([
        ['/', 'page-login'],
        ['/tutorial', 'page-tutorial'],
        ['/gpa', 'page-gpa'],
        ['/gpa/import', 'page-gpa-import'],
        ['/coursehistory', 'page-coursehistory'],
        ['/simulation/history', 'page-simulation-history'],
        ['/simulator', 'page-simulator'],
        ['/profile', 'page-profile'],
    ])('%s renders its page for a signed-in user', (path, text) => {
        setLocation(path)
        renderRouter(member)
        expect(screen.getByText(text)).toBeTruthy()
        expect(hrefSet).not.toHaveBeenCalled()
        expect(pathnameSet).not.toHaveBeenCalled()
    })

    it('/simulation passes ?sem as semester, and omits the prop without it', () => {
        setLocation('/simulation?sem=1101')
        const { unmount } = renderRouter(member)
        expect(screen.getByText('page-simulation {"semester":"1101"}')).toBeTruthy()
        unmount()
        setLocation('/simulation')
        renderRouter(member)
        expect(screen.getByText('page-simulation {}')).toBeTruthy()
    })

    it('/simulation/export passes ?sem as defaultSemester, and omits the prop without it', () => {
        setLocation('/simulation/export?sem=1092')
        const { unmount } = renderRouter(member)
        expect(screen.getByText('page-export {"defaultSemester":"1092"}')).toBeTruthy()
        unmount()
        setLocation('/simulation/export')
        renderRouter(member)
        expect(screen.getByText('page-export {}')).toBeTruthy()
    })

    it('/simulation does not match /simulation/export', () => {
        setLocation('/simulation/export')
        renderRouter(member)
        expect(screen.queryByText(/page-simulation /)).toBeNull()
        expect(screen.getByText('page-export {}')).toBeTruthy()
    })

    it.each([['/gpa/', 'page-gpa'], ['/GPA', 'page-gpa'], ['/simulation/export/', 'page-export {}']])(
        '%s matches like v5 (trailing slash / case insensitive)', (path, text) => {
            setLocation(path)
            renderRouter(member)
            expect(screen.getByText(text)).toBeTruthy()
            expect(pathnameSet).not.toHaveBeenCalled()
        })

    it('renders an empty div while the user is loading', () => {
        setLocation('/gpa')
        const { container } = renderRouter({ status: FETCH_STATUS.FETCHING, is_anonymous: true })
        expect(screen.queryByText('page-gpa')).toBeNull()
        expect(container.firstChild.innerHTML).toBe('<div></div>')
        expect(hrefSet).not.toHaveBeenCalled()
    })

    it('sends an anonymous visitor to /?info=1 with a full navigation', () => {
        setLocation('/profile')
        renderRouter({ status: FETCH_STATUS.FAIL, is_anonymous: true })
        expect(screen.queryByText('page-profile')).toBeNull()
        expect(hrefSet).toHaveBeenCalledWith('/?info=1')
    })

    it('the landing page is public for anonymous visitors', () => {
        setLocation('/')
        renderRouter({ status: FETCH_STATUS.FAIL, is_anonymous: true })
        expect(screen.getByText('page-login')).toBeTruthy()
        expect(hrefSet).not.toHaveBeenCalled()
    })

    it('unknown paths hard-navigate to / and render nothing', () => {
        setLocation('/nope')
        renderRouter(member)
        expect(pathnameSet).toHaveBeenCalledWith('/')
        expect(screen.queryByText(/page-/)).toBeNull()
    })
})

describe('HardRedirectHome', () => {
    it('does not assign the location while rendering', () => {
        const pathnameSet = vi.fn()
        vi.spyOn(window, 'location', 'get').mockImplementation(() => ({ set pathname(v) { pathnameSet(v) } }))
        expect(renderToString(<HardRedirectHome />)).toBe('')
        expect(pathnameSet).not.toHaveBeenCalled()
    })
})
