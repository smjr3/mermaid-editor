import { describe, expect, it } from 'vitest';
import { codeFromFile } from './openFile';

describe('codeFromFile', () => {
  it('takes a code file as it is', () => {
    expect(codeFromFile('a.mmd', '\uFEFFflowchart TD\r\n  A --> B\r\n\r\n')).toEqual({
      code: 'flowchart TD\n  A --> B'
    });
  });
  it('takes the first mermaid block of a Markdown file', () => {
    const text = '# 手順\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\n```mermaid\npie\n```\n';
    expect(codeFromFile('doc.md', text)).toEqual({ code: 'flowchart LR\n  A --> B' });
    expect(codeFromFile('note.txt', text)).toEqual({ code: 'flowchart LR\n  A --> B' });
  });
  it('says why a file cannot be opened', () => {
    expect(codeFromFile('a.mmd', '  \n')).toEqual({ problem: 'empty' });
    expect(codeFromFile('doc.md', '# no diagram here')).toEqual({ problem: 'noBlock' });
    expect(codeFromFile('b.json', '{ "format": "mermaid-editor-data", "version": 1 }')).toEqual({
      problem: 'backup'
    });
  });
});
