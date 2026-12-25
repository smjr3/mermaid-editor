/**
 * Local: how a mouse drag on the diagram is read (SelectionLayer.svelte). A plain left drag
 * that starts on the empty canvas draws the rubber band, one that starts on a shape moves
 * it (dragMove.ts); the picture is moved by a
 * middle-button (wheel) drag, by a left drag with Space held, or by any left drag while
 * the 移動 button of the zoom controls (ZoomControls.svelte) is pressed (Escape or the
 * button again turns it off). Touch keeps panning through svg-pan-zoom's own gesture
 * handlers (panZoom.ts); this module is the mouse's.
 */

export const panMode = $state({
  /** The 移動 button is pressed: a plain drag moves the picture, the band is off. */
  on: false,
  /** Space is held (outside a field or the code editor): a left drag moves the picture. */
  space: false
});

export const togglePanMode = (): void => {
  panMode.on = !panMode.on;
};

export const stopPanMode = (): void => {
  panMode.on = false;
};

export type DragGesture = 'band' | 'move' | 'pan' | 'none';

export interface DragInput {
  /** The mouse button: 0 left, 1 middle (wheel), 2 right. */
  button: number;
  /** Whether the press landed on a selectable object or arrow (a click selects it). */
  onObject: boolean;
  /** Whether that object is a shape a drop can move (dragMove.ts). */
  movable?: boolean;
  /** The 移動 button is pressed. */
  mode: boolean;
  /** Space is held. */
  space: boolean;
}

/**
 * What a drag that starts with `input` does: the middle button, or the left button with
 * Space or 移動, pans; a plain left button on the empty canvas draws the band; a left
 * button on a shape that can be moved drags it (dragMove.ts), on any other object (which
 * the click that follows selects) does nothing; the right button is the menu's.
 */
export const dragGesture = ({ button, mode, movable, onObject, space }: DragInput): DragGesture => {
  if (button === 1) return 'pan';
  if (button !== 0) return 'none';
  if (space || mode) return 'pan';
  if (!onObject) return 'band';
  return movable ? 'move' : 'none';
};

/** The cursor over the diagram: a hand while a pan gesture is on, a closed one while panning. */
export const panCursor = (state: {
  space: boolean;
  mode: boolean;
  dragging: boolean;
}): '' | 'grab' | 'grabbing' => {
  if (state.dragging) return 'grabbing';
  return state.space || state.mode ? 'grab' : '';
};

/** What of a wheel event tells a trackpad's two-finger scroll from a mouse wheel. */
export interface WheelLike {
  ctrlKey?: boolean;
  deltaMode: number;
  deltaY: number;
  /** Chrome's and Safari's legacy value: ±120 a notch for a wheel, −3 × deltaY for a trackpad. */
  wheelDeltaY?: number;
}

/**
 * Whether a wheel event is a trackpad's two-finger scroll, which moves the picture
 * (a mouse wheel, and a pinch — which arrives with `ctrlKey` — zoom it). A wheel reports
 * lines, or pixels with a `wheelDeltaY` in notches of 120; a trackpad reports pixels with
 * `wheelDeltaY` exactly −3 × `deltaY`. Without that value (Firefox) pixels mean a trackpad.
 */
export const isTrackpadScroll = (event: WheelLike): boolean => {
  if (event.ctrlKey || event.deltaMode !== 0) return false;
  if (event.wheelDeltaY === undefined || event.wheelDeltaY === 0) {
    return event.wheelDeltaY === undefined;
  }
  return event.wheelDeltaY === -3 * event.deltaY;
};
