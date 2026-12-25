import { describe, expect, it } from 'vitest';
import { editableEdges } from './diagramModify';
import { insertOnEdge } from './edgeInsert';
import { parse } from './mermaid';

const edgesOf = async (code: string) => (await editableEdges(code))?.items ?? [];

describe('insertOnEdge', () => {
  it('puts a new shape in the middle of an arrow, which keeps its label and number', async () => {
    const code = `flowchart TD
    A[Christmas] -->|Get money| B(Go shopping)
    B --> C{Let me think}
    linkStyle 0 stroke:#f00`;
    const [first] = await edgesOf(code);
    const result = insertOnEdge(code, first, '確認');
    expect(result?.code).toBe(`flowchart TD
    A[Christmas] -->|Get money| n1["確認"]
    B --> C{Let me think}
    n1 --> B(Go shopping)
    linkStyle 0 stroke:#f00`);
    expect(result?.id).toBe('n1');
    const after = await edgesOf(result?.code ?? '');
    expect(after.map(({ from, to }) => `${from}>${to}`)).toEqual(['A>n1', 'B>C', 'n1>B']);
  });
  it('keeps the new shape in the lane the arrow starts in', async () => {
    const code = `flowchart TD
  subgraph L1[営業]
    A[受付] --> B[確認]
  end
  B --> C[完了]`;
    const [first] = await edgesOf(code);
    const result = insertOnEdge(code, first, 'x');
    await expect(parse(result?.code ?? '')).resolves.toBeTruthy();
    expect(result?.code).toContain('    n1["x"]\n  end');
    const after = await edgesOf(result?.code ?? '');
    expect(after.map(({ from, to }) => `${from}>${to}`).sort()).toEqual(['A>n1', 'B>C', 'n1>B']);
  });
  it('splits an arrow in the middle of a chain', async () => {
    const code = 'flowchart LR\n  A --> B --> C';
    const edges = await edgesOf(code);
    const result = insertOnEdge(code, edges[1], 'x');
    await expect(parse(result?.code ?? '')).resolves.toBeTruthy();
    const after = await edgesOf(result?.code ?? '');
    expect(after.map(({ from, to }) => `${from}>${to}`)).toEqual(['A>B', 'B>n1', 'n1>C']);
  });
});
