import React, { Children, useEffect, useRef, useState } from 'react'

// Minimal in-repo replacement for react-swipeable-views (unmaintained, React 18 incompatible).
// Same DOM shape: root > flex container (translated) > one wrapper per slide.
// Touch only (like the original): a horizontal swipe past SWIPE_RATIO of the width, or a quick flick,
// moves to the neighbouring slide through onChangeIndex. `index` stays fully controlled.
// Like the original for unkeyed children, a plain change of the `index` prop (e.g. clicking a tab) jumps without
// animating; only the release of a touch gesture animates.
const LOCK_PX = 5          // movement needed before deciding horizontal vs vertical
const SWIPE_RATIO = 0.3    // fraction of the width that commits a swipe
const FLICK_SPEED = 0.3    // px/ms that commits a swipe regardless of distance...
const FLICK_MIN_PX = 20    // ...as long as the finger travelled at least this far (ignores tap jitter)
const RESISTANCE = 3       // overscroll damping at the first/last slide

// True when the touch began inside a nested element that scrolls horizontally on its own.
const startsInHorizontalScroller = (node, root) => {
    for (; node && node !== root; node = node.parentElement) {
        if (node.dataset.slide !== undefined) continue // the slide wrappers themselves are not nested scrollers
        if (node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true
    }
    return false
}

const SwipeableViews = ({ index = 0, onChangeIndex, className, children }) => {
    const rootRef = useRef(null)
    const gesture = useRef(null)
    const [dragX, setDragX] = useState(null) // px offset while a horizontal drag is in progress
    // Slide index the last touch gesture settled on; the track only animates while `index` equals it, so a plain
    // change of the `index` prop (tab click) never animates.
    const [animateTo, setAnimateTo] = useState(null)
    const animated = animateTo === index
    useEffect(() => {
        if (animateTo !== null && animateTo !== index) setAnimateTo(null)
    }, [animateTo, index])
    const slides = Children.toArray(children)
    const last = slides.length - 1

    const cancel = () => {
        if (gesture.current?.locked) setAnimateTo(index)
        reset()
    }

    const reset = () => {
        gesture.current = null
        setDragX(null)
    }

    const handleTouchStart = e => {
        if (e.touches.length > 1) return cancel() // a second finger abandons the gesture
        if (startsInHorizontalScroller(e.target, rootRef.current)) {
            gesture.current = null
            return
        }
        const t = e.touches[0]
        gesture.current = { x: t.clientX, y: t.clientY, time: Date.now(), locked: null, dx: 0, lastTime: 0 }
    }

    const handleTouchMove = e => {
        const g = gesture.current
        if (!g) return
        const t = e.touches[0]
        const dx = t.clientX - g.x
        const dy = t.clientY - g.y
        if (g.locked === null) {
            if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return
            g.locked = Math.abs(dx) > Math.abs(dy)
        }
        if (!g.locked) return
        const overscroll = (dx > 0 && index === 0) || (dx < 0 && index === last)
        setDragX(overscroll ? dx / RESISTANCE : dx)
        g.dx = dx
        g.lastTime = Date.now()
    }

    const handleTouchEnd = () => {
        const g = gesture.current
        if (g && g.locked) {
            const width = rootRef.current.offsetWidth
            const speed = Math.abs(g.dx) / Math.max(g.lastTime - g.time, 1)
            if (Math.abs(g.dx) > width * SWIPE_RATIO || (speed > FLICK_SPEED && Math.abs(g.dx) > FLICK_MIN_PX)) {
                const next = index + (g.dx < 0 ? 1 : -1)
                if (next >= 0 && next <= last) {
                    if (onChangeIndex) {
                        setAnimateTo(next)
                        onChangeIndex(next, index)
                        reset()
                        return
                    }
                }
            }
            setAnimateTo(index) // snap back with a transition
        }
        reset()
    }

    const dragging = dragX !== null
    return (
        <div
            ref={rootRef}
            className={className}
            style={{ overflowX: 'hidden', touchAction: 'pan-y pinch-zoom' }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={cancel}
        >
            <div
                style={{
                    display: 'flex',
                    transform: `translateX(${-index * 100 || 0}%)` + (dragging ? ` translateX(${dragX}px)` : ''),
                    transition: dragging || !animated ? 'none' : 'transform 0.35s cubic-bezier(0.15, 0.3, 0.25, 1)',
                    willChange: 'transform',
                }}
            >
                {slides.map((child, i) => (
                    <div
                        key={child.key}
                        data-slide=""
                        aria-hidden={i !== index}
                        style={{ width: '100%', flexShrink: 0, overflow: 'auto' }}
                    >
                        {child}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default SwipeableViews
