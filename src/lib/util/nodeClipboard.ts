/**
 * Local: copy, paste and duplicate for the shapes of a flowchart or swimlane diagram
 * (Ctrl/⌘+C, V, D, X; SelectionLayer.svelte), and copying one shape's look onto others.
 *
 * `copyNodes` reads what the code says about the chosen shapes — how each is written
 * (its brackets, label, icon, class), its `style` statement, the lane it is in and the
 * arrows that run between the chosen ones — into a `Clip`, plain data that outlives
 * the diagram it came from. `pasteNodes` writes it back with fresh ids: each shape into
 * the lane it came from when the diagram still has it (or the lane asked for), the
 * arrows after the last statement, the `style` statements at the end. Nothing existing
 * moves, so the numbers of the arrows already there (`linkStyle`) stay.
 *
 * `copyLook` / `pasteLook`: a shape's `style` statement (fill, border, text) and its
 * brackets (the shape) as a `Look`, written onto other shapes; their names stay.
 */
import { bodyIndent, freshId, insertionIndex, laneEnd, splitLines } from './diagramEdit';
import { flowLines, flowNodeDetails, type NodeRef } from './diagramModify';
import { readJSON, writeJSON } from './persist.svelte';

export interface ClipNode {
  id: string;
  /** What follows the id where the shape is defined (`["x"]:::cls`), '' for a bare id. */
  shape: string;
  lane: string;
  /** The properties of its `style` statement, '' without one. */
  style: string;
}

export interface Clip {
  nodes: ClipNode[];
  /** The arrows between the copied shapes, as written (`-->|yes|`). */
  edges: { from: string; link: string; to: string }[];
}

export interface Look {
  /** The brackets around the name: what opens and what closes ('' when not known). */
  open: string;
  close: string;
  style: string;
}

const CLIP_KEY = 'mermaid-editor-clip';
let held: Clip | undefined;

/**
 * Keeps the clip for a later paste: in this page, in the browser's storage (so another
 * tab of the editor, or the next diagram, can paste it) and, as mermaid text, on the
 * system clipboard when the browser allows.
 */
export const writeClip = (clip: Clip): void => {
  held = clip;
  writeJSON(CLIP_KEY, clip);
  void navigator.clipboard?.writeText(clipText(clip)).catch(() => undefined);
};

export const readClip = (): Clip | undefined => {
  const stored = readJSON<Clip | undefined>(CLIP_KEY, undefined);
  const clip = stored ?? held;
  return clip && Array.isArray(clip.nodes) && Array.isArray(clip.edges) ? clip : undefined;
};

const escape = (text: string) => text.replaceAll(/[$()*+.?[\\\]^{|}-]/g, String.raw`\$&`);
const styleLine = (id: string) =>
  new RegExp(String.raw`^(\s*)style\s+${escape(id)}\s+(.*?)\s*;?\s*$`);

const styleOf = (lines: string[], id: string): string => {
  const pattern = styleLine(id);
  for (const line of lines) {
    const match = pattern.exec(line);
    if (match) return match[2];
  }
  return '';
};

/** Every mention of the nodes in the code. */
const mentions = (lines: string[]): NodeRef[] =>
  flowLines(lines).flatMap(({ chains }) => chains.flatMap((chain) => chain.groups.flat()));

