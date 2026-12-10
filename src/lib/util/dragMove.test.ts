import { describe, expect, it } from 'vitest';
import type { Box } from './diagramPick';
import { reorderBy, reorderSteps } from './dragMove';
import { siblings } from './reorder';

const row = (ids: string[], axis: 'x' | 'y' = 'x') =>
  new Map<string, Box>(
    ids.map((id, i) => [
      id,
      axis === 'x'
        ? { height: 40, left: i * 100, top: 0, width: 80 }
        : { height: 40, left: 0, top: i * 100, width: 80 }
    ])
  );

describe('reorderSteps', () => {
  const ids = ['D', 'E', 'F'];

  it('counts the places a drop moves a shape along a top-down row', () => {
    const boxes = row(ids);
    // F (drawn at 200..280) dropped before D's centre: two places left.
    expect(reorderSteps(ids, boxes, 'F', { x: 10, y: 20 })).toBe(-2);
    // D dropped between E and F: one place right.
    expect(reorderSteps(ids, boxes, 'D', { x: 200, y: 20 })).toBe(1);
    // D dropped after F: two places right.
    expect(reorderSteps(ids, boxes, 'D', { x: 300, y: 20 })).toBe(2);
  });

  it('is 0 where the shape already is', () => {
    expect(reorderSteps(ids, row(ids), 'E', { x: 130, y: 20 })).toBe(0);
  });

  it('reads a left-to-right diagram’s row from top to bottom', () => {
    expect(reorderSteps(ids, row(ids, 'y'), 'D', { x: 40, y: 250 })).toBe(2);
  });

  it('follows the drawing when the row is drawn the other way round (BT, RL)', () => {
    const boxes = row(['F', 'E', 'D']);
    // D is drawn first here, but is first in the code's order: moving it to the far
    // right of the drawing is moving it right in the code.
    expect(reorderSteps(ids, boxes, 'F', { x: 300, y: 20 })).toBe(-2);
  });

  it('refuses a drop far above or below the row, a lone shape or one not drawn', () => {
    expect(reorderSteps(ids, row(ids), 'D', { x: 200, y: 200 })).toBeUndefined();
    expect(reorderSteps(['D'], row(['D']), 'D', { x: 0, y: 0 })).toBeUndefined();
    expect(reorderSteps(ids, row(['D', 'E']), 'D', { x: 200, y: 20 })).toBeUndefined();
  });
});

describe('reorderBy', () => {
  const fanOut = `flowchart TD
  C{Decide}
  C -->|One| D[Dee]
  C -->|Two| E[Eee]
  C -->|Three| F[Eff]`;

  it('moves a shape several places in one change', async () => {
    const result = await reorderBy(fanOut, 'flowchart', 'F', -2);
    expect(result?.moved).toBe(2);
    expect(await siblings(result?.code ?? '', 'flowchart', 'F')).toEqual(['F', 'D', 'E']);
  });

  it('stops at the end of the row', async () => {
    const result = await reorderBy(fanOut, 'flowchart', 'E', 5);
    expect(result?.moved).toBe(1);
    expect(await siblings(result?.code ?? '', 'flowchart', 'E')).toEqual(['D', 'F', 'E']);
  });

  it('is undefined when nothing can move', async () => {
    expect(await reorderBy(fanOut, 'flowchart', 'D', -1)).toBeUndefined();
  });
});
