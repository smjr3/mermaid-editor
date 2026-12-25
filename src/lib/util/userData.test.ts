import { describe, expect, it } from 'vitest';
import { colorPinned, colorRecent } from './colorRecent.svelte';
import { mergeTemplates, myTemplates, readTemplate } from './myTemplates.svelte';
import { myThemes } from './myThemes.svelte';
import { DATA_FORMAT, dataFileText, looksData, parseDataFile, restoreData } from './userData';

describe('colorPinned', () => {
  it('pins and unpins a colour, and refuses what is not a colour', () => {
    expect(colorPinned.toggle('#AABBCC')).toBe(true);
    expect(colorPinned.list).toEqual(['#aabbcc']);
    expect(colorPinned.has('#aabbcc')).toBe(true);
    expect(colorPinned.toggle('#aabbcc')).toBe(true);
    expect(colorPinned.list).toEqual([]);
    expect(colorPinned.toggle('red')).toBe(false);
  });

  it('keeps at most twelve pins', () => {
    for (let index = 0; index < 12; index += 1) {
      colorPinned.toggle(`#0000${index.toString(16).padStart(2, '0')}`);
    }
    expect(colorPinned.toggle('#ffffff')).toBe(false);
    expect(colorPinned.list).toHaveLength(12);
    for (const color of colorPinned.list) colorPinned.toggle(color);
  });
});

describe('myTemplates', () => {
  it('reads a template, giving a broken config an empty one, and refuses one without code', () => {
    expect(readTemplate({ code: 'flowchart\n A', mermaid: '{oops', name: 'T' })?.mermaid).toBe(
      '{}'
    );
    expect(readTemplate({ code: '  ', name: 'T' })).toBeUndefined();
    expect(readTemplate({ code: 'flowchart', name: '' })).toBeUndefined();
  });

  it('merges: same name and code is skipped, a taken name gets a number', () => {
    const base = { code: 'a', id: '1', mermaid: '{}', name: 'T', rough: false, time: 1 };
    const { added, list, skipped } = mergeTemplates(
      [base],
      [base, { ...base, code: 'b', id: '2' }]
    );
    expect([added, skipped]).toEqual([1, 1]);
    expect(list.map(({ name }) => name)).toEqual(['T', 'T (2)']);
  });
});

describe('userData', () => {
  it('refuses a file that is not a data file', async () => {
    expect(parseDataFile('[]')).toBeUndefined();
    expect(parseDataFile('{"format":"other","version":1}')).toBeUndefined();
    expect(parseDataFile('not json')).toBeUndefined();
    expect(await restoreData('[]')).toBeUndefined();
  });

  it('carries themes, colours and templates to another browser and back', async () => {
    myThemes.save('Look', JSON.stringify({ theme: 'dark' }), true);
    colorPinned.toggle('#112233');
    colorRecent.remember('#445566');
    myTemplates.save('Plan', { code: 'flowchart\n  A --> B', mermaid: '{"theme":"forest"}' });
    const text = dataFileText({ ...looksData(), templates: myTemplates.list });
    const file = JSON.parse(text) as Record<string, unknown>;
    expect(file.format).toBe(DATA_FORMAT);
    expect(JSON.stringify(file.themes)).not.toContain('"id"');

    // A fresh browser.
    myThemes.remove(myThemes.list[0].id);
    colorPinned.toggle('#112233');
    myTemplates.remove(myTemplates.list[0].id);

    const summary = await restoreData(text);
    expect(summary).toMatchObject({ templates: 1, themes: 1 });
    expect(myThemes.list[0]).toMatchObject({ look: { theme: 'dark' }, name: 'Look', rough: true });
    expect(colorPinned.list).toContain('#112233');
    expect(myTemplates.list[0]).toMatchObject({ mermaid: '{"theme":"forest"}', name: 'Plan' });

    // Reading the same file again adds nothing.
    expect(await restoreData(text)).toMatchObject({ skipped: 2, templates: 0, themes: 0 });
  });

  it('drops icon packs that are bundled names or empty', () => {
    const data = parseDataFile(
      JSON.stringify({
        format: DATA_FORMAT,
        iconPacks: [
          { icons: { a: { body: '<path d="M0 0h1v1z"/>' } }, prefix: 'corp' },
          { icons: { a: { body: '<path/>' } }, prefix: 'tabler' },
          { icons: {}, prefix: 'empty' }
        ],
        version: 1
      })
    );
    expect(data?.iconPacks?.map(({ prefix }) => prefix)).toEqual(['corp']);
  });
});
