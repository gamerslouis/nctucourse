import React from 'react'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ReactMarkdown from 'react-markdown'

// Bulletin content is admin-authored markdown rendered with <ReactMarkdown>{content}</ReactMarkdown>.
// These pin the rendering behaviour carried over from react-markdown 5.
const html = md => render(<ReactMarkdown>{md}</ReactMarkdown>).container

describe('bulletin markdown rendering', () => {
    it('renders emphasis, lists, links and headings', () => {
        const c = html('# T\n\nHello **bold** *em*\n\n- a\n- b\n\n1. x\n2. y\n\nsee [link](http://x.y "t")')
        expect(c.querySelector('h1').textContent).toBe('T')
        expect(c.querySelector('strong').textContent).toBe('bold')
        expect(c.querySelector('em').textContent).toBe('em')
        expect([...c.querySelectorAll('ul > li')].map(e => e.textContent)).toEqual(['a', 'b'])
        expect([...c.querySelectorAll('ol > li')].map(e => e.textContent)).toEqual(['x', 'y'])
        const a = c.querySelector('a')
        expect(a.getAttribute('href')).toBe('http://x.y')
        expect(a.getAttribute('title')).toBe('t')
    })

    it('renders a hard line break for two trailing spaces and keeps soft breaks in one paragraph', () => {
        const c = html('line1\nline2  \nline3')
        expect(c.querySelectorAll('p')).toHaveLength(1)
        expect(c.querySelectorAll('br')).toHaveLength(1)
    })

    it('does not apply GFM extensions (as in react-markdown 5)', () => {
        const c = html('| a | b |\n|---|---|\n| 1 | 2 |\n\n~~del~~ https://example.com')
        expect(c.querySelector('table')).toBeNull()
        expect(c.querySelector('del')).toBeNull()
        expect(c.querySelector('a')).toBeNull()
    })

    it('never injects raw HTML: it is shown as literal text', () => {
        const c = html('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\ninline <b>html</b> here')
        expect(c.querySelector('script')).toBeNull()
        expect(c.querySelector('img')).toBeNull()
        expect(c.querySelector('b')).toBeNull()
        expect(c.innerHTML).not.toMatch(/<[^>]*onerror/)
        expect(c.textContent).toContain('<script>alert(1)</script>')
        expect(c.textContent).toContain('<b>html</b>')
    })

    it('neutralises javascript: URLs', () => {
        const c = html('[xss](javascript:alert(1))')
        const a = c.querySelector('a')
        expect(a).not.toBeNull()
        expect(a.getAttribute('href') ?? '').not.toMatch(/javascript/i)
    })
})
