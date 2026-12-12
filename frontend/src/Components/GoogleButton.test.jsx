import React from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GoogleButton from './GoogleButton'

describe('GoogleButton', () => {
    afterEach(cleanup)

    it('renders without React DOM-property warnings', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => { })
        const { container } = render(<GoogleButton>Google</GoogleButton>)
        expect(container.querySelector('svg')).not.toBeNull()
        expect(error.mock.calls.map(c => String(c[0]) + ' ' + c.slice(1).join(' '))).toEqual([])
        error.mockRestore()
    })
})
