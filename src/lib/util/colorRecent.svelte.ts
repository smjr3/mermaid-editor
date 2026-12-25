/**
 * Local: the colours this browser picked freely (「＋好きな色」), latest first, kept in
 * one `persisted('colorRecent')` shared by every colour row (ColorRow.svelte), so a
 * colour picked for a lane is offered again for a node, an arrow or the line colour.
 *
 * Beside them, the colours the user pinned (`colorPinned`, 📌 in the colour row): they
 * stay until unpinned, whatever is picked later. Both travel in the data file
 * (userData.ts).
 */
import { addRecent } from './colors';
import { persisted } from './persist.svelte';

const MAX_PINNED = 12;
const hexPattern = /^#[\da-f]{6}$/i;

/** Only #rrggbb colours, lower case, each once. */
export const cleanColors = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .filter((color): color is string => typeof color === 'string' && hexPattern.test(color))
        .map((color) => color.toLowerCase())
        .filter((color, index, list) => list.indexOf(color) === index)
    : [];

const store = persisted<string[]>('colorRecent', []);
const pinnedStore = persisted<string[]>('colorPinned', []);

export const colorRecent = {
  /** Whatever an older or hand-edited store holds, only a list of #rrggbb colours. */
  get list(): string[] {
    return cleanColors(store.value);
  },
  /** Remembers a colour picked freely (at most eight are kept, see `addRecent`). */
  remember(color: string): void {
    store.value = addRecent(this.list, color);
  },
  /** Adds colours from a data file after the ones kept here. */
  merge(colors: string[]): void {
    store.value = cleanColors([...this.list, ...colors]).slice(0, 8);
  }
};

export const colorPinned = {
  get list(): string[] {
    return cleanColors(pinnedStore.value);
  },
  has(color: string): boolean {
    return this.list.includes(color.toLowerCase());
  },
  /** Pins a colour, or unpins it when it is pinned already. False when the list is full. */
  toggle(color: string): boolean {
    const value = color.toLowerCase();
    if (!hexPattern.test(value)) return false;
    if (this.has(value)) {
      pinnedStore.value = this.list.filter((other) => other !== value);
      return true;
    }
    if (this.list.length >= MAX_PINNED) return false;
    pinnedStore.value = [...this.list, value];
    return true;
  },
  /** Adds colours from a data file after the ones pinned here. */
  merge(colors: string[]): void {
    pinnedStore.value = cleanColors([...this.list, ...colors]).slice(0, MAX_PINNED);
  }
};
