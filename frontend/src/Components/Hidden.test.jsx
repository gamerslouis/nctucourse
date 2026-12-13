import React from 'react'
import { cleanup, render } from '@testing-library/react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import MuiHidden from '@mui/material/Hidden'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Hidden from './Hidden'

// The app's (bootstrap) breakpoints.
const theme = createTheme({ breakpoints: { values: { xs: 0, sm: 576, md: 768, lg: 992, xl: 1200 } } })

// Minimal matchMedia: evaluates (min-width: Npx) / (max-width: Npx) against the given viewport width.
const setViewport = (width) => {
    window.matchMedia = vi.fn((query) => {
        const min = /min-width:\s*([\d.]+)px/.exec(query)
        const max = /max-width:\s*([\d.]+)px/.exec(query)
        const matches = (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]))
        return { matches, media: query, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } }
    })
}

const visible = (Comp, props) => {
    const { container } = render(<ThemeProvider theme={theme}><Comp {...props}><i>x</i></Comp></ThemeProvider>)
    const shown = container.querySelector('i') !== null
    cleanup()
    return shown
}

describe('Hidden', () => {
    afterEach(cleanup)

    const widths = [320, 390, 575, 576, 767, 768, 800, 991, 992, 1000, 1100, 1199, 1200, 1280, 1920]
    it.each([['mdUp'], ['mdDown'], ['lgUp'], ['lgDown']])('%s hides at the same widths as MUI Hidden', (prop) => {
        for (const w of widths) {
            setViewport(w)
            expect(visible(Hidden, { [prop]: true }), `${prop} at ${w}px`).toBe(visible(MuiHidden, { [prop]: true }))
        }
    })

    it('shows its children without a hiding prop', () => {
        setViewport(1000)
        expect(visible(Hidden, {})).toBe(true)
    })
})
