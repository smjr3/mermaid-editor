import { describe, expect, it } from 'vitest';
import { lineOfSelection, selectionAt, type Lists } from './codeLink';
import { editableEdges, editableObjects } from './diagramModify';

const listsOf = async (code: string): Promise<Lists> => {
  const [objects, edges] = await Promise.all([editableObjects(code), editableEdges(code)]);
  return { edges: edges?.items ?? [], kind: objects?.kind, objects: objects?.items ?? [] };
};

const flow = `flowchart TD
  subgraph L1[営業]
    A[受付] -->|はい| B{確認}
  end
  B --> C([完了]) --> D
  A --> D[終了]`;

describe('lineOfSelection', () => {
  it('finds a flowchart node where it has its shape, a lane and an arrow', async () => {
    const lists = await listsOf(flow);
    expect(lineOfSelection(flow, lists, { id: 'A', type: 'node' })).toBe(2);
    expect(lineOfSelection(flow, lists, { id: 'D', type: 'node' })).toBe(5);
    expect(lineOfSelection(flow, lists, { id: 'L1', type: 'node' })).toBe(1);
    expect(lineOfSelection(flow, lists, { index: 2, type: 'edge' })).toBe(4);
    expect(lineOfSelection(flow, lists, { index: 3, type: 'edge' })).toBe(5);
    expect(lineOfSelection(flow, lists, { id: 'nope', type: 'node' })).toBeUndefined();
  });
  it('finds a sequence participant and message', async () => {
    const code = 'sequenceDiagram\n  participant Alice\n  participant Bob\n  Alice->>Bob: Hi';
    const lists = await listsOf(code);
    expect(lineOfSelection(code, lists, { id: 'Bob', type: 'node' })).toBe(2);
    expect(lineOfSelection(code, lists, { index: 0, type: 'edge' })).toBe(3);
  });
});

describe('selectionAt', () => {
  it('reads the node, arrow or lane written under the cursor of a flowchart', async () => {
    const lists = await listsOf(flow);
    expect(selectionAt(flow, lists, 2, 5)).toEqual({ id: 'A', type: 'node' });
    expect(selectionAt(flow, lists, 2, 12)).toEqual({ index: 0, type: 'edge' });
    expect(selectionAt(flow, lists, 2, 20)).toEqual({ id: 'B', type: 'node' });
    expect(selectionAt(flow, lists, 1, 6)).toEqual({ id: 'L1', type: 'node' });
    expect(selectionAt(flow, lists, 4, 19)).toEqual({ index: 2, type: 'edge' });
    expect(selectionAt(flow, lists, 4, 21)).toEqual({ id: 'D', type: 'node' });
    expect(selectionAt(flow, lists, 0, 3)).toBeUndefined();
    expect(selectionAt(flow, lists, 3, 2)).toBeUndefined();
  });
  it('reads a sequence diagram by the word or the line', async () => {
    const code = 'sequenceDiagram\n  participant Alice\n  participant Bob\n  Alice->>Bob: Hi';
    const lists = await listsOf(code);
    expect(selectionAt(code, lists, 2, 15)).toEqual({ id: 'Bob', type: 'node' });
    expect(selectionAt(code, lists, 3, 16)).toEqual({ index: 0, type: 'edge' });
  });
});
