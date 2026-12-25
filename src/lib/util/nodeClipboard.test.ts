import { describe, expect, it } from 'vitest';
import { parse } from './mermaid';
import { clipText, copyLook, copyNodes, pasteLook, pasteNodes } from './nodeClipboard';

const code = `flowchart TD
    subgraph L1[営業]
        A[受付] -->|はい| B{確認}
    end
    B --> C([完了])
    D
    style A fill:#fee,stroke:#f00
    linkStyle 1 stroke:#00f`;

describe('copyNodes', () => {
  it('reads how the shapes are written, their lane, style and the arrows between them', () => {
    expect(copyNodes(code, ['A', 'B', 'D'])).toEqual({
      edges: [{ from: 'A', link: '-->|はい|', to: 'B' }],
      nodes: [
        { id: 'A', lane: 'L1', shape: '[受付]', style: 'fill:#fee,stroke:#f00' },
        { id: 'B', lane: 'L1', shape: '{確認}', style: '' },
        { id: 'D', lane: '', shape: '', style: '' }
      ]
    });
    expect(copyNodes(code, ['L1', 'nope'])).toBeUndefined();
  });
  it('gives the mermaid text for the system clipboard', () => {
    const clip = copyNodes(code, ['A', 'B']);
    expect(clip && clipText(clip)).toBe(
      'A[受付]\nB{確認}\nA -->|はい| B\nstyle A fill:#fee,stroke:#f00'
    );
  });
});

describe('pasteNodes', () => {
  it('adds the copies under fresh ids, in their lanes, keeping the arrow numbers', async () => {
    const clip = copyNodes(code, ['A', 'B', 'D']);
    const pasted = clip && pasteNodes(code, clip);
    expect(pasted?.ids).toEqual(['n1', 'n2', 'n3']);
    expect(pasted?.code).toBe(`flowchart TD
    subgraph L1[営業]
        A[受付] -->|はい| B{確認}
        n1[受付]
        n2{確認}
    end
    B --> C([完了])
    D
    n3["D"]
    n1 -->|はい| n2
    style A fill:#fee,stroke:#f00
    linkStyle 1 stroke:#00f
    style n1 fill:#fee,stroke:#f00`);
    await expect(parse(pasted?.code ?? '')).resolves.toBeTruthy();
  });
  it('pastes into the lane asked for, and outside when the lane is gone', () => {
    const clip = copyNodes(code, ['C']);
    expect(clip && pasteNodes(code, clip, 'L1')?.code).toContain('        n1([完了])\n    end');
    const other = 'flowchart LR\n  X --> Y';
    const moved = copyNodes(code, ['A', 'B']);
    expect(moved && pasteNodes(other, moved)?.code).toBe(
      'flowchart LR\n  X --> Y\n  n1[受付]\n  n2{確認}\n  n1 -->|はい| n2\n  style n1 fill:#fee,stroke:#f00'
    );
  });
});

describe('copyLook / pasteLook', () => {
  it('copies the brackets and the style onto another shape, keeping its name', async () => {
    const look = copyLook(code, 'A');
    expect(look).toEqual({ close: ']', open: '[', style: 'fill:#fee,stroke:#f00' });
    const next = look && pasteLook(code, 'C', look);
    expect(next).toContain('B --> C[完了]');
    expect(next).toContain('    style C fill:#fee,stroke:#f00');
    await expect(parse(next ?? '')).resolves.toBeTruthy();
  });
  it('takes a style away when the look has none, and shapes a bare id', () => {
    const look = copyLook(code, 'B');
    const next = look && pasteLook(code, 'A', look);
    expect(next).toContain('A{受付} -->|はい| B{確認}');
    expect(next).not.toContain('style A');
    expect(look && pasteLook(code, 'D', look)).toContain('\n    D{"D"}\n');
    expect(look && pasteLook(code, 'B', look)).toBeUndefined();
  });
});
