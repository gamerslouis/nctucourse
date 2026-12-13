import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CourseTable from './CourseTable'

const row = (id, score) => ({
    sem: '1101', id, cos_cname: `課${id}`, cos_credit: 3, type: '必修', score, levelScore: 'A', teacher: 'T',
})

describe('gpa import CourseTable', () => {
    afterEach(() => { cleanup(); vi.restoreAllMocks() })

    it('renders one row per course without React key warnings', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => { })
        render(<CourseTable courses={[row('0001', '90'), row('0002', '無資料')]} oldCourses={{}} merge={false} />)
        expect(screen.getByText('課0001')).toBeTruthy()
        expect(screen.getByText('課0002')).toBeTruthy()
        expect(error.mock.calls.flat().join('\n')).not.toMatch(/unique "key" prop/)
    })
})
