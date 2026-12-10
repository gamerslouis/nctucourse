import React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FullLoading from './FullLoading'

const isHidden = container => / hidden|-hidden/i.test(container.firstChild.className)

describe('FullLoading', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it.each([['plain', false], ['StrictMode', true]])('shows the loader only after 700ms of show (%s)', (_, strict) => {
        const wrap = ui => (strict ? <React.StrictMode>{ui}</React.StrictMode> : ui)
        const { container } = render(wrap(<FullLoading show />))
        expect(isHidden(container)).toBe(true)
        act(() => { vi.advanceTimersByTime(699) })
        expect(isHidden(container)).toBe(true)
        act(() => { vi.advanceTimersByTime(1) })
        expect(isHidden(container)).toBe(false)
    })

    it('reacts to show changes: starts the timer on true, hides and cancels on false', () => {
        const { container, rerender } = render(<FullLoading show={false} />)
        act(() => { vi.advanceTimersByTime(2000) })
        expect(isHidden(container)).toBe(true)
        rerender(<FullLoading show />)
        act(() => { vi.advanceTimersByTime(700) })
        expect(isHidden(container)).toBe(false)
        rerender(<FullLoading show={false} />)
        expect(isHidden(container)).toBe(true)
        rerender(<FullLoading show />)
        act(() => { vi.advanceTimersByTime(300) })
        rerender(<FullLoading show={false} />)
        act(() => { vi.advanceTimersByTime(1000) })
        expect(isHidden(container)).toBe(true)
    })
})
