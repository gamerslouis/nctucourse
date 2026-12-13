import React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const enqueueSnackbar = vi.fn()
vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar }) }))
vi.mock('axios-hooks', () => ({ default: vi.fn() }))
vi.mock('./import/CourseTable', () => ({ default: () => <div>table</div> }))

import useAxios from 'axios-hooks'
import History from './history'

describe('gpa history', () => {
    afterEach(() => { cleanup(); vi.clearAllMocks() })

    it('shows the load-failure snackbar once, however often it re-renders (StrictMode, parent updates)', () => {
        useAxios.mockReturnValue([{ data: undefined, loading: false, error: new Error('x') }])
        const ui = <React.StrictMode><History /></React.StrictMode>
        const { rerender } = render(ui)
        rerender(ui)
        rerender(ui)
        expect(enqueueSnackbar).toHaveBeenCalledTimes(1)
        expect(enqueueSnackbar).toHaveBeenCalledWith('載入失敗')
    })

    it('shows no snackbar when the data loads', () => {
        useAxios.mockReturnValue([{ data: { data: '[]' }, loading: false, error: undefined }])
        render(<History />)
        expect(enqueueSnackbar).not.toHaveBeenCalled()
    })
})
