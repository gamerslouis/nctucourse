import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: vi.fn() }) }))
vi.mock('axios-hooks', () => ({ default: vi.fn() }))

import useAxios from 'axios-hooks'
import History from './history'

describe('simulation history', () => {
    afterEach(() => { cleanup(); vi.restoreAllMocks() })

    it('lists one link per semester without React key warnings', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => { })
        useAxios.mockReturnValue([{ data: ['1101', '1102'], loading: false, error: undefined }])
        render(<History />)
        expect(screen.getByText('110學年度上學期').getAttribute('href')).toBe('/simulation?sem=1101')
        expect(screen.getByText('110學年度下學期').getAttribute('href')).toBe('/simulation?sem=1102')
        expect(error.mock.calls.flat().join('\n')).not.toMatch(/unique "key" prop/)
    })
})
