/**
 * Local: moving a whole box — a flowchart's subgraph or an architecture diagram's
 * group — into another box, or out of every one. The node-by-node 移動先
 * (`moveNodeToLane`, `moveService`) leaves the box itself where it is, so a nested box
 * could only be moved by cutting and pasting its lines.
 *
 * - Flowchart: the lines from `subgraph <id>` to its `end` move as one block, to just
 *   before the `end` of the new parent, or to just after the outermost box it was in
 *   when it goes out of every one. Its indentation follows the new place; `linkStyle`
 *   numbers follow the arrows (their order in the code changes).
 * - Architecture: the `group` line's `in <parent>` is rewritten.
 *
 * Refused (undefined): a box that is not written with an id, a move into itself or a
 * box inside it, a move to where it already is, and a swimlane's lane (lanes are never
 * nested).
 */
import { indentOf } from './codeText';
import { splitLines } from './diagramEdit';
import {
  flowEdges,
  flowLines,
  renumberAfterMove,
  subgraphRanges,
  type EditKind,
  type Range
} from './diagramModify';

const swimlane = /^\s*swimlane-beta\b/;
const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

const isSwimlane = (lines: string[]) =>
  swimlane.test(lines.find((line) => line.trim() && !line.trim().startsWith('%%')) ?? '');

/** The ranges around `range`, innermost first. */
const ancestors = (ranges: Range[], range: Range): Range[] =>
  ranges
    .filter((other) => other.start < range.start && other.end > range.end)
    .sort((a, b) => b.start - a.start);

const archGroupLine = (id: string) =>
  new RegExp(String.raw`^(\s*group\s+${escape(id)}(?:\([^)]*\))?\s*(?:\[[^\]]*\])?)(.*)$`);
const inGroup = /\s+in\s+([\w-]+)\s*$/;

const archParents = (lines: string[]): Map<string, string> => {
  const parents = new Map<string, string>();
  for (const line of lines) {
    const match = /^\s*group\s+([\w-]+)/.exec(line);
    if (match) parents.set(match[1], inGroup.exec(line)?.[1] ?? '');
  }
  return parents;
};

/**
 * The box a box is directly inside ('' for none); undefined when `id` is not a box
 * that can move (not found, written without an id, a swimlane's lane).
 */
export const groupParent = (code: string, kind: EditKind, id: string): string | undefined => {
  const { lines } = splitLines(code);
  if (kind === 'architecture') return archParents(lines).get(id);
  if (kind !== 'flowchart' || isSwimlane(lines)) return undefined;
  const ranges = subgraphRanges(lines);
  const own = ranges.find((range) => range.id === id);
  if (!own) return undefined;
  return ancestors(ranges, own)[0]?.id ?? '';
};

/** The boxes inside a box, at any depth. */
export const groupsInside = (code: string, kind: EditKind, id: string): string[] => {
  const { lines } = splitLines(code);
  if (kind === 'architecture') {
    const parents = archParents(lines);
    const inside = (parent: string): string[] =>
      [...parents].flatMap(([child, of]) => (of === parent ? [child, ...inside(child)] : []));
    return inside(id);
  }
  const ranges = subgraphRanges(lines);
  const own = ranges.find((range) => range.id === id);
  if (!own) return [];
  return ranges
    .filter((range) => range.start > own.start && range.end < own.end)
    .flatMap((range) => (range.id ? [range.id] : []));
};

const moveSubgraph = (code: string, id: string, parent: string): string | undefined => {
  const { eol, lines } = splitLines(code);
  if (isSwimlane(lines)) return undefined;
  const ranges = subgraphRanges(lines);
  const own = ranges.find((range) => range.id === id);
  const target = parent ? ranges.find((range) => range.id === parent) : undefined;
  if (!own || (parent && !target)) return undefined;
  if (target && target.start >= own.start && target.end <= own.end) return undefined;
  const around = ancestors(ranges, own);
  if ((around[0]?.id ?? '') === parent && (parent !== '' || around.length === 0)) return undefined;
  const before = flowEdges(flowLines(lines));

  const from = indentOf(lines[own.start]);
  const outermost = around.at(-1);
  const to = target ? indentOf(lines[target.start]) + 2 : indentOf(lines[(outermost ?? own).start]);
  const block = lines
    .slice(own.start, own.end + 1)
    .map((line) =>
      line.trim() ? ' '.repeat(to + Math.max(0, indentOf(line) - from)) + line.trimStart() : line
    );
  // Into a box: just before its `end`. Out of every box: just after the outermost one.
  const at = target ? target.end : (outermost?.end ?? own.end) + 1;
  const out = [...lines.slice(0, own.start), ...lines.slice(own.end + 1)];
  out.splice(at <= own.start ? at : at - block.length, 0, ...block);
  renumberAfterMove(before, out);
  return out.join(eol);
};

const moveArchGroup = (code: string, id: string, parent: string): string | undefined => {
  const { eol, lines } = splitLines(code);
  const parents = archParents(lines);
  const now = parents.get(id);
  if (now === undefined || now === parent) return undefined;
  if (parent && !parents.has(parent)) return undefined;
  if (parent === id || groupsInside(code, 'architecture', id).includes(parent)) return undefined;
  const index = lines.findIndex((line) => archGroupLine(id).test(line));
  const match = index === -1 ? null : archGroupLine(id).exec(lines[index]);
  if (!match) return undefined;
  lines[index] = `${match[1]}${match[2].replace(inGroup, '')}${parent ? ` in ${parent}` : ''}`;
  // mermaid reads the groups in order: a group must come after the one it is in.
  const parentIndex = parent ? lines.findIndex((line) => archGroupLine(parent).test(line)) : -1;
  if (parentIndex > index) {
    const [line] = lines.splice(index, 1);
    lines.splice(parentIndex, 0, line);
  }
  return lines.join(eol);
};

/** The code with the box `id` inside the box `parent` (or, for '', in none). */
export const moveGroup = (
  code: string,
  kind: EditKind,
  id: string,
  parent: string
): string | undefined =>
  kind === 'architecture'
    ? moveArchGroup(code, id, parent)
    : kind === 'flowchart'
      ? moveSubgraph(code, id, parent)
      : undefined;
