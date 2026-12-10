/**
 * Local: what dropping a dragged shape does (SelectionLayer.svelte). mermaid lays
 * every diagram out by itself and keeps no positions, so a drop never stores a
 * place: it changes only what the code can say without changing its meaning or
 * adding anything invisible.
 *
 * - Dropped in another lane, subgraph or architecture group (or outside every
 *   one): the shape moves there, through the same 移動先 command as the panel
 *   (`moveNodeToLane` / `moveService`).
 * - Dropped beside the shapes drawn in its own row (its siblings, reorder.ts):
 *   it takes that place in the row, through the same line swaps as 左へ / 右へ,
 *   repeated (`reorderBy`), written as one change.
 *
 * Anything else changes nothing.
 */
import type { Box } from './diagramPick';
import type { EditKind } from './diagramModify';
import { moveNode } from './reorder';

const center = (box: Box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/**
 * How many places `id` moves among `siblings` (their order in reorder.ts: negative is
 * 左へ) when dropped at `point`, from where the siblings are drawn (`boxes`, the same
 * coordinates as `point`). Undefined when the drop is not beside the row (above or
 * below it, by more than a shape's size), a sibling is not drawn, or there is no
 * other sibling; 0 when it lands where it already is.
 */
export const reorderSteps = (
  siblings: string[],
  boxes: Map<string, Box>,
  id: string,
  point: { x: number; y: number }
): number | undefined => {
  if (siblings.length < 2 || !siblings.includes(id)) return undefined;
  const drawn = siblings.map((sibling) => ({ box: boxes.get(sibling), id: sibling }));
  if (drawn.some(({ box }) => !box)) return undefined;
  const placed = drawn as { box: Box; id: string }[];
  const centers = placed.map(({ box }) => center(box));
  const spread = (axis: 'x' | 'y') =>
    Math.max(...centers.map((c) => c[axis])) - Math.min(...centers.map((c) => c[axis]));
  // The row runs along the axis the siblings spread over (x for top-down, y for left-right).
  const axis = spread('x') >= spread('y') ? 'x' : 'y';
  const across = axis === 'x' ? 'y' : 'x';
  // The drop must be on the row: within one shape's size of it, across the row.
  const low = Math.min(...placed.map(({ box }) => (across === 'y' ? box.top : box.left)));
  const high = Math.max(
    ...placed.map(({ box }) => (across === 'y' ? box.top + box.height : box.left + box.width))
  );
  const size = Math.max(...placed.map(({ box }) => (across === 'y' ? box.height : box.width)));
  if (point[across] < low - size || point[across] > high + size) return undefined;
  // The order the row is drawn in; reorder.ts's order may run the other way (BT, RL).
  const byPlace = [...placed].sort((a, b) => center(a.box)[axis] - center(b.box)[axis]);
  const first = center(placed[0].box)[axis];
  const last = center(placed.at(-1)?.box ?? placed[0].box)[axis];
  const forward = first <= last;
  const now = byPlace.findIndex((item) => item.id === id);
  const target = byPlace.filter(
    (item) => item.id !== id && center(item.box)[axis] < point[axis]
  ).length;
  const delta = target - now;
  return forward ? delta : -delta;
};

/**
 * The code with `id` moved `steps` places among its siblings (negative: left), one
 * line swap at a time, stopping at the first swap that cannot be made; with how many
 * places it moved. Undefined when not even the first could be made.
 */
export const reorderBy = async (
  code: string,
  kind: EditKind,
  id: string,
  steps: number
): Promise<{ code: string; moved: number } | undefined> => {
  const direction = steps < 0 ? 'left' : 'right';
  let current = code;
  let moved = 0;
  while (moved < Math.abs(steps)) {
    const next = await moveNode(current, kind, id, direction);
    if (next === undefined) break;
    current = next;
    moved++;
  }
  return moved > 0 ? { code: current, moved } : undefined;
};
