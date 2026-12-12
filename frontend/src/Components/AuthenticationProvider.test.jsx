import React from 'react'
import axios from 'axios'
import { cleanup, render, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { legacy_createStore as createStore, applyMiddleware } from 'redux'
import { thunk } from 'redux-thunk'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Reducers from '../Redux/Reducers/index'
import { FETCH_STATUS } from '../Redux/Actions/index'
import AuthenticationProvider from './AuthenticationProvider'

vi.mock('axios')

const mountWith = async (wrap) => {
    const store = createStore(Reducers, applyMiddleware(thunk))
    render(wrap(<Provider store={store}><AuthenticationProvider><span>child</span></AuthenticationProvider></Provider>))
    await waitFor(() => expect(store.getState().user.status).toBe(FETCH_STATUS.SUCCESS))
    return store
}

describe('AuthenticationProvider', () => {
    afterEach(() => { cleanup(); vi.resetAllMocks() })

    it('fetches the user once on mount', async () => {
        axios.get.mockResolvedValue({ data: { is_anonymous: false, username: 'u' } })
        const store = await mountWith(el => el)
        expect(axios.get.mock.calls.filter(c => c[0] === '/api/accounts/me/')).toHaveLength(1)
        expect(store.getState().user.username).toBe('u')
    })

    it('fetches the user once even under StrictMode (double effect)', async () => {
        axios.get.mockResolvedValue({ data: { is_anonymous: false, username: 'u' } })
        await mountWith(el => <React.StrictMode>{el}</React.StrictMode>)
        expect(axios.get.mock.calls.filter(c => c[0] === '/api/accounts/me/')).toHaveLength(1)
    })
})