/** What follows the id where the node is written with a shape, '' when it never is. */
const shapeOf = (refs: NodeRef[], id: string): string => {
  const own = refs.filter((ref) => ref.id === id);
  const shaped = own.find((ref) => /^[[({>@]/.test(ref.text.slice(id.length)));
  return (shaped ?? own.find((ref) => ref.text.length > id.length))?.text.slice(id.length) ?? '';
};

/** The chosen shapes as a clip; undefined when none of them is a node of the code. */
export const copyNodes = (code: string, ids: string[]): Clip | undefined => {
  const { lines } = splitLines(code);
  const refs = mentions(lines);
  const chosen = [...new Set(ids)].filter((id) => refs.some((ref) => ref.id === id));
  if (chosen.length === 0) return undefined;
  const nodes = chosen.map((id): ClipNode => ({
    id,
    lane: flowNodeDetails(code, id).lane,
    shape: shapeOf(refs, id),
    style: styleOf(lines, id)
  }));
  const edges: Clip['edges'] = [];
  for (const { chains } of flowLines(lines)) {
    for (const chain of chains) {
      chain.links.forEach((link, k) => {
        for (const from of chain.groups[k]) {
          for (const to of chain.groups[k + 1]) {
            if (chosen.includes(from.id) && chosen.includes(to.id)) {
              // An arrow's own id (`e1@-->`) may be there only once.
              edges.push({ from: from.id, link: link.replace(/^[\w-]+@/, ''), to: to.id });
            }
          }
        }
      });
    }
  }
  return { edges, nodes };
};

/**
 * The code with the clip's shapes added under fresh ids, and those ids in the clip's
 * order. `lane` puts them all in that lane; otherwise each goes to the lane it came
 * from when the code has it, and outside every lane when not.
 */
export const pasteNodes = (
  code: string,
  clip: Clip,
  lane?: string
): { code: string; ids: string[] } | undefined => {
  if (clip.nodes.length === 0) return undefined;
  const { eol, lines } = splitLines(code);
  const body = bodyIndent(lines);
  const ids = new Map<string, string>();
  let taken = code;
  for (const node of clip.nodes) {
    const id = freshId(taken, 'n');
    ids.set(node.id, id);
    taken += `\n${id}`;
  }
  const fresh = (id: string) => ids.get(id) ?? id;
  // A bare id shows its id as its name: the copy shows the same name.
  const written = (node: ClipNode) => `${fresh(node.id)}${node.shape || `["${node.id}"]`}`;
  // Styles last, arrows before them, then the shapes: each insertion leaves the ones above alone.
  const styles = clip.nodes
    .filter((node) => node.style)
    .map((node) => `${body}style ${fresh(node.id)} ${node.style}`);
  if (styles.length > 0) lines.splice(lines.findLastIndex((line) => line.trim()) + 1, 0, ...styles);
  lines.splice(
    insertionIndex(lines),
    0,
    ...clip.edges.map(({ from, link, to }) => `${body}${fresh(from)} ${link} ${fresh(to)}`)
  );
  const loose: string[] = [];
  for (const node of clip.nodes) {
    const end = laneEnd(lines, lane ?? node.lane);
    if ((lane ?? node.lane) && end !== -1) {
      const indent = /^(\s*)/.exec(lines[end])?.[1] ?? '';
      lines.splice(end, 0, `${indent}${body || '  '}${written(node)}`);
    } else loose.push(`${body}${written(node)}`);
  }
  if (loose.length > 0) {
    // Before the arrows just added, which name them.
    lines.splice(insertionIndex(lines) - clip.edges.length, 0, ...loose);
  }
  return { code: lines.join(eol), ids: clip.nodes.map((node) => fresh(node.id)) };
};

/** The mermaid text of a clip, as it goes to the system clipboard. */
export function clipText(clip: Clip): string {
  return [
    ...clip.nodes.map((node) => `${node.id}${node.shape}`),
    ...clip.edges.map(({ from, link, to }) => `${from} ${link} ${to}`),
    ...clip.nodes.filter((node) => node.style).map((node) => `style ${node.id} ${node.style}`)
  ].join('\n');
}

const brackets =
  /^(\(\[|\[\[|\[\(|\(\(\(|\(\(|\{\{|\[\/|\[\\|[[({>])([\s\S]*?)(\]\)|\]\]|\)\]|\)\)\)|\)\)|\}\}|\/\]|\\\]|[\])}])((?::::[\w-]+)?)$/;

/** A shape's look: its brackets and its `style` statement. */
export const copyLook = (code: string, id: string): Look | undefined => {
  const { lines } = splitLines(code);
  const refs = mentions(lines);
  if (!refs.some((ref) => ref.id === id)) return undefined;
  const match = brackets.exec(shapeOf(refs, id));
  return { close: match?.[3] ?? '', open: match?.[1] ?? '', style: styleOf(lines, id) };
};

/**
 * The code with the look on the shape `id`: its `style` statement replaced (or taken
 * away when the look has none), its brackets changed where both are plain brackets.
 */
export const pasteLook = (code: string, id: string, look: Look): string | undefined => {
  const { eol, lines } = splitLines(code);
  const refs = mentions(lines);
  if (!refs.some((ref) => ref.id === id)) return undefined;
  const pattern = styleLine(id);
  const at = lines.findIndex((line) => pattern.test(line));
  const statement = look.style ? `${bodyIndent(lines)}style ${id} ${look.style}` : undefined;
  if (at !== -1) lines.splice(at, 1, ...(statement ? [statement] : []));
  else if (statement) lines.splice(lines.findLastIndex((line) => line.trim()) + 1, 0, statement);
  if (look.open) {
    const shape = shapeOf(refs, id);
    const match = brackets.exec(shape);
    const next = match
      ? `${look.open}${match[2]}${look.close}${match[4]}`
      : shape
        ? undefined
        : `${look.open}"${id}"${look.close}`;
    if (next !== undefined && next !== shape) {
      const whole = new RegExp(
        String.raw`(^|[^\p{L}\p{N}_-])${escape(id + shape)}(?![\p{L}\p{N}_])`,
        'u'
      );
      const line = lines.findIndex(
        (text) => !/^\s*(?:style|linkStyle|classDef|class|click)\b/.test(text) && whole.test(text)
      );
      if (line !== -1) lines[line] = lines[line].replace(whole, `$1${id}${next}`);
    }
  }
  const out = lines.join(eol);
  return out === code ? undefined : out;
};
