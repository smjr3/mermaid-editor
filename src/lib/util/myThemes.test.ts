import { describe, expect, it } from 'vitest';
import {
  applyLook,
  lookOf,
  mergeThemes,
  myThemes,
  readTheme,
  sameLook,
  swatchesOf
} from './myThemes.svelte';
import { applyThemePreset, presetOf } from './themePresets';

const parse = (config: string) => JSON.parse(config) as Record<string, unknown>;

describe('myThemes', () => {
  it('takes the look from a config and leaves out the rest and a managed theme', () => {
    const config = JSON.stringify({
      flowchart: { curve: 'basis' },
      fontFamily: 'serif',
      theme: 'redux-color',
      themeVariables: { lineColor: '#ff0000' }
    });
    expect(lookOf(config)).toEqual({
      fontFamily: 'serif',
      themeVariables: { lineColor: '#ff0000' }
    });
    expect(lookOf('{not json')).toEqual({});
  });

  it('keeps a named theme whole, so applying it elsewhere brings the same theme back', () => {
    const neon = applyThemePreset('{}', 'neon');
    const other = JSON.stringify({ flowchart: { curve: 'basis' }, theme: 'forest' });
    const applied = applyLook(other, lookOf(neon));
    expect(presetOf(applied)).toBe('neon');
    expect(parse(applied).flowchart).toEqual({ curve: 'basis' });
    expect(sameLook(lookOf(applied), lookOf(neon))).toBe(true);
  });

  it('replaces the look keys as a whole, dropping ones the saved look does not have', () => {
    const applied = applyLook(
      JSON.stringify({ fontFamily: 'serif', theme: 'dark', themeCSS: '.x{}' }),
      { themeVariables: { lineColor: '#123456' } }
    );
    expect(parse(applied)).toEqual({ themeVariables: { lineColor: '#123456' } });
  });

  it('compares looks whatever the key order', () => {
    expect(
      sameLook({ themeVariables: { a: '1', b: '2' } }, { themeVariables: { b: '2', a: '1' } })
    ).toBe(true);
    expect(sameLook({ theme: 'dark' }, { theme: 'forest' })).toBe(false);
  });

  it('gives five dots, from the variables where there are any', () => {
    const dots = swatchesOf({ themeVariables: { lineColor: '#ff0000', primaryColor: '#00ff00' } });
    expect(dots).toHaveLength(5);
    expect(dots[1]).toBe('#00ff00');
    expect(dots[3]).toBe('#ff0000');
  });

  it('drops unsafe parts of a theme read from a file, and refuses one without a name', () => {
    const theme = readTheme({
      look: {
        themeCSS: '.node{fill:red}</style><script>alert(1)</script>',
        themeVariables: { lineColor: '#ff0000', primaryColor: '<img src=x>' }
      },
      name: 'x'
    });
    expect(theme?.look).toEqual({ themeVariables: { lineColor: '#ff0000' } });
    expect(readTheme({ look: {}, name: '  ' })).toBeUndefined();
    expect(readTheme('nope')).toBeUndefined();
  });

  it('merges imported themes: an identical one is skipped, a taken name gets a number', () => {
    const a = { id: '1', look: { theme: 'dark' }, name: 'A', rough: false };
    const result = mergeThemes(
      [a],
      [
        { ...a, id: '2' },
        { id: '3', look: { theme: 'forest' }, name: 'A', rough: false }
      ]
    );
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.list.map(({ name }) => name)).toEqual(['A', 'A (2)']);
  });

  it('saves, replaces by name and removes themes in the store', () => {
    const first = myThemes.save('My look', JSON.stringify({ theme: 'dark' }), true);
    expect(first?.rough).toBe(true);
    myThemes.save('My look', JSON.stringify({ theme: 'forest' }), false);
    expect(myThemes.list).toHaveLength(1);
    expect(myThemes.list[0].look).toEqual({ theme: 'forest' });
    expect(myThemes.save('   ', '{}', false)).toBeUndefined();
    myThemes.remove(myThemes.list[0].id);
    expect(myThemes.list).toEqual([]);
  });
});
