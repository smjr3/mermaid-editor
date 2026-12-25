import { describe, expect, it } from 'vitest';
import {
  dragGesture,
  isTrackpadScroll,
  panCursor,
  panMode,
  stopPanMode,
  togglePanMode
} from './panMode.svelte';

describe('dragGesture', () => {
  const plain = { mode: false, onObject: false, space: false };

  it('a plain left drag on the empty canvas draws the band', () => {
    expect(dragGesture({ ...plain, button: 0 })).toBe('band');
  });

  it('a left drag that starts on an object does nothing (the click selects)', () => {
    expect(dragGesture({ ...plain, button: 0, onObject: true })).toBe('none');
  });

  it('a left drag that starts on a shape that can move drags it', () => {
    expect(dragGesture({ ...plain, button: 0, movable: true, onObject: true })).toBe('move');
    expect(dragGesture({ ...plain, button: 0, movable: true, onObject: true, space: true })).toBe(
      'pan'
    );
    expect(dragGesture({ ...plain, button: 1, movable: true, onObject: true })).toBe('pan');
  });

  it('Space, the 移動 button or the middle button pan, on an object too', () => {
    expect(dragGesture({ ...plain, button: 0, space: true })).toBe('pan');
    expect(dragGesture({ ...plain, button: 0, mode: true })).toBe('pan');
    expect(dragGesture({ ...plain, button: 0, mode: true, onObject: true })).toBe('pan');
    expect(dragGesture({ ...plain, button: 1 })).toBe('pan');
    expect(dragGesture({ ...plain, button: 1, onObject: true })).toBe('pan');
  });

  it('the right button is the menu’s', () => {
    expect(dragGesture({ ...plain, button: 2 })).toBe('none');
  });
});

describe('panCursor', () => {
  it('shows a hand while a pan is possible, a closed one while dragging', () => {
    expect(panCursor({ dragging: false, mode: false, space: false })).toBe('');
    expect(panCursor({ dragging: false, mode: false, space: true })).toBe('grab');
    expect(panCursor({ dragging: false, mode: true, space: false })).toBe('grab');
    expect(panCursor({ dragging: true, mode: false, space: false })).toBe('grabbing');
  });
});

describe('panMode', () => {
  it('toggles and stops', () => {
    expect(panMode.on).toBe(false);
    togglePanMode();
    expect(panMode.on).toBe(true);
    togglePanMode();
    expect(panMode.on).toBe(false);
    togglePanMode();
    stopPanMode();
    expect(panMode.on).toBe(false);
  });
});

describe('isTrackpadScroll', () => {
  it('tells a two-finger scroll from a wheel and a pinch', () => {
    // A trackpad: pixels, and the legacy value exactly −3 × deltaY.
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: 4, wheelDeltaY: -12 })).toBe(true);
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: -37, wheelDeltaY: 111 })).toBe(true);
    // A mouse wheel: notches of 120, or lines.
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: 100, wheelDeltaY: -120 })).toBe(false);
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: 133.33, wheelDeltaY: -160 })).toBe(false);
    expect(isTrackpadScroll({ deltaMode: 1, deltaY: 3 })).toBe(false);
    // A pinch arrives with Ctrl: it zooms.
    expect(isTrackpadScroll({ ctrlKey: true, deltaMode: 0, deltaY: 4, wheelDeltaY: -12 })).toBe(
      false
    );
    // Sideways only: nothing vertical to tell by, so it is left to zoom's handler.
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: 0, wheelDeltaY: 0 })).toBe(false);
    // No legacy value (Firefox): pixels are a trackpad.
    expect(isTrackpadScroll({ deltaMode: 0, deltaY: 4 })).toBe(true);
  });
});
