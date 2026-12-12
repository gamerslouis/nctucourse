import React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, describe, expect, it, vi } from 'vitest'

const enqueueSnackbar = vi.fn()
vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar, closeSnackbar: vi.fn() }) }))
vi.mock('axios-hooks', () => ({ default: () => [{ data: ['1151'], loading: false, error: undefined }] }))
vi.mock('axios', () => ({ default: { post: vi.fn(() => Promise.resolve({ data: {} })) } }))
vi.mock('../../../Redux/Actions', () => ({ fetchDatabase: () => ({ type: 'noop' }) }))
vi.mock('./setting', () => ({
    default: ({ handleExport }) => <button onClick={() => handleExport({ allowShareUserTheme: false, selectTheme: 0 })}>export</button>,
}))
vi.mock('./table', () => ({ default: () => <div id="table" /> }))
vi.mock('../../../Util/dataUtil/imageExport', () => ({
    DownloadAsImage: (el, done, fail) => fail(),
}))

import PrettierTable from './index'

const state = { courseSim: { timetable: { courseIds: new Set(['a']) }, database: { courses: { a: { cos_id: 'a', cos_time: '' } } } } }
const store = {
    getState: () => state,
    subscribe: () => () => { },
    dispatch: (a) => a,
}

describe('PrettierTable export', () => {
    afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks() })

    it('reports an image export failure as an error-variant snackbar', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
        render(<Provider store={store}><PrettierTable defaultSemester="1151" /></Provider>)
        fireEvent.click(screen.getByText('export'))
        await act(async () => { await vi.advanceTimersByTimeAsync(600) })
        const failure = enqueueSnackbar.mock.calls.find((c) => String(c[0]).includes('IOS匯出失敗'))
        expect(failure).toBeDefined()
        expect(failure[1]).toEqual({ variant: 'error' })
    })
})
