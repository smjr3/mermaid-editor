/**
 * Local: where in the code a selected object or arrow is written, and what is written
 * at a place in the code — so the diagram and the code editor can point at each other
 * (codeLink.svelte.ts): selecting in the diagram marks the line, a click in the code
 * selects what is written there.
 *
 * Flowcharts and swimlanes are read statement by statement (a node by where it is
 * written with its shape, an arrow by its own line, a lane by its `subgraph` line); the
 * other types by the line their lists record, or by the first line that names the id.
 */
import { splitLines } from './diagramEdit';
import {
  flowEdges,
  flowLines,
  subgraphRanges,
  type EditEdge,
  type EditKind,
  type EditObject
} from './diagramModify';
import type { Selected } from './selection.svelte';

export interface Lists {
  kind: EditKind | undefined;
  objects: EditObject[];
  edges: EditEdge[];
}

const escape = (text: string) => text.replaceAll(/[$()*+.?[\\\]^{|}-]/g, String.raw`\$&`);
const word = (id: string) =>
  new RegExp(String.raw`(?<![\p{L}\p{N}_-])${escape(id)}(?![\p{L}\p{N}_-])`, 'u');

/** The 0-based line an object or arrow is written on, or undefined when it cannot be told. */
export const lineOfSelection = (
  code: string,
  { edges, kind, objects }: Lists,
  selected: Selected
): number | undefined => {
  const { lines } = splitLines(code);
  if (selected.type === 'edge') {
    const edge = edges.find(({ index }) => index === selected.index);
    if (!edge) return undefined;
    if (kind === 'flowchart') {
      return flowEdges(flowLines(lines)).find(({ index }) => index === selected.index)?.line;
    }
    return edge.line;
  }
  const object = objects.find(({ id }) => id === selected.id);
  if (!object) return undefined;
  if (object.line !== undefined) return object.line;
  if (kind === 'flowchart') {
    if (object.group) return subgraphRanges(lines).find(({ id }) => id === object.id)?.start;
    const refs = flowLines(lines).flatMap(({ chains, index }) =>
      chains.flatMap((chain) => chain.groups.flat().map((node) => ({ index, node })))
    );
    const own = refs.filter(({ node }) => node.id === object.id);
    return (own.find(({ node }) => node.text !== node.id) ?? own[0])?.index;
  }
  // The first line under the header that names it.
  const pattern = word(object.id);
  const at = lines.findIndex((line, index) => index > 0 && pattern.test(line));
  return at === -1 ? undefined : at;
};

/** What is written at a place in the code (0-based line and column), when it can be selected. */
export const selectionAt = (
  code: string,
  { edges, kind, objects }: Lists,
  line: number,
  column: number
): Selected | undefined => {
  const { lines } = splitLines(code);
  const text = lines[line];
  if (text === undefined) return undefined;
  const node = (id: string | undefined): Selected | undefined =>
    id !== undefined && objects.some((object) => object.id === id)
      ? { id, type: 'node' }
      : undefined;
  if (kind === 'flowchart') {
    const lane = subgraphRanges(lines).find(({ start }) => start === line);
    if (lane) return node(lane.id);
    const flow = flowLines(lines);
    const own = flow.find(({ index }) => index === line);
    if (!own) return undefined;
    const numbered = flowEdges(flow).filter((edge) => edge.line === line);
    let from = 0;
    for (const [chainIndex, chain] of own.chains.entries()) {
      const inChain = numbered.filter((edge) => edge.chain === chainIndex);
      let before = 0;
      for (const [k, group] of chain.groups.entries()) {
        for (const ref of group) {
          const at = text.indexOf(ref.text, from);
          if (at === -1) continue;
          from = at + ref.text.length;
          if (column >= at && column <= from) return node(ref.id);
        }
        const link = chain.links[k];
        if (link === undefined) continue;
        const at = text.indexOf(link, from);
        if (at !== -1 && column >= from && column <= at + link.length) {
          const edge = inChain[before];
          return edge && edges.some(({ index }) => index === edge.index)
            ? { index: edge.index, type: 'edge' }
            : undefined;
        }
        if (at !== -1) from = at + link.length;
        before += group.length * (chain.groups[k + 1]?.length ?? 0);
      }
    }
    return undefined;
  }
  const byLine = objects.find((object) => object.line === line);
  if (byLine) return { id: byLine.id, type: 'node' };
  const edge = edges.find((candidate) => candidate.line === line);
  // The word under the cursor, when it is an object's id.
  const start = text.slice(0, column).search(/[\p{L}\p{N}_-]*$/u);
  const end = column + (/^[\p{L}\p{N}_-]*/u.exec(text.slice(column))?.[0].length ?? 0);
  return (
    node(text.slice(start, end) || undefined) ??
    (edge ? { index: edge.index, type: 'edge' } : undefined)
  );
};
