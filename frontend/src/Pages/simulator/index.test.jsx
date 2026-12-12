import React from 'react'
import axios from 'axios'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('axios')
vi.mock('@hello-pangea/dnd', () => ({ DragDropContext: ({ children }) => <>{children}</> }))
vi.mock('./Components/Dialogs/DialogCategoryAdd', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogCategoryDelete', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogCategoryRename', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogCloneAdjust', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogContextReset', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogDisclaimer', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogExportImage', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogGroupAdd', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogGroupEdit', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogLayoutArrange', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogMoveTo', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogTargetEdit', () => ({ default: () => null }))
vi.mock('./Components/Dialogs/DialogTemplatePort', () => ({ default: () => null }))
vi.mock('./Components/DrawerOptions', () => ({ default: () => null }))
vi.mock('./DesktopView', () => ({ default: () => <div>desktop-view</div> }))
vi.mock('./MobileView', () => ({ default: () => <div>mobile-view</div> }))

import Simulator from './index'

const UPDATED = '2026-01-01'

beforeEach(() => {
    axios.post.mockImplementation((url) => {
        if (url === '/api/accounts/sim_data') {
            return Promise.resolve({ data: { success: true, data: JSON.stringify({ version: 2 }), last_updated_time: UPDATED } })
        }
        return Promise.resolve({ data: {} })
    })
    axios.get.mockResolvedValue({ data: { data: '[]', last_updated_time: UPDATED } })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.resetAllMocks() })

const historyFetches = () => axios.get.mock.calls.filter((c) => c[0] === '/api/accounts/courses_history')
const unloadListeners = (spy) => spy.mock.calls.filter((c) => c[0] === 'beforeunload')

describe('Simulator mount/unmount', () => {
    it('removes its beforeunload listener on unmount', () => {
        const add = vi.spyOn(window, 'addEventListener')
        const remove = vi.spyOn(window, 'removeEventListener')
        const { unmount } = render(<Simulator />)
        expect(unloadListeners(add)).toHaveLength(1)
        unmount()
        expect(unloadListeners(remove)).toHaveLength(1)
        expect(unloadListeners(remove)[0][1]).toBe(unloadListeners(add)[0][1])
    })

    it('asks before leaving only while there are unsaved changes', () => {
        const add = vi.spyOn(window, 'addEventListener')
        const ref = React.createRef()
        render(<Simulator ref={ref} />)
        const handler = unloadListeners(add)[0][1]
        const clean = { returnValue: undefined }
        expect(handler(clean)).toBeUndefined()
        act(() => { ref.current.setState({ contextDirty: true }) })
        const dirty = { returnValue: undefined }
        expect(handler(dirty)).toBe('變更尚未保存！')
        expect(dirty.returnValue).toBe('變更尚未保存！')
    })

    it('loads the data once in production-like mounting', async () => {
        render(<Simulator />)
        await waitFor(() => expect(historyFetches()).toHaveLength(1))
    })

    it('runs the load chain only once under StrictMode (double mount effect), with one listener left', async () => {
        const add = vi.spyOn(window, 'addEventListener')
        const remove = vi.spyOn(window, 'removeEventListener')
        render(<React.StrictMode><Simulator /></React.StrictMode>)
        await waitFor(() => expect(historyFetches().length).toBeGreaterThan(0))
        await new Promise((r) => setTimeout(r, 30))
        expect(historyFetches()).toHaveLength(1)
        expect(unloadListeners(add).length - unloadListeners(remove).length).toBe(1)
    })
})
