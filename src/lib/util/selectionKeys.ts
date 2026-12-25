/**
 * Local: what a key does to the diagram's selection (selection.svelte.ts), when
 * the keyboard is not busy in an input, the code editor or a dialog.
 *
 * - Enter: add a node after the selected one (and select it); on an arrow, edit its label
 * - Tab: add a branch — another node from where the selected one comes from
 * - Delete / Backspace: delete it
 * - F2: rename it (an arrow: its label)
 * - Escape: clear the selection (or stop "ここから矢印")
 * - arrow keys: move along the arrows (→ ↓ to the next node, ← ↑ to the previous)
 * - Ctrl/⌘+A: select everything selectable (`selectAllCommand`, with or without a selection)
 */
import type { Selected } from './selection.svelte';

export type KeyCommand =
  'addAfter' | 'addBranch' | 'clear' | 'delete' | 'next' | 'previous' | 'rename';

export interface KeyInput {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
}

/** The command for a key press, or undefined when the key is not the selection's. */
export const keyCommand = (
  event: KeyInput,
  selected: Selected | undefined,
  typing: boolean
): KeyCommand | undefined => {
  if (!selected || typing || event.isComposing) return undefined;
  if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
  const node = selected.type === 'node';
  switch (event.key) {
    case 'Escape':
      return 'clear';
    case 'Delete':
    case 'Backspace':
      return 'delete';
    case 'F2':
      return 'rename';
    case 'Enter':
      return event.shiftKey ? undefined : node ? 'addAfter' : 'rename';
    case 'Tab':
      return node && !event.shiftKey ? 'addBranch' : undefined;
    case 'ArrowRight':
    case 'ArrowDown':
      return node ? 'next' : undefined;
    case 'ArrowLeft':
    case 'ArrowUp':
      return node ? 'previous' : undefined;
    default:
      return undefined;
  }
};

/**
 * Ctrl/⌘+Z (undo) and Ctrl+Y or Ctrl/⌘+Shift+Z (redo) for the diagram code's
 * history (undoStack.svelte.ts), when focus is not in a field or the code editor,
 * which keep their own. Without this, a node deleted with the Delete key could not
 * be brought back from the keyboard.
 */
export const historyCommand = (event: KeyInput, typing: boolean): 'undo' | 'redo' | undefined => {
  if (typing || event.isComposing || event.altKey) return undefined;
  if (!event.ctrlKey && !event.metaKey) return undefined;
  const key = event.key.toLowerCase();
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
  if (key === 'y' && !event.shiftKey) return 'redo';
  return undefined;
};

/**
 * Ctrl/⌘+C, X, V and D outside a field and the code editor: copy, cut, paste and
 * duplicate the selected shapes (nodeClipboard.ts). Copy and cut are left to the browser
 * while text is highlighted on the page (`textSelected`).
 */
export const clipCommand = (
  event: KeyInput,
  typing: boolean,
  textSelected = false
): 'copy' | 'cut' | 'paste' | 'duplicate' | undefined => {
  if (typing || event.isComposing || event.altKey || event.shiftKey) return undefined;
  if (!event.ctrlKey && !event.metaKey) return undefined;
  switch (event.key.toLowerCase()) {
    case 'c':
      return textSelected ? undefined : 'copy';
    case 'x':
      return textSelected ? undefined : 'cut';
    case 'v':
      return 'paste';
    case 'd':
      return 'duplicate';
    default:
      return undefined;
  }
};

/**
 * Ctrl/⌘+0, + (or =) and − outside a field and the code editor: fit the whole picture,
 * zoom in, zoom out — the browser's own page zoom would not touch the diagram alone.
 */
export const zoomCommand = (event: KeyInput, typing: boolean): 'fit' | 'in' | 'out' | undefined => {
  if (typing || event.isComposing || event.altKey) return undefined;
  if (!event.ctrlKey && !event.metaKey) return undefined;
  if (event.key === '0') return 'fit';
  if (event.key === '+' || event.key === '=' || event.key === ';') return 'in';
  if (event.key === '-') return 'out';
  return undefined;
};

/**
 * Ctrl/⌘+A outside a field and the code editor (which keep their own): select every
 * object and arrow of the diagram. Works with nothing selected too.
 */
export const selectAllCommand = (event: KeyInput, typing: boolean): boolean => {
  if (typing || event.isComposing || event.altKey || event.shiftKey) return false;
  if (!event.ctrlKey && !event.metaKey) return false;
  return event.key.toLowerCase() === 'a';
};

interface TargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  closest?: (selector: string) => unknown;
}

/** The keys a focused toolbar button works with: Tab moves along the buttons, Enter and Space press one. */
const toolbarKeys = new Set(['Tab', 'Enter', ' ']);

/**
 * Whether a key press there belongs to what has focus: a field, the code editor, a dialog
 * or a menu; and, given the `key`, a button of a toolbar (the bar over the diagram) for the
 * keys that work it — the others (Escape, Delete, F2, the arrows) stay the selection's.
 */
export const isTypingTarget = (target: TargetLike | null | undefined, key?: string): boolean => {
  if (!target) return false;
  const tag = (target.tagName ?? '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  if (
    target.closest?.(
      '.monaco-editor, .cm-editor, [role="dialog"], [role="menu"], [role="listbox"], [contenteditable="true"]'
    )
  ) {
    return true;
  }
  return key !== undefined && toolbarKeys.has(key) && !!target.closest?.('[role="toolbar"]');
};
