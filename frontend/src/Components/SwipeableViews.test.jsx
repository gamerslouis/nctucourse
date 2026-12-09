import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SwipeableViews from './SwipeableViews';

const WIDTH = 400;

const setup = (props = {}) => {
  const onChangeIndex = vi.fn();
  const utils = render(
    <SwipeableViews onChangeIndex={onChangeIndex} className="root" {...props}>
      <div>one</div>
      <div>two</div>
      <div>three</div>
    </SwipeableViews>,
  );
  const root = utils.container.firstChild;
  Object.defineProperty(root, 'offsetWidth', { value: WIDTH });
  return { ...utils, root, onChangeIndex, track: root.firstChild };
};

// jsdom has no layout: drive touches by hand. `ms` is the time between touchstart and the last move.
const swipe = (root, dx, { dy = 0, ms = 1000 } = {}) => {
  const now = vi.spyOn(Date, 'now');
  now.mockReturnValue(0);
  fireEvent.touchStart(root, { touches: [{ clientX: 200, clientY: 100 }] });
  now.mockReturnValue(ms);
  fireEvent.touchMove(root, { touches: [{ clientX: 200 + dx, clientY: 100 + dy }] });
  fireEvent.touchEnd(root);
  now.mockRestore();
};

describe('SwipeableViews', () => {
  afterEach(cleanup);

  it('translates the track to the controlled index and marks inactive slides aria-hidden', () => {
    const { track } = setup({ index: 1 });
    expect(track.style.transform).toBe('translateX(-100%)');
    expect(Array.from(track.children).map(s => s.getAttribute('aria-hidden'))).toEqual(['true', 'false', 'true']);
  });

  it('follows the controlled index prop', () => {
    const { rerender, track } = setup({ index: 0 });
    rerender(<SwipeableViews index={2}><div>1</div><div>2</div><div>3</div></SwipeableViews>);
    expect(track.style.transform).toBe('translateX(-200%)');
  });

  it('jumps without a transition on a plain index change, animates after a swipe', () => {
    const { rerender, root, track } = setup({ index: 0 });
    rerender(<SwipeableViews index={1}><div>1</div><div>2</div><div>3</div></SwipeableViews>);
    expect(track.style.transition).toBe('none');
    swipe(root, -40); // not committed: snaps back with a transition
    expect(track.style.transition).toContain('0.35s');
  });

  it('commits a swipe past the distance threshold to the neighbouring slide', () => {
    const { root, onChangeIndex } = setup({ index: 1 });
    swipe(root, -150);
    expect(onChangeIndex).toHaveBeenCalledWith(2, 1);
    swipe(root, 150);
    expect(onChangeIndex).toHaveBeenLastCalledWith(0, 1);
  });

  it('commits a short but fast flick', () => {
    const { root, onChangeIndex } = setup({ index: 0 });
    swipe(root, -40, { ms: 50 });
    expect(onChangeIndex).toHaveBeenCalledWith(1, 0);
  });

  it('ignores tap jitter even when it is fast', () => {
    const { root, onChangeIndex } = setup({ index: 0 });
    swipe(root, -6, { ms: 10 });
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it('ignores a swipe that starts inside a horizontally scrolling child', () => {
    const { container, root, onChangeIndex } = setup({ index: 0 });
    const inner = container.querySelector('[data-slide] > div');
    Object.defineProperty(inner, 'scrollWidth', { value: 900 });
    Object.defineProperty(inner, 'clientWidth', { value: 300 });
    inner.style.overflowX = 'auto';
    fireEvent.touchStart(inner, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(root, { touches: [{ clientX: 0, clientY: 100 }] });
    fireEvent.touchEnd(root);
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it('snaps back with a transition on touchcancel after a horizontal drag', () => {
    const { root, track } = setup({ index: 0 });
    fireEvent.touchStart(root, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(root, { touches: [{ clientX: 150, clientY: 100 }] });
    expect(track.style.transition).toBe('none');
    fireEvent.touchCancel(root);
    expect(track.style.transition).toContain('0.35s');
    expect(track.style.transform).toBe('translateX(0%)');
  });

  it('abandons the drag when a second finger lands', () => {
    const { root, track, onChangeIndex } = setup({ index: 0 });
    fireEvent.touchStart(root, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchMove(root, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchStart(root, { touches: [{ clientX: 200, clientY: 100 }, { clientX: 300, clientY: 100 }] });
    expect(track.style.transform).toBe('translateX(0%)');
    fireEvent.touchEnd(root);
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it('still swipes when the slide wrapper itself overflows horizontally', () => {
    const { container, root, onChangeIndex } = setup({ index: 0 });
    const wrapper = container.querySelector('[data-slide]');
    Object.defineProperty(wrapper, 'scrollWidth', { value: 900 });
    Object.defineProperty(wrapper, 'clientWidth', { value: 300 });
    wrapper.style.overflowX = 'auto';
    fireEvent.touchStart(wrapper.firstChild, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(root, { touches: [{ clientX: 50, clientY: 100 }] });
    fireEvent.touchEnd(root);
    expect(onChangeIndex).toHaveBeenCalledWith(1, 0);
  });

  it('ignores a short slow drag, and snaps back', () => {
    const { root, onChangeIndex, track } = setup({ index: 0 });
    swipe(root, -40);
    expect(onChangeIndex).not.toHaveBeenCalled();
    expect(track.style.transform).toBe('translateX(0%)');
  });

  it('ignores vertical gestures', () => {
    const { root, onChangeIndex } = setup({ index: 0 });
    swipe(root, -150, { dy: 300 });
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it.each([[0, 300], [2, -300]])('does not go past the edge slide (index %i, dx %i)', (index, dx) => {
    const { root, onChangeIndex } = setup({ index });
    swipe(root, dx);
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it('does not call onChangeIndex when none is given (uncontrolled-safe)', () => {
    const { root } = setup({ index: 0, onChangeIndex: undefined });
    expect(() => swipe(root, -300)).not.toThrow();
  });
});
