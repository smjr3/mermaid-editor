/**
 * Local: a new shape in the middle of a flowchart's arrow — `A -->|x| B` becomes
 * `A -->|x| n1["…"]` and `n1 --> B`. The arrow keeps its number, label, line and colour
 * (it now ends at the new shape); the second arrow is added after the last statement, so
 * no other arrow's number (`linkStyle`) changes. The new shape goes to the lane the
 * arrow starts in.
 */
import { addEdge, addNode, splitLines } from './diagramEdit';
import { flowNodeDetails, movedEdgeEnd, type EditEdge } from './diagramModify';

const escape = (text: string) => text.replaceAll(/[$()*+.?[\\\]^{|}-]/g, String.raw`\$&`);

export const insertOnEdge = (
  code: string,
  edge: EditEdge,
  label: string
): { code: string; id: string; name: string } | undefined => {
  const lane = flowNodeDetails(code, edge.from).lane || undefined;
  const added = addNode(code, { label, lane });
  const { id } = added;
  const turned = movedEdgeEnd(added.code, 'flowchart', edge, 'to', id).code;
  if (turned === added.code) return undefined;
  const { eol, lines } = splitLines(addEdge(turned, { from: id, to: edge.to }));
  const was = new Set(splitLines(code).lines.map((line) => line.trim()));
  const last = lines.findLastIndex((line) => line.trim() === `${id} --> ${edge.to}`);
  // The shape the old end carried was left as a statement of its own: the new arrow carries it.
  const left = lines.findIndex(
    (line) =>
      new RegExp(String.raw`^\s*${escape(edge.to)}(?![\p{L}\p{N}_-])\S`, 'u').test(line) &&
      !/\s(?:--|==|-\.|~~~)/.test(line) &&
      !was.has(line.trim())
  );
  if (last !== -1 && left !== -1) {
    lines[last] = lines[last].replace(/\S+$/, lines[left].trim());
    lines.splice(left, 1);
  }
  // Outside every lane the new shape is written where the arrow now ends.
  if (!lane) {
    const own = lines.findIndex((line) => line.trim().startsWith(`${id}[`) && !line.includes('--'));
    const end = new RegExp(String.raw`(\s)${id}(\s*)$`);
    const at = lines.findIndex((line, index) => index !== own && end.test(line));
    if (own !== -1 && at !== -1) {
      lines[at] = lines[at].replace(end, `$1${lines[own].trim()}$2`);
      lines.splice(own, 1);
    }
  }
  return { code: lines.join(eol), id, name: label };
};
