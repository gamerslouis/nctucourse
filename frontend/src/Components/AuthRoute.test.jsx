import React from 'react'
import { renderToString } from 'react-dom/server'
import { cleanup, render } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FETCH_STATUS } from '../Redux/Actions/index'
import AuthRoute from './AuthRoute'

const storeFor = user => ({ getState: () => ({ user }), subscribe: () => () => { }, dispatch: () => { } })
const anonymous = { status: FETCH_STATUS.FAIL, is_anonymous: true }

describe('AuthRoute', () => {
    let hrefSet
    beforeEach(() => {
        hrefSet = vi.fn()
        vi.spyOn(window, 'location', 'get').mockImplementation(() => ({ set href(v) { hrefSet(v) } }))
    })
    afterEach(cleanup)

    it('does not navigate while rendering (only in an effect, which a server render never runs)', () => {
        const html = renderToString(<Provider store={storeFor(anonymous)}><AuthRoute><p>secret</p></AuthRoute></Provider>)
        expect(html).toBe('<div></div>')
        expect(hrefSet).not.toHaveBeenCalled()
    })

    it('hard-navigates an anonymous visitor to the landing page after mounting', () => {
        const { container } = render(<Provider store={storeFor(anonymous)}><AuthRoute><p>secret</p></AuthRoute></Provider>)
        expect(container.innerHTML).toBe('<div></div>')
        expect(hrefSet).toHaveBeenCalledWith('/?info=1')
    })

    it('renders the page for a signed-in user without navigating', () => {
        const { container } = render(<Provider store={storeFor({ status: FETCH_STATUS.SUCCESS, is_anonymous: false })}><AuthRoute><p>secret</p></AuthRoute></Provider>)
        expect(container.innerHTML).toBe('<p>secret</p>')
        expect(hrefSet).not.toHaveBeenCalled()
    })
})
